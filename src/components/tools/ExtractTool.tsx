import React, { useState } from 'react';
import { Check, FileOutput } from 'lucide-react';
import type { ProcessedOutput } from '../../types/pdf';
import { useSinglePdfLoader } from '../../hooks/useSinglePdfLoader';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { extractPages } from '../../utils/pdfEngine';
import { generateId, parsePageRange, stripPdfExtension } from '../../utils/format';
import { Dropzone } from '../common/Dropzone';
import { LoadedFileHeader } from '../common/LoadedFileHeader';
import { PageThumbnail } from '../common/PageThumbnail';
import { ProgressBar } from '../common/ProgressBar';
import { ResultCard } from '../common/ResultCard';

export const ExtractTool: React.FC = () => {
  const { file, pdfDoc, loadingFile, handleFilesSelected, resetFile } = useSinglePdfLoader();
  const { recordProcessedOutput } = useWorkspace();
  const { notify } = useToast();

  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [rangeInput, setRangeInput] = useState('');
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  const togglePage = (idx: number) => {
    setOutput(null);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const applyRangeText = () => {
    if (!file) return;
    try {
      const indices = parsePageRange(rangeInput, file.pageCount);
      setSelected(new Set(indices));
      setOutput(null);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Invalid range',
        description: err instanceof Error ? err.message : 'Check your page range.',
      });
    }
  };

  const handleExtract = async () => {
    if (!file) return;
    const indices = Array.from(selected).sort((a, b) => a - b);
    if (indices.length === 0) {
      notify({
        variant: 'error',
        title: 'No pages selected',
        description: 'Click page thumbnails or apply a range to extract.',
      });
      return;
    }

    setProcessing(true);
    setProgress(10);
    try {
      const res = await extractPages(file, indices, setProgress);
      const outName = `${stripPdfExtension(file.name)}_extracted.pdf`;
      const processed: ProcessedOutput = {
        id: generateId(),
        name: outName,
        bytes: res.bytes,
        mimeType: 'application/pdf',
        pageCount: res.pageCount,
        size: res.bytes.byteLength,
        toolId: 'extract',
        toolName: 'Extract Pages',
        summary: `Extracted ${res.pageCount} of ${file.pageCount} pages`,
      };
      setOutput(processed);
      await recordProcessedOutput(processed);
      notify({
        variant: 'success',
        title: 'Pages extracted',
        description: `Created "${outName}" with ${res.pageCount} pages.`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Extraction failed',
        description: err instanceof Error ? err.message : 'Could not extract pages.',
      });
    } finally {
      setProcessing(false);
    }
  };

  if (!file) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 sm:p-6 animate-fade-slide-up">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Extract Selected Pages</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Select individual pages or enter a range to export them into a clean new PDF.
        </p>
        <div className="mt-5">
          <Dropzone
            accept=".pdf,application/pdf"
            loading={loadingFile}
            onFilesSelected={(f) => {
              setSelected(new Set());
              setOutput(null);
              return handleFilesSelected(f);
            }}
            title="Drop a PDF to extract pages from"
            subtitle="Click thumbnails or enter page ranges like 1, 3-6."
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
          setSelected(new Set());
          setOutput(null);
          resetFile();
        }}
      />

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSelected(new Set(Array.from({ length: file.pageCount }, (_, i) => i)))
              }
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() =>
                setSelected(
                  new Set(
                    Array.from({ length: file.pageCount }, (_, i) => i).filter(
                      (i) => (i + 1) % 2 === 1
                    )
                  )
                )
              }
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Odd Pages
            </button>
            <button
              type="button"
              onClick={() =>
                setSelected(
                  new Set(
                    Array.from({ length: file.pageCount }, (_, i) => i).filter(
                      (i) => (i + 1) % 2 === 0
                    )
                  )
                )
              }
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Even Pages
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={rangeInput}
              onChange={(e) => setRangeInput(e.target.value)}
              placeholder={`Range e.g. 1, 3-${Math.min(5, file.pageCount)}`}
              className="px-3 py-1.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={applyRangeText}
              className="px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-900 dark:bg-slate-700 text-white hover:bg-slate-800 cursor-pointer"
            >
              Select Range
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {Array.from({ length: file.pageCount }, (_, i) => {
            const isSelected = selected.has(i);
            return (
              <PageThumbnail
                key={i}
                pdfDoc={pdfDoc}
                pageNumber={i + 1}
                selected={isSelected}
                onClick={() => togglePage(i)}
                badge={
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs transition-all ${
                      isSelected
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-white/90 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-600 text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                }
              />
            );
          })}
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              {selected.size}
            </span>{' '}
            of {file.pageCount} pages selected for extraction
          </p>

          <button
            type="button"
            disabled={processing || selected.size === 0}
            onClick={handleExtract}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 shadow-sm shadow-indigo-500/20 cursor-pointer"
          >
            <FileOutput className="w-4 h-4" />
            Extract {selected.size > 0 ? `${selected.size} Pages` : 'Pages'}
          </button>
        </div>
      </div>

      {processing && <ProgressBar progress={progress} label="Extracting selected pages..." />}

      {output && <ResultCard output={output} onReset={() => setOutput(null)} />}
    </div>
  );
};
