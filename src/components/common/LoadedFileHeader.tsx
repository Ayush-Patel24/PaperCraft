import React from 'react';
import { Eye, FileText, RefreshCw } from 'lucide-react';
import type { LoadedPdfFile } from '../../types/pdf';
import { formatBytes } from '../../utils/format';
import { useWorkspace } from '../../context/WorkspaceContext';

interface LoadedFileHeaderProps {
  file: LoadedPdfFile;
  onChangeFile: () => void;
  actions?: React.ReactNode;
}

export const LoadedFileHeader: React.FC<LoadedFileHeaderProps> = ({
  file,
  onChangeFile,
  actions,
}) => {
  const { setPreviewTarget } = useWorkspace();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-4 shadow-xs">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-100 dark:border-indigo-900/60">
          <FileText className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            {file.name}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {file.pageCount} {file.pageCount === 1 ? 'page' : 'pages'} ·{' '}
            {formatBytes(file.size)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {actions}
        <button
          type="button"
          onClick={() =>
            setPreviewTarget({
              name: file.name,
              bytes: file.bytes,
              pageCount: file.pageCount,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium px-3 py-2 transition-colors cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          Preview
        </button>
        <button
          type="button"
          onClick={onChangeFile}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium px-3 py-2 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Change file
        </button>
      </div>
    </div>
  );
};
