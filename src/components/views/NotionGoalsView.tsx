/**
 * src/components/views/NotionGoalsView.tsx
 *
 * Notion-style Database View for Active Goals.
 * Connects high-level objectives with concrete micro-actions, tracks execution
 * completion percentages, allows adding actions directly to goals, and triggers
 * Gemini Goal-to-Plan breakdown.
 */

import React, { useState, useEffect } from "react";
import {
  Target,
  Plus,
  Sparkles,
  CheckCircle2,
  Circle,
  ArrowRight,
  TrendingUp,
  Clock,
  Zap,
  Trash2,
  Loader2,
  Check
} from "lucide-react";
import { Task } from "../../types";

export interface GoalItem {
  id: string;
  title: string;
  category: string;
  createdAt: string;
}

interface NotionGoalsViewProps {
  tasks: Task[];
  onStartFocus: (task: Task) => void;
  onBreakdownGoalWithAi: (goalTitle: string, goalId: string) => Promise<void> | void;
  onCreateTask: (title: string, tinyAction?: string, estimatedMinutes?: number, goalId?: string) => void;
  onUpdateTask?: (taskId: string, updates: Partial<Task>) => void;
  onDeleteTask?: (taskId: string) => void;
}

const LOCAL_GOALS_KEY = "fogg_ai_goals";

export const DEFAULT_GOALS: GoalItem[] = [
  {
    id: "goal-1",
    title: "Master AI Automation & Agentic Workflows",
    category: "Career",
    createdAt: new Date().toISOString(),
  },
  {
    id: "goal-2",
    title: "Build & Ship Fogg AI Execution Engine",
    category: "Product",
    createdAt: new Date().toISOString(),
  },
  {
    id: "goal-3",
    title: "Establish Daily 25-Minute Focus Deep Work Routine",
    category: "Habits",
    createdAt: new Date().toISOString(),
  },
];

export const getStoredGoals = (): GoalItem[] => {
  const stored = localStorage.getItem(LOCAL_GOALS_KEY);
  if (stored !== null) {
    try {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed;
    } catch {}
  }
  return DEFAULT_GOALS;
};

export const saveStoredGoals = (goals: GoalItem[]) => {
  localStorage.setItem(LOCAL_GOALS_KEY, JSON.stringify(goals));
};

