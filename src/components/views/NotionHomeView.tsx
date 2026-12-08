/**
 * src/components/views/NotionHomeView.tsx
 *
 * Notion-style Home Canvas for Fogg AI.
 * Displays "Continue where you left off", Today's recommended micro-step,
 * quick capture, favorite pages, and progress summary.
 */

import React, { useState, useRef } from "react";
import {
  Sparkles,
  Plus,
  ArrowRight,
  Zap,
  Clock,
  Compass,
  FileText,
  Target,
  CheckCircle2,
  Star,
  Coins,
  Flame,
  LayoutTemplate,
  Paperclip,
  Upload,
  Loader2,
  AlertCircle
} from "lucide-react";
import { WorkspacePage, Task, UserStats } from "../../types";
import { User } from "../../lib/auth";

interface NotionHomeViewProps {
  user: User | null;
  stats: UserStats;
  pages: WorkspacePage[];
  tasks: Task[];
  onSelectPage: (pageId: string) => void;
  onCreatePage: (title?: string) => void;
  onCreateTask?: (title: string, tinyAction?: string, estimatedMinutes?: number) => void;
  onUploadFile?: (file: File) => Promise<WorkspacePage | null>;
  onOpenTemplates: () => void;
  onStartFocus: (task: Task) => void;
  onLoadDemoData?: () => void;
}

