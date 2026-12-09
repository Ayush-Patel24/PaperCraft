import React, { useEffect, useRef, useState } from 'react';
import { Hash } from 'lucide-react';
import type {
  PageNumberFormat,
  PageNumberPosition,
  ProcessedOutput,
} from '../../types/pdf';
import { useSinglePdfLoader } from '../../hooks/useSinglePdfLoader';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { addPageNumbers } from '../../utils/pdfEngine';
import { renderPageToCanvas } from '../../utils/pdfRenderer';
import { generateId, stripPdfExtension } from '../../utils/format';
import { Dropzone } from '../common/Dropzone';
import { LoadedFileHeader } from '../common/LoadedFileHeader';
import { ProgressBar } from '../common/ProgressBar';
import { ResultCard } from '../common/ResultCard';

const POSITIONS: Array<{ id: PageNumberPosition; label: string }> = [
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-center', label: 'Top Center' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-center', label: 'Bottom Center' },
  { id: 'bottom-right', label: 'Bottom Right' },
];

const FORMATS: Array<{ id: PageNumberFormat; label: string; example: string }> = [
  { id: 'n', label: 'Number only', example: '1' },
  { id: 'n-of-total', label: 'N / Total', example: '1 / 12' },
  { id: 'page-n', label: 'Page N', example: 'Page 1' },
  { id: 'page-n-of-total', label: 'Page N of Total', example: 'Page 1 of 12' },
];

export const PageNumbersTool: React.FC = () => {
  const { file, pdfDoc, loadingFile, handleFilesSelected, resetFile } = useSinglePdfLoader();
  const { recordProcessedOutput } = useWorkspace();
  const { notify } = useToast();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [position, setPosition] = useState<PageNumberPosition>('bottom-center');
  const [format, setFormat] = useState<PageNumberFormat>('page-n-of-total');
  const [startNumber, setStartNumber] = useState(1);
  const [fontSize, setFontSize] = useState(11);
  const [margin, setMargin] = useState(24);
  const [color, setColor] = useState('#334155');
  const [skipFirstPage, setSkipFirstPage] = useState(false);

  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    const pageToRender = skipFirstPage && file && file.pageCount > 1 ? 2 : 1;
    renderPageToCanvas(pdfDoc, pageToRender, canvasRef.current, 0.95).catch(() => {});
  }, [pdfDoc, skipFirstPage, file]);

  const handleApply = async () => {
    if (!file) return;
    setProcessing(true);
    setProgress(10);
    try {
      const res = await addPageNumbers(
        file,
        {
          position,
          format,
          startNumber,
          fontSize,
          margin,
          color,
          skipFirstPage,
        },
        setProgress
      );
      const outName = `${stripPdfExtension(file.name)}_numbered.pdf`;
      const processed: ProcessedOutput = {
        id: generateId(),
        name: outName,
        bytes: res.bytes,
        mimeType: 'application/pdf',
        pageCount: res.pageCount,
        size: res.bytes.byteLength,
        toolId: 'page-numbers',
        toolName: 'Page Numbers',
        summary: `${position.replace('-', ' ')} numbering`,
      };
      setOutput(processed);
      await recordProcessedOutput(processed);
      notify({
        variant: 'success',
        title: 'Page numbers added',
        description: `Saved "${outName}".`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Failed to add page numbers',
        description: err instanceof Error ? err.message : 'Processing error.',
      });
    } finally {
      setProcessing(false);
    }
  };

  if (!file) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 sm:p-6 animate-fade-slide-up">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Add Page Numbers</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Add clean, consistent page numbering to headers or footers with custom starting numbers.
        </p>
        <div className="mt-5">
          <Dropzone
            accept=".pdf,application/pdf"
            loading={loadingFile}
            onFilesSelected={(f) => {
              setOutput(null);
              return handleFilesSelected(f);
            }}
            title="Drop a PDF to number its pages"
            subtitle="Choose position, format, font size, and whether to skip the cover page."
            buttonLabel="Select PDF"
          />
        </div>
      </div>
    );
  }

  const previewLabel = (() => {
    const num = startNumber;
    const total = startNumber + file.pageCount - 1 - (skipFirstPage ? 1 : 0);
    if (format === 'n') return `${num}`;
    if (format === 'n-of-total') return `${num} / ${Math.max(num, total)}`;
    if (format === 'page-n') return `Page ${num}`;
    return `Page ${num} of ${Math.max(num, total)}`;
  })();

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <LoadedFileHeader
        file={file}
        onChangeFile={() => {
          setOutput(null);
          resetFile();
        }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 space-y-4 h-fit">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Position
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {POSITIONS.map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => setPosition(pos.id)}
                  className={`px-2 py-2 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                    position === pos.id
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Format
            </label>
            <div className="grid grid-cols-2 gap-2">
              {FORMATS.map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setFormat(fmt.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    format === fmt.id
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {fmt.label}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {fmt.example}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Start At
              </label>
              <input
                type="number"
                min={1}
                value={startNumber}
                onChange={(e) => setStartNumber(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-1.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Font Size
              </label>
              <input
                type="number"
                min={8}
                max={24}
                value={fontSize}
                onChange={(e) =>
                  setFontSize(Math.min(24, Math.max(8, Number(e.target.value) || 11)))
                }
                className="w-full px-3 py-1.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Margin (pt)
              </label>
              <input
                type="number"
                min={8}
                max={72}
                value={margin}
                onChange={(e) =>
                  setMargin(Math.min(72, Math.max(8, Number(e.target.value) || 24)))
                }
                className="w-full px-3 py-1.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={skipFirstPage}
                onChange={(e) => setSkipFirstPage(e.target.checked)}
                className="rounded accent-indigo-600"
              />
              Skip first page (cover)
            </label>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Color</span>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-7 h-7 rounded border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={handleApply}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold px-4 py-2.5 shadow-sm shadow-indigo-500/20 cursor-pointer"
          >
            <Hash className="w-4 h-4" />
            Add Page Numbers
          </button>

          {processing && <ProgressBar progress={progress} label="Numbering pages..." />}
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Live Layout Preview
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {skipFirstPage && file.pageCount > 1 ? 'Showing Page 2' : 'Showing Page 1'}
            </span>
          </div>

          <div className="flex justify-center bg-slate-100 dark:bg-slate-900/70 rounded-xl p-4 overflow-auto">
            <div className="relative inline-block shadow-md bg-white overflow-hidden">
              <canvas ref={canvasRef} className="block max-w-full h-auto" />

              <div
                className={`pointer-events-none absolute inset-0 flex p-4 ${
                  position.startsWith('top') ? 'items-start' : 'items-end'
                } ${
                  position.endsWith('left')
                    ? 'justify-start'
                    : position.endsWith('right')
                      ? 'justify-end'
                      : 'justify-center'
                }`}
              >
                <span
                  className="font-medium px-1.5 py-0.5 rounded bg-white/75"
                  style={{ color, fontSize: `${fontSize}px` }}
                >
                  {previewLabel}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {output && <ResultCard output={output} onReset={() => setOutput(null)} />}
    </div>
  );
};
