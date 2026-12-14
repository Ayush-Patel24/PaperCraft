import React, { useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { ToastContainer } from './components/common/ToastContainer';
import { PdfPreviewModal } from './components/common/PdfPreviewModal';
import { Dashboard } from './components/dashboard/Dashboard';
import { MergeTool } from './components/tools/MergeTool';
import { SplitTool } from './components/tools/SplitTool';
import { ExtractTool } from './components/tools/ExtractTool';
import { DeletePagesTool } from './components/tools/DeletePagesTool';
import { ReorderTool } from './components/tools/ReorderTool';
import { RotateTool } from './components/tools/RotateTool';
import { WatermarkTool } from './components/tools/WatermarkTool';
import { PageNumbersTool } from './components/tools/PageNumbersTool';
import { AddTextTool } from './components/tools/AddTextTool';
import { CompressTool } from './components/tools/CompressTool';
import { ImagesToPdfTool } from './components/tools/ImagesToPdfTool';
import { PreviewTool } from './components/tools/PreviewTool';

const WorkspaceShell: React.FC = () => {
  const { activeTool, previewTarget, setPreviewTarget } = useWorkspace();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const renderActiveView = () => {
    switch (activeTool) {
      case 'merge':
        return <MergeTool />;
      case 'split':
        return <SplitTool />;
      case 'extract':
        return <ExtractTool />;
      case 'delete':
        return <DeletePagesTool />;
      case 'reorder':
        return <ReorderTool />;
      case 'rotate':
        return <RotateTool />;
      case 'watermark':
        return <WatermarkTool />;
      case 'page-numbers':
        return <PageNumbersTool />;
      case 'add-text':
        return <AddTextTool />;
      case 'compress':
        return <CompressTool />;
      case 'images-to-pdf':
        return <ImagesToPdfTool />;
      case 'preview':
        return <PreviewTool />;
      case 'dashboard':
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] dark:bg-[#0B0D12] text-slate-900 dark:text-slate-100">
      <Sidebar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        <Header onOpenMobileNav={() => setMobileNavOpen(true)} />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {renderActiveView()}
        </main>
      </div>

      <PdfPreviewModal target={previewTarget} onClose={() => setPreviewTarget(null)} />
      <ToastContainer />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <>
      <ThemeProvider>
        <ToastProvider>
          <WorkspaceProvider>
            <WorkspaceShell />
          </WorkspaceProvider>
        </ToastProvider>
      </ThemeProvider>
      <Analytics />
    </>
  );
};

export default App;
