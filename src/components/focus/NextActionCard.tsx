/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Play, CheckCircle2, ArrowRight, Sparkles, Clock, LogOut } from "lucide-react";
import { FocusAction } from "../../types";

interface NextActionCardProps {
  nextAction: FocusAction;
  onStartNextAction: () => void;
  onCompleteParentTask?: () => void;
  onExitSession: () => void;
}

export default function NextActionCard({
  nextAction,
  onStartNextAction,
  onCompleteParentTask,
  onExitSession,
}: NextActionCardProps) {
  return (
    <div className="w-full max-w-xl mx-auto rounded-2xl border border-indigo-100 bg-white p-6 sm:p-8 shadow-lg space-y-6 animate-in fade-in zoom-in-95 duration-300">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-[10px] font-extrabold text-indigo-600 uppercase tracking-widest">
            Next Action Prepared
          </span>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
          <Clock className="h-3 w-3 text-slate-400" />
          {nextAction.estimated_minutes} min
        </span>
      </div>

      {/* Action Content */}
      <div className="space-y-3">
        <h3 className="text-xl font-extrabold text-slate-900 tracking-tight leading-snug">
          {nextAction.action_title}
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {nextAction.action_description}
        </p>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-150 space-y-1">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Definition of Done
          </span>
          <p className="text-xs text-slate-800 font-medium">
            {nextAction.definition_of_done}
          </p>
        </div>

        {nextAction.reason && (
          <p className="text-[11px] text-indigo-900/70 italic">
            💡 {nextAction.reason}
          </p>
        )}
      </div>

      {/* Action Decision Buttons */}
      <div className="space-y-2.5 pt-2">
        <button
          onClick={onStartNextAction}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 py-3.5 px-6 text-sm font-extrabold text-white shadow-md shadow-indigo-600/20 transition-all cursor-pointer hover:-translate-y-0.5 active:translate-y-0"
        >
          <Play className="h-4 w-4 fill-white" />
          <span>Start Next Action</span>
        </button>

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          {onCompleteParentTask && (
            <button
              onClick={onCompleteParentTask}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 py-2.5 px-4 text-xs font-bold text-emerald-800 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>Mark Entire Task Complete</span>
            </button>
          )}

          <button
            onClick={onExitSession}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 py-2.5 px-4 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5 text-slate-400" />
            <span>Save & Exit</span>
          </button>
        </div>
      </div>
    </div>
  );
}
