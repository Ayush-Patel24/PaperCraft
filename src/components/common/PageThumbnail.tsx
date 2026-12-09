import React, { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { renderPageToDataUrl } from '../../utils/pdfRenderer';

interface PageThumbnailProps {
  pdfDoc: PDFDocumentProxy | null;
  pageNumber: number; // 1-based
  rotationDelta?: number;
  selected?: boolean;
  selectionColor?: 'indigo' | 'rose';
  badge?: React.ReactNode;
  footer?: React.ReactNode;
  onClick?: () => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  isDragTarget?: boolean;
  className?: string;
}

export const PageThumbnail: React.FC<PageThumbnailProps> = ({
  pdfDoc,
  pageNumber,
  rotationDelta = 0,
  selected = false,
  selectionColor = 'indigo',
  badge,
  footer,
  onClick,
  draggable = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  isDragTarget = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '220px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!visible || !pdfDoc) return;

    setError(false);
    renderPageToDataUrl(pdfDoc, pageNumber, 240)
      .then((res) => {
        if (!cancelled) setThumbUrl(res.dataUrl);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, pdfDoc, pageNumber]);

  const borderClass = isDragTarget
    ? 'border-indigo-500 ring-2 ring-indigo-500/30 scale-[1.02]'
    : selected
      ? selectionColor === 'rose'
        ? 'border-rose-500 ring-2 ring-rose-500/25 bg-rose-50/40 dark:bg-rose-950/20'
        : 'border-indigo-500 ring-2 ring-indigo-500/25 bg-indigo-50/40 dark:bg-indigo-950/20'
      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141824] hover:border-slate-300 dark:hover:border-slate-700';

  return (
    <div
      ref={containerRef}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      onClick={onClick}
      className={`group relative rounded-xl border p-2.5 transition-all duration-150 ${
        onClick ? 'cursor-pointer' : ''
      } ${draggable ? 'cursor-grab active:cursor-grabbing' : ''} ${borderClass} ${className}`}
    >
      {badge && <div className="absolute top-2 right-2 z-10">{badge}</div>}

      <div className="relative aspect-[3/4] w-full rounded-lg bg-slate-100 dark:bg-slate-900/80 overflow-hidden flex items-center justify-center border border-slate-200/70 dark:border-slate-800/80">
        {thumbUrl ? (
          <img
            src={thumbUrl}
            alt={`Page ${pageNumber}`}
            draggable={false}
            style={{
              transform: rotationDelta ? `rotate(${rotationDelta}deg)` : undefined,
            }}
            className="max-w-full max-h-full object-contain transition-transform duration-200 select-none"
          />
        ) : error ? (
          <span className="text-xs text-slate-400">Preview unavailable</span>
        ) : (
          <div className="w-full h-full animate-pulse bg-gradient-to-br from-slate-100 to-slate-200/70 dark:from-slate-800/60 dark:to-slate-900" />
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-slate-700 dark:text-slate-300">
          Page {pageNumber}
        </span>
        {footer}
      </div>
    </div>
  );
};
