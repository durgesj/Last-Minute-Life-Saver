/**
 * src/components/workspace/WorkspaceTopbar.tsx
 *
 * Notion-style 44px top bar.
 * Contains sidebar toggle, breadcrumb navigation, favorite star, full-width toggle,
 * page actions menu, save indicator, and "Ask AI" pill button.
 */

import React, { useState, useRef, useEffect } from "react";
import {
  Menu,
  ChevronRight,
  Star,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Sparkles,
  Trash2,
  Copy,
  Download,
  Share2,
  Edit2,
  Check,
  Home
} from "lucide-react";
import { WorkspacePage } from "../../types";

interface WorkspaceTopbarProps {
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  activePage: WorkspacePage | null;
  allPages: WorkspacePage[];
  onSelectPage: (pageId: string | null) => void;
  onToggleFavorite?: (pageId: string, current: boolean) => void;
  onToggleFullWidth?: (pageId: string, current: boolean) => void;
  onDeletePage?: (pageId: string) => void;
  onDuplicatePage?: (page: WorkspacePage) => void;
  onOpenAiDrawer: () => void;
  saveStatus?: "saved" | "saving" | "error";
}

export default function WorkspaceTopbar({
  isSidebarOpen,
  onToggleSidebar,
  activePage,
  allPages,
  onSelectPage,
  onToggleFavorite,
  onToggleFullWidth,
  onDeletePage,
  onDuplicatePage,
  onOpenAiDrawer,
  saveStatus = "saved",
}: WorkspaceTopbarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isMenuOpen]);

  // Compute breadcrumbs path
  const breadcrumbTrail: WorkspacePage[] = [];
  if (activePage) {
    let curr: WorkspacePage | undefined = activePage;
    while (curr) {
      breadcrumbTrail.unshift(curr);
      if (!curr.parentId) break;
      curr = allPages.find((p) => p.id === curr?.parentId);
    }
  }

  const handleExportMarkdown = () => {
    if (!activePage) return;
    const content = [
      `# ${activePage.title}`,
      "",
      ...(activePage.blocks || []).map((b) => {
        if (b.type === "heading_1") return `# ${b.content}`;
        if (b.type === "heading_2") return `## ${b.content}`;
        if (b.type === "heading_3") return `### ${b.content}`;
        if (b.type === "bullet_list") return `- ${b.content}`;
        if (b.type === "numbered_list") return `1. ${b.content}`;
        if (b.type === "checklist") return `- [${b.checked ? "x" : " "}] ${b.content}`;
        if (b.type === "quote") return `> ${b.content}`;
        if (b.type === "code") return `\`\`\`\n${b.content}\n\`\`\``;
        if (b.type === "divider") return `---`;
        return b.content;
      }),
    ].join("\n\n");

    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activePage.title.replace(/[^a-zA-Z0-9_-]/g, "_") || "untitled"}.md`;
    link.click();
    URL.revokeObjectURL(url);
    setIsMenuOpen(false);
  };

  return (
    <header className="h-11 px-3 border-b border-[#e9e9e6] flex items-center justify-between bg-white text-[#37352f] shrink-0 z-20">
      {/* Left: Sidebar toggle & Breadcrumbs */}
      <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
        <button
          onClick={onToggleSidebar}
          className="p-1.5 text-[#787774] hover:text-[#37352f] hover:bg-[#f1f1ef] rounded-md transition-colors cursor-pointer shrink-0"
          title={isSidebarOpen ? "Collapse sidebar (Ctrl+\\)" : "Expand sidebar (Ctrl+\\)"}
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1 text-xs text-[#787774] min-w-0 overflow-hidden">
          <button
            onClick={() => onSelectPage(null)}
            className="flex items-center gap-1 px-1.5 py-1 rounded hover:bg-[#f1f1ef] text-[#787774] hover:text-[#37352f] transition-colors truncate cursor-pointer shrink-0"
            title="Workspace Home"
          >
            <Home className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Workspace</span>
          </button>

          {breadcrumbTrail.length > 0 && (
            <ChevronRight className="h-3 w-3 text-[#9b9a97] shrink-0" />
          )}

          {breadcrumbTrail.map((page, index) => {
            const isLast = index === breadcrumbTrail.length - 1;
            return (
              <React.Fragment key={page.id}>
                {index > 0 && <ChevronRight className="h-3 w-3 text-[#9b9a97] shrink-0" />}
                <button
                  onClick={() => onSelectPage(page.id)}
                  className={`flex items-center gap-1 px-1.5 py-1 rounded transition-colors truncate max-w-[140px] sm:max-w-[200px] cursor-pointer ${
                    isLast
                      ? "font-medium text-[#37352f] hover:bg-[#f1f1ef]"
                      : "text-[#787774] hover:text-[#37352f] hover:bg-[#f1f1ef]"
                  }`}
                  title={page.title || "Untitled"}
                >
                  <span className="text-xs shrink-0">{page.icon || "📄"}</span>
                  <span className="truncate">{page.title || "Untitled"}</span>
                </button>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Right: Controls & Actions */}
      <div className="flex items-center gap-1 shrink-0 ml-2">
        {/* Subtle Save Indicator */}
        {activePage && (
          <div className="hidden sm:flex items-center text-[11px] text-[#9b9a97] px-1 mr-1">
            {saveStatus === "saving" && (
              <span className="flex items-center gap-1 text-[#787774]">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping" />
                Saving...
              </span>
            )}
            {saveStatus === "error" && (
              <span className="text-rose-600 font-medium">Failed to save</span>
            )}
          </div>
        )}

        {/* Favorite Star */}
        {activePage && onToggleFavorite && (
          <button
            onClick={() => onToggleFavorite(activePage.id, !!activePage.isFavorite)}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              activePage.isFavorite
                ? "text-amber-500 hover:bg-amber-50"
                : "text-[#787774] hover:text-[#37352f] hover:bg-[#f1f1ef]"
            }`}
            title={activePage.isFavorite ? "Remove from Favorites" : "Add to Favorites"}
          >
            <Star
              className={`h-4 w-4 ${activePage.isFavorite ? "fill-amber-500" : ""}`}
            />
          </button>
        )}

        {/* Full-width Toggle */}
        {activePage && onToggleFullWidth && (
          <button
            onClick={() => onToggleFullWidth(activePage.id, !!activePage.fullWidth)}
            className="p-1.5 text-[#787774] hover:text-[#37352f] hover:bg-[#f1f1ef] rounded-md transition-colors cursor-pointer hidden md:flex items-center"
            title={activePage.fullWidth ? "Standard Width (760px)" : "Full Width Canvas"}
          >
            {activePage.fullWidth ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        )}

        {/* Page Options Dropdown */}
        {activePage && (
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-1.5 text-[#787774] hover:text-[#37352f] hover:bg-[#f1f1ef] rounded-md transition-colors cursor-pointer"
              title="Page Options"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {isMenuOpen && (
              <div className="absolute right-0 mt-1 w-52 bg-white rounded-lg shadow-xl border border-[#e9e9e6] py-1 text-xs text-[#37352f] z-30 animate-in fade-in duration-100">
                {onToggleFavorite && (
                  <button
                    onClick={() => {
                      onToggleFavorite(activePage.id, !!activePage.isFavorite);
                      setIsMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#f1f1ef] transition-colors cursor-pointer"
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        activePage.isFavorite ? "fill-amber-500 text-amber-500" : "text-[#787774]"
                      }`}
                    />
                    <span>{activePage.isFavorite ? "Remove from Favorites" : "Add to Favorites"}</span>
                  </button>
                )}

                {onToggleFullWidth && (
                  <button
                    onClick={() => {
                      onToggleFullWidth(activePage.id, !!activePage.fullWidth);
                      setIsMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#f1f1ef] transition-colors cursor-pointer"
                  >
                    <Maximize2 className="h-3.5 w-3.5 text-[#787774]" />
                    <span>{activePage.fullWidth ? "Standard width" : "Full width"}</span>
                  </button>
                )}

                {onDuplicatePage && (
                  <button
                    onClick={() => {
                      onDuplicatePage(activePage);
                      setIsMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#f1f1ef] transition-colors cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5 text-[#787774]" />
                    <span>Duplicate page</span>
                  </button>
                )}

                <button
                  onClick={handleExportMarkdown}
                  className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#f1f1ef] transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-[#787774]" />
                  <span>Export as Markdown</span>
                </button>

                {onDeletePage && (
                  <>
                    <div className="h-px bg-[#e9e9e6] my-1" />
                    <button
                      onClick={() => {
                        if (confirm(`Are you sure you want to delete "${activePage.title}"?`)) {
                          onDeletePage(activePage.id);
                        }
                        setIsMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-rose-50 text-rose-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      <span>Delete page</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Ask Fogg AI Pill Button */}
        <button
          onClick={onOpenAiDrawer}
          className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 transition-colors cursor-pointer shadow-2xs"
          title="Open contextual Fogg AI Assistant"
        >
          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
          <span className="hidden sm:inline">Ask AI</span>
        </button>
      </div>
    </header>
  );
}
