/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Play, Pause, CheckCircle2, HelpCircle, AlertOctagon } from "lucide-react";
import { FocusSessionStatus } from "../../types";

interface FocusControlsProps {
  status: FocusSessionStatus;
  onStart: () => void | Promise<void>;
  onPause: () => void | Promise<void>;
  onResume: () => void | Promise<void>;
  onComplete: () => void | Promise<void>;
  onStuck: () => void;
  disabled?: boolean;
}

export default function FocusControls({
  status,
  onStart,
  onPause,
  onResume,
  onComplete,
  onStuck,
  disabled = false,
}: FocusControlsProps) {
  const [isProcessing, setIsProcessing] = useState(false);

  const handleAction = async (fn: () => void | Promise<void>) => {
    if (isProcessing || disabled) return;
    try {
      setIsProcessing(true);
      await fn();
    } finally {
      // Short delay to guard against rapid duplicate clicks
      setTimeout(() => setIsProcessing(false), 300);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 max-w-lg mx-auto w-full">
      {/* Ready State: Single Big Start Button */}
      {status === "READY" && (
        <button
          onClick={() => handleAction(onStart)}
          disabled={disabled || isProcessing}
          className="w-full sm:w-auto flex-1 flex items-center justify-center gap-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 px-8 py-4 text-base font-extrabold text-white shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/30 transition-all cursor-pointer hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50"
        >
          <Play className="h-5 w-5 fill-white" />
          <span>Start Focus Timer</span>
        </button>
      )}

      {/* Running State: Pause, Complete Action, I'm Stuck */}
      {status === "RUNNING" && (
        <>
          <button
            onClick={() => handleAction(onPause)}
            disabled={disabled || isProcessing}
            className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-5 py-3 text-xs font-bold text-slate-700 shadow-sm transition-all cursor-pointer disabled:opacity-50"
            title="Pause Focus Session"
          >
            <Pause className="h-4 w-4 text-slate-500" />
            <span>Pause</span>
          </button>

          <button
            onClick={() => handleAction(onComplete)}
            disabled={disabled || isProcessing}
            className="w-full sm:w-auto flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-6 py-3 text-sm font-extrabold text-white shadow-md shadow-emerald-600/20 hover:shadow-emerald-600/30 transition-all cursor-pointer hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4.5 w-4.5" />
            <span>Complete Action</span>
          </button>

          <button
            onClick={onStuck}
            disabled={disabled || isProcessing}
            className="w-full sm:w-auto flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 px-4 py-3 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
            title="Get unstuck with AI intervention"
          >
            <HelpCircle className="h-4 w-4 text-amber-600" />
            <span>I'm Stuck</span>
          </button>
        </>
      )}

      {/* Paused State: Resume, Complete Action, I'm Stuck */}
      {status === "PAUSED" && (
        <>
          <button
            onClick={() => handleAction(onResume)}
            disabled={disabled || isProcessing}
            className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-6 py-3 text-sm font-extrabold text-white shadow-md shadow-indigo-600/20 transition-all cursor-pointer hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50"
          >
            <Play className="h-4 w-4 fill-white" />
            <span>Resume Focus</span>
          </button>

          <button
            onClick={() => handleAction(onComplete)}
            disabled={disabled || isProcessing}
            className="w-full sm:w-auto flex-1 flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-5 py-3 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>Complete Action</span>
          </button>

          <button
            onClick={onStuck}
            disabled={disabled || isProcessing}
            className="w-full sm:w-auto flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 px-4 py-3 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
          >
            <HelpCircle className="h-4 w-4 text-amber-600" />
            <span>I'm Stuck</span>
          </button>
        </>
      )}
    </div>
  );
}
