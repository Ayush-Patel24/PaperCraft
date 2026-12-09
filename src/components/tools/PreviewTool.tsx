import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  Loader2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useSinglePdfLoader } from '../../hooks/useSinglePdfLoader';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getPdfMetadata, renderPageToCanvas, type PdfMetadataInfo } from '../../utils/pdfRenderer';
import { downloadBlob, formatBytes } from '../../utils/format';
import { PDF_TOOLS } from '../../data/tools';
import { Dropzone } from '../common/Dropzone';
import { LoadedFileHeader } from '../common/LoadedFileHeader';
import { PageThumbnail } from '../common/PageThumbnail';
import { ToolIcon } from '../common/ToolIcon';

export const PreviewTool: React.FC = () => {
  const { file, pdfDoc, loadingFile, handleFilesSelected, resetFile } = useSinglePdfLoader();
  const { openToolWithPdf } = useWorkspace();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pageNum, setPageNum] = useState(1);
  const [zoom, setZoom] = useState(1.15);
  const [rendering, setRendering] = useState(false);
  const [metadata, setMetadata] = useState<PdfMetadataInfo | null>(null);

  useEffect(() => {
    if (!file) {
      setMetadata(null);
      return;
    }
    setPageNum(1);
    getPdfMetadata(file.bytes).then(setMetadata);
  }, [file]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    setRendering(true);
    renderPageToCanvas(pdfDoc, pageNum, canvasRef.current, zoom)
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRendering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum, zoom]);

  if (!file) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 sm:p-6 animate-fade-slide-up">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          PDF Reader &amp; Inspector
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Inspect pages, zoom, check document dimensions &amp; metadata, and launch directly into
          editing tools.
        </p>
        <div className="mt-5">
          <Dropzone
            accept=".pdf,application/pdf"
            loading={loadingFile}
            onFilesSelected={handleFilesSelected}
            title="Drop a PDF to read and inspect"
            subtitle="Fast client-side rendering with page thumbnails and metadata."
            buttonLabel="Open PDF"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-slide-up">
      <LoadedFileHeader
        file={file}
        onChangeFile={resetFile}
        actions={
          <button
            type="button"
            onClick={() => downloadBlob(file.bytes, file.name)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-3.5 py-2 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </button>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Thumbnail Rail */}
        <div className="xl:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-3.5 space-y-3 h-fit xl:max-h-[720px] xl:overflow-y-auto">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 px-1">
            Pages ({file.pageCount})
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-2 gap-2.5">
            {Array.from({ length: file.pageCount }, (_, i) => (
              <PageThumbnail
                key={i}
                pdfDoc={pdfDoc}
                pageNumber={i + 1}
                selected={pageNum === i + 1}
                onClick={() => setPageNum(i + 1)}
              />
            ))}
          </div>
        </div>

        {/* Main Page Canvas */}
        <div className="xl:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pageNum <= 1}
                onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-medium px-2">
                Page <span className="font-mono font-semibold">{pageNum}</span> of{' '}
                <span className="font-mono">{file.pageCount}</span>
              </span>
              <button
                type="button"
                disabled={pageNum >= file.pageCount}
                onClick={() => setPageNum((p) => Math.min(file.pageCount, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg p-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                className="p-1 rounded hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                title="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-mono">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
                className="p-1 rounded hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                title="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto bg-slate-100 dark:bg-slate-900/70 rounded-xl p-4 flex justify-center items-start min-h-[460px] max-h-[640px]">
            <div className="relative shadow-lg bg-white">
              {rendering && (
                <div className="absolute inset-0 bg-white/60 flex items-center justify-center z-10">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                </div>
              )}
              <canvas ref={canvasRef} className="block" />
            </div>
          </div>
        </div>

        {/* Metadata & Quick Actions */}
        <div className="xl:col-span-3 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Info className="w-3.5 h-3.5" />
              Document Info
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Size</dt>
                <dd className="font-mono font-medium text-slate-900 dark:text-slate-100">
                  {formatBytes(file.size)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Pages</dt>
                <dd className="font-mono font-medium text-slate-900 dark:text-slate-100">
                  {file.pageCount}
                </dd>
              </div>
              {metadata && (
                <>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 shrink-0">Dimensions</dt>
                    <dd className="font-mono text-right text-slate-800 dark:text-slate-200">
                      {metadata.pageDimensions}
                    </dd>
                  </div>
                  {metadata.title && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Title</dt>
                      <dd className="text-right text-slate-800 dark:text-slate-200 truncate">
                        {metadata.title}
                      </dd>
                    </div>
                  )}
                  {metadata.author && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Author</dt>
                      <dd className="text-right text-slate-800 dark:text-slate-200 truncate">
                        {metadata.author}
                      </dd>
                    </div>
                  )}
                </>
              )}
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-4 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Open In Tool
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {PDF_TOOLS.filter(
                (t) => t.accepts === 'pdf' && t.id !== 'preview'
              ).map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    if (tool.id !== 'images-to-pdf') {
                      openToolWithPdf(tool.id, file);
                    }
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <ToolIcon toolId={tool.id} className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <span className="truncate">{tool.shortName}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
