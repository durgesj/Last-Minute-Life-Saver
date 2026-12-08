/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import confetti from "canvas-confetti";
import {
  X,
  Sparkles,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  RefreshCw,
  LogOut,
  Flame,
  Coins,
  Shield,
  Layers,
  Edit3,
  Zap
} from "lucide-react";
import { User } from "../../lib/auth";
import { UserStats, FocusSession, FocusAction, FocusSessionStatus } from "../../types";
import FocusActionCard from "./FocusActionCard";
import FocusTimer from "./FocusTimer";
import FocusControls from "./FocusControls";
import StuckModal from "./StuckModal";
import SessionFeedback from "./SessionFeedback";
import NextActionCard from "./NextActionCard";
import {
  createFocusSession,
  saveFocusSession,
  getActiveFocusSession,
  transitionSessionStatus,
  recordCompletedAction,
  setNextActionInSession,
  clearActiveFocusSession,
} from "../../lib/focusSessionService";

interface SmartFocusModeProps {
  user: User | null;
  stats: UserStats;
  initialTask?: {
    id: string;
    title: string;
    description?: string;
    category?: string;
    deadline?: string;
  } | null;
  existingSession?: FocusSession | null;
  onUpdateStats: (stats: UserStats) => void;
  onExit: () => void;
  onCompleteParentTask?: (taskId: string) => void;
}

