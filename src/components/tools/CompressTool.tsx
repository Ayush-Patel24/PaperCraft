import React, { useState } from 'react';
import { Info, Minimize2 } from 'lucide-react';
import type { CompressionPreset, ProcessedOutput } from '../../types/pdf';
import { useSinglePdfLoader } from '../../hooks/useSinglePdfLoader';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { compressPdfLossless } from '../../utils/pdfEngine';
import { compressPdfRasterized } from '../../utils/pdfRenderer';
import { formatBytes, generateId, stripPdfExtension } from '../../utils/format';
import { Dropzone } from '../common/Dropzone';
import { LoadedFileHeader } from '../common/LoadedFileHeader';
import { ProgressBar } from '../common/ProgressBar';
import { ResultCard } from '../common/ResultCard';

const PRESETS: Array<{
  id: CompressionPreset;
  title: string;
  badge: string;
  desc: string;
}> = [
  {
    id: 'lossless',
    title: 'Lossless Optimization',
    badge: 'Keeps vector text',
    desc: 'Rebuilds object streams and strips unused metadata without degrading text or image clarity.',
  },
  {
    id: 'high',
    title: 'High Quality Raster',
    badge: 'Light reduction',
    desc: 'Re-encodes pages at crisp resolution (1.5× scale, 78% JPEG). Ideal for image-heavy docs.',
  },
  {
    id: 'medium',
    title: 'Balanced Compression',
    badge: 'Recommended',
    desc: 'Strong file size reduction with readable text and graphics (1.15× scale, 58% JPEG).',
  },
  {
    id: 'low',
    title: 'Maximum Compression',
    badge: 'Smallest file',
    desc: 'Compact output for quick email attachments and previews (0.85× scale, 38% JPEG).',
  },
];

export const CompressTool: React.FC = () => {
  const { file, loadingFile, handleFilesSelected, resetFile } = useSinglePdfLoader();
  const { recordProcessedOutput } = useWorkspace();
  const { notify } = useToast();

  const [preset, setPreset] = useState<CompressionPreset>('medium');
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  const handleCompress = async () => {
    if (!file) return;
    setProcessing(true);
    setProgress(8);
    try {
      const res =
        preset === 'lossless'
          ? await compressPdfLossless(file, setProgress)
          : await compressPdfRasterized(file, preset, setProgress);

      const outName = `${stripPdfExtension(file.name)}_compressed.pdf`;
      const savedBytes = file.size - res.bytes.byteLength;
      const pct = Math.round((savedBytes / file.size) * 100);

      const processed: ProcessedOutput = {
        id: generateId(),
        name: outName,
        bytes: res.bytes,
        mimeType: 'application/pdf',
        pageCount: res.pageCount,
        size: res.bytes.byteLength,
        originalSize: file.size,
        toolId: 'compress',
        toolName: 'Compress PDF',
        summary:
          pct > 0
            ? `Reduced by ${pct}%`
            : 'Already well-optimized (try Balanced or Maximum mode for smaller size)',
      };
      setOutput(processed);
      await recordProcessedOutput(processed);

      if (pct > 0) {
        notify({
          variant: 'success',
          title: `Compressed by ${pct}%`,
          description: `${formatBytes(file.size)} → ${formatBytes(res.bytes.byteLength)}`,
        });
      } else {
        notify({
          variant: 'info',
          title: 'Optimization complete',
          description:
            preset === 'lossless'
              ? 'This PDF was already structurally compact. Try Balanced compression to shrink embedded images.'
              : 'File saved. Original PDF was already tightly compressed.',
        });
      }
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Compression failed',
        description: err instanceof Error ? err.message : 'Could not compress PDF.',
      });
    } finally {
      setProcessing(false);
    }
  };

  if (!file) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 sm:p-6 animate-fade-slide-up">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Compress PDF</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Shrink PDF file size locally using lossless stream optimization or smart raster compression.
        </p>
        <div className="mt-5">
          <Dropzone
            accept=".pdf,application/pdf"
            loading={loadingFile}
            onFilesSelected={(f) => {
              setOutput(null);
              return handleFilesSelected(f);
            }}
            title="Drop a PDF to compress"
            subtitle="Compare original vs. compressed size before downloading."
            buttonLabel="Select PDF"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <LoadedFileHeader
        file={file}
        onChangeFile={() => {
          setOutput(null);
          resetFile();
        }}
      />

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Choose Compression Level
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Original file size: <span className="font-semibold">{formatBytes(file.size)}</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {PRESETS.map((item) => (
            <label
              key={item.id}
              className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-all ${
                preset === item.id
                  ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <input
                type="radio"
                name="compressionPreset"
                checked={preset === item.id}
                onChange={() => {
                  setPreset(item.id);
                  setOutput(null);
                }}
                className="mt-1 accent-indigo-600"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </span>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {item.badge}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            </label>
          ))}
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3.5 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
          <Info className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
          <span>
            <strong>Tip:</strong> Use <em>Lossless Optimization</em> to keep selectable vector text.
            For scanned PDFs or documents with large embedded photos, <em>Balanced</em> or{' '}
            <em>Maximum Compression</em> achieves much greater size savings.
          </span>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={processing}
            onClick={handleCompress}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 shadow-sm shadow-indigo-500/20 cursor-pointer"
          >
            <Minimize2 className="w-4 h-4" />
            Compress PDF
          </button>
        </div>
      </div>

      {processing && <ProgressBar progress={progress} label="Compressing PDF pages..." />}

      {output && <ResultCard output={output} onReset={() => setOutput(null)} />}
    </div>
  );
};
