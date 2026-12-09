import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpDown, RotateCcw } from 'lucide-react';
import type { ProcessedOutput } from '../../types/pdf';
import { useSinglePdfLoader } from '../../hooks/useSinglePdfLoader';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { reorderPages } from '../../utils/pdfEngine';
import { generateId, stripPdfExtension } from '../../utils/format';
import { Dropzone } from '../common/Dropzone';
import { LoadedFileHeader } from '../common/LoadedFileHeader';
import { PageThumbnail } from '../common/PageThumbnail';
import { ProgressBar } from '../common/ProgressBar';
import { ResultCard } from '../common/ResultCard';

export const ReorderTool: React.FC = () => {
  const { file, pdfDoc, loadingFile, handleFilesSelected, resetFile } = useSinglePdfLoader();
  const { recordProcessedOutput } = useWorkspace();
  const { notify } = useToast();

  // Array of 0-based original page indices in current display order
  const [order, setOrder] = useState<number[]>([]);
  const [dragPos, setDragPos] = useState<number | null>(null);
  const [overPos, setOverPos] = useState<number | null>(null);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  useEffect(() => {
    if (file) {
      setOrder(Array.from({ length: file.pageCount }, (_, i) => i));
      setOutput(null);
    } else {
      setOrder([]);
    }
  }, [file]);

  const movePage = (fromPos: number, toPos: number) => {
    if (fromPos === toPos || toPos < 0 || toPos >= order.length) return;
    setOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromPos, 1);
      next.splice(toPos, 0, moved);
      return next;
    });
    setOutput(null);
  };

  const handleSave = async () => {
    if (!file || order.length === 0) return;
    setProcessing(true);
    setProgress(15);
    try {
      const res = await reorderPages(file, order, setProgress);
      const outName = `${stripPdfExtension(file.name)}_reordered.pdf`;
      const processed: ProcessedOutput = {
        id: generateId(),
        name: outName,
        bytes: res.bytes,
        mimeType: 'application/pdf',
        pageCount: res.pageCount,
        size: res.bytes.byteLength,
        toolId: 'reorder',
        toolName: 'Reorder Pages',
        summary: 'Custom page sequence applied',
      };
      setOutput(processed);
      await recordProcessedOutput(processed);
      notify({
        variant: 'success',
        title: 'Pages reordered',
        description: `Saved "${outName}".`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Reorder failed',
        description: err instanceof Error ? err.message : 'Could not reorder pages.',
      });
    } finally {
      setProcessing(false);
    }
  };

  if (!file) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 sm:p-6 animate-fade-slide-up">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Reorder PDF Pages</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Drag and drop page thumbnails (or use quick move buttons) to rearrange your document.
        </p>
        <div className="mt-5">
          <Dropzone
            accept=".pdf,application/pdf"
            loading={loadingFile}
            onFilesSelected={handleFilesSelected}
            title="Drop a PDF to reorder its pages"
            subtitle="Visually drag thumbnails into any order."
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

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Drag and drop any thumbnail to reposition it, or use the arrow controls.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setOrder((prev) => [...prev].reverse());
                setOutput(null);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Reverse Order
            </button>
            <button
              type="button"
              onClick={() => {
                setOrder(Array.from({ length: file.pageCount }, (_, i) => i));
                setOutput(null);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {order.map((origIdx, pos) => (
            <PageThumbnail
              key={`orig-${origIdx}`}
              pdfDoc={pdfDoc}
              pageNumber={origIdx + 1}
              draggable
              isDragTarget={overPos === pos && dragPos !== pos}
              onDragStart={() => setDragPos(pos)}
              onDragOver={(e) => {
                e.preventDefault();
                setOverPos(pos);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragPos !== null) movePage(dragPos, pos);
                setDragPos(null);
                setOverPos(null);
              }}
              onDragEnd={() => {
                setDragPos(null);
                setOverPos(null);
              }}
              badge={
                <span className="px-1.5 py-0.5 rounded-md bg-slate-900/80 dark:bg-slate-100/90 text-white dark:text-slate-900 text-[10px] font-mono font-semibold">
                  #{pos + 1}
                </span>
              }
              footer={
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={pos === 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      movePage(pos, pos - 1);
                    }}
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                    title="Move earlier"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={pos === order.length - 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      movePage(pos, pos + 1);
                    }}
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                    title="Move later"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              }
            />
          ))}
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            disabled={processing}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 shadow-sm shadow-indigo-500/20 cursor-pointer"
          >
            <ArrowUpDown className="w-4 h-4" />
            Save Reordered PDF
          </button>
        </div>
      </div>

      {processing && <ProgressBar progress={progress} label="Rebuilding page sequence..." />}

      {output && <ResultCard output={output} onReset={() => setOutput(null)} />}
    </div>
  );
};
