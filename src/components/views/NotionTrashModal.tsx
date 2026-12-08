/**
 * src/components/views/NotionTrashModal.tsx
 *
 * Notion-style Trash popover / modal.
 * Lists soft-deleted pages, with one-click Restore and Permanent Delete actions.
 */

import React, { useState, useEffect } from "react";
import { X, Trash2, RotateCcw, AlertCircle, FileText } from "lucide-react";
import { WorkspacePage } from "../../types";
import { listTrashPages, restorePage, deletePage } from "../../lib/workspaceService";
import { User } from "../../lib/auth";

interface NotionTrashModalProps {
  isOpen: boolean;
  user: User | null;
  workspaceId: string;
  onClose: () => void;
  onPageRestored: (page: WorkspacePage) => void;
}

export default function NotionTrashModal({
  isOpen,
  user,
  workspaceId,
  onClose,
  onPageRestored,
}: NotionTrashModalProps) {
  const [trashPages, setTrashPages] = useState<WorkspacePage[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadTrash();
    }
  }, [isOpen, workspaceId]);

  const loadTrash = async () => {
    setLoading(true);
    try {
      const pages = await listTrashPages(workspaceId, user);
      setTrashPages(pages);
    } catch (err) {
      console.error("Failed to load trash:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (pageId: string) => {
    try {
      const restored = await restorePage(user, pageId);
      if (restored) {
        setTrashPages((prev) => prev.filter((p) => p.id !== pageId));
        onPageRestored(restored);
      }
    } catch (err) {
      console.error("Failed to restore page:", err);
    }
  };

  const handlePermanentDelete = async (pageId: string) => {
    if (!confirm("Permanently delete this page? This cannot be undone.")) return;
    try {
      await deletePage(user, pageId);
      setTrashPages((prev) => prev.filter((p) => p.id !== pageId));
    } catch (err) {
      console.error("Failed to permanently delete page:", err);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-lg bg-white rounded-xl shadow-2xl border border-[#e9e9e6] overflow-hidden flex flex-col max-h-[75vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#e9e9e6] flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            <Trash2 className="h-4 w-4 text-[#787774]" />
            <h2 className="text-sm font-bold text-[#37352f]">Trash</h2>
            <span className="text-xs text-[#9b9a97] bg-[#f1f1ef] px-2 py-0.5 rounded-full">
              {trashPages.length}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-[#787774] hover:text-[#37352f] hover:bg-[#f1f1ef] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 notion-scrollbar">
          {loading ? (
            <div className="py-12 text-center text-xs text-[#787774]">
              Loading deleted items...
            </div>
          ) : trashPages.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#9b9a97]">
              Trash is empty.
            </div>
          ) : (
            <div className="space-y-1.5">
              {trashPages.map((page) => (
                <div
                  key={page.id}
                  className="flex items-center justify-between p-2.5 rounded-lg border border-[#e9e9e6] hover:bg-[#f7f7f5] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="text-base shrink-0">{page.icon || "📄"}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#37352f] truncate">
                        {page.title || "Untitled"}
                      </div>
                      <div className="text-[10px] text-[#9b9a97]">
                        Deleted {page.deletedAt ? new Date(page.deletedAt).toLocaleDateString() : ""}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 ml-2">
                    <button
                      onClick={() => handleRestore(page.id)}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs text-indigo-600 hover:bg-indigo-50 rounded font-medium transition-colors cursor-pointer"
                      title="Restore page to workspace"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Restore</span>
                    </button>
                    <button
                      onClick={() => handlePermanentDelete(page.id)}
                      className="p-1 text-[#9b9a97] hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                      title="Delete permanently"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#e9e9e6] bg-[#f7f7f5] text-xs text-[#787774] flex justify-end">
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-md hover:bg-[#eaeae7] text-[#37352f] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
