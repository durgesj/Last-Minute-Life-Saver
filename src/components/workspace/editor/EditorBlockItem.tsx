/**
 * src/components/workspace/editor/EditorBlockItem.tsx
 *
 * Notion-style block editor row with left gutter handles (+ and ⋮⋮),
 * markdown trigger shortcuts, keyboard transitions (Enter, Backspace, Arrow keys),
 * and dynamic block type rendering.
 */

import React, { useRef, useEffect, useState } from "react";
import {
  Plus,
  GripVertical,
  Trash2,
  Copy,
  ChevronUp,
  ChevronDown,
  Type,
  Heading1,
  Heading2,
  Heading3,
  CheckSquare,
  List,
  ListOrdered,
  Quote,
  Lightbulb,
  Code as CodeIcon,
  Minus
} from "lucide-react";
import { EditorBlock, BlockType } from "../../../types";
import SlashCommandMenu from "./SlashCommandMenu";

interface EditorBlockItemProps {
  block: EditorBlock;
  index: number;
  totalBlocks: number;
  onUpdateBlock: (updated: EditorBlock) => void;
  onInsertBelow: (type?: BlockType) => void;
  onDeleteBlock: () => void;
  onDuplicateBlock: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onFocusPrevious?: () => void;
  onFocusNext?: () => void;
  onOpenAiAssistant?: (textContext?: string) => void;
  onCreateTaskAction?: (textContext?: string) => void;
}

