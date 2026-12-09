import React, { useState } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import type { ProcessedOutput } from '../../types/pdf';
import { useSinglePdfLoader } from '../../hooks/useSinglePdfLoader';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { rotatePages } from '../../utils/pdfEngine';
import { generateId, stripPdfExtension } from '../../utils/format';
import { Dropzone } from '../common/Dropzone';
import { LoadedFileHeader } from '../common/LoadedFileHeader';
import { PageThumbnail } from '../common/PageThumbnail';
import { ProgressBar } from '../common/ProgressBar';
import { ResultCard } from '../common/ResultCard';

export const RotateTool: React.FC = () => {
  const { file, pdfDoc, loadingFile, handleFilesSelected, resetFile } = useSinglePdfLoader();
  const { recordProcessedOutput } = useWorkspace();
  const { notify } = useToast();

  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  const rotateOne = (idx: number, delta: number) => {
    setOutput(null);
    setRotations((prev) => ({
      ...prev,
      [idx]: (((prev[idx] ?? 0) + delta) % 360 + 360) % 360,
    }));
  };

  const rotateAll = (delta: number) => {
    if (!file) return;
    setOutput(null);
    setRotations((prev) => {
      const next: Record<number, number> = {};
      for (let i = 0; i < file.pageCount; i++) {
        next[i] = (((prev[i] ?? 0) + delta) % 360 + 360) % 360;
      }
      return next;
    });
  };

  const modifiedCount = Object.values(rotations).filter((deg) => deg !== 0).length;

  const handleSave = async () => {
    if (!file) return;
    if (modifiedCount === 0) {
      notify({
        variant: 'info',
        title: 'No rotations applied',
        description: 'Rotate at least one page before saving.',
      });
      return;
    }

    setProcessing(true);
    setProgress(15);
    try {
      const res = await rotatePages(file, rotations, setProgress);
      const outName = `${stripPdfExtension(file.name)}_rotated.pdf`;
      const processed: ProcessedOutput = {
        id: generateId(),
        name: outName,
        bytes: res.bytes,
        mimeType: 'application/pdf',
        pageCount: res.pageCount,
        size: res.bytes.byteLength,
        toolId: 'rotate',
        toolName: 'Rotate Pages',
        summary: `Rotated ${modifiedCount} ${modifiedCount === 1 ? 'page' : 'pages'}`,
      };
      setOutput(processed);
      await recordProcessedOutput(processed);
      notify({
        variant: 'success',
        title: 'Pages rotated',
        description: `Saved "${outName}".`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Rotation failed',
        description: err instanceof Error ? err.message : 'Could not rotate pages.',
      });
    } finally {
      setProcessing(false);
    }
  };

  if (!file) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 sm:p-6 animate-fade-slide-up">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Rotate PDF Pages</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Rotate individual pages or the entire document 90° clockwise, counter-clockwise, or 180°.
        </p>
        <div className="mt-5">
          <Dropzone
            accept=".pdf,application/pdf"
            loading={loadingFile}
            onFilesSelected={(f) => {
              setRotations({});
              setOutput(null);
              return handleFilesSelected(f);
            }}
            title="Drop a PDF to rotate pages"
            subtitle="Preview exact page orientations before saving."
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
          setRotations({});
          setOutput(null);
          resetFile();
        }}
      />

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => rotateAll(-90)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Rotate All Left
            </button>
            <button
              type="button"
              onClick={() => rotateAll(90)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              Rotate All Right
            </button>
            {modifiedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setRotations({});
                  setOutput(null);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Reset all
              </button>
            )}
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400">
            {modifiedCount} {modifiedCount === 1 ? 'page' : 'pages'} modified
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {Array.from({ length: file.pageCount }, (_, i) => {
            const deg = rotations[i] ?? 0;
            return (
              <PageThumbnail
                key={i}
                pdfDoc={pdfDoc}
                pageNumber={i + 1}
                rotationDelta={deg}
                selected={deg !== 0}
                badge={
                  deg !== 0 ? (
                    <span className="px-1.5 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-mono font-semibold shadow-xs">
                      {deg}°
                    </span>
                  ) : null
                }
                footer={
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => rotateOne(i, -90)}
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                      title="Rotate 90° left"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => rotateOne(i, 90)}
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                      title="Rotate 90° right"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                }
              />
            );
          })}
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            disabled={processing || modifiedCount === 0}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 shadow-sm shadow-indigo-500/20 cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
            Apply Rotations
          </button>
        </div>
      </div>

      {processing && <ProgressBar progress={progress} label="Applying page rotations..." />}

      {output && <ResultCard output={output} onReset={() => setOutput(null)} />}
    </div>
  );
};
