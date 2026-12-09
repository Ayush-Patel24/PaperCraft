import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, FileImage, Plus, Trash2 } from 'lucide-react';
import type {
  ImageItem,
  ImageMargin,
  ImageOrientation,
  ImagePageSize,
  ProcessedOutput,
} from '../../types/pdf';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { validateAndReadImage } from '../../utils/pdfValidation';
import { buildPdfFromImages } from '../../utils/pdfEngine';
import { ensurePdfExtension, formatBytes, generateId } from '../../utils/format';
import { Dropzone } from '../common/Dropzone';
import { ProgressBar } from '../common/ProgressBar';
import { ResultCard } from '../common/ResultCard';
import { ConfirmDialog } from '../common/ConfirmDialog';

export const ImagesToPdfTool: React.FC = () => {
  const { consumePreloadedImages, recordProcessedOutput } = useWorkspace();
  const { notify } = useToast();

  const [images, setImages] = useState<ImageItem[]>([]);
  const [loadingImgs, setLoadingImgs] = useState(false);
  const [pageSize, setPageSize] = useState<ImagePageSize>('a4');
  const [orientation, setOrientation] = useState<ImageOrientation>('auto');
  const [margin, setMargin] = useState<ImageMargin>('small');
  const [outputName, setOutputName] = useState('images-document.pdf');
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    const pre = consumePreloadedImages();
    if (pre.length > 0) setImages(pre);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddImages = async (files: File[]) => {
    setLoadingImgs(true);
    setOutput(null);
    const loaded: ImageItem[] = [];
    try {
      for (const f of files) {
        try {
          const parsed = await validateAndReadImage(f);
          loaded.push({
            id: generateId(),
            name: f.name,
            size: f.size,
            ...parsed,
          });
        } catch (err) {
          notify({
            variant: 'error',
            title: `Skipped "${f.name}"`,
            description: err instanceof Error ? err.message : 'Unsupported image.',
          });
        }
      }
      if (loaded.length > 0) {
        setImages((prev) => [...prev, ...loaded]);
      }
    } finally {
      setLoadingImgs(false);
    }
  };

  const moveImage = (from: number, to: number) => {
    if (to < 0 || to >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
    setOutput(null);
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
    setOutput(null);
  };

  const handleConvert = async () => {
    if (images.length === 0) return;
    setProcessing(true);
    setProgress(10);
    try {
      const res = await buildPdfFromImages(
        images,
        { pageSize, orientation, margin },
        setProgress
      );
      const outName = ensurePdfExtension(outputName);
      const processed: ProcessedOutput = {
        id: generateId(),
        name: outName,
        bytes: res.bytes,
        mimeType: 'application/pdf',
        pageCount: res.pageCount,
        size: res.bytes.byteLength,
        toolId: 'images-to-pdf',
        toolName: 'Images to PDF',
        summary: `Converted ${images.length} ${images.length === 1 ? 'image' : 'images'}`,
      };
      setOutput(processed);
      await recordProcessedOutput(processed);
      notify({
        variant: 'success',
        title: 'Images converted to PDF',
        description: `Created "${outName}" (${res.pageCount} pages).`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Conversion failed',
        description: err instanceof Error ? err.message : 'Could not build PDF.',
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Convert Images to PDF
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Combine PNG, JPG, WebP, GIF, or BMP images into a clean, multi-page PDF document.
        </p>

        <div className="mt-5">
          <Dropzone
            accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
            multiple
            compact={images.length > 0}
            loading={loadingImgs}
            onFilesSelected={handleAddImages}
            title={images.length > 0 ? 'Add more images' : 'Drop images here to convert'}
            subtitle="Supports PNG, JPG, WebP, GIF, and BMP."
            buttonLabel="Select Images"
          />
        </div>
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Image Sequence ({images.length})
              </h3>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">
                  <Plus className="w-3.5 h-3.5" />
                  Add more
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) void handleAddImages(Array.from(e.target.files));
                      e.target.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {images.map((img, idx) => (
                <div
                  key={img.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-2.5 space-y-2"
                >
                  <div className="relative aspect-[3/4] rounded-lg bg-white dark:bg-slate-950 overflow-hidden flex items-center justify-center border border-slate-200/70 dark:border-slate-800">
                    <img
                      src={img.previewUrl}
                      alt={img.name}
                      className="max-w-full max-h-full object-contain"
                    />
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[10px] font-mono">
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeImage(img.id)}
                      className="absolute top-1.5 right-1.5 p-1 rounded-md bg-white/90 dark:bg-slate-800/90 text-slate-500 hover:text-rose-600 shadow-xs cursor-pointer"
                      aria-label="Remove image"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-[11px] font-medium text-slate-800 dark:text-slate-200 truncate">
                    {img.name}
                  </p>
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span>
                      {img.width}×{img.height} · {formatBytes(img.size)}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveImage(idx, idx - 1)}
                        className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === images.length - 1}
                        onClick={() => moveImage(idx, idx + 1)}
                        className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 space-y-4 h-fit">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              PDF Page Options
            </h3>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Page Size
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['a4', 'A4'],
                    ['letter', 'Letter'],
                    ['fit', 'Fit Image'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPageSize(id)}
                    className={`py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                      pageSize === id
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {pageSize !== 'fit' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Orientation
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['auto', 'Auto'],
                      ['portrait', 'Portrait'],
                      ['landscape', 'Landscape'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setOrientation(id)}
                      className={`py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                        orientation === id
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Page Margin
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['none', 'None'],
                    ['small', 'Small'],
                    ['medium', 'Medium'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMargin(id)}
                    className={`py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                      margin === id
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Output Filename
              </label>
              <input
                type="text"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              />
            </div>

            <button
              type="button"
              disabled={processing}
              onClick={handleConvert}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold px-4 py-2.5 shadow-sm shadow-indigo-500/20 cursor-pointer"
            >
              <FileImage className="w-4 h-4" />
              Convert to PDF
            </button>

            {processing && <ProgressBar progress={progress} label="Building PDF from images..." />}
          </div>
        </div>
      )}

      {output && (
        <ResultCard
          output={output}
          onReset={() => {
            setOutput(null);
            setImages([]);
          }}
        />
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Remove all queued images?"
        description="This clears your image selection so you can start over."
        confirmLabel="Clear images"
        onConfirm={() => {
          images.forEach((i) => URL.revokeObjectURL(i.previewUrl));
          setImages([]);
          setOutput(null);
          setConfirmClear(false);
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
};
