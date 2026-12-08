/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { CheckCircle2, Clock, Sparkles, Edit3, HelpCircle } from "lucide-react";
import { FocusAction } from "../../types";

interface FocusActionCardProps {
  action: FocusAction;
  onUpdateAction?: (updated: FocusAction) => void;
  allowEdit?: boolean;
}

export default function FocusActionCard({ action, onUpdateAction, allowEdit = true }: FocusActionCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(action.action_title);
  const [editDescription, setEditDescription] = useState(action.action_description);
  const [editMinutes, setEditMinutes] = useState(action.estimated_minutes);
  const [editDone, setEditDone] = useState(action.definition_of_done);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) return;

    if (onUpdateAction) {
      onUpdateAction({
        ...action,
        action_title: editTitle.trim(),
        action_description: editDescription.trim(),
        estimated_minutes: Math.max(1, Math.min(60, Number(editMinutes) || 10)),
        definition_of_done: editDone.trim() || "Action completed.",
        isManual: true,
      });
    }
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-md transition-all">
        <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Edit3 className="h-4 w-4 text-indigo-600" />
            Customize Action
          </h3>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            Cancel
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Action Title
            </label>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Instructions
            </label>
            <textarea
              rows={2}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                Estimated Minutes
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={editMinutes}
                onChange={(e) => setEditMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                Definition of Done
              </label>
              <input
                type="text"
                value={editDone}
                onChange={(e) => setEditDone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-bold text-white shadow-sm cursor-pointer transition-all"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm transition-all hover:shadow-md relative overflow-hidden">
      {/* Top Accent Gradient Bar */}
      <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-600" />

      {/* Action Header Meta */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          {action.isManual ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold uppercase tracking-wider">
              <Edit3 className="h-3 w-3 text-amber-600" />
              Manual Action
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-[10px] font-bold uppercase tracking-wider">
              <Sparkles className="h-3 w-3 text-indigo-600" />
              AI Targeted Action
            </span>
          )}

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
            <Clock className="h-3 w-3 text-slate-400" />
            {action.estimated_minutes} min estimated
          </span>
        </div>

        {allowEdit && onUpdateAction && (
          <button
            onClick={() => setIsEditing(true)}
            className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-indigo-600 transition-colors cursor-pointer px-2 py-1 rounded-lg hover:bg-slate-50"
            title="Edit this action"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit</span>
          </button>
        )}
      </div>

      {/* Prominent Action Title */}
      <div className="space-y-3 mb-6">
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-snug">
          {action.action_title}
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed font-normal">
          {action.action_description}
        </p>
      </div>

      {/* Definition of Done Callout */}
      <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-150 text-emerald-950 flex items-start gap-3">
        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <span className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-wider block">
            Definition of Done
          </span>
          <p className="text-xs text-emerald-900 font-medium leading-relaxed">
            {action.definition_of_done}
          </p>
        </div>
      </div>

      {/* Behavioral Rationale (B = MAP) */}
      {action.reason && (
        <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
          <HelpCircle className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
          <p className="text-[11px] text-slate-500 leading-relaxed font-normal">
            <strong className="font-semibold text-slate-700">Fogg B=MAP Strategy:</strong> {action.reason}
          </p>
        </div>
      )}
    </div>
  );
}