export default function EditorBlockItem({
  block,
  index,
  totalBlocks,
  onUpdateBlock,
  onInsertBelow,
  onDeleteBlock,
  onDuplicateBlock,
  onMoveUp,
  onMoveDown,
  onFocusPrevious,
  onFocusNext,
  onOpenAiAssistant,
  onCreateTaskAction,
}: EditorBlockItemProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Auto-resize textarea height
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [block.content, block.type]);

  // Close block menu on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isMenuOpen]);

  // Handle markdown shortcut triggers and Slash Command
  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;

    // Check markdown shortcuts on paragraph
    if (block.type === "paragraph") {
      if (val === "# ") {
        onUpdateBlock({ ...block, type: "heading_1", content: "" });
        setSlashQuery(null);
        return;
      }
      if (val === "## ") {
        onUpdateBlock({ ...block, type: "heading_2", content: "" });
        setSlashQuery(null);
        return;
      }
      if (val === "### ") {
        onUpdateBlock({ ...block, type: "heading_3", content: "" });
        setSlashQuery(null);
        return;
      }
      if (val === "- " || val === "* ") {
        onUpdateBlock({ ...block, type: "bullet_list", content: "" });
        setSlashQuery(null);
        return;
      }
      if (val === "1. ") {
        onUpdateBlock({ ...block, type: "numbered_list", content: "" });
        setSlashQuery(null);
        return;
      }
      if (val === "[] " || val === "[ ] ") {
        onUpdateBlock({ ...block, type: "checklist", content: "", checked: false });
        setSlashQuery(null);
        return;
      }
      if (val === "> ") {
        onUpdateBlock({ ...block, type: "quote", content: "" });
        setSlashQuery(null);
        return;
      }
      if (val === "---") {
        onUpdateBlock({ ...block, type: "divider", content: "" });
        setSlashQuery(null);
        onInsertBelow("paragraph");
        return;
      }
      if (val.startsWith("```")) {
        onUpdateBlock({ ...block, type: "code", content: "" });
        setSlashQuery(null);
        return;
      }
    }

    // Check for Slash Command popup
    if (val.startsWith("/")) {
      setSlashQuery(val.slice(1));
    } else {
      setSlashQuery(null);
    }

    onUpdateBlock({ ...block, content: val });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // If slash menu is open, let SlashCommandMenu handle arrows/Enter
    if (slashQuery !== null) {
      if (["ArrowUp", "ArrowDown", "Enter", "Escape"].includes(e.key)) {
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      // If in a checklist or list and empty, change to paragraph instead
      if (
        (block.type === "checklist" ||
          block.type === "bullet_list" ||
          block.type === "numbered_list") &&
        block.content.trim() === ""
      ) {
        onUpdateBlock({ ...block, type: "paragraph" });
        return;
      }
      // Keep same list type when hitting Enter in a list
      const nextType =
        block.type === "checklist"
          ? "checklist"
          : block.type === "bullet_list"
          ? "bullet_list"
          : block.type === "numbered_list"
          ? "numbered_list"
          : "paragraph";
      onInsertBelow(nextType);
    } else if (e.key === "Backspace") {
      if (block.content === "") {
        e.preventDefault();
        if (block.type !== "paragraph") {
          // Revert to paragraph
          onUpdateBlock({ ...block, type: "paragraph" });
        } else if (totalBlocks > 1) {
          // Delete empty paragraph and focus previous
          onDeleteBlock();
          if (onFocusPrevious) onFocusPrevious();
        }
      }
    } else if (e.key === "ArrowUp") {
      const cursor = textareaRef.current?.selectionStart;
      if (cursor === 0 && onFocusPrevious) {
        e.preventDefault();
        onFocusPrevious();
      }
    } else if (e.key === "ArrowDown") {
      const cursor = textareaRef.current?.selectionStart;
      const len = block.content.length;
      if (cursor === len && onFocusNext) {
        e.preventDefault();
        onFocusNext();
      }
    }
  };

  const handleTurnInto = (newType: BlockType) => {
    onUpdateBlock({ ...block, type: newType });
    setIsMenuOpen(false);
  };

  // Typography / Styling based on block type
  const getBlockTypeStyles = () => {
    switch (block.type) {
      case "heading_1":
        return "text-2xl font-bold text-[#37352f] leading-snug tracking-tight mt-3 mb-1";
      case "heading_2":
        return "text-xl font-bold text-[#37352f] leading-snug tracking-tight mt-2 mb-1";
      case "heading_3":
        return "text-lg font-semibold text-[#37352f] leading-snug tracking-tight mt-1.5 mb-1";
      case "quote":
        return "text-base italic text-[#787774] leading-relaxed";
      case "code":
        return "font-mono text-xs text-[#37352f] leading-relaxed bg-[#f2f2f0] p-2.5 rounded-md border border-[#e9e9e6]";
      default:
        return "text-sm sm:text-base text-[#37352f] leading-relaxed";
    }
  };

  return (
    <div className="group/block relative flex items-start gap-1 py-1 hover:bg-[#fafaf9] rounded px-1 -mx-1 transition-colors">
      {/* 1. Left Gutter: Notion + and ⋮⋮ handles */}
      <div className="flex items-center gap-0.5 opacity-0 group-hover/block:opacity-100 transition-opacity mt-1 shrink-0 select-none text-[#9b9a97]">
        <button
          onClick={() => onInsertBelow("paragraph")}
          className="p-1 hover:text-[#37352f] hover:bg-[#eaeae7] rounded cursor-pointer"
          title="Click to add a block below"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>

        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="p-1 hover:text-[#37352f] hover:bg-[#eaeae7] rounded cursor-pointer"
            title="Drag to move or click for options"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>

          {/* Block Options Context Menu */}
          {isMenuOpen && (
            <div className="absolute left-0 top-full mt-1 w-52 bg-white rounded-lg shadow-xl border border-[#e9e9e6] py-1 text-xs text-[#37352f] z-40 animate-in fade-in duration-100">
              <div className="px-3 py-1 text-[10px] font-semibold text-[#9b9a97] uppercase">
                Turn Into
              </div>
              <div className="grid grid-cols-2 gap-0.5 px-1 pb-1">
                <button
                  onClick={() => handleTurnInto("paragraph")}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded hover:bg-[#f1f1ef]"
                >
                  <Type className="h-3 w-3" /> Text
                </button>
                <button
                  onClick={() => handleTurnInto("heading_1")}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded hover:bg-[#f1f1ef]"
                >
                  <Heading1 className="h-3 w-3" /> H1
                </button>
                <button
                  onClick={() => handleTurnInto("heading_2")}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded hover:bg-[#f1f1ef]"
                >
                  <Heading2 className="h-3 w-3" /> H2
                </button>
                <button
                  onClick={() => handleTurnInto("heading_3")}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded hover:bg-[#f1f1ef]"
                >
                  <Heading3 className="h-3 w-3" /> H3
                </button>
                <button
                  onClick={() => handleTurnInto("checklist")}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded hover:bg-[#f1f1ef]"
                >
                  <CheckSquare className="h-3 w-3" /> To-do
                </button>
                <button
                  onClick={() => handleTurnInto("bullet_list")}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded hover:bg-[#f1f1ef]"
                >
                  <List className="h-3 w-3" /> Bullet
                </button>
                <button
                  onClick={() => handleTurnInto("quote")}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded hover:bg-[#f1f1ef]"
                >
                  <Quote className="h-3 w-3" /> Quote
                </button>
                <button
                  onClick={() => handleTurnInto("callout")}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded hover:bg-[#f1f1ef]"
                >
                  <Lightbulb className="h-3 w-3" /> Callout
                </button>
              </div>

              <div className="h-px bg-[#e9e9e6] my-1" />

              {onCreateTaskAction && (
                <button
                  onClick={() => {
                    onCreateTaskAction(block.content);
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-amber-50 text-amber-700 font-medium"
                >
                  Turn into Focus Action
                </button>
              )}

              {onOpenAiAssistant && (
                <button
                  onClick={() => {
                    onOpenAiAssistant(block.content);
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-indigo-50 text-indigo-700 font-medium"
                >
                  Ask Fogg AI about this
                </button>
              )}

              <div className="h-px bg-[#e9e9e6] my-1" />

              {onMoveUp && index > 0 && (
                <button
                  onClick={() => {
                    onMoveUp();
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#f1f1ef]"
                >
                  <ChevronUp className="h-3.5 w-3.5" /> Move up
                </button>
              )}

              {onMoveDown && index < totalBlocks - 1 && (
                <button
                  onClick={() => {
                    onMoveDown();
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#f1f1ef]"
                >
                  <ChevronDown className="h-3.5 w-3.5" /> Move down
                </button>
              )}

              <button
                onClick={() => {
                  onDuplicateBlock();
                  setIsMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#f1f1ef]"
              >
                <Copy className="h-3.5 w-3.5" /> Duplicate
              </button>

              <button
                onClick={() => {
                  onDeleteBlock();
                  setIsMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-rose-50 text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. Block Specific Content Renderer */}
      <div className="flex-1 min-w-0 relative">
        {/* DIVIDER BLOCK */}
        {block.type === "divider" ? (
          <div className="py-2">
            <hr className="border-t border-[#e9e9e6]" />
          </div>
        ) : block.type === "callout" ? (
          /* CALLOUT BLOCK */
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#f7f7f5] border border-[#e9e9e6]">
            <span className="text-lg shrink-0 select-none">💡</span>
            <textarea
              ref={textareaRef}
              rows={1}
              value={block.content}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder="Callout note or highlight..."
              className="flex-1 bg-transparent border-none outline-none resize-none text-sm text-[#37352f] leading-relaxed"
            />
          </div>
        ) : block.type === "quote" ? (
          /* QUOTE BLOCK */
          <div className="border-l-3 border-[#37352f] pl-3 py-0.5">
            <textarea
              ref={textareaRef}
              rows={1}
              value={block.content}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder="Quote or insight..."
              className={`w-full bg-transparent border-none outline-none resize-none ${getBlockTypeStyles()}`}
            />
          </div>
        ) : block.type === "checklist" ? (
          /* CHECKLIST / TO-DO BLOCK */
          <div className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={!!block.checked}
              onChange={(e) => onUpdateBlock({ ...block, checked: e.target.checked })}
              className="mt-1 h-4 w-4 rounded border-[#e9e9e6] text-indigo-600 focus:ring-0 cursor-pointer"
            />
            <textarea
              ref={textareaRef}
              rows={1}
              value={block.content}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder="To-do action item..."
              className={`flex-1 bg-transparent border-none outline-none resize-none ${
                block.checked ? "line-through text-[#9b9a97]" : "text-[#37352f]"
              } text-sm sm:text-base leading-relaxed`}
            />
          </div>
        ) : block.type === "bullet_list" ? (
          /* BULLET LIST BLOCK */
          <div className="flex items-start gap-2.5">
            <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#37352f] shrink-0 select-none" />
            <textarea
              ref={textareaRef}
              rows={1}
              value={block.content}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder="List item..."
              className="flex-1 bg-transparent border-none outline-none resize-none text-sm sm:text-base text-[#37352f] leading-relaxed"
            />
          </div>
        ) : block.type === "numbered_list" ? (
          /* NUMBERED LIST BLOCK */
          <div className="flex items-start gap-2">
            <span className="text-sm font-medium text-[#787774] shrink-0 select-none w-5 text-right">
              {index + 1}.
            </span>
            <textarea
              ref={textareaRef}
              rows={1}
              value={block.content}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder="Numbered step..."
              className="flex-1 bg-transparent border-none outline-none resize-none text-sm sm:text-base text-[#37352f] leading-relaxed"
            />
          </div>
        ) : (
          /* PARAGRAPH & HEADINGS */
          <textarea
            ref={textareaRef}
            rows={1}
            value={block.content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder={
              block.type === "heading_1"
                ? "Heading 1"
                : block.type === "heading_2"
                ? "Heading 2"
                : block.type === "heading_3"
                ? "Heading 3"
                : index === 0
                ? "Type '/' for commands or start writing..."
                : ""
            }
            className={`w-full bg-transparent border-none outline-none resize-none ${getBlockTypeStyles()}`}
          />
        )}

        {/* 3. Slash Command Popover (if user typed '/') */}
        {slashQuery !== null && (
          <SlashCommandMenu
            query={slashQuery}
            onSelectBlockType={(type) => {
              onUpdateBlock({ ...block, type, content: "" });
              setSlashQuery(null);
            }}
            onSelectAction={(actionId) => {
              if (actionId === "ask_ai" && onOpenAiAssistant) {
                onOpenAiAssistant(block.content.slice(1));
              } else if (actionId === "extract_action" && onCreateTaskAction) {
                onCreateTaskAction(block.content.slice(1));
              }
              setSlashQuery(null);
            }}
            onClose={() => setSlashQuery(null)}
          />
        )}
      </div>
    </div>
  );
}
