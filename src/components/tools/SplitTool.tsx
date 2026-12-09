import React, { useState } from 'react';
import { Archive, Download, Eye, FileText, Scissors } from 'lucide-react';
import type { SplitMode } from '../../types/pdf';
import { useSinglePdfLoader } from '../../hooks/useSinglePdfLoader';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { createZipFromPdfs, splitPdf } from '../../utils/pdfEngine';
import { downloadBlob, formatBytes, generateId, stripPdfExtension } from '../../utils/format';
import { Dropzone } from '../common/Dropzone';
import { LoadedFileHeader } from '../common/LoadedFileHeader';
import { PageThumbnail } from '../common/PageThumbnail';
import { ProgressBar } from '../common/ProgressBar';

interface SplitOutputPart {
  name: string;
  bytes: Uint8Array;
  pageCount: number;
}

export const SplitTool: React.FC = () => {
  const { file, pdfDoc, loadingFile, handleFilesSelected, resetFile } = useSinglePdfLoader();
  const { recordProcessedOutput, setPreviewTarget } = useWorkspace();
  const { notify } = useToast();

  const [mode, setMode] = useState<SplitMode>('all');
  const [interval, setIntervalVal] = useState(2);
  const [rangesText, setRangesText] = useState('1-2, 3-4');
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [parts, setParts] = useState<SplitOutputPart[]>([]);

  const handleSplit = async () => {
    if (!file) return;
    if (file.pageCount < 2) {
      notify({
        variant: 'warning',
        title: 'Single-page document',
        description: 'This PDF only has 1 page and cannot be split further.',
      });
      return;
    }

    setProcessing(true);
    setProgress(5);
    try {
      const results = await splitPdf(
        file,
        mode,
        { interval, rangesText },
        setProgress
      );
      setParts(results);

      // Save ZIP summary into recent files if multiple parts
      if (results.length > 1) {
        const zipBytes = await createZipFromPdfs(results);
        await recordProcessedOutput({
          id: generateId(),
          name: `${stripPdfExtension(file.name)}_split.zip`,
          bytes: zipBytes,
          mimeType: 'application/zip',
          pageCount: file.pageCount,
          size: zipBytes.byteLength,
          toolId: 'split',
          toolName: 'Split PDF',
          summary: `${results.length} PDF files`,
        });
      }

      notify({
        variant: 'success',
        title: `Split into ${results.length} PDF files`,
        description: 'Download individual files or bundle everything into a ZIP.',
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Split failed',
        description: err instanceof Error ? err.message : 'Check your split settings.',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadZip = async () => {
    if (!file || parts.length === 0) return;
    const zipBytes = await createZipFromPdfs(parts);
    downloadBlob(zipBytes, `${stripPdfExtension(file.name)}_split.zip`, 'application/zip');
  };

  if (!file) {
    return (
      <div className="space-y-6 animate-fade-slide-up">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Split PDF Document</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Separate one PDF into individual pages, equal chunks, or custom page ranges.
          </p>
          <div className="mt-5">
            <Dropzone
              accept=".pdf,application/pdf"
              loading={loadingFile}
              onFilesSelected={handleFilesSelected}
              title="Drop a PDF here to split"
              subtitle="Split locally into multiple PDFs or a convenient ZIP archive."
              buttonLabel="Select PDF"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <LoadedFileHeader
        file={file}
        onChangeFile={() => {
          setParts([]);
          resetFile();
        }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 space-y-5 h-fit">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Split Mode
            </h3>
            <div className="mt-3 space-y-2">
              {(
                [
                  {
                    id: 'all',
                    title: 'Split every page',
                    desc: `Creates ${file.pageCount} single-page PDFs`,
                  },
                  {
                    id: 'interval',
                    title: 'Fixed page interval',
                    desc: 'Split every N pages into equal parts',
                  },
                  {
                    id: 'ranges',
                    title: 'Custom page ranges',
                    desc: 'Specify comma-separated ranges (e.g. 1-3, 4-6)',
                  },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-all ${
                    mode === opt.id
                      ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="splitMode"
                    checked={mode === opt.id}
                    onChange={() => {
                      setMode(opt.id);
                      setParts([]);
                    }}
                    className="mt-1 accent-indigo-600"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {opt.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {mode === 'interval' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Pages per split file
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, file.pageCount - 1)}
                value={interval}
                onChange={(e) => setIntervalVal(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>
          )}

          {mode === 'ranges' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Page ranges (1–{file.pageCount})
              </label>
              <input
                type="text"
                value={rangesText}
                onChange={(e) => setRangesText(e.target.value)}
                placeholder="e.g., 1-2, 3-5, 6"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                Separate each output PDF with a comma. Example: <code className="font-mono">1-3, 4-6</code>
              </p>
            </div>
          )}

          <button
            type="button"
            disabled={processing}
            onClick={handleSplit}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold px-4 py-2.5 shadow-sm shadow-indigo-500/20 transition-colors cursor-pointer"
          >
            <Scissors className="w-4 h-4" />
            Split PDF
          </button>

          {processing && <ProgressBar progress={progress} label="Splitting document..." />}
        </div>

        {/* Preview & Output */}
        <div className="lg:col-span-7 space-y-5">
          {parts.length > 0 ? (
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-[#12151E] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Generated {parts.length} Split Files
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Download individual documents or all together as a ZIP.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 shadow-sm cursor-pointer"
                >
                  <Archive className="w-4 h-4" />
                  Download All (ZIP)
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto pr-1">
                {parts.map((part, idx) => (
                  <div
                    key={`${part.name}-${idx}`}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {part.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {part.pageCount} {part.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                          {formatBytes(part.bytes.byteLength)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewTarget({
                            name: part.name,
                            bytes: part.bytes,
                            pageCount: part.pageCount,
                          })
                        }
                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title="Preview"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadBlob(part.bytes, part.name)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-medium px-2.5 py-1.5 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Save
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Document Pages ({file.pageCount})
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Thumbnail overview
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[520px] overflow-y-auto p-0.5">
                {Array.from({ length: file.pageCount }, (_, i) => (
                  <PageThumbnail key={i} pdfDoc={pdfDoc} pageNumber={i + 1} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
