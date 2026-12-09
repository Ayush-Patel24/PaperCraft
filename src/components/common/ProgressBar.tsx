import React from 'react';
import { Loader2 } from 'lucide-react';

interface ProgressBarProps {
  progress: number;
  label?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ progress, label = 'Processing locally...' }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <div className="rounded-xl border border-indigo-200/70 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/30 p-4 space-y-2.5">
      <div className="flex items-center justify-between text-xs font-medium">
        <span className="inline-flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          {label}
        </span>
        <span className="font-mono text-indigo-600 dark:text-indigo-400">{clamped}%</span>
      </div>
      <div className="h-2 w-full rounded-full bg-indigo-100 dark:bg-indigo-950 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-blue-500 transition-all duration-200"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};
