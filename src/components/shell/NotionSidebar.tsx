/**
 * src/components/shell/NotionSidebar.tsx
 *
 * Full Notion Workspace Sidebar for Fogg AI.
 * Contains Workspace Switcher, Quick Actions (Search, Home, Ask AI),
 * Primary Navigation (Tasks, Goals, Focus, History), Favorites section,
 * Recursive Private Pages tree, and Utility section (Templates, Trash, Settings).
 */

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Search,
  Sparkles,
  Home,
  CheckSquare,
  Target,
  Zap,
  Clock,
  Settings as SettingsIcon,
  Plus,
  ChevronRight,
  ChevronDown,
  Star,
  MoreHorizontal,
  Trash2,
  Copy,
  Edit2,
  FolderPlus,
  LayoutTemplate,
  ChevronLeft,
  User as UserIcon,
  Paperclip,
  Loader2
} from "lucide-react";
import { WorkspacePage, Workspace } from "../../types";
import { User } from "../../lib/auth";

interface NotionSidebarProps {
  user: User | null;
  workspace: Workspace | null;
  pages: WorkspacePage[];
  activeView: string; // "home" | "tasks" | "goals" | "history" | "settings" | "document"
  activePageId: string | null;
  onNavigateView: (view: string) => void;
  onSelectPage: (pageId: string) => void;
  onCreatePage: (parentId?: string | null) => void;
  onDeletePage: (pageId: string) => void;
  onRenamePage: (pageId: string, newTitle: string) => void;
  onToggleFavorite?: (pageId: string, current: boolean) => void;
  onOpenSearch: () => void;
  onOpenAiDrawer: () => void;
  onOpenTemplates: () => void;
  onOpenTrash: () => void;
  onUploadFile?: (file: File) => Promise<any>;
  isOpen: boolean;
  onToggleSidebar: () => void;
}

