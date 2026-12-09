import React, { useRef, useState } from 'react';
import { FileUp, Loader2, ShieldCheck } from 'lucide-react';

interface DropzoneProps {
  accept: string;
  multiple?: boolean;
  onFilesSelected: (files: File[]) => void | Promise<void>;
  title: string;
  subtitle: string;
  buttonLabel?: string;
  compact?: boolean;
  loading?: boolean;
}

export const Dropzone: React.FC<DropzoneProps> = ({
  accept,
  multiple = false,
  onFilesSelected,
  title,
  subtitle,
  buttonLabel = 'Choose files',
  compact = false,
  loading = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    await onFilesSelected(multiple ? files : [files[0]]);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => !loading && inputRef.current?.click()}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !loading) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!loading) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        if (!loading) void handleFiles(e.dataTransfer.files);
      }}
      className={`group relative rounded-2xl border-2 border-dashed transition-all duration-200 cursor-pointer select-none ${
        compact ? 'p-5' : 'p-8 sm:p-10'
      } ${
        isDragging
          ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30 scale-[1.005] shadow-sm'
          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] hover:border-indigo-400/80 dark:hover:border-indigo-500/60 hover:bg-slate-50/60 dark:hover:bg-slate-900/40'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
      />

      <div className={`flex flex-col items-center text-center ${compact ? 'gap-2.5' : 'gap-4'}`}>
        <div
          className={`flex items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${
            compact ? 'w-11 h-11' : 'w-14 h-14'
          } ${
            isDragging
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25'
              : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/60'
          }`}
        >
          {loading ? (
            <Loader2 className={compact ? 'w-5 h-5 animate-spin' : 'w-6 h-6 animate-spin'} />
          ) : (
            <FileUp className={compact ? 'w-5 h-5' : 'w-6 h-6'} />
          )}
        </div>

        <div className="space-y-1 max-w-md">
          <p className={`font-semibold text-slate-900 dark:text-slate-100 ${compact ? 'text-sm' : 'text-base'}`}>
            {loading ? 'Validating document...' : title}
          </p>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>

        {!compact && (
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <span className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 shadow-sm shadow-indigo-500/20 transition-colors">
              {buttonLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              Processed 100% locally on your device
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
