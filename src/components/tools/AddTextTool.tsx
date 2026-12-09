import React, { useEffect, useRef, useState } from 'react';
import { Bold, Italic, Plus, Trash2, Type } from 'lucide-react';
import type { PdfFontChoice, ProcessedOutput, TextAnnotation } from '../../types/pdf';
import { useSinglePdfLoader } from '../../hooks/useSinglePdfLoader';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { addTextAnnotations } from '../../utils/pdfEngine';
import { renderPageToCanvas } from '../../utils/pdfRenderer';
import { generateId, stripPdfExtension } from '../../utils/format';
import { Dropzone } from '../common/Dropzone';
import { LoadedFileHeader } from '../common/LoadedFileHeader';
import { ProgressBar } from '../common/ProgressBar';
import { ResultCard } from '../common/ResultCard';

export const AddTextTool: React.FC = () => {
  const { file, pdfDoc, loadingFile, handleFilesSelected, resetFile } = useSinglePdfLoader();
  const { recordProcessedOutput } = useWorkspace();
  const { notify } = useToast();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [annotations, setAnnotations] = useState<TextAnnotation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  // Defaults for new text boxes
  const [draftText, setDraftText] = useState('Approved');
  const [fontSize, setFontSize] = useState(18);
  const [color, setColor] = useState('#1E293B');
  const [fontFamily, setFontFamily] = useState<PdfFontChoice>('Helvetica');
  const [bold, setBold] = useState(false);
  const [italic, setItalic] = useState(false);

  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    renderPageToCanvas(pdfDoc, currentPage, canvasRef.current, 1.05).catch(() => {});
  }, [pdfDoc, currentPage]);

  const selectedAnn = annotations.find((a) => a.id === selectedId) ?? null;

  const updateSelected = (patch: Partial<TextAnnotation>) => {
    if (!selectedId) return;
    setOutput(null);
    setAnnotations((prev) =>
      prev.map((a) => (a.id === selectedId ? { ...a, ...patch } : a))
    );
  };

  const addAnnotationAt = (xRatio: number, yRatio: number) => {
    const id = generateId();
    const item: TextAnnotation = {
      id,
      pageIndex: currentPage - 1,
      text: draftText.trim() || 'Text label',
      xRatio: Math.max(0.02, Math.min(0.88, xRatio)),
      yRatio: Math.max(0.02, Math.min(0.92, yRatio)),
      fontSize,
      color,
      fontFamily,
      bold,
      italic,
      opacity: 1,
    };
    setAnnotations((prev) => [...prev, item]);
    setSelectedId(id);
    setOutput(null);
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggingId || !stageRef.current) return;
    if ((e.target as HTMLElement).dataset.annBox) return;
    const rect = stageRef.current.getBoundingClientRect();
    const xRatio = (e.clientX - rect.left) / rect.width;
    const yRatio = (e.clientY - rect.top) / rect.height;
    addAnnotationAt(xRatio, yRatio);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingId || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const xRatio = Math.max(0.01, Math.min(0.9, (e.clientX - rect.left) / rect.width));
    const yRatio = Math.max(0.01, Math.min(0.94, (e.clientY - rect.top) / rect.height));
    setAnnotations((prev) =>
      prev.map((a) => (a.id === draggingId ? { ...a, xRatio, yRatio } : a))
    );
    setOutput(null);
  };

  const handleApply = async () => {
    if (!file) return;
    if (annotations.length === 0) {
      notify({
        variant: 'error',
        title: 'No text added',
        description: 'Click anywhere on the page preview to place text.',
      });
      return;
    }

    setProcessing(true);
    setProgress(15);
    try {
      const res = await addTextAnnotations(file, annotations, setProgress);
      const outName = `${stripPdfExtension(file.name)}_annotated.pdf`;
      const processed: ProcessedOutput = {
        id: generateId(),
        name: outName,
        bytes: res.bytes,
        mimeType: 'application/pdf',
        pageCount: res.pageCount,
        size: res.bytes.byteLength,
        toolId: 'add-text',
        toolName: 'Add Text',
        summary: `Added ${annotations.length} text ${annotations.length === 1 ? 'element' : 'elements'}`,
      };
      setOutput(processed);
      await recordProcessedOutput(processed);
      notify({
        variant: 'success',
        title: 'Text saved to PDF',
        description: `Created "${outName}".`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Failed to add text',
        description: err instanceof Error ? err.message : 'Processing error.',
      });
    } finally {
      setProcessing(false);
    }
  };

  if (!file) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 sm:p-6 animate-fade-slide-up">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Add Text to PDF Pages
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Click directly on any PDF page to place custom text labels, drag to position, and style fonts.
        </p>
        <div className="mt-5">
          <Dropzone
            accept=".pdf,application/pdf"
            loading={loadingFile}
            onFilesSelected={(f) => {
              setAnnotations([]);
              setSelectedId(null);
              setCurrentPage(1);
              setOutput(null);
              return handleFilesSelected(f);
            }}
            title="Drop a PDF to add text"
            subtitle="Interactive click-and-drag placement across any page."
            buttonLabel="Select PDF"
          />
        </div>
      </div>
    );
  }

  const pageAnnotations = annotations.filter((a) => a.pageIndex === currentPage - 1);

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <LoadedFileHeader
        file={file}
        onChangeFile={() => {
          setAnnotations([]);
          setSelectedId(null);
          setOutput(null);
          resetFile();
        }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Text Inspector Panel */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {selectedAnn ? 'Edit Selected Text' : 'New Text Settings'}
            </h3>
            <button
              type="button"
              onClick={() => addAnnotationAt(0.18, 0.2)}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add box
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Text Content
            </label>
            <textarea
              rows={2}
              value={selectedAnn ? selectedAnn.text : draftText}
              onChange={(e) => {
                if (selectedAnn) updateSelected({ text: e.target.value });
                else setDraftText(e.target.value);
              }}
              placeholder="Enter text..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Font Family
              </label>
              <select
                value={selectedAnn ? selectedAnn.fontFamily : fontFamily}
                onChange={(e) => {
                  const val = e.target.value as PdfFontChoice;
                  if (selectedAnn) updateSelected({ fontFamily: val });
                  else setFontFamily(val);
                }}
                className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              >
                <option value="Helvetica">Helvetica (Sans)</option>
                <option value="TimesRoman">Times (Serif)</option>
                <option value="Courier">Courier (Mono)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Size ({selectedAnn ? selectedAnn.fontSize : fontSize}px)
              </label>
              <input
                type="number"
                min={8}
                max={72}
                value={selectedAnn ? selectedAnn.fontSize : fontSize}
                onChange={(e) => {
                  const val = Math.min(72, Math.max(8, Number(e.target.value) || 14));
                  if (selectedAnn) updateSelected({ fontSize: val });
                  else setFontSize(val);
                }}
                className="w-full px-3 py-1.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const next = !(selectedAnn ? selectedAnn.bold : bold);
                  if (selectedAnn) updateSelected({ bold: next });
                  else setBold(next);
                }}
                className={`p-2 rounded-lg border text-xs cursor-pointer ${
                  (selectedAnn ? selectedAnn.bold : bold)
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
                title="Bold"
              >
                <Bold className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !(selectedAnn ? selectedAnn.italic : italic);
                  if (selectedAnn) updateSelected({ italic: next });
                  else setItalic(next);
                }}
                className={`p-2 rounded-lg border text-xs cursor-pointer ${
                  (selectedAnn ? selectedAnn.italic : italic)
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
                title="Italic"
              >
                <Italic className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Color</span>
              <input
                type="color"
                value={selectedAnn ? selectedAnn.color : color}
                onChange={(e) => {
                  if (selectedAnn) updateSelected({ color: e.target.value });
                  else setColor(e.target.value);
                }}
                className="w-8 h-8 rounded border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
              />
            </div>
          </div>

          {annotations.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Placed Elements ({annotations.length})
              </p>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {annotations.map((ann) => (
                  <div
                    key={ann.id}
                    onClick={() => {
                      setSelectedId(ann.id);
                      setCurrentPage(ann.pageIndex + 1);
                    }}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                      ann.id === selectedId
                        ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                        : 'bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-mono text-[10px] opacity-70 mr-1.5">
                        P{ann.pageIndex + 1}
                      </span>
                      {ann.text}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAnnotations((prev) => prev.filter((a) => a.id !== ann.id));
                        if (selectedId === ann.id) setSelectedId(null);
                      }}
                      className="text-slate-400 hover:text-rose-500 cursor-pointer"
                      aria-label="Delete text element"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={processing || annotations.length === 0}
            onClick={handleApply}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold px-4 py-2.5 shadow-sm shadow-indigo-500/20 cursor-pointer"
          >
            <Type className="w-4 h-4" />
            Save Text to PDF
          </button>

          {processing && <ProgressBar progress={progress} label="Embedding text annotations..." />}
        </div>

        {/* Interactive Canvas Stage */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click anywhere on the page to place text, then drag boxes to fine-tune position.
            </p>
            {file.pageCount > 1 && (
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <span className="font-mono text-slate-700 dark:text-slate-300">
                  Page {currentPage} / {file.pageCount}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= file.pageCount}
                  onClick={() => setCurrentPage((p) => Math.min(file.pageCount, p + 1))}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </div>

          <div className="flex justify-center bg-slate-100 dark:bg-slate-900/70 rounded-xl p-4 overflow-auto">
            <div
              ref={stageRef}
              onClick={handleStageClick}
              onPointerMove={handlePointerMove}
              onPointerUp={() => setDraggingId(null)}
              className="relative inline-block shadow-md bg-white cursor-crosshair select-none"
            >
              <canvas ref={canvasRef} className="block max-w-full h-auto" />

              {pageAnnotations.map((ann) => {
                const isSelected = ann.id === selectedId;
                return (
                  <div
                    key={ann.id}
                    data-ann-box="true"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedId(ann.id);
                      setDraggingId(ann.id);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(ann.id);
                    }}
                    style={{
                      left: `${ann.xRatio * 100}%`,
                      top: `${ann.yRatio * 100}%`,
                      color: ann.color,
                      fontSize: `${ann.fontSize}px`,
                      fontFamily:
                        ann.fontFamily === 'TimesRoman'
                          ? 'Georgia, serif'
                          : ann.fontFamily === 'Courier'
                            ? 'monospace'
                            : 'sans-serif',
                      fontWeight: ann.bold ? 700 : 400,
                      fontStyle: ann.italic ? 'italic' : 'normal',
                      lineHeight: 1.2,
                    }}
                    className={`absolute px-1.5 py-0.5 rounded cursor-move whitespace-pre-wrap transition-shadow ${
                      isSelected
                        ? 'ring-2 ring-indigo-500 bg-indigo-50/40'
                        : 'hover:ring-1 hover:ring-indigo-300'
                    }`}
                  >
                    {ann.text}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {output && <ResultCard output={output} onReset={() => setOutput(null)} />}
    </div>
  );
};
