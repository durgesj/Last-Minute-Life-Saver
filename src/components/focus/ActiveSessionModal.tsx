/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Play, Trash2, X, AlertCircle } from "lucide-react";
import { FocusSession } from "../../types";

interface ActiveSessionModalProps {
  activeSession: FocusSession;
  newTaskTitle: string;
  isOpen: boolean;
  onResumeExisting: () => void;
  onAbandonAndStartNew: () => void;
  onCancel: () => void;
}

export default function ActiveSessionModal({
  activeSession,
  newTaskTitle,
  isOpen,
  onResumeExisting,
  onAbandonAndStartNew,
  onCancel,
}: ActiveSessionModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-150 space-y-4 relative">
        <button
          onClick={onCancel}
          className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
            <AlertCircle className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Active Session in Progress</h3>
            <p className="text-xs text-slate-500">Only one focus session can run at a time.</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs text-slate-600">
          <div>
            <span className="font-bold text-slate-700">Existing Task: </span>
            <span className="text-indigo-600 font-semibold">{activeSession.taskTitle}</span>
          </div>
          <div>
            <span className="font-bold text-slate-700">Status: </span>
            <span className="capitalize">{activeSession.status.toLowerCase()}</span>
          </div>
          <div>
            <span className="font-bold text-slate-700">Current Action: </span>
            <span>{activeSession.currentAction.action_title}</span>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          You are trying to start a new focus session for <strong>"{newTaskTitle}"</strong>. Would you like to resume your existing session or end it to start this new one?
        </p>

        <div className="flex flex-col gap-2 pt-2">
          <button
            onClick={onResumeExisting}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 text-xs shadow-md transition-colors cursor-pointer"
          >
            <Play className="h-4 w-4 fill-white" />
            <span>Resume Existing Session</span>
          </button>

          <button
            onClick={onAbandonAndStartNew}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold py-2.5 text-xs transition-colors cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
            <span>Abandon Existing & Start New</span>
          </button>

          <button
            onClick={onCancel}
            className="w-full rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-semibold py-2 text-xs transition-colors cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
