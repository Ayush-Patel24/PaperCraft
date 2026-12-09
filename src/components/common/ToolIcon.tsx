import React from 'react';
import {
  ArrowUpDown,
  Eye,
  FileImage,
  FileMinus,
  FileOutput,
  FilePlus2,
  Hash,
  LayoutDashboard,
  Minimize2,
  RotateCw,
  Scissors,
  Stamp,
  Type,
} from 'lucide-react';
import type { ToolId } from '../../types/pdf';

interface ToolIconProps {
  toolId: ToolId;
  className?: string;
}

export const ToolIcon: React.FC<ToolIconProps> = ({ toolId, className = 'w-5 h-5' }) => {
  switch (toolId) {
    case 'dashboard':
      return <LayoutDashboard className={className} />;
    case 'merge':
      return <FilePlus2 className={className} />;
    case 'split':
      return <Scissors className={className} />;
    case 'extract':
      return <FileOutput className={className} />;
    case 'delete':
      return <FileMinus className={className} />;
    case 'reorder':
      return <ArrowUpDown className={className} />;
    case 'rotate':
      return <RotateCw className={className} />;
    case 'watermark':
      return <Stamp className={className} />;
    case 'page-numbers':
      return <Hash className={className} />;
    case 'add-text':
      return <Type className={className} />;
    case 'compress':
      return <Minimize2 className={className} />;
    case 'images-to-pdf':
      return <FileImage className={className} />;
    case 'preview':
      return <Eye className={className} />;
  }
};

export function getToolAccentClasses(accentColor: string): {
  bg: string;
  text: string;
  border: string;
} {
  switch (accentColor) {
    case 'blue':
      return {
        bg: 'bg-blue-50 dark:bg-blue-950/50',
        text: 'text-blue-600 dark:text-blue-400',
        border: 'border-blue-200/70 dark:border-blue-800/50',
      };
    case 'violet':
      return {
        bg: 'bg-violet-50 dark:bg-violet-950/50',
        text: 'text-violet-600 dark:text-violet-400',
        border: 'border-violet-200/70 dark:border-violet-800/50',
      };
    case 'rose':
      return {
        bg: 'bg-rose-50 dark:bg-rose-950/50',
        text: 'text-rose-600 dark:text-rose-400',
        border: 'border-rose-200/70 dark:border-rose-800/50',
      };
    case 'sky':
      return {
        bg: 'bg-sky-50 dark:bg-sky-950/50',
        text: 'text-sky-600 dark:text-sky-400',
        border: 'border-sky-200/70 dark:border-sky-800/50',
      };
    case 'cyan':
      return {
        bg: 'bg-cyan-50 dark:bg-cyan-950/50',
        text: 'text-cyan-600 dark:text-cyan-400',
        border: 'border-cyan-200/70 dark:border-cyan-800/50',
      };
    case 'emerald':
      return {
        bg: 'bg-emerald-50 dark:bg-emerald-950/50',
        text: 'text-emerald-600 dark:text-emerald-400',
        border: 'border-emerald-200/70 dark:border-emerald-800/50',
      };
    case 'amber':
      return {
        bg: 'bg-amber-50 dark:bg-amber-950/50',
        text: 'text-amber-600 dark:text-amber-400',
        border: 'border-amber-200/70 dark:border-amber-800/50',
      };
    case 'teal':
      return {
        bg: 'bg-teal-50 dark:bg-teal-950/50',
        text: 'text-teal-600 dark:text-teal-400',
        border: 'border-teal-200/70 dark:border-teal-800/50',
      };
    case 'purple':
      return {
        bg: 'bg-purple-50 dark:bg-purple-950/50',
        text: 'text-purple-600 dark:text-purple-400',
        border: 'border-purple-200/70 dark:border-purple-800/50',
      };
    case 'slate':
      return {
        bg: 'bg-slate-100 dark:bg-slate-800/70',
        text: 'text-slate-700 dark:text-slate-300',
        border: 'border-slate-200 dark:border-slate-700',
      };
    case 'indigo':
    default:
      return {
        bg: 'bg-indigo-50 dark:bg-indigo-950/50',
        text: 'text-indigo-600 dark:text-indigo-400',
        border: 'border-indigo-200/70 dark:border-indigo-800/50',
      };
  }
}
