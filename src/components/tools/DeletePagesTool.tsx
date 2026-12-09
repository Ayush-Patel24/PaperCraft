import React, { useState } from 'react';
import { FileMinus, Trash2 } from 'lucide-react';
import type { ProcessedOutput } from '../../types/pdf';
import { useSinglePdfLoader } from '../../hooks/useSinglePdfLoader';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { deletePages } from '../../utils/pdfEngine';
import { generateId, stripPdfExtension } from '../../utils/format';
import { Dropzone } from '../common/Dropzone';
import { LoadedFileHeader } from '../common/LoadedFileHeader';
import { PageThumbnail } from '../common/PageThumbnail';
import { ProgressBar } from '../common/ProgressBar';
import { ResultCard } from '../common/ResultCard';
import { ConfirmDialog } from '../common/ConfirmDialog';

export const DeletePagesTool: React.FC = () => {
  const { file, pdfDoc, loadingFile, handleFilesSelected, resetFile } = useSinglePdfLoader();
  const { recordProcessedOutput } = useWorkspace();
  const { notify } = useToast();

  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  const toggleMark = (idx: number) => {
    setOutput(null);
    setMarked((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const executeDelete = async () => {
    if (!file) return;
    setConfirmOpen(false);
    setProcessing(true);
    setProgress(10);
    try {
      const indices = Array.from(marked).sort((a, b) => a - b);
      const res = await deletePages(file, indices, setProgress);
      const outName = `${stripPdfExtension(file.name)}_trimmed.pdf`;
      const processed: ProcessedOutput = {
        id: generateId(),
        name: outName,
        bytes: res.bytes,
        mimeType: 'application/pdf',
        pageCount: res.pageCount,
        size: res.bytes.byteLength,
        toolId: 'delete',
        toolName: 'Delete Pages',
        summary: `Removed ${indices.length} ${indices.length === 1 ? 'page' : 'pages'}`,
      };
      setOutput(processed);
      await recordProcessedOutput(processed);
      notify({
        variant: 'success',
        title: 'Pages removed',
        description: `Saved "${outName}" with ${res.pageCount} remaining pages.`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Could not delete pages.',
      });
    } finally {
      setProcessing(false);
    }
  };

  if (!file) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 sm:p-6 animate-fade-slide-up">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Delete PDF Pages</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Click any unwanted pages to mark them for removal, then export a clean document.
        </p>
        <div className="mt-5">
          <Dropzone
            accept=".pdf,application/pdf"
            loading={loadingFile}
            onFilesSelected={(f) => {
              setMarked(new Set());
              setOutput(null);
              return handleFilesSelected(f);
            }}
            title="Drop a PDF to delete pages from"
            subtitle="Original file stays untouched; a new PDF is created."
            buttonLabel="Select PDF"
          />
        </div>
      </div>
    );
  }

  const remainingCount = file.pageCount - marked.size;

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <LoadedFileHeader
        file={file}
        onChangeFile={() => {
          setMarked(new Set());
          setOutput(null);
          resetFile();
        }}
      />

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Click pages to mark them for deletion (highlighted in red).
          </p>
          {marked.size > 0 && (
            <button
              type="button"
              onClick={() => setMarked(new Set())}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Unmark all ({marked.size})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {Array.from({ length: file.pageCount }, (_, i) => {
            const isMarked = marked.has(i);
            return (
              <PageThumbnail
                key={i}
                pdfDoc={pdfDoc}
                pageNumber={i + 1}
                selected={isMarked}
                selectionColor="rose"
                onClick={() => toggleMark(i)}
                badge={
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                      isMarked
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'bg-white/90 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-600 text-slate-400 opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </span>
                }
                footer={
                  isMarked ? (
                    <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                      Delete
                    </span>
                  ) : null
                }
              />
            );
          })}
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-rose-600 dark:text-rose-400">{marked.size}</span>{' '}
            marked for deletion ·{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {remainingCount}
            </span>{' '}
            {remainingCount === 1 ? 'page' : 'pages'} will remain
          </div>

          <button
            type="button"
            disabled={processing || marked.size === 0 || remainingCount <= 0}
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 shadow-sm cursor-pointer"
          >
            <FileMinus className="w-4 h-4" />
            Delete Selected Pages
          </button>
        </div>
      </div>

      {processing && <ProgressBar progress={progress} label="Removing selected pages..." />}

      {output && <ResultCard output={output} onReset={() => setOutput(null)} />}

      <ConfirmDialog
        open={confirmOpen}
        title={`Delete ${marked.size} ${marked.size === 1 ? 'page' : 'pages'}?`}
        description={`A new PDF with ${remainingCount} remaining ${
          remainingCount === 1 ? 'page' : 'pages'
        } will be generated. Your original file on disk is never modified.`}
        confirmLabel="Delete pages"
        onConfirm={executeDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};
