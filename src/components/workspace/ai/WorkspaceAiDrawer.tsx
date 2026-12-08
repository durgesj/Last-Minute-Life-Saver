/**
 * src/components/workspace/ai/WorkspaceAiDrawer.tsx
 *
 * Contextual AI Assistant Panel for Focus Workspace.
 * Interacts only with the currently selected page content by default.
 * Provides Summarization, Task Extraction, Goal Breakdown, and Document Q&A.
 */

import React, { useState } from "react";
import {
  X,
  Sparkles,
  FileText,
  ListTodo,
  Target,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Lightbulb
} from "lucide-react";
import { WorkspacePage, WorkspaceTaskSuggestion, PageSummaryResult } from "../../../types";

interface WorkspaceAiDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  page: WorkspacePage | null;
  onExtractedSuggestionsReady: (suggestions: WorkspaceTaskSuggestion[]) => void;
}

export default function WorkspaceAiDrawer({
  isOpen,
  onClose,
  page,
  onExtractedSuggestionsReady,
}: WorkspaceAiDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Result displays
  const [summaryResult, setSummaryResult] = useState<PageSummaryResult | null>(null);
  const [qaHistory, setQaHistory] = useState<Array<{ q: string; a: string }>>([]);
  const [questionInput, setQuestionInput] = useState("");

  // Goal breakdown input when on general view
  const [generalGoalInput, setGeneralGoalInput] = useState("");

  if (!isOpen) return null;

  // Extract combined plain text from page blocks
  const getPagePlainText = () => {
    if (!page) return "";
    return page.blocks.map((b) => b.content).filter(Boolean).join("\n");
  };

  // 1. Action: Summarize Page
  const handleSummarize = async () => {
    if (!page) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/workspace/ai/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pageTitle: page.title,
          pageContent: getPagePlainText(),
        }),
      });
      if (!res.ok) throw new Error("Failed to generate summary");
      const data = await res.json();
      setSummaryResult(data);
    } catch (err: any) {
      setError(err?.message || "Failed to summarize page");
    } finally {
      setLoading(false);
    }
  };

  // 2. Action: Extract Tasks
  const handleExtractTasks = async () => {
    if (!page) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/workspace/ai/extract-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pageTitle: page.title,
          pageContent: getPagePlainText(),
        }),
      });
      if (!res.ok) throw new Error("Failed to extract tasks");
      const data = await res.json();
      if (data.suggestions && data.suggestions.length > 0) {
        onExtractedSuggestionsReady(data.suggestions);
      } else {
        setError("No tasks could be identified. Try adding more concrete notes.");
      }
    } catch (err: any) {
      setError(err?.message || "Failed to extract tasks");
    } finally {
      setLoading(false);
    }
  };

  // 3. Action: Goal Breakdown
  const handleGoalBreakdown = async (customGoalText?: string) => {
    const textToBreakdown = customGoalText || (page ? page.title : generalGoalInput);
    if (!textToBreakdown || !textToBreakdown.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/workspace/ai/breakdown-goal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalText: textToBreakdown.trim(),
          pageContext: getPagePlainText(),
        }),
      });
      if (!res.ok) throw new Error("Failed to break down goal");
      const data = await res.json();
      if (data.suggestions && data.suggestions.length > 0) {
        onExtractedSuggestionsReady(data.suggestions);
        setGeneralGoalInput("");
      } else {
        setError("Could not formulate a plan from this topic.");
      }
    } catch (err: any) {
      setError(err?.message || "Failed to break down goal");
    } finally {
      setLoading(false);
    }
  };

  // 4. Action: Ask Question (Works both with and without active page)
  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionInput.trim() || loading) return;

    const q = questionInput.trim();
    setQuestionInput("");
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/workspace/ai/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pageTitle: page ? page.title : "Fogg AI Behavioral Companion",
          pageContent: page ? getPagePlainText() : "General workspace companion and focus advisor.",
          question: q,
        }),
      });
      if (!res.ok) throw new Error("Failed to process question");
      const data = await res.json();
      setQaHistory((prev) => [...prev, { q, a: data.answer }]);
    } catch (err: any) {
      setError(err?.message || "Failed to answer question");
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside className="w-80 md:w-96 border-l border-[#e9e9e6] bg-white flex flex-col h-full shadow-xl md:shadow-none animate-in slide-in-from-right duration-200 z-30">
      {/* Header */}
      <div className="h-11 px-3 border-b border-[#e9e9e6] bg-white flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="h-5 w-5 rounded bg-indigo-600 text-white flex items-center justify-center">
            <Sparkles className="h-3 w-3" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-[#37352f]">Fogg AI Assistant</h3>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded text-[#787774] hover:text-[#37352f] hover:bg-[#f1f1ef] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Main Content & Actions */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4 notion-scrollbar">
        {!page ? (
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-indigo-50/50 border border-indigo-150 text-xs space-y-1.5">
              <div className="font-bold text-indigo-900 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Fogg AI Companion
              </div>
              <p className="text-[11px] text-indigo-700 leading-relaxed">
                Break down any strategic goal or ask questions about behavioral friction, habits, and cognitive focus.
              </p>
            </div>

            {/* Quick Goal Breakdown without page */}
            <div className="p-3 rounded-lg border border-[#e9e9e6] bg-[#f7f7f5] space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#37352f]">
                <Target className="h-3.5 w-3.5 text-indigo-600" />
                <span>Turn Any Goal into Tiny Steps</span>
              </div>
              <input
                type="text"
                value={generalGoalInput}
                onChange={(e) => setGeneralGoalInput(e.target.value)}
                placeholder="e.g. Finish quarterly project proposal"
                className="w-full px-3 py-1.5 text-xs bg-white border border-[#e9e9e6] rounded-md text-[#37352f] placeholder-[#9b9a97] focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={() => handleGoalBreakdown()}
                disabled={!generalGoalInput.trim() || loading}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-md shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Formulate Action Plan</span>
              </button>
            </div>

            {/* Loading Indicator */}
            {loading && (
              <div className="p-3 rounded-lg bg-indigo-50/60 border border-indigo-150 flex items-center justify-center gap-2 text-indigo-700 text-xs font-medium">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                Synthesizing with Gemini AI...
              </div>
            )}

            {/* Error Message */}
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Quick Prompt Chips */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9b9a97] block">
                Suggested Questions
              </span>
              <div className="flex flex-col gap-1.5">
                {[
                  "How do I overcome procrastination on my tasks today?",
                  "Explain BJ Fogg's B=MAP behavior model",
                  "Help me design an easy 5-minute tiny habit",
                ].map((chip, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setQuestionInput(chip);
                    }}
                    className="text-left px-2.5 py-1.5 rounded-md bg-[#f7f7f5] hover:bg-[#eaeae7] border border-[#e9e9e6] text-xs text-[#37352f] transition-colors cursor-pointer"
                  >
                    💡 {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Q&A Stream History */}
            {qaHistory.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9b9a97] block">
                  AI Advice
                </span>
                {qaHistory.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-[#f7f7f5] border border-[#e9e9e6] space-y-1.5">
                    <div className="text-xs font-semibold text-indigo-700 flex items-center gap-1.5">
                      <HelpCircle className="h-3.5 w-3.5" />
                      {item.q}
                    </div>
                    <div className="text-xs text-[#37352f] leading-relaxed whitespace-pre-wrap">
                      {item.a}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Scoped Page Badge */}
            <div className="p-2 rounded-md bg-[#f7f7f5] border border-[#e9e9e6] text-xs text-[#787774] flex items-center gap-2">
              <span className="text-sm">{page.icon || "📄"}</span>
              <span className="truncate flex-1 font-medium text-[#37352f]">
                {page.title || "Untitled"}
              </span>
            </div>

            {/* Quick Action Cards */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9b9a97] block mb-1">
                Contextual Operations
              </span>

              <button
                onClick={handleExtractTasks}
                disabled={loading}
                className="w-full p-2.5 rounded-lg bg-white border border-[#e9e9e6] hover:bg-[#f7f7f5] text-left transition-all flex items-start gap-2.5 cursor-pointer disabled:opacity-50"
              >
                <div className="p-1.5 rounded bg-amber-50 text-amber-600 shrink-0">
                  <ListTodo className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-xs font-medium text-[#37352f]">Extract Action Items</h4>
                  <p className="text-[11px] text-[#787774]">
                    Parse notes into approved micro-actions.
                  </p>
                </div>
              </button>

              <button
                onClick={handleSummarize}
                disabled={loading}
                className="w-full p-2.5 rounded-lg bg-white border border-[#e9e9e6] hover:bg-[#f7f7f5] text-left transition-all flex items-start gap-2.5 cursor-pointer disabled:opacity-50"
              >
                <div className="p-1.5 rounded bg-indigo-50 text-indigo-600 shrink-0">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-xs font-medium text-[#37352f]">Summarize Page</h4>
                  <p className="text-[11px] text-[#787774]">
                    High-level takeaways and core concepts.
                  </p>
                </div>
              </button>

              <button
                onClick={() => handleGoalBreakdown()}
                disabled={loading}
                className="w-full p-2.5 rounded-lg bg-white border border-[#e9e9e6] hover:bg-[#f7f7f5] text-left transition-all flex items-start gap-2.5 cursor-pointer disabled:opacity-50"
              >
                <div className="p-1.5 rounded bg-violet-50 text-violet-600 shrink-0">
                  <Target className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-xs font-medium text-[#37352f]">Turn Goal into Plan</h4>
                  <p className="text-[11px] text-[#787774]">
                    Friction-free starting sequence for this topic.
                  </p>
                </div>
              </button>
            </div>

            {/* Loading Indicator */}
            {loading && (
              <div className="p-3 rounded-lg bg-indigo-50/60 border border-indigo-150 flex items-center justify-center gap-2 text-indigo-700 text-xs font-medium">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                Synthesizing with Gemini AI...
              </div>
            )}

            {/* Error Message */}
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Summary Result Display */}
            {summaryResult && (
              <div className="p-3 rounded-lg bg-[#f7f7f5] border border-[#e9e9e6] space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-[#37352f] uppercase tracking-wide">
                    Executive Summary
                  </h4>
                  <button
                    onClick={() => setSummaryResult(null)}
                    className="text-[10px] text-[#9b9a97] hover:text-[#37352f]"
                  >
                    Clear
                  </button>
                </div>
                <p className="text-xs text-[#37352f] leading-relaxed font-normal">
                  {summaryResult.summary}
                </p>

                {summaryResult.keyPoints?.length > 0 && (
                  <div className="space-y-1 pt-2 border-t border-[#e9e9e6]">
                    <span className="text-[10px] font-semibold text-[#787774] uppercase">
                      Key Takeaways
                    </span>
                    <ul className="text-xs text-[#37352f] list-disc pl-4 space-y-1">
                      {summaryResult.keyPoints.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Quick Prompt Chips */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9b9a97] block">
                Suggested Questions
              </span>
              <div className="flex flex-col gap-1.5">
                {[
                  "How do I overcome procrastination on my tasks today?",
                  "Explain BJ Fogg's B=MAP behavior model",
                  "Help me design an easy 5-minute tiny habit",
                ].map((chip, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setQuestionInput(chip);
                    }}
                    className="text-left px-2.5 py-1.5 rounded-md bg-[#f7f7f5] hover:bg-[#eaeae7] border border-[#e9e9e6] text-xs text-[#37352f] transition-colors cursor-pointer"
                  >
                    💡 {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Q&A Stream History */}
            {qaHistory.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9b9a97] block">
                  Document Answers
                </span>
                {qaHistory.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-[#f7f7f5] border border-[#e9e9e6] space-y-1.5">
                    <div className="text-xs font-semibold text-indigo-700 flex items-center gap-1.5">
                      <HelpCircle className="h-3.5 w-3.5" />
                      {item.q}
                    </div>
                    <div className="text-xs text-[#37352f] leading-relaxed whitespace-pre-wrap">
                      {item.a}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer Chat Input (Ask about page or general focus) */}
      <form onSubmit={handleAskQuestion} className="p-3 border-t border-[#e9e9e6] bg-white">
        <div className="relative flex items-center">
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder={page ? "Ask a question about this page..." : "Ask Fogg AI about habits or focus..."}
            disabled={loading}
            className="w-full pr-10 pl-3 py-2 text-xs bg-[#f7f7f5] border border-[#e9e9e6] rounded-md text-[#37352f] placeholder-[#9b9a97] focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!questionInput.trim() || loading}
            className="absolute right-1.5 p-1.5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-30 text-white cursor-pointer"
          >
            <Send className="h-3 w-3" />
          </button>
        </div>
      </form>
    </aside>
  );
}
