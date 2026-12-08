/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { HelpCircle, Sparkles, RefreshCw, ArrowRight, X, AlertTriangle } from "lucide-react";
import { FocusAction, StuckInterventionResponse } from "../../types";

interface StuckModalProps {
  taskTitle: string;
  taskDescription?: string;
  currentAction: FocusAction;
  isOpen: boolean;
  onClose: () => void;
  onApplySimplifiedAction: (action: FocusAction) => void;
}

const QUICK_BLOCKERS = [
  "The action feels too large or intimidating.",
  "I don't know where or how to start.",
  "I am distracted or feeling low energy.",
  "I hit an unexpected obstacle or missing info.",
];

export default function StuckModal({
  taskTitle,
  taskDescription,
  currentAction,
  isOpen,
  onClose,
  onApplySimplifiedAction,
}: StuckModalProps) {
  const [selectedBlocker, setSelectedBlocker] = useState(QUICK_BLOCKERS[0]);
  const [customNote, setCustomNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [intervention, setIntervention] = useState<StuckInterventionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleRequestHelp = async (blockerText: string) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/focus/stuck-intervention", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskTitle,
          taskDescription,
          currentAction,
          stuckReason: customNote.trim() || blockerText,
        }),
      });

      if (!response.ok) {
        throw new Error("Unable to contact AI intervention engine.");
      }

      const data: StuckInterventionResponse = await response.json();
      setIntervention(data);
    } catch (err: any) {
      console.warn("Stuck intervention fallback activated:", err);
      const fallbackIntervention: StuckInterventionResponse = {
        intervention_type: "simplify",
        guidance: "Feeling stuck is completely normal when resistance spikes. We've simplified this step down to an effortless 2-minute micro-action to rebuild momentum.",
        suggested_action: {
          action_title: `2-Minute Shrink: Review first line of "${currentAction?.action_title?.slice(0, 30) || "step"}"`,
          action_description: "Do not worry about completing the whole action. Just spend 120 seconds glancing at the first sentence or file.",
          estimated_minutes: 2,
          definition_of_done: "120 seconds elapsed or first line reviewed.",
          reason: "BJ Fogg Ability Rule: reducing task complexity below current motivation restores immediate action.",
          isManual: false,
        },
      };
      setIntervention(fallbackIntervention);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (intervention?.suggested_action) {
      onApplySimplifiedAction(intervention.suggested_action);
      onClose();
    }
  };

  const handleManualShrink = () => {
    const micro: FocusAction = {
      action_title: `Spend 2 minutes setting up: ${currentAction.action_title.slice(0, 50)}`,
      action_description: "Open the file or material. Do the simplest possible starter step for exactly 2 minutes.",
      estimated_minutes: 2,
      definition_of_done: "Worked for 2 minutes on the setup.",
      reason: "Bypasses starting resistance by shrinking friction to zero.",
      isManual: true,
    };
    onApplySimplifiedAction(micro);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-150 relative overflow-hidden">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-2 mb-4">
          <span className="p-2 rounded-xl bg-amber-50 text-amber-600">
            <HelpCircle className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Need Help Getting Unstuck?</h3>
            <p className="text-xs text-slate-500">We will simplify this action to zero friction (BJ Fogg Ability Boost).</p>
          </div>
        </div>

        {!intervention ? (
          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-2">
                What is making this action hard right now?
              </label>
              <div className="space-y-2">
                {QUICK_BLOCKERS.map((blocker) => (
                  <button
                    key={blocker}
                    type="button"
                    onClick={() => {
                      setSelectedBlocker(blocker);
                      handleRequestHelp(blocker);
                    }}
                    disabled={loading}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 text-xs font-semibold text-slate-700 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-between group"
                  >
                    <span>{blocker}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600 transition-transform group-hover:translate-x-0.5" />
                  </button>
                ))}
              </div>
            </div>

            {loading && (
              <div className="flex items-center justify-center gap-2 py-4 text-xs font-semibold text-indigo-600">
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Consulting Behavioral Psychologist Engine...</span>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs space-y-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  <span>{error}</span>
                </div>
                <button
                  onClick={handleManualShrink}
                  className="w-full rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold py-2 text-xs transition-colors cursor-pointer"
                >
                  Shrink to 2-Minute Micro-Action
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Intervention Result Screen */
          <div className="space-y-4 animate-in fade-in duration-300">
            <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-150 text-indigo-950 space-y-1">
              <span className="text-[10px] font-extrabold text-indigo-600 uppercase tracking-wider block">
                Psychologist Guidance
              </span>
              <p className="text-xs leading-relaxed font-normal">{intervention.guidance}</p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Simplified Alternative
                </span>
                <span className="text-[10px] font-bold text-indigo-600 bg-white px-2 py-0.5 rounded-full border border-slate-200">
                  ⏱️ {intervention.suggested_action.estimated_minutes} min
                </span>
              </div>
              <h4 className="text-sm font-extrabold text-slate-900">
                {intervention.suggested_action.action_title}
              </h4>
              <p className="text-xs text-slate-600 font-normal">
                {intervention.suggested_action.action_description}
              </p>
              <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
                <strong>Done when:</strong> {intervention.suggested_action.definition_of_done}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2 pt-2">
              <button
                onClick={handleApply}
                className="w-full sm:flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 text-xs shadow-md transition-all cursor-pointer"
              >
                Use This Simplified Action
              </button>
              <button
                onClick={onClose}
                className="w-full sm:w-auto px-4 py-3 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs transition-colors cursor-pointer"
              >
                Keep Current Action
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
