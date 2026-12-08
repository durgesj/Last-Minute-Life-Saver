/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Smile, Meh, Frown, CheckCircle2, ArrowRight } from "lucide-react";

interface SessionFeedbackProps {
  actionTitle: string;
  onSubmit: (feedback: { difficulty?: "Easy" | "Manageable" | "Difficult" | "skipped"; blocker?: string | null }) => void;
  onSkip: () => void;
}

const DIFFICULT_REASONS = [
  "I didn't understand what to do.",
  "The action felt too large.",
  "I got distracted.",
  "I lacked the necessary information.",
  "Something else.",
];

export default function SessionFeedback({ actionTitle, onSubmit, onSkip }: SessionFeedbackProps) {
  const [selectedFeeling, setSelectedFeeling] = useState<"Easy" | "Manageable" | "Difficult" | null>(null);
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [otherText, setOtherText] = useState("");

  const handleSelectFeeling = (feeling: "Easy" | "Manageable" | "Difficult") => {
    setSelectedFeeling(feeling);
    if (feeling !== "Difficult") {
      // Immediate submission for Easy or Manageable (zero unnecessary clicks)
      onSubmit({ difficulty: feeling, blocker: null });
    }
  };

  const handleSubmitDifficult = (blockerReason?: string) => {
    const finalReason = blockerReason === "Something else." && otherText.trim()
      ? otherText.trim()
      : (blockerReason || selectedReason || null);

    onSubmit({
      difficulty: "Difficult",
      blocker: finalReason,
    });
  };

  return (
    <div className="w-full max-w-lg mx-auto rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-md text-center space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold mb-2">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          <span>Action Completed!</span>
        </div>
        <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">How did this action feel?</h3>
        <p className="text-xs text-slate-500 max-w-sm mx-auto">
          Fogg AI uses your feedback to adapt the scope and difficulty of your next step.
        </p>
      </div>

      {/* Primary 3 Options */}
      {selectedFeeling !== "Difficult" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={() => handleSelectFeeling("Easy")}
              className="p-4 rounded-xl border border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/50 transition-all flex flex-col items-center gap-2 cursor-pointer group"
            >
              <Smile className="h-8 w-8 text-emerald-500 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-bold text-slate-800">Easy</span>
            </button>

            <button
              onClick={() => handleSelectFeeling("Manageable")}
              className="p-4 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/50 transition-all flex flex-col items-center gap-2 cursor-pointer group"
            >
              <Meh className="h-8 w-8 text-indigo-500 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-bold text-slate-800">Manageable</span>
            </button>

            <button
              onClick={() => handleSelectFeeling("Difficult")}
              className="p-4 rounded-xl border border-slate-200 bg-white hover:border-rose-300 hover:bg-rose-50/50 transition-all flex flex-col items-center gap-2 cursor-pointer group"
            >
              <Frown className="h-8 w-8 text-rose-500 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-bold text-slate-800">Difficult</span>
            </button>
          </div>

          <div className="pt-2">
            <button
              onClick={onSkip}
              className="text-xs font-semibold text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              Skip feedback
            </button>
          </div>
        </div>
      ) : (
        /* Difficult Followup Screen */
        <div className="space-y-4 text-left animate-in fade-in duration-200">
          <label className="block text-xs font-bold text-slate-700">
            What made it difficult? (Optional)
          </label>
          <div className="space-y-2">
            {DIFFICULT_REASONS.map((reason) => (
              <button
                key={reason}
                onClick={() => {
                  setSelectedReason(reason);
                  if (reason !== "Something else.") {
                    handleSubmitDifficult(reason);
                  }
                }}
                className={`w-full text-left p-3 rounded-xl border transition-all text-xs font-semibold cursor-pointer ${
                  selectedReason === reason
                    ? "border-indigo-500 bg-indigo-50/50 text-indigo-900"
                    : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                }`}
              >
                {reason}
              </button>
            ))}
          </div>

          {selectedReason === "Something else." && (
            <div className="space-y-2 pt-1">
              <input
                type="text"
                placeholder="Briefly describe what made it hard..."
                value={otherText}
                onChange={(e) => setOtherText(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              <button
                onClick={() => handleSubmitDifficult(otherText || "Something else.")}
                className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 text-xs transition-colors cursor-pointer"
              >
                Submit & Continue
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              onClick={() => setSelectedFeeling(null)}
              className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              Back
            </button>
            <button
              onClick={() => handleSubmitDifficult(undefined)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-700 cursor-pointer"
            >
              Skip this question
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
