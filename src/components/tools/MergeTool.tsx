import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  FilePlus2,
  FileText,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react';
import type { LoadedPdfFile, ProcessedOutput } from '../../types/pdf';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { validateAndLoadPdf } from '../../utils/pdfValidation';
import { mergePdfs } from '../../utils/pdfEngine';
import { ensurePdfExtension, formatBytes, generateId } from '../../utils/format';
import { Dropzone } from '../common/Dropzone';
import { ProgressBar } from '../common/ProgressBar';
import { ResultCard } from '../common/ResultCard';
import { ConfirmDialog } from '../common/ConfirmDialog';

export const MergeTool: React.FC = () => {
  const { consumePreloadedPdfs, recordProcessedOutput, setPreviewTarget } = useWorkspace();
  const { notify } = useToast();

  const [files, setFiles] = useState<LoadedPdfFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outputName, setOutputName] = useState('merged-document.pdf');
  const [output, setOutput] = useState<ProcessedOutput | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    const pre = consumePreloadedPdfs();
    if (pre.length > 0) setFiles(pre);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddFiles = async (selected: File[]) => {
    setLoadingFiles(true);
    setOutput(null);
    const loaded: LoadedPdfFile[] = [];
    try {
      for (const f of selected) {
        try {
          const { pdf, warning } = await validateAndLoadPdf(f);
          loaded.push(pdf);
          if (warning) {
            notify({ variant: 'warning', title: pdf.name, description: warning });
          }
        } catch (err) {
          notify({
            variant: 'error',
            title: `Skipped "${f.name}"`,
            description: err instanceof Error ? err.message : 'Invalid PDF.',
          });
        }
      }
      if (loaded.length > 0) {
        setFiles((prev) => [...prev, ...loaded]);
      }
    } finally {
      setLoadingFiles(false);
    }
  };

  const moveItem = (from: number, to: number) => {
    if (from === to || to < 0 || to >= files.length) return;
    setFiles((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setOutput(null);
  };

  const removeItem = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    setOutput(null);
  };

  const totalPages = files.reduce((acc, f) => acc + f.pageCount, 0);
  const totalSize = files.reduce((acc, f) => acc + f.size, 0);

  const handleMerge = async () => {
    if (files.length < 2) {
      notify({
        variant: 'error',
        title: 'Add more PDFs',
        description: 'Select at least 2 PDF files to merge.',
      });
      return;
    }
    setProcessing(true);
    setProgress(5);
    try {
      const res = await mergePdfs(files, setProgress);
      const finalName = ensurePdfExtension(outputName);
      const processed: ProcessedOutput = {
        id: generateId(),
        name: finalName,
        bytes: res.bytes,
        mimeType: 'application/pdf',
        pageCount: res.pageCount,
        size: res.bytes.byteLength,
        toolId: 'merge',
        toolName: 'Merge PDF',
        summary: `Combined ${files.length} PDFs`,
      };
      setOutput(processed);
      await recordProcessedOutput(processed);
      notify({
        variant: 'success',
        title: 'PDFs merged successfully',
        description: `${finalName} (${res.pageCount} pages) is ready.`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Merge failed',
        description: err instanceof Error ? err.message : 'Could not merge PDFs.',
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 sm:p-6 shadow-2xs">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Merge PDF Files</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Upload two or more PDFs, drag to reorder them, and combine them into one document.
        </p>

        <div className="mt-5">
          <Dropzone
            accept=".pdf,application/pdf"
            multiple
            compact={files.length > 0}
            loading={loadingFiles}
            onFilesSelected={handleAddFiles}
            title={
              files.length > 0
                ? 'Drop additional PDFs to append'
                : 'Drop multiple PDF files here'
            }
            subtitle="Supports merging any number of unencrypted PDFs locally."
            buttonLabel="Select PDF files"
          />
        </div>
      </div>

      {files.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 sm:p-6 space-y-5 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Document Queue ({files.length} {files.length === 1 ? 'file' : 'files'})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {totalPages} total pages · {formatBytes(totalSize)} · Drag rows to change merge order
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline self-start sm:self-auto cursor-pointer"
            >
              Clear list
            </button>
          </div>

          <div className="space-y-2">
            {files.map((file, idx) => (
              <div
                key={file.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverIdx(idx);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIdx !== null) moveItem(dragIdx, idx);
                  setDragIdx(null);
                  setOverIdx(null);
                }}
                onDragEnd={() => {
                  setDragIdx(null);
                  setOverIdx(null);
                }}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-all ${
                  overIdx === idx && dragIdx !== idx
                    ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <GripVertical className="w-4 h-4 text-slate-400 cursor-grab shrink-0" />
                  <span className="w-6 h-6 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {file.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {file.pageCount} {file.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                      {formatBytes(file.size)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewTarget({
                        name: file.name,
                        bytes: file.bytes,
                        pageCount: file.pageCount,
                      })
                    }
                    className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                    title="Preview file"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, idx - 1)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-30 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                    title="Move up"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === files.length - 1}
                    onClick={() => moveItem(idx, idx + 1)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-30 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                    title="Move down"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(file.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    title="Remove file"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex-1 max-w-sm">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Output filename
              </label>
              <input
                type="text"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div className="flex items-center gap-2.5">
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium px-3.5 py-2.5 cursor-pointer">
                <Plus className="w-4 h-4" />
                Add more
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) void handleAddFiles(Array.from(e.target.files));
                    e.target.value = '';
                  }}
                />
              </label>

              <button
                type="button"
                disabled={processing || files.length < 2}
                onClick={handleMerge}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 shadow-sm shadow-indigo-500/20 transition-colors cursor-pointer"
              >
                <FilePlus2 className="w-4 h-4" />
                Merge {files.length} PDFs
              </button>
            </div>
          </div>
        </div>
      )}

      {processing && <ProgressBar progress={progress} label="Merging PDF documents..." />}

      {output && (
        <ResultCard
          output={output}
          onReset={() => {
            setOutput(null);
            setFiles([]);
          }}
        />
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Clear all queued PDFs?"
        description="This removes all selected PDFs from the merge queue."
        confirmLabel="Clear queue"
        onConfirm={() => {
          setFiles([]);
          setOutput(null);
          setConfirmClear(false);
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
};