export default function NotionHomeView({
  user,
  stats,
  pages,
  tasks,
  onSelectPage,
  onCreatePage,
  onCreateTask,
  onUploadFile,
  onOpenTemplates,
  onStartFocus,
  onLoadDemoData,
}: NotionHomeViewProps) {
  const [quickInput, setQuickInput] = useState("");
  const [captureMode, setCaptureMode] = useState<"action" | "page">("action");
  const [capturedFeedback, setCapturedFeedback] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCaptureAction = (text: string) => {
    if (!text.trim()) return;
    if (onCreateTask) {
      onCreateTask(text.trim(), "Start with first 5 minutes of focused setup", 10);
    }
    setCapturedFeedback(`Action "${text.trim().slice(0, 24)}${text.trim().length > 24 ? "..." : ""}" captured!`);
    setQuickInput("");
    setTimeout(() => setCapturedFeedback(null), 3000);
  };

  const handleCapturePage = (text: string) => {
    if (!text.trim()) return;
    onCreatePage(text.trim());
    setQuickInput("");
  };

  const handleQuickCapture = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim()) return;
    if (captureMode === "action") {
      handleCaptureAction(quickInput);
    } else {
      handleCapturePage(quickInput);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!onUploadFile) {
      setUploadError("File upload is not configured in this view.");
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    try {
      await onUploadFile(file);
      setCapturedFeedback(`Transcribed & imported "${file.name}"!`);
      setTimeout(() => setCapturedFeedback(null), 4000);
    } catch (err: any) {
      setUploadError(err?.message || "Failed to parse and upload document.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Time of day greeting
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  // Recent and favorite pages
  const recentPages = [...pages]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 4);

  const favoritePages = pages.filter((p) => p.isFavorite).slice(0, 4);

  // Suggested Tiny Action for Today (first pending task with a tinyFirstAction)
  const pendingTasks = tasks.filter((t) => t.status !== "completed");
  const suggestedAction =
    pendingTasks.find((t) => !!t.tinyFirstAction) || pendingTasks[0] || null;

  return (
    <div className="flex-1 overflow-y-auto px-6 sm:px-12 py-10 notion-scrollbar text-[#37352f] bg-white">
      <div className="max-w-4xl mx-auto space-y-10">
        {/* 1. Header Greeting & Quick Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#f1f1ef]">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#37352f] tracking-tight">
              {greeting}, {user?.displayName ? user.displayName.split(" ")[0] : "Explorer"}
            </h1>
            <p className="text-xs sm:text-sm text-[#787774] mt-1">
              Ready to make meaningful progress with minimum friction?
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenTemplates}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#e9e9e6] hover:bg-[#f1f1ef] transition-colors cursor-pointer"
            >
              <LayoutTemplate className="h-3.5 w-3.5 text-[#787774]" />
              <span>Templates</span>
            </button>

            <button
              onClick={() => onCreatePage()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Page</span>
            </button>
          </div>
        </div>

        {/* 2. Today's Recommended Action (BJ Fogg Behavior Model Focus) */}
        {suggestedAction ? (
          <div className="p-5 rounded-xl border border-indigo-150 bg-gradient-to-br from-indigo-50/50 via-white to-amber-50/30 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                  Recommended Next Micro-Step
                </span>
              </div>
              <span className="text-xs text-[#787774] flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-[#9b9a97]" />
                {suggestedAction.estimatedMinutes || 10} minutes
              </span>
            </div>

            <div>
              <h2 className="text-base font-bold text-[#37352f]">
                {suggestedAction.title}
              </h2>
              {suggestedAction.tinyFirstAction && (
                <div className="mt-1 text-xs text-amber-900 bg-amber-50/80 px-2.5 py-1 rounded border border-amber-200/60 inline-flex items-center gap-1.5 font-medium">
                  <Zap className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  <span>Tiny start: {suggestedAction.tinyFirstAction}</span>
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-indigo-100/60">
              <span className="text-xs text-[#787774]">
                Overcome friction with one timed step.
              </span>
              <button
                onClick={() => onStartFocus(suggestedAction)}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs shadow-xs transition-transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5 fill-white" />
                <span>Start Focus Mode</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-xl border border-[#e9e9e6] bg-[#f7f7f5] text-center space-y-2">
            <p className="text-xs text-[#787774]">All caught up! No pending actions in your workspace.</p>
            <button
              onClick={() => onCreatePage()}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
            >
              + Create a new page to plan next goals
            </button>
          </div>
        )}

        {/* 3. Quick Capture Box */}
        <div className="space-y-1.5">
          {/* Hidden File Input for PDF, Written Notes Photo, Text */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md"
            onChange={handleFileSelected}
            className="hidden"
          />

          <form
            onSubmit={handleQuickCapture}
            className="p-1.5 rounded-lg bg-white border border-[#e9e9e6] shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center gap-2 focus-within:ring-1 focus-within:ring-indigo-500 transition-all"
          >
            {/* Left Controls: Mode Selector & Attach Button */}
            <div className="flex items-center gap-1 shrink-0 self-start sm:self-auto">
              {/* Interactive + / Attach Button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="p-1.5 rounded-md text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                title="Add file (PDF, written notes scan/photo, text)"
              >
                <Plus className="h-4 w-4" />
              </button>

              <div className="flex items-center bg-[#f1f1ef] p-0.5 rounded-md text-xs">
                <button
                  type="button"
                  onClick={() => setCaptureMode("action")}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded transition-colors cursor-pointer ${
                    captureMode === "action"
                      ? "bg-white text-indigo-700 shadow-2xs font-semibold"
                      : "text-[#787774] hover:text-[#37352f]"
                  }`}
                  title="Capture as an Action / Task"
                >
                  <Zap className="h-3 w-3 text-amber-500 fill-amber-500" />
                  <span>Action</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCaptureMode("page")}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded transition-colors cursor-pointer ${
                    captureMode === "page"
                      ? "bg-white text-indigo-700 shadow-2xs font-semibold"
                      : "text-[#787774] hover:text-[#37352f]"
                  }`}
                  title="Capture as a Document / Page"
                >
                  <FileText className="h-3 w-3 text-[#787774]" />
                  <span>Page</span>
                </button>
              </div>
            </div>

            <input
              type="text"
              value={quickInput}
              onChange={(e) => setQuickInput(e.target.value)}
              placeholder={
                captureMode === "action"
                  ? "Quick capture an action... (e.g. Review pull request #42)"
                  : "Quick capture a note... (e.g. System Design Interview Roadmap)"
              }
              className="flex-1 px-2 py-1.5 text-xs sm:text-sm bg-transparent border-none focus:outline-none placeholder:text-[#9b9a97] text-[#37352f]"
            />

            {/* Quick Submit Buttons & Attach Pill */}
            <div className="flex items-center gap-1.5 justify-end shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border border-[#e9e9e6] hover:bg-[#f1f1ef] text-[#787774] hover:text-indigo-600 transition-colors cursor-pointer disabled:opacity-50"
                title="Upload PDF, handwritten notes image, or document"
              >
                <Paperclip className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Attach File</span>
              </button>

              <button
                type="button"
                onClick={() => handleCaptureAction(quickInput)}
                disabled={!quickInput.trim()}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors flex items-center gap-1 ${
                  captureMode === "action"
                    ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs disabled:opacity-40"
                    : "bg-[#f7f7f5] hover:bg-[#eaeae7] text-[#37352f] border border-[#e9e9e6] disabled:opacity-40"
                }`}
                title="Save directly to Tasks"
              >
                <Zap className="h-3 w-3" />
                <span>+ Action</span>
              </button>
              <button
                type="button"
                onClick={() => handleCapturePage(quickInput)}
                disabled={!quickInput.trim()}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors flex items-center gap-1 ${
                  captureMode === "page"
                    ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs disabled:opacity-40"
                    : "bg-[#f7f7f5] hover:bg-[#eaeae7] text-[#37352f] border border-[#e9e9e6] disabled:opacity-40"
                }`}
                title="Create blank page with this title"
              >
                <Plus className="h-3 w-3" />
                <span>+ Page</span>
              </button>
            </div>
          </form>

          {/* Uploading progress indicator */}
          {isUploading && (
            <div className="flex items-center gap-2 text-xs text-indigo-700 bg-indigo-50 px-3 py-2 rounded-md border border-indigo-200 animate-pulse">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600 shrink-0" />
              <span>Reading, transcribing, and extracting notes with Gemini AI... Please wait a moment.</span>
            </div>
          )}

          {/* Upload error banner */}
          {uploadError && (
            <div className="flex items-center gap-2 text-xs text-rose-700 bg-rose-50 px-3 py-2 rounded-md border border-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {/* Feedback banner */}
          {capturedFeedback && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-3 py-1 rounded-md border border-emerald-200 animate-in fade-in slide-in-from-top-1 duration-200">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>{capturedFeedback}</span>
            </div>
          )}
        </div>

        {/* 4. Continue Where You Left Off (Recent Pages) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#787774] flex items-center gap-2">
              <FileText className="h-3.5 w-3.5" />
              Continue Where You Left Off
            </h2>
            {onLoadDemoData && pages.length === 0 && (
              <button
                onClick={onLoadDemoData}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Load Demo Template
              </button>
            )}
          </div>

          {recentPages.length === 0 ? (
            <div className="p-8 rounded-lg border border-dashed border-[#e9e9e6] text-center bg-[#f7f7f5] space-y-3">
              <p className="text-xs text-[#787774]">
                Your workspace is empty. Create your first document or explore with demo data.
              </p>
              <div className="flex items-center justify-center gap-3">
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
                    <Sparkles className="h-3.5 w-3.5" />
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

        {/* 5. Progress & Behavior Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="p-4 rounded-lg border border-[#e9e9e6] bg-[#f7f7f5] flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Coins className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-bold text-[#37352f]">
                {stats.focusCoins || 0}
              </div>
              <div className="text-xs text-[#787774]">Focus Coins Earned</div>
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
                {tasks.filter((t) => t.status === "completed").length}
              </div>
              <div className="text-xs text-[#787774]">Actions Executed</div>
            </div>
          </div>
        </div>

        {/* 6. The Knowledge-to-Action Blueprint Banner */}
        <div className="p-5 rounded-lg bg-[#222222] text-white space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Compass className="h-4 w-4 text-indigo-400" />
            The Knowledge-to-Action Blueprint
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs text-neutral-300 pt-1">
            <div>
              <strong className="text-white block mb-0.5">1. Capture</strong>
              Jot down thoughts and learning notes without friction.
            </div>
            <div>
              <strong className="text-white block mb-0.5">2. Organise</strong>
              Structure your knowledge with subpages and headings.
            </div>
            <div>
              <strong className="text-white block mb-0.5">3. Extract</strong>
              Let Gemini AI break complex notes into bite-sized actions.
            </div>
            <div>
              <strong className="text-white block mb-0.5">4. Execute</strong>
              Launch Smart Focus Mode and complete actions in 5-10 minutes.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
