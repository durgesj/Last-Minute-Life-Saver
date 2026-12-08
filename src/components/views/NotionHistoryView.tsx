/**
 * src/components/views/NotionHistoryView.tsx
 *
 * Notion-style Focus History View.
 * Displays completed focus sessions, accumulated focus minutes,
 * streak records, and Focus Coins transactions.
 */

import React, { useState, useEffect } from "react";
import { Clock, CheckCircle2, Flame, Coins, Calendar, ArrowRight } from "lucide-react";
import { Task, FocusSession, UserStats } from "../../types";
import { listFocusSessions } from "../../lib/focusSessionService";
import { User } from "../../lib/auth";

interface NotionHistoryViewProps {
  user: User | null;
  stats: UserStats;
  tasks: Task[];
  onStartFocus: (task: Task) => void;
}

export default function NotionHistoryView({
  user,
  stats,
  tasks,
  onStartFocus,
}: NotionHistoryViewProps) {
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadSessions();
  }, [user]);

  const loadSessions = async () => {
    setLoading(true);
    try {
      const records = await listFocusSessions(user);
      setSessions(records);
    } catch (err) {
      console.error("Failed to load sessions:", err);
    } finally {
      setLoading(false);
    }
  };

  const completedTasks = tasks.filter((t) => t.status === "completed");

  return (
    <div className="flex-1 overflow-y-auto px-6 sm:px-12 py-10 notion-scrollbar text-[#37352f] bg-white">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="pb-4 border-b border-[#e9e9e6]">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-3xl select-none">📈</span>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#37352f] tracking-tight">
              Focus History & Stats
            </h1>
          </div>
          <p className="text-xs text-[#787774]">
            Track your continuous execution streaks, minutes focused, and completed micro-actions.
          </p>
        </div>

        {/* Stats Summary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-lg border border-[#e9e9e6] bg-[#f7f7f5] flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Coins className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-bold text-[#37352f]">
                {stats.focusCoins || 0}
              </div>
              <div className="text-xs text-[#787774]">Focus Coins</div>
            </div>
          </div>

          <div className="p-4 rounded-lg border border-[#e9e9e6] bg-[#f7f7f5] flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-bold text-[#37352f]">
                {stats.streak || 0} days
              </div>
              <div className="text-xs text-[#787774]">Daily Streak</div>
            </div>
          </div>

          <div className="p-4 rounded-lg border border-[#e9e9e6] bg-[#f7f7f5] flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-bold text-[#37352f]">
                {completedTasks.length}
              </div>
              <div className="text-xs text-[#787774]">Completed Actions</div>
            </div>
          </div>
        </div>

        {/* Completed Tasks List */}
        <div className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#787774] flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            Completed Actions ({completedTasks.length})
          </h2>

          {completedTasks.length === 0 ? (
            <div className="p-8 rounded-lg border border-dashed border-[#e9e9e6] text-center text-xs text-[#9b9a97]">
              No completed actions recorded yet. Start a focus session to complete tasks!
            </div>
          ) : (
            <div className="border border-[#e9e9e6] rounded-lg overflow-hidden bg-white divide-y divide-[#e9e9e6] text-xs">
              {completedTasks.map((t) => (
                <div
                  key={t.id}
                  className="p-3 flex items-center justify-between hover:bg-[#fbfbfa] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 fill-emerald-100 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium text-[#37352f] truncate line-through">
                        {t.title}
                      </div>
                      {t.tinyFirstAction && (
                        <div className="text-[11px] text-[#9b9a97] truncate">
                          First action: {t.tinyFirstAction}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-[11px] text-[#9b9a97] shrink-0 ml-3">
                    {t.completedAt
                      ? new Date(t.completedAt).toLocaleDateString()
                      : "Completed"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
