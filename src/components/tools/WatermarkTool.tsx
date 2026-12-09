import React, { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Stamp, Type } from 'lucide-react';
import type { ProcessedOutput, WatermarkPosition } from '../../types/pdf';
import { useSinglePdfLoader } from '../../hooks/useSinglePdfLoader';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { applyWatermark } from '../../utils/pdfEngine';
import { renderPageToCanvas } from '../../utils/pdfRenderer';
import { validateAndReadImage } from '../../utils/pdfValidation';
import { generateId, stripPdfExtension } from '../../utils/format';
import { Dropzone } from '../common/Dropzone';
import { LoadedFileHeader } from '../common/LoadedFileHeader';
import { ProgressBar } from '../common/ProgressBar';
import { ResultCard } from '../common/ResultCard';

const POSITIONS: Array<{ id: WatermarkPosition; label: string }> = [
  { id: 'diagonal', label: 'Diagonal' },
  { id: 'center', label: 'Center' },
  { id: 'tile', label: 'Tiled Grid' },
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-right', label: 'Bottom Right' },
];

export const WatermarkTool: React.FC = () => {
  const { file, pdfDoc, loadingFile, handleFilesSelected, resetFile } = useSinglePdfLoader();
  const { recordProcessedOutput } = useWorkspace();
  const { notify } = useToast();

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [mode, setMode] = useState<'text' | 'image'>('text');
  const [text, setText] = useState('CONFIDENTIAL');
  const [fontSize, setFontSize] = useState(48);
  const [color, setColor] = useState('#4F46E5');
  const [opacity, setOpacity] = useState(0.25);
  const [rotation, setRotation] = useState(0);
  const [position, setPosition] = useState<WatermarkPosition>('diagonal');
  const [pageRange, setPageRange] = useState('all');

  // Image watermark state
  const [imageInfo, setImageInfo] = useState<{
    bytes: Uint8Array;
    mimeType: string;
    name: string;
    previewUrl: string;
  } | null>(null);
  const [imageScale, setImageScale] = useState(0.3);

  const [previewPage, setPreviewPage] = useState(1);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    renderPageToCanvas(pdfDoc, previewPage, canvasRef.current, 0.95).catch(() => {});
  }, [pdfDoc, previewPage]);

  const handleImagePick = async (files: File[]) => {
    if (files.length === 0) return;
    try {
      const parsed = await validateAndReadImage(files[0]);
      if (imageInfo?.previewUrl) URL.revokeObjectURL(imageInfo.previewUrl);
      setImageInfo({
        bytes: parsed.bytes,
        mimeType: parsed.mimeType,
        name: files[0].name,
        previewUrl: parsed.previewUrl,
      });
      setOutput(null);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Invalid image',
        description: err instanceof Error ? err.message : 'Choose a PNG, JPG, or WebP image.',
      });
    }
  };

  const handleApply = async () => {
    if (!file) return;
    if (mode === 'text' && !text.trim()) {
      notify({ variant: 'error', title: 'Enter watermark text' });
      return;
    }
    if (mode === 'image' && !imageInfo) {
      notify({ variant: 'error', title: 'Upload a watermark image first' });
      return;
    }

    setProcessing(true);
    setProgress(10);
    try {
      const res = await applyWatermark(
        file,
        mode === 'text'
          ? {
              mode: 'text',
              text,
              fontSize,
              color,
              opacity,
              rotation,
              position,
              pageRange,
            }
          : {
              mode: 'image',
              imageBytes: imageInfo!.bytes,
              imageMime: imageInfo!.mimeType,
              imageName: imageInfo!.name,
              scale: imageScale,
              opacity,
              rotation,
              position,
              pageRange,
            },
        setProgress
      );

      const outName = `${stripPdfExtension(file.name)}_watermarked.pdf`;
      const processed: ProcessedOutput = {
        id: generateId(),
        name: outName,
        bytes: res.bytes,
        mimeType: 'application/pdf',
        pageCount: res.pageCount,
        size: res.bytes.byteLength,
        toolId: 'watermark',
        toolName: 'Add Watermark',
        summary: mode === 'text' ? `Text "${text}"` : `Image "${imageInfo!.name}"`,
      };
      setOutput(processed);
      await recordProcessedOutput(processed);
      notify({
        variant: 'success',
        title: 'Watermark applied',
        description: `Saved "${outName}".`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Watermark failed',
        description: err instanceof Error ? err.message : 'Could not apply watermark.',
      });
    } finally {
      setProcessing(false);
    }
  };

  if (!file) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 sm:p-6 animate-fade-slide-up">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Add Text or Image Watermark
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Stamp text badges or brand logos across selected pages with live placement preview.
        </p>
        <div className="mt-5">
          <Dropzone
            accept=".pdf,application/pdf"
            loading={loadingFile}
            onFilesSelected={(f) => {
              setOutput(null);
              setPreviewPage(1);
              return handleFilesSelected(f);
            }}
            title="Drop a PDF to watermark"
            subtitle="Supports custom text watermarks and transparent PNG/JPG/WebP logos."
            buttonLabel="Select PDF"
          />
        </div>
      </div>
    );
  }

  const effectiveAngle =
    position === 'diagonal' ? (mode === 'text' ? -45 : -35) : -rotation;

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <LoadedFileHeader
        file={file}
        onChangeFile={() => {
          setOutput(null);
          resetFile();
        }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 space-y-5 h-fit">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('text');
                setOutput(null);
              }}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                mode === 'text'
                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Type className="w-4 h-4" />
              Text Watermark
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('image');
                setOutput(null);
              }}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                mode === 'image'
                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              Image Watermark
            </button>
          </div>

          {mode === 'text' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Watermark Text
                </label>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    setOutput(null);
                  }}
                  placeholder="CONFIDENTIAL"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Font Size ({fontSize}px)
                  </label>
                  <input
                    type="range"
                    min={16}
                    max={96}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                    />
                    <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
                      {color}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {imageInfo ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/70 dark:bg-slate-900/50">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={imageInfo.previewUrl}
                      alt="Watermark"
                      className="w-10 h-10 object-contain rounded-lg bg-white border border-slate-200 p-1"
                    />
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                      {imageInfo.name}
                    </span>
                  </div>
                  <label className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer shrink-0">
                    Change
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.length) void handleImagePick(Array.from(e.target.files));
                      }}
                    />
                  </label>
                </div>
              ) : (
                <Dropzone
                  compact
                  accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
                  onFilesSelected={handleImagePick}
                  title="Upload watermark logo"
                  subtitle="PNG (transparent), JPG, or WebP"
                />
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Width Scale ({Math.round(imageScale * 100)}% of page)
                </label>
                <input
                  type="range"
                  min={0.1}
                  max={0.75}
                  step={0.05}
                  value={imageScale}
                  onChange={(e) => setImageScale(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>
          )}

          {/* Shared Controls */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Opacity ({Math.round(opacity * 100)}%)
              </label>
              <input
                type="range"
                min={0.08}
                max={0.95}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Angle ({position === 'diagonal' ? 'Auto' : `${rotation}°`})
              </label>
              <input
                type="range"
                min={-90}
                max={90}
                step={5}
                disabled={position === 'diagonal'}
                value={rotation}
                onChange={(e) => setRotation(Number(e.target.value))}
                className="w-full accent-indigo-600 disabled:opacity-40"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Placement
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {POSITIONS.map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => setPosition(pos.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                    position === pos.id
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Pages to Watermark
            </label>
            <input
              type="text"
              value={pageRange}
              onChange={(e) => setPageRange(e.target.value)}
              placeholder='all or e.g. 1-3, 5'
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={handleApply}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold px-4 py-2.5 shadow-sm shadow-indigo-500/20 cursor-pointer"
          >
            <Stamp className="w-4 h-4" />
            Apply Watermark
          </button>

          {processing && <ProgressBar progress={progress} label="Stamping watermark..." />}
        </div>

        {/* Live Visual Preview */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Live Watermark Preview
            </h3>
            {file.pageCount > 1 && (
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  disabled={previewPage <= 1}
                  onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                  className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <span className="font-mono text-slate-600 dark:text-slate-400">
                  {previewPage}/{file.pageCount}
                </span>
                <button
                  type="button"
                  disabled={previewPage >= file.pageCount}
                  onClick={() => setPreviewPage((p) => Math.min(file.pageCount, p + 1))}
                  className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </div>

          <div className="flex justify-center bg-slate-100 dark:bg-slate-900/70 rounded-xl p-4 overflow-auto">
            <div className="relative inline-block shadow-md bg-white overflow-hidden">
              <canvas ref={canvasRef} className="block max-w-full h-auto" />

              {/* Overlay Preview */}
              <div
                className={`pointer-events-none absolute inset-0 flex p-6 ${
                  position === 'top-left'
                    ? 'items-start justify-start'
                    : position === 'top-right'
                      ? 'items-start justify-end'
                      : position === 'bottom-left'
                        ? 'items-end justify-start'
                        : position === 'bottom-right'
                          ? 'items-end justify-end'
                          : 'items-center justify-center'
                }`}
              >
                {position === 'tile' ? (
                  <div className="grid grid-cols-2 gap-12 w-full h-full place-items-center">
                    {[0, 1, 2, 3].map((k) => (
                      <div
                        key={k}
                        style={{
                          opacity,
                          transform: `rotate(${effectiveAngle}deg)`,
                        }}
                      >
                        {mode === 'text' ? (
                          <span
                            className="font-bold whitespace-nowrap"
                            style={{ color, fontSize: `${Math.max(12, fontSize * 0.45)}px` }}
                          >
                            {text || 'WATERMARK'}
                          </span>
                        ) : imageInfo ? (
                          <img
                            src={imageInfo.previewUrl}
                            alt=""
                            className="w-20 object-contain"
                          />
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : mode === 'text' ? (
                  <span
                    className="font-bold whitespace-nowrap select-none"
                    style={{
                      color,
                      opacity,
                      fontSize: `${Math.max(14, fontSize * 0.72)}px`,
                      transform: `rotate(${effectiveAngle}deg)`,
                    }}
                  >
                    {text || 'WATERMARK'}
                  </span>
                ) : imageInfo ? (
                  <img
                    src={imageInfo.previewUrl}
                    alt="Watermark preview"
                    style={{
                      opacity,
                      width: `${imageScale * 100}%`,
                      transform: `rotate(${effectiveAngle}deg)`,
                    }}
                    className="object-contain select-none"
                  />
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      {output && <ResultCard output={output} onReset={() => setOutput(null)} />}
    </div>
  );
};
