import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Download,
  Eye,
  FileText,
  Flame,
  FolderOpen,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PDF_TOOLS, TOOL_CATEGORIES } from '../../data/tools';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { Dropzone } from '../common/Dropzone';
import { getToolAccentClasses, ToolIcon } from '../common/ToolIcon';
import { ConfirmDialog } from '../common/ConfirmDialog';
import {
  downloadBlob,
  formatBytes,
  formatRelativeTime,
  generateId,
} from '../../utils/format';
import {
  isSupportedImageFile,
  validateAndLoadPdf,
  validateAndReadImage,
} from '../../utils/pdfValidation';
import type { ImageItem, LoadedPdfFile, RecentFileRecord, ToolId } from '../../types/pdf';

const QUICK_LAUNCH_IDS: Array<Exclude<ToolId, 'dashboard'>> = [
  'merge',
  'split',
  'compress',
  'watermark',
  'images-to-pdf',
  'add-text',
];

export const Dashboard: React.FC = () => {
  const {
    setActiveTool,
    openToolWithPdf,
    openToolWithPdfs,
    openImagesTool,
    recentFiles,
    toolUsage,
    removeRecentFile,
    clearRecentFiles,
    setPreviewTarget,
    searchQuery,
    setSearchQuery,
  } = useWorkspace();
  const { notify } = useToast();

  const [loadingUpload, setLoadingUpload] = useState(false);
  const [droppedPdfs, setDroppedPdfs] = useState<LoadedPdfFile[]>([]);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<'all' | 'manage' | 'edit' | 'utilities'>(
    'all'
  );

  // Compute frequently used tools (use tracked counts, fallback to popular defaults)
  const frequentTools = useMemo(() => {
    const hasUsage = Object.values(toolUsage).some((count) => count > 0);
    if (!hasUsage) {
      return QUICK_LAUNCH_IDS.map((id) => PDF_TOOLS.find((t) => t.id === id)!).filter(Boolean);
    }
    return [...PDF_TOOLS]
      .sort((a, b) => (toolUsage[b.id] ?? 0) - (toolUsage[a.id] ?? 0))
      .slice(0, 6);
  }, [toolUsage]);

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PDF_TOOLS.filter((tool) => {
      if (activeCategory !== 'all' && tool.category !== activeCategory) return false;
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, searchQuery]);

  const handleSmartUpload = async (files: File[]) => {
    setLoadingUpload(true);
    try {
      const pdfFiles: File[] = [];
      const imgFiles: File[] = [];

      for (const f of files) {
        if (f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf') {
          pdfFiles.push(f);
        } else if (isSupportedImageFile(f)) {
          imgFiles.push(f);
        } else {
          notify({
            variant: 'error',
            title: 'Unsupported file',
            description: `"${f.name}" is neither a PDF nor a supported image.`,
          });
        }
      }

      if (imgFiles.length > 0 && pdfFiles.length === 0) {
        const loadedImages: ImageItem[] = [];
        for (const img of imgFiles) {
          const parsed = await validateAndReadImage(img);
          loadedImages.push({
            id: generateId(),
            name: img.name,
            size: img.size,
            ...parsed,
          });
        }
        notify({
          variant: 'success',
          title: `Loaded ${loadedImages.length} ${loadedImages.length === 1 ? 'image' : 'images'}`,
          description: 'Opening Images to PDF converter.',
        });
        openImagesTool(loadedImages);
        return;
      }

      if (pdfFiles.length > 0) {
        const validated: LoadedPdfFile[] = [];
        for (const f of pdfFiles) {
          const { pdf, warning } = await validateAndLoadPdf(f);
          validated.push(pdf);
          if (warning) {
            notify({ variant: 'warning', title: f.name, description: warning });
          }
        }
        if (validated.length > 1) {
          notify({
            variant: 'info',
            title: `${validated.length} PDFs ready`,
            description: 'Opening Merge PDF with your uploaded files.',
          });
          openToolWithPdfs('merge', validated);
        } else if (validated.length === 1) {
          setDroppedPdfs(validated);
          notify({
            variant: 'success',
            title: `Loaded "${validated[0].name}"`,
            description: 'Pick an action below to start editing.',
          });
        }
      }
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Could not load file',
        description: err instanceof Error ? err.message : 'Invalid file',
      });
    } finally {
      setLoadingUpload(false);
    }
  };

  const recentAsLoadedPdf = (rec: RecentFileRecord): LoadedPdfFile => ({
    id: generateId(),
    name: rec.name,
    size: rec.size,
    pageCount: rec.pageCount,
    bytes: rec.bytes,
    createdAt: rec.processedAt,
  });

  return (
    <div className="space-y-8 animate-fade-slide-up">
      {/* Hero + Smart Dropzone */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#12151E] p-6 sm:p-7 flex flex-col justify-between shadow-2xs">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 px-3 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300">
              <Sparkles className="w-3.5 h-3.5" />
              All-in-One Local PDF Studio
            </div>
            <h2 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
              Craft, edit &amp; optimize PDFs right in your browser.
            </h2>
            <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Merge, split, reorder, rotate, watermark, number pages, add text, compress, and
              convert images — with zero uploads and complete privacy.
            </p>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 p-2.5">
              <p className="text-lg font-bold text-slate-900 dark:text-white">12</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">PDF Tools</p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 p-2.5">
              <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">100%</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">On-Device</p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 p-2.5">
              <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400">
                {recentFiles.length}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Recent Files</p>
            </div>
          </div>
        </div>

        <div className="xl:col-span-7 flex flex-col justify-center">
          {droppedPdfs.length === 1 ? (
            <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-white dark:bg-[#12151E] p-6 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {droppedPdfs[0].name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {droppedPdfs[0].pageCount} pages · {formatBytes(droppedPdfs[0].size)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDroppedPdfs([])}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                >
                  Clear
                </button>
              </div>

              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Choose what you want to do with this document:
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PDF_TOOLS.filter((t) => t.accepts === 'pdf' || t.accepts === 'pdfs').map(
                  (tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        const file = droppedPdfs[0];
                        setDroppedPdfs([]);
                        if (tool.id === 'merge') {
                          openToolWithPdfs('merge', [file]);
                        } else if (tool.id !== 'images-to-pdf') {
                          openToolWithPdf(tool.id, file);
                        }
                      }}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50/60 dark:hover:bg-indigo-950/40 px-3 py-2.5 text-left transition-all cursor-pointer"
                    >
                      <ToolIcon
                        toolId={tool.id}
                        className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0"
                      />
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {tool.shortName}
                      </span>
                    </button>
                  )
                )}
              </div>
            </div>
          ) : (
            <Dropzone
              accept=".pdf,application/pdf,image/png,image/jpeg,image/webp,image/gif,image/bmp"
              multiple
              loading={loadingUpload}
              onFilesSelected={handleSmartUpload}
              title="Drop PDFs or Images here to jump right in"
              subtitle="Drop multiple PDFs to merge, one PDF to pick a tool, or images to convert into a PDF."
              buttonLabel="Select PDF or Images"
            />
          )}
        </div>
      </section>

      {/* Frequently Used Tools */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Frequently Used Tools
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Quick access</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {frequentTools.map((tool) => {
            const accent = getToolAccentClasses(tool.accentColor);
            const uses = toolUsage[tool.id] ?? 0;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                className="group rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#12151E] p-4 text-left hover:border-indigo-400/80 dark:hover:border-indigo-500/70 hover:shadow-md hover:shadow-slate-900/5 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-9 h-9 rounded-xl ${accent.bg} ${accent.text} border ${accent.border} flex items-center justify-center group-hover:scale-105 transition-transform`}
                  >
                    <ToolIcon toolId={tool.id} className="w-4.5 h-4.5" />
                  </div>
                  {uses > 0 && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                      {uses}×
                    </span>
                  )}
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {tool.shortName}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                  {tool.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* All Tools with Search & Category Filter */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              All PDF Tools
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose a tool to upload and process your document locally.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200/70 dark:border-slate-800">
              {(
                [
                  ['all', 'All'],
                  ['manage', 'Manage'],
                  ['edit', 'Edit'],
                  ['utilities', 'Utilities'],
                ] as const
              ).map(([catId, label]) => (
                <button
                  key={catId}
                  type="button"
                  onClick={() => setActiveCategory(catId)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeCategory === catId
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter tools..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>
        </div>

        {filteredTools.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151E] p-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No tools match your filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory('all');
              }}
              className="mt-2 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {TOOL_CATEGORIES.filter(
              (c) => activeCategory === 'all' || c.id === activeCategory
            ).map((category) => {
              const items = filteredTools.filter((t) => t.category === category.id);
              if (items.length === 0) return null;
              return (
                <div key={category.id} className="space-y-3">
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {category.label}
                    </h3>
                    <span className="text-xs text-slate-400 dark:text-slate-500 hidden sm:inline">
                      · {category.description}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {items.map((tool) => {
                      const accent = getToolAccentClasses(tool.accentColor);
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          onClick={() => setActiveTool(tool.id)}
                          className="group rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#12151E] p-5 text-left hover:border-indigo-400/80 dark:hover:border-indigo-500/70 hover:shadow-md hover:shadow-slate-900/5 transition-all flex flex-col justify-between cursor-pointer"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <div
                                className={`w-10 h-10 rounded-xl ${accent.bg} ${accent.text} border ${accent.border} flex items-center justify-center group-hover:scale-105 transition-transform`}
                              >
                                <ToolIcon toolId={tool.id} className="w-5 h-5" />
                              </div>
                              <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-700 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all" />
                            </div>
                            <h4 className="mt-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {tool.name}
                            </h4>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                              {tool.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recently Processed Files (Local IndexedDB) */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Recently Processed Files
            </h2>
            <span className="text-xs text-slate-400 dark:text-slate-500">
              (Stored locally in your browser)
            </span>
          </div>

          {recentFiles.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
            >
              Clear history
            </button>
          )}
        </div>

        {recentFiles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#12151E]/60 p-8 text-center">
            <FolderOpen className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <p className="mt-2.5 text-sm font-medium text-slate-700 dark:text-slate-300">
              No processed documents yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Files you merge, split, watermark, or compress will appear here for instant
              re-download or further editing.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#12151E] divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden shadow-2xs">
            {recentFiles.map((rec) => {
              const isPdf = rec.mimeType === 'application/pdf';
              return (
                <div
                  key={rec.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {rec.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {rec.toolName} · {rec.pageCount}{' '}
                        {rec.pageCount === 1 ? 'page' : 'pages'} · {formatBytes(rec.size)} ·{' '}
                        {formatRelativeTime(rec.processedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isPdf && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewTarget({
                              name: rec.name,
                              bytes: rec.bytes,
                              pageCount: rec.pageCount,
                            })
                          }
                          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title="Preview PDF"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openToolWithPdf('preview', recentAsLoadedPdf(rec))}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors cursor-pointer"
                        >
                          Open
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => downloadBlob(rec.bytes, rec.name, rec.mimeType)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTargetId(rec.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      title="Remove from history"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmClearAll}
        title="Clear recent files history?"
        description="This will permanently remove all locally stored recent documents from your browser. Make sure you have downloaded any files you still need."
        confirmLabel="Clear all"
        onConfirm={async () => {
          await clearRecentFiles();
          setConfirmClearAll(false);
          notify({ variant: 'info', title: 'Recent files cleared' });
        }}
        onCancel={() => setConfirmClearAll(false)}
      />

      <ConfirmDialog
        open={deleteTargetId !== null}
        title="Remove file from history?"
        description="This removes the saved output from local browser storage."
        confirmLabel="Remove"
        onConfirm={async () => {
          if (deleteTargetId) await removeRecentFile(deleteTargetId);
          setDeleteTargetId(null);
          notify({ variant: 'info', title: 'Removed from recent files' });
        }}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
