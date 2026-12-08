/**
 * src/components/workspace/editor/LinkedTasksList.tsx
 *
 * Displays tasks linked to the active workspace page with real-time status.
 * Allows launching existing Fogg AI Smart Focus Mode directly from the note.
 */

import React, { useState } from "react";
import { CheckCircle2, Circle, Clock, Zap, Plus, ArrowRight, Sparkles } from "lucide-react";
import { Task } from "../../../types";

interface LinkedTasksListProps {
  tasks: Task[];
  pageTitle: string;
  onCreateTask: (title: string, tinyAction?: string, estimatedMinutes?: number) => void;
  onStartFocus: (task: Task) => void;
  onOpenAiExtractor: () => void;
}

export default function LinkedTasksList({
  tasks,
  pageTitle,
  onCreateTask,
  onStartFocus,
  onOpenAiExtractor,
}: LinkedTasksListProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newFirstAction, setNewFirstAction] = useState("");
  const [newMinutes, setNewMinutes] = useState(10);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onCreateTask(newTitle.trim(), newFirstAction.trim() || undefined, newMinutes);
    setNewTitle("");
    setNewFirstAction("");
    setIsAdding(false);
  };

  const completedCount = tasks.filter((t) => t.status === "completed").length;

  return (
    <div className="mt-10 pt-8 border-t border-slate-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-indigo-600 animate-pulse" />
            <h3 className="text-sm font-bold text-slate-800 tracking-tight uppercase">
              Linked Actions ({tasks.length})
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {completedCount} of {tasks.length} actions executed from this page
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenAiExtractor}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors cursor-pointer"
            title="Use Gemini to extract action items from this document"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            Extract with AI
          </button>
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Action
          </button>
        </div>
      </div>

      {/* Quick Add Form */}
      {isAdding && (
        <form
          onSubmit={handleAddSubmit}
          className="mb-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
        >
          <div className="text-xs font-bold text-slate-700">Add Action from this Note</div>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="What needs to be done? (e.g. Watch n8n video 1)"
            className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            autoFocus
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={newFirstAction}
              onChange={(e) => setNewFirstAction(e.target.value)}
              placeholder="Tiny 2-minute first step (optional)"
              className="text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Duration:</span>
              <select
                value={newMinutes}
                onChange={(e) => setNewMinutes(Number(e.target.value))}
                className="text-xs px-2 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value={5}>5 min</option>
                <option value={10}>10 min</option>
                <option value={15}>15 min</option>
                <option value={25}>25 min</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg cursor-pointer"
            >
              Create Action
            </button>
          </div>
        </form>
      )}

      {/* Task List */}
      {tasks.length === 0 ? (
        <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center bg-slate-50/50">
          <p className="text-xs text-slate-500">
            No actions linked to this page yet. Turn your ideas into momentum!
          </p>
          <div className="mt-3 flex justify-center gap-2">
            <button
              onClick={onOpenAiExtractor}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ask AI to extract actions
            </button>
            <span className="text-slate-300">•</span>
            <button
              onClick={() => setIsAdding(true)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-800"
            >
              Add manually
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {tasks.map((task) => {
            const isCompleted = task.status === "completed";
            return (
              <div
                key={task.id}
                className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                  isCompleted
                    ? "bg-emerald-50/50 border-emerald-150 text-slate-500"
                    : "bg-white border-slate-200 hover:border-indigo-200 shadow-sm"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 pr-3">
                  {isCompleted ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-300 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-bold truncate ${
                        isCompleted ? "line-through text-slate-400" : "text-slate-800"
                      }`}
                    >
                      {task.title}
                    </p>
                    {task.tinyFirstAction && (
                      <p className="text-[11px] text-slate-400 truncate mt-0.5 flex items-center gap-1">
                        <span className="font-semibold text-indigo-600">First step:</span>{" "}
                        {task.tinyFirstAction}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {task.estimatedMinutes && (
                    <span className="text-[10px] font-semibold text-slate-400 px-2 py-0.5 rounded-full bg-slate-100 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {task.estimatedMinutes}m
                    </span>
                  )}
                  {!isCompleted && (
                    <button
                      onClick={() => onStartFocus(task)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm shadow-indigo-600/10 cursor-pointer transition-transform hover:-translate-y-0.5 active:translate-y-0"
                    >
                      <Zap className="h-3.5 w-3.5 fill-white" />
                      Start Focus
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
