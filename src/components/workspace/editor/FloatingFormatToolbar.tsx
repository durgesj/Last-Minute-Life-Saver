/**
 * src/components/workspace/editor/FloatingFormatToolbar.tsx
 *
 * Notion-style floating toolbar that appears when text is selected inside a block.
 * Supports Bold, Italic, Strikethrough, Code, and converting to a Fogg action.
 */

import React from "react";
import { Bold, Italic, Strikethrough, Code, Sparkles, Zap } from "lucide-react";

interface FloatingFormatToolbarProps {
  position: { top: number; left: number };
  onApplyFormat: (format: "bold" | "italic" | "strike" | "code") => void;
  onAskAiWithSelection?: () => void;
  onCreateTaskFromSelection?: () => void;
}

export default function FloatingFormatToolbar({
  position,
  onApplyFormat,
  onAskAiWithSelection,
  onCreateTaskFromSelection,
}: FloatingFormatToolbarProps) {
  return (
    <div
      style={{
        top: `${position.top - 44}px`,
        left: `${position.left}px`,
      }}
      className="fixed z-50 flex items-center bg-[#222222] text-white rounded-md shadow-xl px-1 py-0.5 text-xs border border-neutral-700 select-none animate-in fade-in zoom-in-95 duration-100"
      onMouseDown={(e) => {
        // Prevent losing selection on click
        e.preventDefault();
      }}
    >
      <button
        onClick={() => onApplyFormat("bold")}
        className="p-1.5 hover:bg-neutral-700 rounded transition-colors"
        title="Bold (Ctrl+B)"
      >
        <Bold className="h-3.5 w-3.5" />
      </button>

      <button
        onClick={() => onApplyFormat("italic")}
        className="p-1.5 hover:bg-neutral-700 rounded transition-colors"
        title="Italic (Ctrl+I)"
      >
        <Italic className="h-3.5 w-3.5" />
      </button>

      <button
        onClick={() => onApplyFormat("strike")}
        className="p-1.5 hover:bg-neutral-700 rounded transition-colors"
        title="Strikethrough"
      >
        <Strikethrough className="h-3.5 w-3.5" />
      </button>

      <button
        onClick={() => onApplyFormat("code")}
        className="p-1.5 hover:bg-neutral-700 rounded transition-colors"
        title="Inline code"
      >
        <Code className="h-3.5 w-3.5" />
      </button>

      {(onAskAiWithSelection || onCreateTaskFromSelection) && (
        <div className="h-4 w-px bg-neutral-700 mx-1" />
      )}

      {onCreateTaskFromSelection && (
        <button
          onClick={onCreateTaskFromSelection}
          className="flex items-center gap-1 px-2 py-1 hover:bg-neutral-700 rounded text-amber-300 font-medium transition-colors"
          title="Turn selected text into a Focus Action"
        >
          <Zap className="h-3 w-3" />
          <span>Action</span>
        </button>
      )}

      {onAskAiWithSelection && (
        <button
          onClick={onAskAiWithSelection}
          className="flex items-center gap-1 px-2 py-1 hover:bg-neutral-700 rounded text-indigo-300 font-medium transition-colors"
          title="Ask Fogg AI about this selection"
        >
          <Sparkles className="h-3 w-3" />
          <span>Ask AI</span>
        </button>
      )}
    </div>
  );
}
