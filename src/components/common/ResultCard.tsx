import React from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { LoadedPdfFile, ProcessedOutput } from '../../types/pdf';
import { downloadBlob, formatBytes, generateId } from '../../utils/format';
import { useWorkspace } from '../../context/WorkspaceContext';

interface ResultCardProps {
  output: ProcessedOutput;
  onReset?: () => void;
}

export const ResultCard: React.FC<ResultCardProps> = ({ output, onReset }) => {
  const { setPreviewTarget, openToolWithPdf } = useWorkspace();

  const savingsPct =
    output.originalSize && output.originalSize > 0
      ? Math.round(((output.originalSize - output.size) / output.originalSize) * 100)
      : null;

  const isPdf = output.mimeType === 'application/pdf';

  const makeLoadedPdf = (): LoadedPdfFile => ({
    id: generateId(),
    name: output.name,
    size: output.size,
    pageCount: output.pageCount,
    bytes: output.bytes,
    createdAt: Date.now(),
  });

  return (
    <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-gradient-to-br from-emerald-50/80 via-white to-white dark:from-emerald-950/30 dark:via-[#12151E] dark:to-[#12151E] p-5 sm:p-6 shadow-sm animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Ready to download
              </span>
              {savingsPct !== null && savingsPct > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 text-white text-[11px] font-semibold px-2 py-0.5">
                  <Sparkles className="w-3 h-3" />
                  {savingsPct}% smaller
                </span>
              )}
            </div>
            <h3 className="mt-0.5 text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {output.name}
            </h3>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {output.pageCount} {output.pageCount === 1 ? 'page' : 'pages'} ·{' '}
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {formatBytes(output.size)}
              </span>
              {output.originalSize ? ` (was ${formatBytes(output.originalSize)})` : ''}
              {output.summary ? ` · ${output.summary}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isPdf && (
            <button
              type="button"
              onClick={() =>
                setPreviewTarget({
                  name: output.name,
                  bytes: output.bytes,
                  pageCount: output.pageCount,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium px-3.5 py-2.5 transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              Preview
            </button>
          )}
          <button
            type="button"
            onClick={() => downloadBlob(output.bytes, output.name, output.mimeType)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2.5 shadow-sm shadow-indigo-500/20 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download {isPdf ? 'PDF' : 'File'}
          </button>
        </div>
      </div>

      {isPdf && (
        <div className="mt-4 pt-4 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">
              Continue editing:
            </span>
            {(
              [
                ['compress', 'Compress'],
                ['watermark', 'Watermark'],
                ['page-numbers', 'Page Numbers'],
                ['protect-split', null],
              ] as const
            ).map(([id, label]) =>
              label ? (
                <button
                  key={id}
                  type="button"
                  onClick={() => openToolWithPdf(id, makeLoadedPdf())}
                  className="text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                >
                  {label}
                </button>
              ) : null
            )}
          </div>

          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Process another file
            </button>
          )}
        </div>
      )}
    </div>
  );
};
