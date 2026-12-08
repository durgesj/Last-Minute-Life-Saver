/**
 * src/components/workspace/WorkspaceHome.tsx
 *
 * Workspace Home & Overview Canvas for Focus Workspace.
 * Greets the user, provides quick note/goal capture, displays recent pages,
 * and surfaces active linked actions ready for execution.
 */

import React, { useState } from "react";
import {
  Sparkles,
  Plus,
  BookOpen,
  ArrowRight,
  Zap,
  Clock,
  Compass,
  FileText,
  Target,
  CheckCircle2
} from "lucide-react";
import { WorkspacePage, Task } from "../../types";

interface WorkspaceHomeProps {
  pages: WorkspacePage[];
  tasks: Task[];
  onSelectPage: (pageId: string) => void;
  onCreatePage: (title?: string) => void;
  onStartFocus: (task: Task) => void;
  onLoadDemoData?: () => void;
}

export default function WorkspaceHome({
  pages,
  tasks,
  onSelectPage,
  onCreatePage,
  onStartFocus,
  onLoadDemoData,
}: WorkspaceHomeProps) {
  const [quickInput, setQuickInput] = useState("");

  const handleQuickCapture = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim()) return;
    onCreatePage(quickInput.trim());
    setQuickInput("");
  };

  const recentPages = [...pages]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 4);

  const pendingLinkedTasks = tasks.filter((t) => t.status !== "completed").slice(0, 4);

  return (
    <div className="max-w-4xl mx-auto px-6 sm:px-12 py-12 space-y-10 text-[#37352f]">
      {/* Hero Welcome */}
      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-150 text-indigo-700 text-xs font-semibold">
          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
          Fogg AI • Focus Workspace
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#37352f] tracking-tight">
          Turn your knowledge into immediate action.
        </h1>
        <p className="text-sm sm:text-base text-[#787774] max-w-2xl leading-relaxed">
          Capture notes, structure your learning roadmaps, and extract micro-steps you can start right now using BJ Fogg's Behavior Model.
        </p>
      </div>

      {/* Quick Capture Box */}
      <form
        onSubmit={handleQuickCapture}
        className="p-1.5 rounded-lg bg-white border border-[#e9e9e6] shadow-2xs flex items-center gap-2 focus-within:ring-1 focus-within:ring-indigo-500 transition-all"
      >
        <span className="pl-2.5 text-[#9b9a97]">
          <Plus className="h-4 w-4" />
        </span>
        <input
          type="text"
          value={quickInput}
          onChange={(e) => setQuickInput(e.target.value)}
          placeholder="Capture an idea, goal, or subject page... (e.g. Learn Machine Learning)"
          className="flex-1 px-2 py-1.5 text-xs sm:text-sm bg-transparent border-none focus:outline-none placeholder:text-[#9b9a97] text-[#37352f]"
        />
        <button
          type="submit"
          className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-md shadow-2xs cursor-pointer transition-colors"
        >
          Create Page
        </button>
      </form>

      {/* Active Actions Queue */}
      {pendingLinkedTasks.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#787774] flex items-center gap-2">
              <Zap className="h-3.5 w-3.5 text-amber-500" />
              Ready to Execute
            </h2>
            <span className="text-xs text-[#9b9a97]">{pendingLinkedTasks.length} pending actions</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pendingLinkedTasks.map((t) => (
              <div
                key={t.id}
                className="p-4 rounded-lg bg-white border border-[#e9e9e6] hover:border-indigo-300 shadow-2xs transition-all flex flex-col justify-between space-y-3"
              >
                <div>
                  <h4 className="text-sm font-bold text-[#37352f] line-clamp-1">{t.title}</h4>
                  {t.tinyFirstAction && (
                    <p className="text-xs text-[#787774] mt-1 line-clamp-2">
                      <strong className="text-indigo-600 font-medium">First step:</strong> {t.tinyFirstAction}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#f1f1ef]">
                  <span className="text-[11px] text-[#9b9a97] flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {t.estimatedMinutes || 10} min
                  </span>
                  <button
                    onClick={() => onStartFocus(t)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-2xs transition-colors cursor-pointer"
                  >
                    <Zap className="h-3 w-3 fill-white" />
                    Focus Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Pages Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#787774] flex items-center gap-2">
            <FileText className="h-3.5 w-3.5" />
            Recent Notes & Roadmaps
          </h2>
          <div className="flex items-center gap-3">
            {onLoadDemoData && (
              <button
                onClick={onLoadDemoData}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                title="Load starter demo pages and linked focus actions"
              >
                <Sparkles className="h-3 w-3" />
                Load Demo Template
              </button>
            )}
            <button
              onClick={() => onCreatePage()}
              className="text-xs font-medium text-[#787774] hover:text-[#37352f] cursor-pointer"
            >
              + New Page
            </button>
          </div>
        </div>

        {recentPages.length === 0 ? (
          <div className="p-8 rounded-lg border border-dashed border-[#e9e9e6] text-center bg-[#f7f7f5] space-y-3">
            <p className="text-xs sm:text-sm text-[#787774]">Your workspace is clean. Create your first page or explore with starter demo data.</p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                onClick={() => onCreatePage()}
                className="px-3.5 py-1.5 bg-indigo-600 text-white font-medium text-xs rounded-md shadow-2xs hover:bg-indigo-700 cursor-pointer"
              >
                Create Blank Page
              </button>
              {onLoadDemoData && (
                <button
                  onClick={onLoadDemoData}
                  className="px-3.5 py-1.5 bg-white border border-[#e9e9e6] text-indigo-700 font-medium text-xs rounded-md shadow-2xs hover:bg-[#f1f1ef] cursor-pointer flex items-center gap-1.5"
                >
                  <Sparkles className="h-3 w-3" />
                  Load Demo Workspace
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {recentPages.map((p) => (
              <div
                key={p.id}
                onClick={() => onSelectPage(p.id)}
                className="p-4 rounded-lg bg-white border border-[#e9e9e6] hover:border-indigo-300 shadow-2xs transition-all cursor-pointer group"
              >
                <div className="flex items-start justify-between">
                  <span className="text-2xl">{p.icon || "📄"}</span>
                  <span className="text-[10px] text-[#9b9a97]">
                    {new Date(p.updatedAt).toLocaleDateString()}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#37352f] mt-2 group-hover:text-indigo-600 transition-colors">
                  {p.title || "Untitled"}
                </h3>
                <p className="text-xs text-[#787774] mt-1 line-clamp-2">
                  {p.blocks && p.blocks.length > 0 && p.blocks[0].content
                    ? p.blocks[0].content
                    : "No notes yet. Click to start typing..."}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4-Step Fogg Loop Primer */}
      <div className="p-5 rounded-lg bg-[#222222] text-white space-y-3">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <Compass className="h-4 w-4 text-indigo-400" />
          The Knowledge-to-Action Blueprint
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs text-neutral-300 pt-1">
          <div>
            <strong className="text-white block mb-0.5">1. Capture</strong>
            Jot down notes, thoughts, and study topics without friction.
          </div>
          <div>
            <strong className="text-white block mb-0.5">2. Organise</strong>
            Structure your knowledge with subpages and headings.
          </div>
          <div>
            <strong className="text-white block mb-0.5">3. Extract</strong>
            Let Gemini AI break daunting content into bite-sized tasks.
          </div>
          <div>
            <strong className="text-white block mb-0.5">4. Execute</strong>
            Launch Smart Focus Mode and complete actions in 5-10 minutes.
          </div>
        </div>
      </div>
    </div>
  );
}
