/**
 * src/components/workspace/ai/TaskSuggestionReviewModal.tsx
 *
 * User Approval & Editing Modal for AI-Generated Task Suggestions.
 * Ensures the user has 100% control: edit title, tiny first action,
 * adjust time estimates, and approve/reject individual items before creation.
 */

import React, { useState, useEffect } from "react";
import { X, CheckCircle2, Clock, Sparkles, Check, Edit2, Zap, AlertTriangle } from "lucide-react";
import { WorkspaceTaskSuggestion } from "../../../types";

interface TaskSuggestionReviewModalProps {
  isOpen: boolean;
  pageTitle: string;
  suggestions: WorkspaceTaskSuggestion[];
  onClose: () => void;
  onApproveTasks: (approvedSuggestions: WorkspaceTaskSuggestion[]) => void;
}

export default function TaskSuggestionReviewModal({
  isOpen,
  pageTitle,
  suggestions: initialSuggestions,
  onClose,
  onApproveTasks,
}: TaskSuggestionReviewModalProps) {
  const [items, setItems] = useState<WorkspaceTaskSuggestion[]>(
    initialSuggestions.map((s) => ({ ...s, approved: true }))
  );
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setItems(initialSuggestions.map((s) => ({ ...s, approved: true })));
      setEditingId(null);
    }
  }, [isOpen, initialSuggestions]);

  if (!isOpen) return null;

  const toggleApproval = (tempId: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.temporaryId === tempId ? { ...item, approved: !item.approved } : item
      )
    );
  };

  const handleUpdateItem = (tempId: string, updates: Partial<WorkspaceTaskSuggestion>) => {
    setItems((prev) =>
      prev.map((item) => (item.temporaryId === tempId ? { ...item, ...updates } : item))
    );
  };

  const approvedList = items.filter((i) => i.approved);

  const handleConfirm = () => {
    onApproveTasks(approvedList);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-start justify-between bg-slate-50/60">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-150 text-indigo-700 text-[10px] font-bold uppercase tracking-wider mb-1.5">
              <Sparkles className="h-3 w-3 text-indigo-600" />
              AI Task Review
            </div>
            <h3 className="text-lg font-bold text-slate-900 tracking-tight">
              Approve Actions from "{pageTitle}"
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Review and edit these suggested actions. Only approved items will be added to your execution queue.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {items.length === 0 ? (
            <div className="text-center py-8 space-y-3">
              <p className="text-xs text-slate-500">
                No actionable tasks were identified. You can add more notes or strategic steps to your document first.
              </p>
              <button
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          ) : (
            items.map((item) => {
              const isEditing = editingId === item.temporaryId;
              return (
                <div
                  key={item.temporaryId}
                  className={`p-3.5 rounded-xl border transition-all ${
                    item.approved
                      ? "bg-white border-indigo-200 shadow-sm"
                      : "bg-slate-50 border-slate-200 opacity-60"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={Boolean(item.approved)}
                      onChange={() => toggleApproval(item.temporaryId)}
                      className="mt-1 h-4 w-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />

                    <div className="flex-1 min-w-0">
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) =>
                              handleUpdateItem(item.temporaryId, { title: e.target.value })
                            }
                            className="w-full text-xs font-bold px-2 py-1 bg-white border border-indigo-300 rounded focus:outline-none"
                            placeholder="Action title"
                          />
                          <input
                            type="text"
                            value={item.tinyFirstAction}
                            onChange={(e) =>
                              handleUpdateItem(item.temporaryId, {
                                tinyFirstAction: e.target.value,
                              })
                            }
                            className="w-full text-[11px] px-2 py-1 bg-white border border-slate-200 rounded focus:outline-none"
                            placeholder="Tiny 2-minute starting step"
                          />
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-slate-500 font-medium">Minutes:</span>
                            <input
                              type="number"
                              min={1}
                              max={60}
                              value={item.estimatedMinutes}
                              onChange={(e) =>
                                handleUpdateItem(item.temporaryId, {
                                  estimatedMinutes: Number(e.target.value) || 10,
                                })
                              }
                              className="w-16 text-xs px-2 py-0.5 border border-slate-200 rounded"
                            />
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 ml-auto"
                            >
                              Done Editing
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-slate-800">{item.title}</h4>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-semibold text-slate-400 flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {item.estimatedMinutes}m
                              </span>
                              <button
                                onClick={() => setEditingId(item.temporaryId)}
                                className="p-1 text-slate-400 hover:text-indigo-600 cursor-pointer"
                                title="Edit action"
                              >
                                <Edit2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                          {item.tinyFirstAction && (
                            <p className="text-[11px] text-slate-500 mt-1">
                              <strong className="text-indigo-600 font-semibold">First step:</strong>{" "}
                              {item.tinyFirstAction}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <span className="text-xs text-slate-500 font-medium">
            {approvedList.length} of {items.length} actions selected
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={approvedList.length === 0}
              className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold shadow-sm shadow-indigo-600/10 cursor-pointer transition-colors"
            >
              Approve & Create {approvedList.length} Actions
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