export default function NotionSidebar({
  user,
  workspace,
  pages,
  activeView,
  activePageId,
  onNavigateView,
  onSelectPage,
  onCreatePage,
  onDeletePage,
  onRenamePage,
  onToggleFavorite,
  onOpenSearch,
  onOpenAiDrawer,
  onOpenTemplates,
  onOpenTrash,
  onUploadFile,
  isOpen,
  onToggleSidebar,
}: NotionSidebarProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [contextMenuPageId, setContextMenuPageId] = useState<string | null>(null);
  const [isFavoritesOpen, setIsFavoritesOpen] = useState(true);
  const [isPrivateOpen, setIsPrivateOpen] = useState(true);
  const [isSidebarUploading, setIsSidebarUploading] = useState(false);
  const sidebarFileInputRef = useRef<HTMLInputElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  const handleSidebarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUploadFile) return;
    setIsSidebarUploading(true);
    try {
      await onUploadFile(file);
    } catch (err) {
      console.error("Sidebar file upload failed:", err);
    } finally {
      setIsSidebarUploading(false);
      if (sidebarFileInputRef.current) sidebarFileInputRef.current.value = "";
    }
  };

  // Close context menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenuPageId(null);
      }
    };
    if (contextMenuPageId) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [contextMenuPageId]);

  const toggleExpand = (pageId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedIds((prev) => ({ ...prev, [pageId]: !prev[pageId] }));
  };

  // Build recursive tree map
  const { rootPages, childrenMap, favoritePages } = useMemo(() => {
    const map: Record<string, WorkspacePage[]> = {};
    const roots: WorkspacePage[] = [];
    const favorites: WorkspacePage[] = [];

    pages.forEach((p) => {
      if (p.isFavorite) {
        favorites.push(p);
      }
      if (!p.parentId) {
        roots.push(p);
      } else {
        if (!map[p.parentId]) map[p.parentId] = [];
        map[p.parentId].push(p);
      }
    });

    return { rootPages: roots, childrenMap: map, favoritePages: favorites };
  }, [pages]);

  const handleStartRename = (page: WorkspacePage, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingPageId(page.id);
    setEditingTitle(page.title);
    setContextMenuPageId(null);
  };

  const handleSaveRename = (pageId: string) => {
    if (editingTitle.trim()) {
      onRenamePage(pageId, editingTitle.trim());
    }
    setEditingPageId(null);
  };

  // Render tree item
  const renderTreeItem = (page: WorkspacePage, depth = 0) => {
    const children = childrenMap[page.id] || [];
    const hasChildren = children.length > 0;
    const isExpanded = expandedIds[page.id] ?? false;
    const isActive = activeView === "document" && activePageId === page.id;
    const isEditing = editingPageId === page.id;

    return (
      <div key={page.id} className="select-none">
        <div
          onClick={() => {
            if (!isEditing) onSelectPage(page.id);
          }}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
          className={`group flex items-center justify-between py-1 pr-2 rounded-md text-xs transition-colors cursor-pointer relative ${
            isActive
              ? "bg-[#eaeae7] text-[#37352f] font-medium"
              : "text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f]"
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {hasChildren ? (
              <button
                onClick={(e) => toggleExpand(page.id, e)}
                className="p-0.5 hover:bg-[#eaeae7] rounded text-[#9b9a97] hover:text-[#37352f] transition-colors"
              >
                <ChevronRight
                  className={`h-3 w-3 transition-transform ${
                    isExpanded ? "rotate-90" : ""
                  }`}
                />
              </button>
            ) : (
              <span className="w-4 shrink-0" />
            )}

            <span className="text-xs shrink-0">{page.icon || "📄"}</span>

            {isEditing ? (
              <input
                type="text"
                value={editingTitle}
                onChange={(e) => setEditingTitle(e.target.value)}
                onBlur={() => handleSaveRename(page.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSaveRename(page.id);
                  if (e.key === "Escape") setEditingPageId(null);
                }}
                autoFocus
                onClick={(e) => e.stopPropagation()}
                className="flex-1 bg-white border border-indigo-400 rounded px-1 py-0.5 text-xs text-[#37352f] outline-none"
              />
            ) : (
              <span className="truncate flex-1">{page.title || "Untitled"}</span>
            )}
          </div>

          {!isEditing && (
            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedIds((prev) => ({ ...prev, [page.id]: true }));
                  onCreatePage(page.id);
                }}
                className="p-1 hover:bg-[#eaeae7] rounded text-[#787774] hover:text-[#37352f]"
                title="Add subpage"
              >
                <Plus className="h-3 w-3" />
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setContextMenuPageId(contextMenuPageId === page.id ? null : page.id);
                }}
                className="p-1 hover:bg-[#eaeae7] rounded text-[#787774] hover:text-[#37352f]"
                title="Page options"
              >
                <MoreHorizontal className="h-3 w-3" />
              </button>
            </div>
          )}

          {contextMenuPageId === page.id && (
            <div
              ref={contextMenuRef}
              onClick={(e) => e.stopPropagation()}
              className="absolute right-2 top-7 w-48 bg-white rounded-lg shadow-xl border border-[#e9e9e6] py-1 text-xs text-[#37352f] z-50 animate-in fade-in duration-100"
            >
              <button
                onClick={() => {
                  setExpandedIds((prev) => ({ ...prev, [page.id]: true }));
                  onCreatePage(page.id);
                  setContextMenuPageId(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#f1f1ef]"
              >
                <Plus className="h-3 w-3 text-[#787774]" /> Add subpage
              </button>

              <button
                onClick={(e) => handleStartRename(page, e)}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#f1f1ef]"
              >
                <Edit2 className="h-3 w-3 text-[#787774]" /> Rename
              </button>

              {onToggleFavorite && (
                <button
                  onClick={() => {
                    onToggleFavorite(page.id, !!page.isFavorite);
                    setContextMenuPageId(null);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#f1f1ef]"
                >
                  <Star
                    className={`h-3 w-3 ${
                      page.isFavorite ? "fill-amber-500 text-amber-500" : "text-[#787774]"
                    }`}
                  />
                  {page.isFavorite ? "Remove from Favorites" : "Add to Favorites"}
                </button>
              )}

              <div className="h-px bg-[#e9e9e6] my-1" />

              <button
                onClick={() => {
                  onDeletePage(page.id);
                  setContextMenuPageId(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-rose-50 text-rose-600"
              >
                <Trash2 className="h-3 w-3 text-rose-600" /> Move to Trash
              </button>
            </div>
          )}
        </div>

        {hasChildren && isExpanded && (
          <div>{children.map((child) => renderTreeItem(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <aside className="w-64 bg-[#f7f7f5] border-r border-[#e9e9e6] h-full flex flex-col shrink-0 select-none text-[#37352f] z-30 transition-all duration-200">
      {/* 1. Workspace Switcher & Collapse */}
      <div className="h-11 px-3 border-b border-[#e9e9e6] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-5 w-5 rounded bg-indigo-600 flex items-center justify-center text-white text-[11px] font-bold shrink-0">
            {workspace?.name ? workspace.name.charAt(0).toUpperCase() : "F"}
          </div>
          <span className="text-xs font-semibold text-[#37352f] truncate">
            {workspace?.name || "Fogg AI Workspace"}
          </span>
        </div>

        <button
          onClick={onToggleSidebar}
          className="p-1 hover:bg-[#eaeae7] rounded text-[#787774] hover:text-[#37352f] transition-colors cursor-pointer"
          title="Collapse sidebar (Ctrl+\)"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      {/* 2. Scrollable Navigation List */}
      <div className="flex-1 overflow-y-auto px-2 py-3 notion-scrollbar space-y-4">
        {/* Quick Actions */}
        <div className="space-y-0.5">
          <button
            onClick={onOpenSearch}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              <span>Search</span>
            </div>
            <kbd className="text-[10px] bg-white border border-[#e9e9e6] px-1.5 py-0.2 rounded text-[#9b9a97]">
              Ctrl+K
            </kbd>
          </button>

          <button
            onClick={() => onNavigateView("home")}
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
              activeView === "home"
                ? "bg-[#eaeae7] text-[#37352f] font-medium"
                : "text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f]"
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            <span>Home</span>
          </button>

          <button
            onClick={onOpenAiDrawer}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-indigo-700 hover:bg-indigo-50 font-medium transition-colors cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            <span>Ask Fogg AI</span>
          </button>

          {onUploadFile && (
            <>
              <input
                ref={sidebarFileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md"
                onChange={handleSidebarFileChange}
                className="hidden"
              />
              <button
                onClick={() => sidebarFileInputRef.current?.click()}
                disabled={isSidebarUploading}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f] transition-colors cursor-pointer disabled:opacity-50"
                title="Upload PDF, written notes scan/photo, or text document"
              >
                {isSidebarUploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                ) : (
                  <Paperclip className="h-3.5 w-3.5" />
                )}
                <span>{isSidebarUploading ? "Transcribing..." : "Import PDF / Notes"}</span>
              </button>
            </>
          )}
        </div>

        {/* Primary Destinations */}
        <div className="space-y-0.5">
          <div className="px-2 py-1 text-[10px] font-semibold text-[#9b9a97] uppercase tracking-wider">
            Workspace
          </div>

          <button
            onClick={() => onNavigateView("tasks")}
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
              activeView === "tasks"
                ? "bg-[#eaeae7] text-[#37352f] font-medium"
                : "text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f]"
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5 text-indigo-600" />
            <span>Tasks & Actions</span>
          </button>

          <button
            onClick={() => onNavigateView("goals")}
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
              activeView === "goals"
                ? "bg-[#eaeae7] text-[#37352f] font-medium"
                : "text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f]"
            }`}
          >
            <Target className="h-3.5 w-3.5 text-rose-500" />
            <span>Active Goals</span>
          </button>

          <button
            onClick={() => onNavigateView("focus")}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f] transition-colors cursor-pointer"
          >
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            <span>Smart Focus Mode</span>
          </button>

          <button
            onClick={() => onNavigateView("history")}
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
              activeView === "history"
                ? "bg-[#eaeae7] text-[#37352f] font-medium"
                : "text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f]"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Focus History</span>
          </button>
        </div>

        {/* Favorites Section */}
        {favoritePages.length > 0 && (
          <div className="space-y-0.5">
            <button
              onClick={() => setIsFavoritesOpen(!isFavoritesOpen)}
              className="w-full flex items-center justify-between px-2 py-1 text-[10px] font-semibold text-[#9b9a97] uppercase tracking-wider hover:text-[#37352f]"
            >
              <div className="flex items-center gap-1">
                <ChevronRight
                  className={`h-3 w-3 transition-transform ${
                    isFavoritesOpen ? "rotate-90" : ""
                  }`}
                />
                <span>Favorites</span>
              </div>
              <span className="text-[10px] font-normal">{favoritePages.length}</span>
            </button>

            {isFavoritesOpen &&
              favoritePages.map((page) => (
                <div
                  key={`fav-${page.id}`}
                  onClick={() => onSelectPage(page.id)}
                  className={`flex items-center gap-2 px-3 py-1 rounded-md text-xs transition-colors cursor-pointer ${
                    activeView === "document" && activePageId === page.id
                      ? "bg-[#eaeae7] text-[#37352f] font-medium"
                      : "text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f]"
                  }`}
                >
                  <span className="text-xs">{page.icon || "📄"}</span>
                  <span className="truncate flex-1">{page.title || "Untitled"}</span>
                </div>
              ))}
          </div>
        )}

        {/* Private Pages Section */}
        <div className="space-y-0.5">
          <div className="flex items-center justify-between px-2 py-1">
            <button
              onClick={() => setIsPrivateOpen(!isPrivateOpen)}
              className="flex items-center gap-1 text-[10px] font-semibold text-[#9b9a97] uppercase tracking-wider hover:text-[#37352f]"
            >
              <ChevronRight
                className={`h-3 w-3 transition-transform ${
                  isPrivateOpen ? "rotate-90" : ""
                }`}
              />
              <span>Private Pages</span>
            </button>

            <button
              onClick={() => onCreatePage(null)}
              className="p-0.5 hover:bg-[#eaeae7] rounded text-[#9b9a97] hover:text-[#37352f] transition-colors cursor-pointer"
              title="Add a page"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {isPrivateOpen && (
            <div className="space-y-0.5">
              {rootPages.length === 0 ? (
                <div className="px-3 py-2 text-xs text-[#9b9a97] italic">
                  No pages yet. Click + to create one.
                </div>
              ) : (
                rootPages.map((page) => renderTreeItem(page, 0))
              )}
            </div>
          )}
        </div>

        {/* Utility Section */}
        <div className="space-y-0.5 pt-2 border-t border-[#e9e9e6]">
          <button
            onClick={onOpenTemplates}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f] transition-colors cursor-pointer"
          >
            <LayoutTemplate className="h-3.5 w-3.5 text-[#9b9a97]" />
            <span>Templates</span>
          </button>

          <button
            onClick={onOpenTrash}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f] transition-colors cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5 text-[#9b9a97]" />
            <span>Trash</span>
          </button>

          <button
            onClick={() => onNavigateView("settings")}
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
              activeView === "settings"
                ? "bg-[#eaeae7] text-[#37352f] font-medium"
                : "text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f]"
            }`}
          >
            <SettingsIcon className="h-3.5 w-3.5" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* 3. Footer Profile */}
      <div
        onClick={() => onNavigateView("settings")}
        className="p-3 border-t border-[#e9e9e6] flex items-center justify-between text-xs text-[#787774] shrink-0 bg-[#f7f7f5] hover:bg-[#eaeae7] cursor-pointer transition-colors"
        title="Open Settings & Account"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-6 w-6 rounded-full bg-[#e9e9e6] flex items-center justify-center text-[#37352f] shrink-0 text-xs font-medium">
            {user?.displayName ? user.displayName.charAt(0) : "G"}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#37352f] truncate">
              {user?.displayName || "Guest Explorer"}
            </div>
            <div className="text-[10px] text-[#9b9a97] truncate">
              {user?.isGuest ? "Guest Mode" : user?.email || "Signed in"}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
