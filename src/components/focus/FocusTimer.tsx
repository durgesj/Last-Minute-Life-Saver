/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef } from "react";
import { Timer, AlertCircle } from "lucide-react";
import { FocusSessionStatus } from "../../types";

interface FocusTimerProps {
  status: FocusSessionStatus;
  estimatedMinutes: number;
  accumulatedFocusSeconds: number;
  lastResumedAt: number | null;
  onTick?: (totalElapsedSeconds: number) => void;
}

export default function FocusTimer({
  status,
  estimatedMinutes,
  accumulatedFocusSeconds,
  lastResumedAt,
  onTick,
}: FocusTimerProps) {
  const targetTotalSeconds = Math.max(60, estimatedMinutes * 60);

  // Compute current elapsed focus seconds based on timestamps
  const computeElapsedSeconds = (): number => {
    let elapsed = accumulatedFocusSeconds;
    if (status === "RUNNING" && lastResumedAt) {
      const currentIntervalSeconds = Math.max(0, Math.floor((Date.now() - lastResumedAt) / 1000));
      elapsed += currentIntervalSeconds;
    }
    return elapsed;
  };

  const [currentElapsed, setCurrentElapsed] = useState<number>(computeElapsedSeconds);
  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;

  // Real-time ticking interval
  useEffect(() => {
    // Initial sync
    const initialElapsed = computeElapsedSeconds();
    setCurrentElapsed(initialElapsed);
    if (onTickRef.current) {
      onTickRef.current(initialElapsed);
    }

    if (status !== "RUNNING" || !lastResumedAt) {
      return;
    }

    const interval = setInterval(() => {
      const elapsed = computeElapsedSeconds();
      setCurrentElapsed(elapsed);
      if (onTickRef.current) {
        onTickRef.current(elapsed);
      }
    }, 500);

    return () => clearInterval(interval);
  }, [status, lastResumedAt, accumulatedFocusSeconds, estimatedMinutes]);

  // Handle document visibility changes
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && status === "RUNNING" && lastResumedAt) {
        // Immediate sync upon returning to tab
        const elapsed = computeElapsedSeconds();
        setCurrentElapsed(elapsed);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [status, lastResumedAt, accumulatedFocusSeconds]);

  const remainingSeconds = Math.max(0, targetTotalSeconds - currentElapsed);
  const isOvertime = currentElapsed > targetTotalSeconds;
  const overtimeSeconds = currentElapsed - targetTotalSeconds;

  const formatDisplayTime = (totalSec: number): string => {
    const minutes = Math.floor(totalSec / 60);
    const seconds = totalSec % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  };

  const progressPercent = Math.min(100, (currentElapsed / targetTotalSeconds) * 100);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm flex flex-col items-center justify-center text-center relative overflow-hidden">
      {/* Background Pulse Glow when running */}
      {status === "RUNNING" && (
        <div className="absolute inset-0 bg-indigo-50/30 pointer-events-none animate-pulse" />
      )}

      {/* Status Badge */}
      <div className="flex items-center gap-2 mb-4">
        {status === "READY" && (
          <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold uppercase tracking-wider">
            Ready to Begin
          </span>
        )}
        {status === "RUNNING" && (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase tracking-wider">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
            Focus Session Active
          </span>
        )}
        {status === "PAUSED" && (
          <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold uppercase tracking-wider">
            Session Paused
          </span>
        )}
      </div>

      {/* Main Countdown Time */}
      <div className="relative my-2">
        <div className="font-mono text-5xl sm:text-7xl font-extrabold tracking-tight text-slate-900 select-none">
          {formatDisplayTime(remainingSeconds)}
        </div>
      </div>

      {/* Overtime indicator */}
      {isOvertime && (
        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600 mt-1 mb-2 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
          <AlertCircle className="h-3.5 w-3.5" />
          <span>Goal reached (+{formatDisplayTime(overtimeSeconds)} overtime)</span>
        </div>
      )}

      {/* Visual Progress Bar */}
      <div className="w-full max-w-md h-2 bg-slate-100 rounded-full overflow-hidden mt-4 mb-3 border border-slate-200/60">
        <div
          className={`h-full transition-all duration-500 ${
            isOvertime ? "bg-amber-500" : "bg-gradient-to-r from-indigo-500 to-violet-600"
          }`}
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Elapsed vs Target */}
      <div className="flex items-center gap-4 text-xs text-slate-500 font-medium">
        <span>Elapsed: <strong className="font-mono text-slate-700">{formatDisplayTime(currentElapsed)}</strong></span>
        <span>•</span>
        <span>Target: <strong className="font-mono text-slate-700">{formatDisplayTime(targetTotalSeconds)}</strong></span>
      </div>

      {/* Non-intrusive disclaimer */}
      <p className="text-[10px] text-slate-400 mt-4 max-w-xs leading-normal">
        Measures active session duration, not verified biometric attention.
      </p>
    </div>
  );
}
