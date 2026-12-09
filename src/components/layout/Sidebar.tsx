import React from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { PDF_TOOLS, TOOL_CATEGORIES } from '../../data/tools';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ToolIcon } from '../common/ToolIcon';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const { activeTool, setActiveTool, recentFiles } = useWorkspace();

  const handleSelect = (id: Parameters<typeof setActiveTool>[0]) => {
    setActiveTool(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#0F1219] border-r border-slate-200/90 dark:border-slate-800/90 w-64 select-none">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer group"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-sm shadow-indigo-500/25 group-hover:scale-105 transition-transform">
            <svg className="w-4.5 h-4.5 text-white" viewBox="0 0 24 24" fill="none">
              <path
                d="M6 4.5C6 3.67157 6.67157 3 7.5 3H14.5L19 7.5V19.5C19 20.3284 18.3284 21 17.5 21H7.5C6.67157 21 6 20.3284 6 19.5V4.5Z"
                fill="currentColor"
                fillOpacity="0.95"
              />
              <path d="M14.5 3L19 7.5H15.5C14.9477 7.5 14.5 7.05228 14.5 6.5V3Z" fill="#C7D2FE" />
              <path
                d="M9.5 12H15.5M9.5 15H15.5M9.5 18H13"
                stroke="#4F46E5"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div>
            <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-white leading-none">
              PaperCraft
            </span>
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
              PDF Workspace
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div>
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-all cursor-pointer ${
              activeTool === 'dashboard'
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <ToolIcon toolId="dashboard" className="w-4 h-4" />
              Dashboard
            </span>
            {recentFiles.length > 0 && (
              <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                {recentFiles.length}
              </span>
            )}
          </button>
        </div>

        {TOOL_CATEGORIES.map((category) => {
          const items = PDF_TOOLS.filter((t) => t.category === category.id);
          return (
            <div key={category.id} className="space-y-1">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {category.label}
              </p>
              <div className="space-y-0.5">
                {items.map((tool) => {
                  const active = activeTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => handleSelect(tool.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <ToolIcon
                        toolId={tool.id}
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-indigo-600 dark:text-indigo-400' : ''
                        }`}
                      />
                      <span className="truncate">{tool.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Local privacy badge */}
      <div className="p-3 border-t border-slate-100 dark:border-slate-800/80 shrink-0">
        <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-3 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              100% Client-Side
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
              Zero server uploads. Your PDFs never leave your device.
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{navContent}</aside>

      {/* Mobile overlay drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full shadow-2xl">{navContent}</div>
        </div>
      )}
    </>
  );
};
