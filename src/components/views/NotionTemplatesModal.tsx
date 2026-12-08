/**
 * src/components/views/NotionTemplatesModal.tsx
 *
 * Notion-style Templates Dialog.
 * Provides starter structures for Daily Planning, Study Notes, Project Roadmaps,
 * and Meeting Notes. Instantiates new pages with rich structured blocks.
 */

import React from "react";
import { X, Sparkles, Calendar, BookOpen, Target, FileText, ArrowRight } from "lucide-react";
import { EditorBlock } from "../../types";

export interface PageTemplate {
  id: string;
  title: string;
  icon: string;
  description: string;
  category: string;
  blocks: EditorBlock[];
}

interface NotionTemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyTemplate: (template: PageTemplate) => void;
}

export const STARTER_TEMPLATES: PageTemplate[] = [
  {
    id: "daily-planning",
    title: "Daily Focus & Execution Plan",
    icon: "🎯",
    category: "Productivity",
    description: "Align your day with BJ Fogg's Behavior Model: 3 high-impact actions and one tiny starting step.",
    blocks: [
      { id: "b1", type: "heading_1", content: "Today's Priority" },
      { id: "b2", type: "callout", content: "Rule: Pick ONE tiny action (under 5 minutes) to unlock your momentum." },
      { id: "b3", type: "heading_2", content: "Top 3 Focus Actions" },
      { id: "b4", type: "checklist", content: "First micro-step (open file / write single sentence)", checked: false },
      { id: "b5", type: "checklist", content: "Core productive task (25 min)", checked: false },
      { id: "b6", type: "checklist", content: "Review and organize tomorrow's roadmap", checked: false },
      { id: "b7", type: "heading_2", content: "Daily Notes & Wins" },
      { id: "b8", type: "paragraph", content: "Record friction points, energy levels, and completed milestones here." },
    ],
  },
  {
    id: "study-notes",
    title: "Study & Learning Roadmap",
    icon: "📚",
    category: "Learning",
    description: "Structure complex topics, capture key concepts, and extract revision micro-steps.",
    blocks: [
      { id: "b1", type: "heading_1", content: "Subject Overview" },
      { id: "b2", type: "paragraph", content: "Define the core problem and expected mastery criteria for this subject." },
      { id: "b3", type: "heading_2", content: "Core Principles & Notes" },
      { id: "b4", type: "bullet_list", content: "Concept 1: Core definition and mental model" },
      { id: "b5", type: "bullet_list", content: "Concept 2: Practical applications and real-world example" },
      { id: "b6", type: "heading_2", content: "Practice Exercises" },
      { id: "b7", type: "checklist", content: "Complete first 10-minute practice exercise", checked: false },
      { id: "b8", type: "quote", content: "Repetition with tiny friction beats intense irregular study sprints." },
    ],
  },
  {
    id: "project-blueprint",
    title: "Project Execution Blueprint",
    icon: "🚀",
    category: "Projects",
    description: "Turn daunting multi-week deliverables into sequential, friction-free phases.",
    blocks: [
      { id: "b1", type: "heading_1", content: "Project Goal & Scope" },
      { id: "b2", type: "callout", content: "Desired Outcome: Define what done looks like in concrete, measurable terms." },
      { id: "b3", type: "heading_2", content: "Phase 1: Foundation & Discovery" },
      { id: "b4", type: "checklist", content: "Outline initial specifications and architecture", checked: false },
      { id: "b5", type: "checklist", content: "Set up repository and test baseline", checked: false },
      { id: "b6", type: "heading_2", content: "Phase 2: Build & Verification" },
      { id: "b7", type: "checklist", content: "Implement MVP features", checked: false },
      { id: "b8", type: "checklist", content: "Run cross-platform tests and verify user workflows", checked: false },
    ],
  },
  {
    id: "meeting-notes",
    title: "Meeting Notes & Action Items",
    icon: "📝",
    category: "Work",
    description: "Document meeting context, key decisions, and assign clear next actions.",
    blocks: [
      { id: "b1", type: "heading_1", content: "Agenda & Attendees" },
      { id: "b2", type: "bullet_list", content: "Attendees: " },
      { id: "b3", type: "bullet_list", content: "Objective: " },
      { id: "b4", type: "heading_2", content: "Decisions Reached" },
      { id: "b5", type: "quote", content: "Key decision summary..." },
      { id: "b6", type: "heading_2", content: "Action Items & Ownership" },
      { id: "b7", type: "checklist", content: "Follow-up email summary", checked: false },
      { id: "b8", type: "checklist", content: "Next review checkpoint", checked: false },
    ],
  },
];

export default function NotionTemplatesModal({
  isOpen,
  onClose,
  onApplyTemplate,
}: NotionTemplatesModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-[#e9e9e6] overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#e9e9e6] flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#37352f]">Choose a Template</h2>
              <p className="text-xs text-[#787774]">
                Starter structures optimized for BJ Fogg's behavior model.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-[#787774] hover:text-[#37352f] hover:bg-[#f1f1ef] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Templates Grid */}
        <div className="flex-1 overflow-y-auto p-5 notion-scrollbar space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {STARTER_TEMPLATES.map((tmpl) => (
              <div
                key={tmpl.id}
                onClick={() => {
                  onApplyTemplate(tmpl);
                  onClose();
                }}
                className="p-4 rounded-lg border border-[#e9e9e6] hover:border-indigo-300 hover:bg-[#fafaf9] transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-2xl">{tmpl.icon}</span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-150">
                      {tmpl.category}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#37352f] group-hover:text-indigo-600 transition-colors">
                    {tmpl.title}
                  </h3>
                  <p className="text-xs text-[#787774] mt-1 leading-relaxed">
                    {tmpl.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#f1f1ef] flex items-center justify-between text-xs text-indigo-600 font-medium">
                  <span>Use template</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#e9e9e6] bg-[#f7f7f5] text-xs text-[#787774] flex justify-end">
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-md hover:bg-[#eaeae7] text-[#37352f] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
