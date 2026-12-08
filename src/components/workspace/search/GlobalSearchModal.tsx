/**
 * src/components/workspace/search/GlobalSearchModal.tsx
 *
 * Notion-style Cmd+K Quick Search Dialog.
 * Searches pages by title and content, and searches linked tasks.
 * Supports keyboard navigation (Up, Down, Enter, Esc).
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import { Search, FileText, CheckCircle2, Circle, ArrowRight, X } from "lucide-react";
import { WorkspacePage, Task } from "../../../types";

interface GlobalSearchModalProps {
  isOpen: boolean;
  pages: WorkspacePage[];
  tasks: Task[];
  onClose: () => void;
  onSelectPage: (pageId: string) => void;
  onStartFocus: (task: Task) => void;
}

export default function GlobalSearchModal({
  isOpen,
  pages,
  tasks,
  onClose,
  onSelectPage,
  onStartFocus,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const results = useMemo(() => {
    if (!query.trim()) {
      // Recent pages and pending tasks
      const recentPages = pages.slice(0, 5).map((p) => ({
        type: "page" as const,
        id: p.id,
        title: p.title || "Untitled",
        icon: p.icon || "📄",
        subtitle: `${p.blocks?.length || 0} blocks`,
        page: p,
      }));
      const activeTasks = tasks
        .filter((t) => t.status !== "completed")
        .slice(0, 3)
        .map((t) => ({
          type: "task" as const,
          id: t.id,
          title: t.title,
          icon: "🎯",
          subtitle: t.tinyFirstAction ? `Action: ${t.tinyFirstAction}` : "Focus task",
          task: t,
        }));
      return [...recentPages, ...activeTasks];
    }

    const q = query.toLowerCase();
    const matchedPages = pages
      .filter((p) => {
        const titleMatch = p.title.toLowerCase().includes(q);
        const blockMatch = p.blocks?.some((b) => b.content.toLowerCase().includes(q));
        return titleMatch || blockMatch;
      })
      .map((p) => ({
        type: "page" as const,
        id: p.id,
        title: p.title || "Untitled",
        icon: p.icon || "📄",
        subtitle: `Page • ${p.blocks?.length || 0} blocks`,
        page: p,
      }));

    const matchedTasks = tasks
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.tinyFirstAction && t.tinyFirstAction.toLowerCase().includes(q))
      )
      .map((t) => ({
        type: "task" as const,
        id: t.id,
        title: t.title,
        icon: "🎯",
        subtitle: t.tinyFirstAction ? `Action: ${t.tinyFirstAction}` : "Focus task",
        task: t,
      }));

    return [...matchedPages, ...matchedTasks];
  }, [query, pages, tasks]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          results.length > 0 ? (prev - 1 + results.length) % results.length : 0
        );
      } else if (e.key === "Enter") {
        e.preventDefault();
        const selected = results[selectedIndex];
        if (selected) {
          if (selected.type === "page") {
            onSelectPage(selected.page.id);
            onClose();
          } else if (selected.type === "task") {
            onStartFocus(selected.task);
            onClose();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, results, selectedIndex, onClose, onSelectPage, onStartFocus]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-xl bg-white rounded-xl shadow-2xl border border-[#e9e9e6] overflow-hidden flex flex-col max-h-[75vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center px-4 py-3 border-b border-[#e9e9e6] gap-3 bg-white">
          <Search className="h-4 w-4 text-[#787774] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages or focus actions... (Type to filter, Esc to close)"
            className="flex-1 bg-transparent border-none text-sm text-[#37352f] placeholder-[#9b9a97] focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="text-[#9b9a97] hover:text-[#37352f] p-1 rounded hover:bg-[#f1f1ef]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-medium text-[#787774] bg-[#f1f1ef] rounded border border-[#e9e9e6]">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-2 notion-scrollbar">
          {results.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#787774]">
              No pages or actions found for "{query}"
            </div>
          ) : (
            <div className="space-y-0.5">
              <div className="px-2 py-1 text-[11px] font-semibold text-[#9b9a97] uppercase tracking-wider">
                {query.trim() ? "Search Results" : "Recent & Active"}
              </div>
              {results.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <button
                    key={`${item.type}-${item.id}`}
                    onClick={() => {
                      if (item.type === "page") {
                        onSelectPage(item.page.id);
                        onClose();
                      } else {
                        onStartFocus(item.task);
                        onClose();
                      }
                    }}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-left transition-colors cursor-pointer ${
                      isSelected ? "bg-[#f1f1ef]" : "hover:bg-[#f7f7f5]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-base shrink-0">{item.icon}</span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#37352f] truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-[#787774] truncate">
                          {item.subtitle}
                        </div>
                      </div>
                    </div>
                    {item.type === "task" ? (
                      <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 flex items-center gap-1 shrink-0">
                        Start Focus <ArrowRight className="h-3 w-3" />
                      </span>
                    ) : (
                      <span className="text-xs text-[#9b9a97] shrink-0">Open</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2 border-t border-[#e9e9e6] bg-[#f7f7f5] text-[11px] text-[#787774] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1 py-0.5 bg-white border border-[#e9e9e6] rounded text-[10px]">↑</kbd>{" "}
              <kbd className="px-1 py-0.5 bg-white border border-[#e9e9e6] rounded text-[10px]">↓</kbd> navigate
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 bg-white border border-[#e9e9e6] rounded text-[10px]">↵</kbd> select
            </span>
          </div>
          <span>Fogg AI Focus Workspace</span>
        </div>
      </div>
    </div>
  );
}
