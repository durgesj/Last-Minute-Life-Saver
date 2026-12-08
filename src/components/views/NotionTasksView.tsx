/**
 * src/components/views/NotionTasksView.tsx
 *
 * Notion Database View for all Fogg AI tasks.
 * Supports Table, List, and Kanban Board views with property filtering,
 * instant status toggle, Google Tasks import trigger, and side-peek drawer inspection.
 */

import React, { useState, useMemo } from "react";
import {
  Table as TableIcon,
  List as ListIcon,
  Columns as BoardIcon,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Circle,
  Clock,
  Zap,
  ArrowRight,
  FolderSync,
  Sparkles,
  Tag,
  ChevronDown
} from "lucide-react";
import { Task, WorkspacePage } from "../../types";
import NotionTaskPeekDrawer from "./NotionTaskPeekDrawer";

interface NotionTasksViewProps {
  tasks: Task[];
  pages: WorkspacePage[];
  onCreateTask: (title: string, tinyAction?: string, estimatedMinutes?: number) => void;
  onUpdateTask: (taskId: string, updates: Partial<Task>) => void;
  onDeleteTask: (taskId: string) => void;
  onStartFocus: (task: Task) => void;
  onOpenSourcePage?: (pageId: string) => void;
  onOpenGoogleImport?: () => void;
}

