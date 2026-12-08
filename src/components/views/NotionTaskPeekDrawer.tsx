/**
 * src/components/views/NotionTaskPeekDrawer.tsx
 *
 * Notion-style Side-Peek Drawer for Task Detail inspection & editing.
 * Keeps the user in their active database view while allowing full property
 * editing and direct execution into Smart Focus Mode.
 */

import React, { useState, useEffect } from "react";
import {
  X,
  Play,
  Zap,
  Clock,
  Calendar,
  CheckCircle2,
  Circle,
  Trash2,
  Tag,
  FileText,
  AlertCircle,
  ExternalLink
} from "lucide-react";
import { Task, WorkspacePage } from "../../types";

interface NotionTaskPeekDrawerProps {
  task: Task | null;
  isOpen: boolean;
  pages: WorkspacePage[];
  onClose: () => void;
  onUpdateTask: (taskId: string, updates: Partial<Task>) => void;
  onDeleteTask: (taskId: string) => void;
  onStartFocus: (task: Task) => void;
  onOpenSourcePage?: (pageId: string) => void;
}

export default function NotionTaskPeekDrawer({
  task,
  isOpen,
  pages,
  onClose,
  onUpdateTask,
  onDeleteTask,
  onStartFocus,
  onOpenSourcePage,
}: NotionTaskPeekDrawerProps) {
  if (!isOpen || !task) return null;

  const [title, setTitle] = useState(task.title);
  const [tinyAction, setTinyAction] = useState(task.tinyFirstAction || "");
  const [estimatedMinutes, setEstimatedMinutes] = useState(task.estimatedMinutes || 10);
  const [priority, setPriority] = useState<"low" | "medium" | "high">(task.priority || "medium");
  const [deadline, setDeadline] = useState(task.deadline || "");

  useEffect(() => {
    setTitle(task.title);
    setTinyAction(task.tinyFirstAction || "");
    setEstimatedMinutes(task.estimatedMinutes || 10);
    setPriority(task.priority || "medium");
    setDeadline(task.deadline || "");
  }, [task]);

  const sourcePage = task.sourcePageId
    ? pages.find((p) => p.id === task.sourcePageId)
    : null;

  const isDone = task.status === "completed";

  const handleTitleBlur = () => {
    if (title.trim() && title !== task.title) {
      onUpdateTask(task.id, { title: title.trim() });
    }
  };

  const handleTinyActionBlur = () => {
    if (tinyAction !== (task.tinyFirstAction || "")) {
      onUpdateTask(task.id, { tinyFirstAction: tinyAction.trim() || undefined });
    }
  };

  const handleStatusToggle = () => {
    const nextStatus = isDone ? "pending" : "completed";
    onUpdateTask(task.id, {
      status: nextStatus,
      completedAt: nextStatus === "completed" ? new Date().toISOString() : undefined,
    });
  };

  return (
    <aside className="w-80 md:w-96 border-l border-[#e9e9e6] bg-white flex flex-col h-full shadow-2xl md:shadow-none animate-in slide-in-from-right duration-200 z-30 fixed sm:relative right-0 top-0 text-[#37352f]">
      {/* Header */}
      <div className="h-11 px-4 border-b border-[#e9e9e6] flex items-center justify-between shrink-0 bg-white">
        <div className="flex items-center gap-2">
          <button
            onClick={handleStatusToggle}
            className="text-[#9b9a97] hover:text-indigo-600 transition-colors cursor-pointer"
            title={isDone ? "Mark as pending" : "Mark as completed"}
          >
            {isDone ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 fill-emerald-100" />
            ) : (
              <Circle className="h-4 w-4" />
            )}
          </button>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#787774]">
            Task Details
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              if (confirm(`Delete action "${task.title}"?`)) {
                onDeleteTask(task.id);
                onClose();
              }
            }}
            className="p-1 rounded text-[#9b9a97] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
            title="Delete task"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded text-[#787774] hover:text-[#37352f] hover:bg-[#f1f1ef] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-5 notion-scrollbar space-y-6">
        {/* Title Input */}
        <div>
          <textarea
            rows={2}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleTitleBlur}
            placeholder="Action Title"
            className="w-full text-lg font-bold text-[#37352f] bg-transparent border-none outline-none resize-none placeholder-[#9b9a97]"
          />
        </div>

        {/* Primary Action Button */}
        <div>
          <button
            onClick={() => onStartFocus(task)}
            className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs flex items-center justify-center gap-2 shadow-2xs transition-all cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-white" />
            <span>Start Smart Focus Session</span>
          </button>
        </div>

        {/* Properties Grid */}
        <div className="space-y-3 pt-2 border-t border-[#f1f1ef] text-xs">
          {/* Status */}
          <div className="flex items-center justify-between">
            <span className="text-[#787774] flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" /> Status
            </span>
            <select
              value={task.status}
              onChange={(e) =>
                onUpdateTask(task.id, {
                  status: e.target.value as any,
                  completedAt: e.target.value === "completed" ? new Date().toISOString() : undefined,
                })
              }
              className="bg-[#f7f7f5] border border-[#e9e9e6] rounded px-2 py-1 text-xs text-[#37352f]"
            >
              <option value="pending">To Do / Pending</option>
              <option value="analyzed">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          {/* Tiny First Action (MAP) */}
          <div className="space-y-1.5">
            <span className="text-[#787774] flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5 text-amber-500" /> Tiny First Action (B = MAP)
            </span>
            <input
              type="text"
              value={tinyAction}
              onChange={(e) => setTinyAction(e.target.value)}
              onBlur={handleTinyActionBlur}
              placeholder="e.g. Open editor and type 1 sentence"
              className="w-full px-2.5 py-1.5 text-xs bg-[#f7f7f5] border border-[#e9e9e6] rounded-md text-[#37352f] placeholder-[#9b9a97] focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Duration */}
          <div className="flex items-center justify-between">
            <span className="text-[#787774] flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" /> Estimated Time
            </span>
            <select
              value={estimatedMinutes}
              onChange={(e) => {
                const mins = Number(e.target.value);
                setEstimatedMinutes(mins);
                onUpdateTask(task.id, { estimatedMinutes: mins });
              }}
              className="bg-[#f7f7f5] border border-[#e9e9e6] rounded px-2 py-1 text-xs text-[#37352f]"
            >
              <option value={5}>5 min</option>
              <option value={10}>10 min</option>
              <option value={15}>15 min</option>
              <option value={25}>25 min</option>
              <option value={45}>45 min</option>
              <option value={60}>60 min</option>
            </select>
          </div>

          {/* Priority */}
          <div className="flex items-center justify-between">
            <span className="text-[#787774] flex items-center gap-1.5">
              <Tag className="h-3.5 w-3.5" /> Priority
            </span>
            <select
              value={priority}
              onChange={(e) => {
                const p = e.target.value as any;
                setPriority(p);
                onUpdateTask(task.id, { priority: p });
              }}
              className="bg-[#f7f7f5] border border-[#e9e9e6] rounded px-2 py-1 text-xs text-[#37352f]"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          {/* Deadline */}
          <div className="flex items-center justify-between">
            <span className="text-[#787774] flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" /> Due Date
            </span>
            <input
              type="date"
              value={deadline}
              onChange={(e) => {
                setDeadline(e.target.value);
                onUpdateTask(task.id, { deadline: e.target.value });
              }}
              className="bg-[#f7f7f5] border border-[#e9e9e6] rounded px-2 py-1 text-xs text-[#37352f]"
            />
          </div>

          {/* Source Page Link */}
          {sourcePage && onOpenSourcePage && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-[#787774] flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" /> Source Document
              </span>
              <button
                onClick={() => {
                  onOpenSourcePage(sourcePage.id);
                  onClose();
                }}
                className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 font-medium truncate max-w-[160px]"
              >
                <span>{sourcePage.icon || "📄"}</span>
                <span className="truncate">{sourcePage.title}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
