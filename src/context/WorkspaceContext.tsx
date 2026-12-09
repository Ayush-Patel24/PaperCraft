import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  ImageItem,
  LoadedPdfFile,
  ProcessedOutput,
  RecentFileRecord,
  ToolId,
} from '../types/pdf';
import {
  clearAllRecentFiles,
  deleteRecentFile,
  getToolUsageCounts,
  incrementToolUsage,
  loadRecentFiles,
  saveRecentFile,
} from '../utils/storage';
import { generateId } from '../utils/format';

export interface PreviewTarget {
  name: string;
  bytes: Uint8Array;
  pageCount: number;
}

interface WorkspaceContextValue {
  activeTool: ToolId;
  setActiveTool: (tool: ToolId) => void;
  openToolWithPdf: (tool: Exclude<ToolId, 'dashboard' | 'images-to-pdf'>, pdf: LoadedPdfFile) => void;
  openToolWithPdfs: (tool: 'merge', pdfs: LoadedPdfFile[]) => void;
  openImagesTool: (images: ImageItem[]) => void;
  preloadedPdf: LoadedPdfFile | null;
  consumePreloadedPdf: () => LoadedPdfFile | null;
  preloadedPdfs: LoadedPdfFile[];
  consumePreloadedPdfs: () => LoadedPdfFile[];
  preloadedImages: ImageItem[];
  consumePreloadedImages: () => ImageItem[];
  recentFiles: RecentFileRecord[];
  toolUsage: Record<string, number>;
  recordProcessedOutput: (output: ProcessedOutput) => Promise<void>;
  trackToolUse: (toolId: Exclude<ToolId, 'dashboard'>) => void;
  removeRecentFile: (id: string) => Promise<void>;
  clearRecentFiles: () => Promise<void>;
  previewTarget: PreviewTarget | null;
  setPreviewTarget: (target: PreviewTarget | null) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTool, setActiveToolState] = useState<ToolId>('dashboard');
  const [preloadedPdf, setPreloadedPdf] = useState<LoadedPdfFile | null>(null);
  const [preloadedPdfs, setPreloadedPdfs] = useState<LoadedPdfFile[]>([]);
  const [preloadedImages, setPreloadedImages] = useState<ImageItem[]>([]);
  const [recentFiles, setRecentFiles] = useState<RecentFileRecord[]>([]);
  const [toolUsage, setToolUsage] = useState<Record<string, number>>(() => getToolUsageCounts());
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadRecentFiles().then(setRecentFiles);
  }, []);

  const setActiveTool = useCallback((tool: ToolId) => {
    setActiveToolState(tool);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openToolWithPdf = useCallback(
    (tool: Exclude<ToolId, 'dashboard' | 'images-to-pdf'>, pdf: LoadedPdfFile) => {
      setPreloadedPdf({ ...pdf, id: generateId() });
      setActiveToolState(tool);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const openToolWithPdfs = useCallback((tool: 'merge', pdfs: LoadedPdfFile[]) => {
    setPreloadedPdfs(pdfs.map((p) => ({ ...p, id: generateId() })));
    setActiveToolState(tool);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openImagesTool = useCallback((images: ImageItem[]) => {
    setPreloadedImages(images);
    setActiveToolState('images-to-pdf');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const consumePreloadedPdf = useCallback(() => {
    const val = preloadedPdf;
    if (val) setPreloadedPdf(null);
    return val;
  }, [preloadedPdf]);

  const consumePreloadedPdfs = useCallback(() => {
    const val = preloadedPdfs;
    if (val.length) setPreloadedPdfs([]);
    return val;
  }, [preloadedPdfs]);

  const consumePreloadedImages = useCallback(() => {
    const val = preloadedImages;
    if (val.length) setPreloadedImages([]);
    return val;
  }, [preloadedImages]);

  const trackToolUse = useCallback((toolId: Exclude<ToolId, 'dashboard'>) => {
    setToolUsage(incrementToolUsage(toolId));
  }, []);

  const recordProcessedOutput = useCallback(async (output: ProcessedOutput) => {
    setToolUsage(incrementToolUsage(output.toolId));
    const record: RecentFileRecord = {
      id: output.id,
      name: output.name,
      size: output.size,
      pageCount: output.pageCount,
      toolId: output.toolId,
      toolName: output.toolName,
      processedAt: Date.now(),
      mimeType: output.mimeType,
      bytes: output.bytes,
    };
    await saveRecentFile(record);
    const updated = await loadRecentFiles();
    setRecentFiles(updated);
  }, []);

  const removeRecentFile = useCallback(async (id: string) => {
    await deleteRecentFile(id);
    setRecentFiles((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const clearRecentFiles = useCallback(async () => {
    await clearAllRecentFiles();
    setRecentFiles([]);
  }, []);

  return (
    <WorkspaceContext.Provider
      value={{
        activeTool,
        setActiveTool,
        openToolWithPdf,
        openToolWithPdfs,
        openImagesTool,
        preloadedPdf,
        consumePreloadedPdf,
        preloadedPdfs,
        consumePreloadedPdfs,
        preloadedImages,
        consumePreloadedImages,
        recentFiles,
        toolUsage,
        recordProcessedOutput,
        trackToolUse,
        removeRecentFile,
        clearRecentFiles,
        previewTarget,
        setPreviewTarget,
        searchQuery,
        setSearchQuery,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