export default function NotionTasksView({
  tasks,
  pages,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onStartFocus,
  onOpenSourcePage,
  onOpenGoogleImport,
}: NotionTasksViewProps) {
  const [viewMode, setViewMode] = useState<"table" | "list" | "board">("table");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "completed">("all");
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // Quick Inline Add state
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newTinyAction, setNewTinyAction] = useState("");
  const [newMinutes, setNewMinutes] = useState(10);

  // Filtered tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      // Status filter
      if (statusFilter === "pending" && t.status === "completed") return false;
      if (statusFilter === "completed" && t.status !== "completed") return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = t.title.toLowerCase().includes(q);
        const matchesAction = t.tinyFirstAction?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesAction) return false;
      }
      return true;
    });
  }, [tasks, statusFilter, searchQuery]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onCreateTask(newTitle.trim(), newTinyAction.trim() || undefined, newMinutes);
    setNewTitle("");
    setNewTinyAction("");
    setIsAdding(false);
  };

  const handleToggleComplete = (task: Task, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const nextStatus = task.status === "completed" ? "pending" : "completed";
    onUpdateTask(task.id, {
      status: nextStatus,
      completedAt: nextStatus === "completed" ? new Date().toISOString() : undefined,
    });
  };

  // Grouped tasks for Board view
  const boardColumns = useMemo(() => {
    return [
      {
        id: "pending",
        title: "To Do",
        tasks: filteredTasks.filter((t) => t.status === "pending"),
        color: "bg-amber-500",
      },
      {
        id: "analyzed",
        title: "In Progress",
        tasks: filteredTasks.filter((t) => t.status === "analyzed"),
        color: "bg-indigo-500",
      },
      {
        id: "completed",
        title: "Completed",
        tasks: filteredTasks.filter((t) => t.status === "completed"),
        color: "bg-emerald-500",
      },
    ];
  }, [filteredTasks]);

  return (
    <div className="flex-1 flex overflow-hidden h-full relative text-[#37352f] bg-white">
      {/* Main Database Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Database Header & Title */}
        <div className="px-6 sm:px-10 pt-8 pb-4 shrink-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-3xl select-none">🎯</span>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#37352f] tracking-tight">
              Tasks & Actions
            </h1>
          </div>
          <p className="text-xs text-[#787774]">
            Unified execution database based on BJ Fogg's Behavior Model (B = MAP).
          </p>
        </div>

        {/* Database Toolbar */}
        <div className="px-6 sm:px-10 py-2 border-b border-[#e9e9e6] flex flex-wrap items-center justify-between gap-3 shrink-0 bg-white">
          {/* View switcher tabs */}
          <div className="flex items-center gap-1">
            <div className="flex items-center bg-[#f1f1ef] p-0.5 rounded-md text-xs">
              <button
                onClick={() => setViewMode("table")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded transition-colors cursor-pointer ${
                  viewMode === "table"
                    ? "bg-white text-[#37352f] shadow-2xs font-medium"
                    : "text-[#787774] hover:text-[#37352f]"
                }`}
              >
                <TableIcon className="h-3.5 w-3.5" />
                <span>Table</span>
              </button>

              <button
                onClick={() => setViewMode("list")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded transition-colors cursor-pointer ${
                  viewMode === "list"
                    ? "bg-white text-[#37352f] shadow-2xs font-medium"
                    : "text-[#787774] hover:text-[#37352f]"
                }`}
              >
                <ListIcon className="h-3.5 w-3.5" />
                <span>List</span>
              </button>

              <button
                onClick={() => setViewMode("board")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded transition-colors cursor-pointer ${
                  viewMode === "board"
                    ? "bg-white text-[#37352f] shadow-2xs font-medium"
                    : "text-[#787774] hover:text-[#37352f]"
                }`}
              >
                <BoardIcon className="h-3.5 w-3.5" />
                <span>Board</span>
              </button>
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="text-xs bg-[#f7f7f5] border border-[#e9e9e6] rounded-md px-2 py-1 text-[#787774] ml-2 cursor-pointer outline-none"
            >
              <option value="all">All Statuses ({tasks.length})</option>
              <option value="pending">Active Only</option>
              <option value="completed">Completed Only</option>
            </select>
          </div>

          {/* Search & Actions */}
          <div className="flex items-center gap-2">
            <div className="relative flex items-center">
              <Search className="h-3.5 w-3.5 text-[#9b9a97] absolute left-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter tasks..."
                className="pl-8 pr-3 py-1 text-xs bg-[#f7f7f5] border border-[#e9e9e6] rounded-md placeholder-[#9b9a97] text-[#37352f] focus:outline-none focus:ring-1 focus:ring-indigo-500 w-36 sm:w-48"
              />
            </div>

            {onOpenGoogleImport && (
              <button
                onClick={onOpenGoogleImport}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border border-[#e9e9e6] text-[#787774] hover:text-[#37352f] hover:bg-[#f1f1ef] transition-colors cursor-pointer"
                title="Sync or import Google Tasks"
              >
                <FolderSync className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Google Tasks</span>
              </button>
            )}

            <button
              onClick={() => setIsAdding(!isAdding)}
              className="flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-md bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Action</span>
            </button>
          </div>
        </div>

        {/* Inline Create Form */}
        {isAdding && (
          <div className="px-6 sm:px-10 py-3 bg-[#f7f7f5] border-b border-[#e9e9e6]">
            <form onSubmit={handleCreateSubmit} className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Task title (e.g. Write project pitch)"
                  className="sm:col-span-2 px-3 py-1.5 text-xs bg-white border border-[#e9e9e6] rounded-md text-[#37352f] placeholder-[#9b9a97] focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  autoFocus
                />
                <input
                  type="text"
                  value={newTinyAction}
                  onChange={(e) => setNewTinyAction(e.target.value)}
                  placeholder="Tiny first step (MAP)"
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
                    Add Task
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* Views Container */}
        <div className="flex-1 overflow-y-auto px-6 sm:px-10 py-6 notion-scrollbar">
          {/* TABLE VIEW */}
          {viewMode === "table" && (
            <div className="border border-[#e9e9e6] rounded-lg overflow-hidden bg-white text-xs">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-[#f7f7f5] border-b border-[#e9e9e6] text-[#787774] font-medium">
                    <th className="py-2.5 px-3 w-10">Status</th>
                    <th className="py-2.5 px-3 min-w-[220px]">Action Item</th>
                    <th className="py-2.5 px-3 min-w-[180px]">Tiny First Step (MAP)</th>
                    <th className="py-2.5 px-3 w-24">Duration</th>
                    <th className="py-2.5 px-3 w-24">Priority</th>
                    <th className="py-2.5 px-3 w-32 text-right">Execution</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e9e9e6]">
                  {filteredTasks.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-[#787774]">
                        No tasks found matching your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredTasks.map((t) => {
                      const isDone = t.status === "completed";
                      return (
                        <tr
                          key={t.id}
                          onClick={() => setSelectedTask(t)}
                          className="hover:bg-[#fbfbfa] transition-colors cursor-pointer group"
                        >
                          <td className="py-2.5 px-3">
                            <button
                              onClick={(e) => handleToggleComplete(t, e)}
                              className="text-[#9b9a97] hover:text-indigo-600 cursor-pointer"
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
                                <Zap className="h-3 w-3 text-amber-600 shrink-0" />
                                <span className="truncate max-w-[160px]">
                                  {t.tinyFirstAction}
                                </span>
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
                          <td className="py-2.5 px-3 text-[#787774]">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                t.priority === "high"
                                  ? "bg-rose-50 text-rose-600 border border-rose-200"
                                  : t.priority === "low"
                                  ? "bg-slate-50 text-slate-600 border border-slate-200"
                                  : "bg-indigo-50 text-indigo-600 border border-indigo-200"
                              }`}
                            >
                              {t.priority || "med"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onStartFocus(t);
                              }}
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
          )}

          {/* LIST VIEW */}
          {viewMode === "list" && (
            <div className="space-y-1.5 max-w-3xl">
              {filteredTasks.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#787774] border border-[#e9e9e6] rounded-lg">
                  No tasks found.
                </div>
              ) : (
                filteredTasks.map((t) => {
                  const isDone = t.status === "completed";
                  return (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTask(t)}
                      className="flex items-center justify-between p-3 rounded-lg border border-[#e9e9e6] bg-white hover:bg-[#fbfbfa] transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          onClick={(e) => handleToggleComplete(t, e)}
                          className="text-[#9b9a97] hover:text-indigo-600 shrink-0 cursor-pointer"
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
                            <div className="text-[11px] text-amber-800 flex items-center gap-1 truncate mt-0.5">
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
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartFocus(t);
                          }}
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

          {/* BOARD (KANBAN) VIEW */}
          {viewMode === "board" && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
              {boardColumns.map((col) => (
                <div
                  key={col.id}
                  className="bg-[#f7f7f5] rounded-xl p-3 border border-[#e9e9e6] flex flex-col space-y-2.5 min-h-[400px]"
                >
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${col.color}`} />
                      <h3 className="text-xs font-bold text-[#37352f] uppercase tracking-wider">
                        {col.title}
                      </h3>
                    </div>
                    <span className="text-xs text-[#9b9a97] font-medium">
                      {col.tasks.length}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {col.tasks.length === 0 ? (
                      <div className="py-8 text-center text-[11px] text-[#9b9a97] italic border border-dashed border-[#e9e9e6] rounded-lg">
                        Empty column
                      </div>
                    ) : (
                      col.tasks.map((t) => (
                        <div
                          key={t.id}
                          onClick={() => setSelectedTask(t)}
                          className="p-3 bg-white rounded-lg border border-[#e9e9e6] hover:border-indigo-300 shadow-2xs transition-all cursor-pointer space-y-2 group"
                        >
                          <div className="text-xs font-medium text-[#37352f] leading-snug">
                            {t.title}
                          </div>

                          {t.tinyFirstAction && (
                            <div className="text-[11px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/50 flex items-center gap-1 font-medium">
                              <Zap className="h-3 w-3 text-amber-600 shrink-0" />
                              <span className="truncate">{t.tinyFirstAction}</span>
                            </div>
                          )}

                          <div className="flex items-center justify-between pt-1 border-t border-[#f1f1ef] text-[11px] text-[#787774]">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3 text-[#9b9a97]" />
                              {t.estimatedMinutes || 10}m
                            </span>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onStartFocus(t);
                              }}
                              className="flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white transition-colors font-medium text-[11px]"
                            >
                              <span>Focus</span>
                              <ArrowRight className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Side-Peek Task Detail Drawer */}
      <NotionTaskPeekDrawer
        task={selectedTask}
        isOpen={selectedTask !== null}
        pages={pages}
        onClose={() => setSelectedTask(null)}
        onUpdateTask={(id, updates) => {
          onUpdateTask(id, updates);
          if (selectedTask && selectedTask.id === id) {
            setSelectedTask({ ...selectedTask, ...updates });
          }
        }}
        onDeleteTask={(id) => {
          onDeleteTask(id);
          setSelectedTask(null);
        }}
        onStartFocus={onStartFocus}
        onOpenSourcePage={onOpenSourcePage}
      />
    </div>
  );
}