export default function SmartFocusMode({
  user,
  stats,
  initialTask,
  existingSession,
  onUpdateStats,
  onExit,
  onCompleteParentTask,
}: SmartFocusModeProps) {
  const [session, setSession] = useState<FocusSession | null>(existingSession || null);
  const [loading, setLoading] = useState<boolean>(!existingSession);
  const [generatingNext, setGeneratingNext] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Manual fallback state if AI generation fails
  const [showManualFallback, setShowManualFallback] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualDescription, setManualDescription] = useState("");
  const [manualMinutes, setManualMinutes] = useState(10);
  const [manualDone, setManualDone] = useState("");

  // Sub-views during session
  const [viewState, setViewState] = useState<"focus" | "feedback" | "next_ready">("focus");
  const [nextActionReady, setNextActionReady] = useState<FocusAction | null>(null);

  // Modals
  const [showStuckModal, setShowStuckModal] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  // Real-time elapsed tracker
  const [currentElapsedSec, setCurrentElapsedSec] = useState(0);

  // 1. Session Initialization and Recovery on Mount
  useEffect(() => {
    let isMounted = true;

    async function initSession() {
      // Check if existing session was passed or stored in persistence
      if (existingSession) {
        setSession(existingSession);
        setLoading(false);
        return;
      }

      // Check for active session recovery
      const active = await getActiveFocusSession(user);
      if (active && (!initialTask || active.taskId === initialTask.id)) {
        if (isMounted) {
          setSession(active);
          setLoading(false);
        }
        return;
      }

      // If initialTask is provided, generate the first action via backend AI API
      if (initialTask) {
        try {
          setLoading(true);
          const response = await fetch("/api/focus/first-action", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              taskTitle: initialTask.title,
              taskDescription: initialTask.description,
              taskCategory: initialTask.category,
              taskDeadline: initialTask.deadline,
            }),
          });

          if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error || "Unable to reach AI generator.");
          }

          const actionData: FocusAction = await response.json();
          actionData.isManual = false;

          const newSess = await createFocusSession(user, initialTask, actionData);
          if (isMounted) {
            setSession(newSess);
            setLoading(false);
          }
        } catch (err: any) {
          console.warn("AI First-Action generation fallback activated:", err);
          const fallbackAction: FocusAction = {
            action_title: `Open workspace and start initial step for "${initialTask.title}"`,
            action_description: initialTask.description || "Take 5 focused minutes to begin without pressure.",
            estimated_minutes: 5,
            definition_of_done: "Workspace ready and initial step completed.",
            reason: "Instant low-friction behavioral entry point (BJ Fogg B=MAP).",
            isManual: false,
          };
          const fallbackSess = await createFocusSession(user, initialTask, fallbackAction);
          if (isMounted) {
            setSession(fallbackSess);
            setLoading(false);
          }
        }
      } else {
        // No task provided and no active session
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    initSession();

    return () => {
      isMounted = false;
    };
  }, [initialTask, existingSession, user]);

  // Handle manual fallback action creation
  const handleSaveManualAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim()) return;

    const taskContext = initialTask || {
      id: `task-${Date.now()}`,
      title: manualTitle.trim(),
      description: manualDescription.trim(),
    };

    const manualAction: FocusAction = {
      action_title: manualTitle.trim(),
      action_description: manualDescription.trim() || "Focus on this step for the planned duration.",
      estimated_minutes: Math.max(1, Math.min(60, Number(manualMinutes) || 10)),
      definition_of_done: manualDone.trim() || "Target accomplished.",
      reason: "Self-directed friction-free execution step.",
      isManual: true,
    };

    const newSess = await createFocusSession(user, taskContext, manualAction);
    setSession(newSess);
    setShowManualFallback(false);
    setAiError(null);
  };

  // State machine transition handlers
  const handleStart = async () => {
    if (!session) return;
    try {
      const updated = await transitionSessionStatus(user, session, "RUNNING");
      setSession(updated);
    } catch (e) {
      console.error("Start failed:", e);
    }
  };

  const handlePause = async () => {
    if (!session) return;
    try {
      const updated = await transitionSessionStatus(user, session, "PAUSED");
      setSession(updated);
    } catch (e) {
      console.error("Pause failed:", e);
    }
  };

  const handleResume = async () => {
    if (!session) return;
    try {
      const updated = await transitionSessionStatus(user, session, "RUNNING");
      setSession(updated);
    } catch (e) {
      console.error("Resume failed:", e);
    }
  };

  // Complete current action: stop timer, open feedback screen
  const handleCompleteCurrentAction = async () => {
    if (!session) return;

    // Pause the active timer immediately if running
    if (session.status === "RUNNING") {
      const paused = await transitionSessionStatus(user, session, "PAUSED");
      setSession(paused);
    }

    // Trigger celebratory confetti
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
    });

    setViewState("feedback");
  };

  // Feedback submitted or skipped: record action, award coins idempotently, generate next action
  const handleFeedbackSubmit = async (feedback: {
    difficulty?: "Easy" | "Manageable" | "Difficult" | "skipped";
    blocker?: string | null;
  }) => {
    if (!session) return;

    try {
      setGeneratingNext(true);

      // Record completed action and award coins idempotently
      const { session: recordedSession, coinsAwarded, alreadyAwarded } = await recordCompletedAction(
        user,
        session,
        currentElapsedSec,
        feedback
      );

      setSession(recordedSession);

      // Award coins if not already awarded
      if (!alreadyAwarded && coinsAwarded > 0) {
        onUpdateStats({
          ...stats,
          focusCoins: stats.focusCoins + coinsAwarded,
          tasksCompletedCount: stats.tasksCompletedCount + 1,
          lastCompletedDate: new Date().toISOString(),
        });
      }

      // Call AI to generate adaptive next action
      const response = await fetch("/api/focus/next-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskTitle: recordedSession.taskTitle,
          taskDescription: recordedSession.taskDescription,
          taskCategory: recordedSession.taskCategory,
          taskDeadline: recordedSession.taskDeadline,
          previousAction: recordedSession.currentAction,
          actualDurationSeconds: currentElapsedSec,
          difficultyFeedback: feedback.difficulty,
          blockerFeedback: feedback.blocker,
          completedActionsHistory: recordedSession.actionHistory,
        }),
      });

      if (!response.ok) {
        throw new Error("Unable to reach adaptive action generator.");
      }

      const nextActionData: FocusAction = await response.json();
      nextActionData.isManual = false;

      setNextActionReady(nextActionData);
      setViewState("next_ready");
    } catch (err: any) {
      console.warn("Next action generation failed, falling back to manual continuation:", err);
      // Fallback: provide a default continuation action without crashing
      const fallbackContinuation: FocusAction = {
        action_title: `Continue next phase for ${session.taskTitle}`,
        action_description: "Take the next logical step from your notes or previous work.",
        estimated_minutes: 10,
        definition_of_done: "10 minutes of focused effort completed.",
        reason: "Maintains momentum towards goal completion.",
        isManual: true,
      };
      setNextActionReady(fallbackContinuation);
      setViewState("next_ready");
    } finally {
      setGeneratingNext(false);
    }
  };

  // User accepts the next action: start it in READY state (timer not auto-started)
  const handleStartNextAction = async () => {
    if (!session || !nextActionReady) return;

    const updated = await setNextActionInSession(user, session, nextActionReady);
    setSession(updated);
    setNextActionReady(null);
    setCurrentElapsedSec(0);
    setViewState("focus");
  };

  // Mark entire parent task as completed
  const handleCompleteEntireTask = async () => {
    if (!session) return;
    try {
      // Mark session COMPLETED according to state machine
      if (session.status === "RUNNING") {
        await transitionSessionStatus(user, session, "COMPLETED");
      } else if (session.status === "PAUSED" || session.status === "READY") {
        // Can complete from PAUSED
        const completedSess: FocusSession = {
          ...session,
          status: "COMPLETED",
          completedAt: new Date().toISOString(),
          lastResumedAt: null,
        };
        await saveFocusSession(user, completedSess);
      }

      // Bonus celebration
      confetti({
        particleCount: 200,
        spread: 100,
        origin: { y: 0.5 },
      });

      if (onCompleteParentTask) {
        onCompleteParentTask(session.taskId);
      }

      clearActiveFocusSession();
      onExit();
    } catch (err) {
      console.error("Failed to mark task complete:", err);
      onExit();
    }
  };

  // Exit handlers (with pause recovery vs abandon)
  const handlePauseAndExit = async () => {
    if (session && session.status === "RUNNING") {
      await transitionSessionStatus(user, session, "PAUSED");
    }
    setShowExitConfirm(false);
    onExit();
  };

  const handleAbandonAndExit = async () => {
    if (session) {
      try {
        if (session.status === "RUNNING") {
          const paused = await transitionSessionStatus(user, session, "PAUSED");
          await transitionSessionStatus(user, paused, "ABANDONED");
        } else if (session.status === "READY" || session.status === "PAUSED") {
          await transitionSessionStatus(user, session, "ABANDONED");
        }
      } catch (err) {
        console.warn("Abandon error:", err);
      }
      clearActiveFocusSession();
    }
    setShowExitConfirm(false);
    onExit();
  };

  // Apply simplified action from "I'm Stuck"
  const handleApplySimplifiedAction = async (simplified: FocusAction) => {
    if (!session) return;
    const updated: FocusSession = {
      ...session,
      currentAction: simplified,
      status: "READY",
      lastResumedAt: null,
      accumulatedFocusSeconds: 0,
    };
    await saveFocusSession(user, updated);
    setSession(updated);
    setCurrentElapsedSec(0);
  };

  // Loading Screen
  if (loading || generatingNext) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="relative">
          <div className="h-14 w-14 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-xl shadow-indigo-600/30 animate-pulse">
            <Sparkles className="h-7 w-7 animate-spin" />
          </div>
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-extrabold text-slate-900">
            {generatingNext ? "Adapting Next Action..." : "Designing Your First Action..."}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm">
            Fogg AI is calculating the optimal low-friction entry point based on BJ Fogg's Behavior Model.
          </p>
        </div>
      </div>
    );
  }

  // Fallback: allow user to set their action manually if requested
  if (showManualFallback) {
    return (
      <div className="max-w-xl mx-auto p-6 sm:p-8 space-y-6">
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800">
              AI Service Temporarily Offline
            </h4>
            <p className="text-xs text-amber-700 leading-relaxed">
              {aiError || "The Gemini service is currently unreachable."} Set your first action manually below so you can start working without any delay.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-md space-y-4">
          <h3 className="text-base font-extrabold text-slate-900">Set Your Focus Action</h3>
          
          <form onSubmit={handleSaveManualAction} className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                What is your first step? (5-10 min)
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Open chapter 1 notes and read the summary"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                Instructions (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="Specific guidance on what to do"
                value={manualDescription}
                onChange={(e) => setManualDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                  Estimated Minutes
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                  Definition of Done
                </label>
                <input
                  type="text"
                  placeholder="e.g. 3 concepts written"
                  value={manualDone}
                  onChange={(e) => setManualDone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={onExit}
                className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-6 py-2.5 text-xs font-bold text-white shadow-md cursor-pointer transition-all"
              >
                Start Manual Focus Mode
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4 bg-slate-50">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xl space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold">
                <Zap className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">Start Deep Focus Mode</h3>
                <p className="text-xs text-slate-500">Break immediate cognitive friction with a timed micro-step.</p>
              </div>
            </div>
            <button
              onClick={onExit}
              className="p-1 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSaveManualAction} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                What are you working on right now?
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Study React 19 architecture, write project proposal"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Focus Duration
                </label>
                <select
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 cursor-pointer"
                >
                  <option value={5}>5 minutes (Zero Friction)</option>
                  <option value={10}>10 minutes (Recommended)</option>
                  <option value={15}>15 minutes (Standard)</option>
                  <option value={25}>25 minutes (Pomodoro)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Definition of Done
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1 page written"
                  value={manualDone}
                  onChange={(e) => setManualDone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={onExit}
                className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                Back to Workspace
              </button>
              <button
                type="submit"
                disabled={!manualTitle.trim()}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-6 py-2.5 text-xs font-bold text-white shadow-md cursor-pointer disabled:opacity-50 transition-all flex items-center gap-1.5"
              >
                <Zap className="h-3.5 w-3.5 fill-white" />
                <span>Begin Focus Session</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Active micro-action count
  const completedActionsCount = session.actionHistory.length;
  const currentActionNumber = completedActionsCount + 1;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-indigo-500/20">
      {/* ==================================================================== */}
      {/* A. MINIMAL HEADER */}
      {/* ==================================================================== */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {/* Fogg Brand Mark */}
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-indigo-600 to-violet-500 shadow-sm">
            <span className="text-base font-bold text-white tracking-wider">F</span>
            <span className="absolute -top-1 -right-1 flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          </div>

          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-800 tracking-tight">Smart Focus Mode</span>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[9px] font-extrabold uppercase tracking-wider border border-indigo-100">
                B = MAP
              </span>
            </div>
            <span className="text-[11px] text-slate-500 font-medium line-clamp-1 max-w-[200px] sm:max-w-md">
              Task: <strong className="text-slate-700">{session.taskTitle}</strong>
            </span>
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100/80 text-xs font-bold text-indigo-600">
            <Coins className="h-3.5 w-3.5 text-indigo-600" />
            <span>{stats.focusCoins} Coins</span>
          </div>

          <button
            onClick={() => {
              if (session.status === "RUNNING" || session.status === "PAUSED") {
                setShowExitConfirm(true);
              } else {
                onExit();
              }
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
            title="Exit Focus Mode"
          >
            <X className="h-4 w-4" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
      </header>

      {/* ==================================================================== */}
      {/* MAIN FOCUS CONTENT AREA */}
      {/* ==================================================================== */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* E. PROGRESS INDICATOR */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-slate-200/70 text-slate-700 text-xs font-bold">
              Action #{currentActionNumber}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              {completedActionsCount} completed in this session
            </span>
          </div>

          <span className="text-[11px] text-slate-400">
            Parent task remains active until you explicitly complete it.
          </span>
        </div>

        {/* View Branching */}
        {viewState === "focus" && (
          <div className="space-y-6">
            {/* B. CURRENT ACTION CARD */}
            <FocusActionCard
              action={session.currentAction}
              onUpdateAction={(updated) => {
                const nextSess = { ...session, currentAction: updated };
                setSession(nextSess);
                saveFocusSession(user, nextSess);
              }}
            />

            {/* C. FOCUS TIMER */}
            <FocusTimer
              status={session.status}
              estimatedMinutes={session.currentAction.estimated_minutes}
              accumulatedFocusSeconds={session.accumulatedFocusSeconds}
              lastResumedAt={session.lastResumedAt || null}
              onTick={(elapsed) => setCurrentElapsedSec(elapsed)}
            />

            {/* D. MINIMAL FOCUS CONTROLS */}
            <FocusControls
              status={session.status}
              onStart={handleStart}
              onPause={handlePause}
              onResume={handleResume}
              onComplete={handleCompleteCurrentAction}
              onStuck={() => setShowStuckModal(true)}
            />
          </div>
        )}

        {viewState === "feedback" && (
          <SessionFeedback
            actionTitle={session.currentAction.action_title}
            onSubmit={handleFeedbackSubmit}
            onSkip={() => handleFeedbackSubmit({ difficulty: "skipped" })}
          />
        )}

        {viewState === "next_ready" && nextActionReady && (
          <NextActionCard
            nextAction={nextActionReady}
            onStartNextAction={handleStartNextAction}
            onCompleteParentTask={handleCompleteEntireTask}
            onExitSession={onExit}
          />
        )}
      </main>

      {/* ==================================================================== */}
      {/* MODALS */}
      {/* ==================================================================== */}

      {/* "I'm Stuck" Modal */}
      <StuckModal
        taskTitle={session.taskTitle}
        taskDescription={session.taskDescription}
        currentAction={session.currentAction}
        isOpen={showStuckModal}
        onClose={() => setShowStuckModal(false)}
        onApplySimplifiedAction={handleApplySimplifiedAction}
      />

      {/* Exit Confirmation Modal */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-150 space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">Exit Smart Focus Mode?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Your focus session for <strong>"{session.taskTitle}"</strong> is in progress.
              You can pause and save it to resume anytime later, or abandon it.
            </p>

            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={handlePauseAndExit}
                className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 text-xs shadow-sm cursor-pointer transition-colors"
              >
                Pause & Save for Later (Recommended)
              </button>

              <button
                onClick={handleAbandonAndExit}
                className="w-full rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold py-2.5 text-xs cursor-pointer transition-colors"
              >
                Abandon Session
              </button>

              <button
                onClick={() => setShowExitConfirm(false)}
                className="w-full rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold py-2 text-xs cursor-pointer transition-colors"
              >
                Cancel & Continue Working
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