export default function NotionGoalsView({
  tasks,
  onStartFocus,
  onBreakdownGoalWithAi,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
}: NotionGoalsViewProps) {
  const [goals, setGoals] = useState<GoalItem[]>(() => getStoredGoals());
  const [newGoalTitle, setNewGoalTitle] = useState("");
  const [newGoalCategory, setNewGoalCategory] = useState("Career");
  const [isAdding, setIsAdding] = useState(false);

  // Per-goal inline action creation state
  const [activeGoalAddId, setActiveGoalAddId] = useState<string | null>(null);
  const [actionTitleInput, setActionTitleInput] = useState("");
  const [actionTinyStepInput, setActionTinyStepInput] = useState("");

  // Loading state for AI breakdown
  const [breakingDownGoalId, setBreakingDownGoalId] = useState<string | null>(null);

  // Sync state to local storage whenever goals change
  useEffect(() => {
    saveStoredGoals(goals);
  }, [goals]);

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;
    const newG: GoalItem = {
      id: `goal-${Date.now()}`,
      title: newGoalTitle.trim(),
      category: newGoalCategory,
      createdAt: new Date().toISOString(),
    };
    const updated = [newG, ...goals];
    setGoals(updated);
    saveStoredGoals(updated);
    setNewGoalTitle("");
    setIsAdding(false);
  };

  const handleDeleteGoal = (goalId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updated = goals.filter((g) => g.id !== goalId);
    setGoals(updated);
    saveStoredGoals(updated);
  };

  const handleCreateGoalAction = (goalId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTitleInput.trim()) return;
    onCreateTask(
      actionTitleInput.trim(),
      actionTinyStepInput.trim() || "Start with first 5 minutes of focused reading/setup",
      10,
      goalId
    );
    setActionTitleInput("");
    setActionTinyStepInput("");
    setActiveGoalAddId(null);
  };

  const handleTriggerAiBreakdown = async (goal: GoalItem) => {
    setBreakingDownGoalId(goal.id);
    try {
      await onBreakdownGoalWithAi(goal.title, goal.id);
    } finally {
      setBreakingDownGoalId(null);
    }
  };

  const handleToggleTaskComplete = (task: Task) => {
    if (!onUpdateTask) return;
    const nextStatus = task.status === "completed" ? "pending" : "completed";
    onUpdateTask(task.id, {
      status: nextStatus,
      completedAt: nextStatus === "completed" ? new Date().toISOString() : undefined,
    });
  };

  return (
    <div className="flex-1 overflow-y-auto px-6 sm:px-12 py-10 notion-scrollbar text-[#37352f] bg-white">
      {/* Header */}
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#e9e9e6]">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-3xl select-none">🏆</span>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#37352f] tracking-tight">
                Active Goals
              </h1>
            </div>
            <p className="text-xs text-[#787774]">
              High-level aspirations broken into progressive tiny habits ($B=MAP$).
            </p>
          </div>

          <button
            onClick={() => setIsAdding(!isAdding)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs transition-colors cursor-pointer w-fit"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Goal</span>
          </button>
        </div>

        {/* Quick Add Form */}
        {isAdding && (
          <form
            onSubmit={handleAddGoal}
            className="p-4 rounded-lg bg-[#f7f7f5] border border-[#e9e9e6] space-y-3"
          >
            <div className="text-xs font-semibold text-[#37352f]">
              Add a New Strategic Goal
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={newGoalTitle}
                onChange={(e) => setNewGoalTitle(e.target.value)}
                placeholder="Goal description (e.g. Master React 19)"
                className="sm:col-span-2 px-3 py-1.5 text-xs bg-white border border-[#e9e9e6] rounded-md text-[#37352f] placeholder-[#9b9a97] focus:outline-none focus:ring-1 focus:ring-indigo-500"
                autoFocus
              />
              <select
                value={newGoalCategory}
                onChange={(e) => setNewGoalCategory(e.target.value)}
                className="px-3 py-1.5 text-xs bg-white border border-[#e9e9e6] rounded-md text-[#37352f]"
              >
                <option value="Career">Career</option>
                <option value="Product">Product</option>
                <option value="Learning">Learning</option>
                <option value="Habits">Habits</option>
                <option value="Health">Health</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="px-3 py-1 text-xs text-[#787774] hover:bg-[#eaeae7] rounded cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newGoalTitle.trim()}
                className="px-3 py-1 text-xs font-medium bg-indigo-600 text-white rounded cursor-pointer disabled:opacity-50"
              >
                Save Goal
              </button>
            </div>
          </form>
        )}

        {/* Goals List */}
        <div className="space-y-4">
          {goals.map((goal) => {
            // Match tasks by goalId or closely matching title
            const linkedTasks = tasks.filter((t) => {
              if (t.goalId) {
                return t.goalId === goal.id;
              }
              if (t.title && goal.title) {
                const gTitleLower = goal.title.toLowerCase();
                const tTitleLower = t.title.toLowerCase();
                if (tTitleLower.includes(gTitleLower) || gTitleLower.includes(tTitleLower)) {
                  return true;
                }
              }
              return false;
            });
            const total = linkedTasks.length;
            const completed = linkedTasks.filter((t) => t.status === "completed").length;
            const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
            const isBreakingDown = breakingDownGoalId === goal.id;
            const isAddingAction = activeGoalAddId === goal.id;

            return (
              <div
                key={goal.id}
                className="p-5 rounded-lg border border-[#e9e9e6] bg-white hover:border-indigo-300 transition-all space-y-4 shadow-2xs"
              >
                {/* Goal Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-150">
                      {goal.category}
                    </span>
                    <h3 className="text-base font-bold text-[#37352f] mt-1.5">
                      {goal.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleTriggerAiBreakdown(goal)}
                      disabled={isBreakingDown}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors cursor-pointer disabled:opacity-50"
                      title="Break down this goal into micro-steps using Gemini AI"
                    >
                      {isBreakingDown ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                          <span>Synthesizing Plan...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                          <span>Break Down with AI</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => setActiveGoalAddId(isAddingAction ? null : goal.id)}
                      className="p-1.5 text-[#787774] hover:text-[#37352f] hover:bg-[#f1f1ef] rounded-md transition-colors cursor-pointer"
                      title="Add Action directly to this Goal"
                    >
                      <Plus className="h-4 w-4" />
                    </button>

                    <button
                      onClick={(e) => handleDeleteGoal(goal.id, e)}
                      className="p-1.5 text-[#9b9a97] hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                      title="Delete Goal"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Progress bar */}
                <div>
                  <div className="flex items-center justify-between text-xs text-[#787774] mb-1">
                    <span>
                      Execution Progress ({completed} of {total} actions completed)
                    </span>
                    <span className="font-semibold text-[#37352f]">{percent}%</span>
                  </div>
                  <div className="h-2 w-full bg-[#f1f1ef] rounded-full overflow-hidden">
                    <div
                      style={{ width: `${percent}%` }}
                      className="h-full bg-indigo-600 transition-all duration-300"
                    />
                  </div>
                </div>

                {/* Inline Action Creator for this Goal */}
                {isAddingAction && (
                  <form
                    onSubmit={(e) => handleCreateGoalAction(goal.id, e)}
                    className="p-3 bg-[#f7f7f5] rounded-md border border-[#e9e9e6] space-y-2 text-xs"
                  >
                    <div className="font-semibold text-slate-800">
                      Add an Action Item to "{goal.title}"
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={actionTitleInput}
                        onChange={(e) => setActionTitleInput(e.target.value)}
                        placeholder="Task title (e.g. Write Chapter 1 outline)"
                        className="px-3 py-1.5 bg-white border border-[#e9e9e6] rounded text-[#37352f] focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        autoFocus
                      />
                      <input
                        type="text"
                        value={actionTinyStepInput}
                        onChange={(e) => setActionTinyStepInput(e.target.value)}
                        placeholder="Tiny starting step (e.g. Open doc and write 3 bullets)"
                        className="px-3 py-1.5 bg-white border border-[#e9e9e6] rounded text-[#37352f] focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setActiveGoalAddId(null)}
                        className="px-2.5 py-1 text-[#787774] hover:bg-[#eaeae7] rounded cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={!actionTitleInput.trim()}
                        className="px-3 py-1 font-medium bg-indigo-600 text-white rounded cursor-pointer disabled:opacity-50"
                      >
                        Add Action
                      </button>
                    </div>
                  </form>
                )}

                {/* Associated Actions List */}
                <div className="space-y-1.5 pt-2 border-t border-[#f1f1ef]">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#9b9a97] uppercase tracking-wider">
                    <span>Actions & Micro-Steps ({linkedTasks.length})</span>
                    {!isAddingAction && (
                      <button
                        type="button"
                        onClick={() => setActiveGoalAddId(goal.id)}
                        className="text-indigo-600 hover:text-indigo-800 normal-case font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" /> Add action
                      </button>
                    )}
                  </div>

                  {linkedTasks.length === 0 ? (
                    <div className="py-2 text-xs text-[#9b9a97] italic">
                      No actions linked yet. Click "+ Add action" or "Break Down with AI" to generate micro-steps.
                    </div>
                  ) : (
                    linkedTasks.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between py-1.5 px-2 rounded-md hover:bg-[#f7f7f5] text-xs text-[#37352f] transition-colors group"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => handleToggleTaskComplete(t)}
                            className="cursor-pointer text-[#9b9a97] hover:text-indigo-600 transition-colors shrink-0 p-0.5 rounded"
                            title={t.status === "completed" ? "Mark incomplete" : "Mark completed"}
                          >
                            {t.status === "completed" ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 fill-emerald-100" />
                            ) : (
                              <Circle className="h-4 w-4 text-[#9b9a97] hover:text-indigo-600" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <span
                              className={`truncate block font-medium ${
                                t.status === "completed" ? "line-through text-[#9b9a97]" : ""
                              }`}
                            >
                              {t.title}
                            </span>
                            {t.tinyFirstAction && (
                              <span className="text-[10px] text-amber-800 block truncate">
                                Tiny start: {t.tinyFirstAction}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 ml-3">
                          {t.status !== "completed" && (
                            <button
                              onClick={() => onStartFocus(t)}
                              className="px-2.5 py-1 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium text-[11px] shrink-0 flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Zap className="h-3 w-3 text-amber-500 fill-amber-500" />
                              <span>Focus</span>
                            </button>
                          )}
                          {onDeleteTask && (
                            <button
                              onClick={() => onDeleteTask(t.id)}
                              className="opacity-0 group-hover:opacity-100 p-1 text-[#9b9a97] hover:text-rose-600 hover:bg-rose-50 rounded transition-all cursor-pointer"
                              title="Delete action"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
