/**
 * src/components/workspace/editor/LinkedTasksSection.tsx
 *
 * Notion-style Database View for tasks linked to the current document page.
 * Supports Table and List views, instant status toggle, tiny first action preview,
 * and direct launch into Fogg AI Smart Focus Mode.
 */

import React, { useState } from "react";
import {
  CheckCircle2,
  Circle,
  Clock,
  Zap,
  Plus,
  ArrowRight,
  Sparkles,
  Table,
  List as ListIcon,
  Search,
  Filter
} from "lucide-react";
import { Task } from "../../../types";

interface LinkedTasksSectionProps {
  tasks: Task[];
  pageTitle: string;
  onCreateTask: (title: string, tinyAction?: string, estimatedMinutes?: number) => void;
  onStartFocus: (task: Task) => void;
  onOpenAiExtractor: () => void;
  onToggleTaskComplete?: (taskId: string, currentStatus: string) => void;
}

export default function LinkedTasksSection({
  tasks,
  pageTitle,
  onCreateTask,
  onStartFocus,
  onOpenAiExtractor,
  onToggleTaskComplete,
}: LinkedTasksSectionProps) {
  const [viewMode, setViewMode] = useState<"table" | "list">("table");
  const [searchFilter, setSearchFilter] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newTinyAction, setNewTinyAction] = useState("");
  const [newMinutes, setNewMinutes] = useState(10);

  const completedCount = tasks.filter((t) => t.status === "completed").length;

  const filteredTasks = tasks.filter((t) => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      t.title.toLowerCase().includes(q) ||
      (t.tinyFirstAction && t.tinyFirstAction.toLowerCase().includes(q))
    );
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onCreateTask(newTitle.trim(), newTinyAction.trim() || undefined, newMinutes);
    setNewTitle("");
    setNewTinyAction("");
    setIsAdding(false);
  };

  return (
    <div className="mt-12 pt-8 border-t border-[#e9e9e6]">
      {/* Notion Database Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-base select-none">🎯</span>
            <h3 className="text-base font-bold text-[#37352f] tracking-tight">
              Linked Actions
            </h3>
            <span className="text-xs text-[#787774] bg-[#f1f1ef] px-2 py-0.5 rounded-full font-medium">
              {tasks.length}
            </span>
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center bg-[#f1f1ef] p-0.5 rounded-md text-xs">
            <button
              onClick={() => setViewMode("table")}
              className={`flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer ${
                viewMode === "table"
                  ? "bg-white text-[#37352f] shadow-2xs font-medium"
                  : "text-[#787774] hover:text-[#37352f]"
              }`}
            >
              <Table className="h-3 w-3" /> Table
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer ${
                viewMode === "list"
                  ? "bg-white text-[#37352f] shadow-2xs font-medium"
                  : "text-[#787774] hover:text-[#37352f]"
              }`}
            >
              <ListIcon className="h-3 w-3" /> List
            </button>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenAiExtractor}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 transition-colors cursor-pointer"
            title="Use Gemini to extract action items from this document"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            <span>Extract with AI</span>
          </button>

          <button
            onClick={() => setIsAdding(!isAdding)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-white hover:bg-[#f1f1ef] text-[#37352f] border border-[#e9e9e6] shadow-2xs transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Action</span>
          </button>
        </div>
      </div>

      {/* Inline Quick Add Form */}
      {isAdding && (
        <form
          onSubmit={handleCreateSubmit}
          className="mb-4 p-3.5 rounded-lg border border-[#e9e9e6] bg-[#f7f7f5] animate-in fade-in duration-100"
        >
          <div className="text-xs font-semibold text-[#37352f] mb-2">
            Add Focus Action to "{pageTitle}"
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-2.5">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Action Title (e.g., Draft pitch outline)"
              className="sm:col-span-2 px-3 py-1.5 text-xs bg-white border border-[#e9e9e6] rounded-md text-[#37352f] placeholder-[#9b9a97] focus:outline-none focus:ring-1 focus:ring-indigo-500"
              autoFocus
            />
            <input
              type="text"
              value={newTinyAction}
              onChange={(e) => setNewTinyAction(e.target.value)}
              placeholder="Tiny First Action (MAP)"
              className="px-3 py-1.5 text-xs bg-white border border-[#e9e9e6] rounded-md text-[#37352f] placeholder-[#9b9a97] focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-[#787774]">
              <span>Duration:</span>
              <select
                value={newMinutes}
                onChange={(e) => setNewMinutes(Number(e.target.value))}
                className="px-2 py-1 text-xs bg-white border border-[#e9e9e6] rounded text-[#37352f]"
              >
                <option value={5}>5 min</option>
                <option value={10}>10 min</option>
                <option value={15}>15 min</option>
                <option value={25}>25 min</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="px-2.5 py-1 text-xs text-[#787774] hover:bg-[#eaeae7] rounded cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newTitle.trim()}
                className="px-3 py-1 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded cursor-pointer disabled:opacity-50"
              >
                Save Action
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TABLE VIEW */}
      {viewMode === "table" && (
        <div className="border border-[#e9e9e6] rounded-lg overflow-hidden bg-white text-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-[#f7f7f5] border-b border-[#e9e9e6] text-[#787774] font-medium">
                  <th className="py-2 px-3 w-10">Status</th>
                  <th className="py-2 px-3 min-w-[200px]">Action Item</th>
                  <th className="py-2 px-3 min-w-[180px]">Tiny First Step (MAP)</th>
                  <th className="py-2 px-3 w-24">Est. Time</th>
                  <th className="py-2 px-3 w-32 text-right">Execution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9e9e6]">
                {filteredTasks.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#787774]">
                      No linked actions yet. Click "New Action" or "Extract with AI" to generate focus tasks.
                    </td>
                  </tr>
                ) : (
                  filteredTasks.map((t) => {
                    const isDone = t.status === "completed";
                    return (
                      <tr
                        key={t.id}
                        className="hover:bg-[#fbfbfa] transition-colors group/row"
                      >
                        <td className="py-2.5 px-3">
                          <button
                            onClick={() =>
                              onToggleTaskComplete &&
                              onToggleTaskComplete(t.id, t.status)
                            }
                            className="cursor-pointer text-[#9b9a97] hover:text-indigo-600"
                          >
                            {isDone ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 fill-emerald-100" />
                            ) : (
                              <Circle className="h-4 w-4" />
                            )}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-[#37352f]">
                          <span className={isDone ? "line-through text-[#9b9a97]" : ""}>
                            {t.title}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[#787774]">
                          {t.tinyFirstAction ? (
                            <span className="flex items-center gap-1 text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/60 font-medium text-[11px] w-fit">
                              <Zap className="h-3 w-3 text-amber-600" />
                              {t.tinyFirstAction}
                            </span>
                          ) : (
                            <span className="text-[#9b9a97] italic">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-[#787774]">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3 text-[#9b9a97]" />
                            {t.estimatedMinutes || 10}m
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            onClick={() => onStartFocus(t)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs shadow-2xs transition-colors cursor-pointer"
                          >
                            <span>Focus</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* LIST VIEW */}
      {viewMode === "list" && (
        <div className="space-y-1.5">
          {filteredTasks.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#787774] border border-[#e9e9e6] rounded-lg">
              No linked actions yet.
            </div>
          ) : (
            filteredTasks.map((t) => {
              const isDone = t.status === "completed";
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-[#e9e9e6] bg-white hover:bg-[#fbfbfa] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() =>
                        onToggleTaskComplete &&
                        onToggleTaskComplete(t.id, t.status)
                      }
                      className="cursor-pointer text-[#9b9a97] hover:text-indigo-600 shrink-0"
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 fill-emerald-100" />
                      ) : (
                        <Circle className="h-4 w-4" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-medium text-[#37352f] truncate ${
                          isDone ? "line-through text-[#9b9a97]" : ""
                        }`}
                      >
                        {t.title}
                      </div>
                      {t.tinyFirstAction && (
                        <div className="text-[11px] text-amber-700 mt-0.5 flex items-center gap-1 truncate">
                          <Zap className="h-3 w-3 text-amber-600 shrink-0" />
                          <span>{t.tinyFirstAction}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 ml-3">
                    <span className="text-[11px] text-[#787774] flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {t.estimatedMinutes || 10}m
                    </span>
                    <button
                      onClick={() => onStartFocus(t)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs shadow-2xs transition-colors cursor-pointer"
                    >
                      <span>Focus</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
