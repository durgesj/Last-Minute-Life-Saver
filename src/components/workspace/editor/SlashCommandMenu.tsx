/**
 * src/components/workspace/editor/SlashCommandMenu.tsx
 *
 * Notion-style Slash Command Menu (triggered by typing '/').
 * Provides searchable block types with arrow navigation and Enter selection.
 */

import React, { useState, useEffect, useRef } from "react";
import {
  Type,
  Heading1,
  Heading2,
  Heading3,
  CheckSquare,
  List,
  ListOrdered,
  Quote,
  Lightbulb,
  Minus,
  Code,
  Sparkles,
  Zap
} from "lucide-react";
import { BlockType } from "../../../types";

export interface SlashCommand {
  id: string;
  title: string;
  description: string;
  type?: BlockType;
  icon: React.ReactNode;
  category: "Basic" | "Lists" | "Advanced" | "AI & Action";
  action?: () => void;
}

interface SlashCommandMenuProps {
  query: string;
  onSelectBlockType: (type: BlockType) => void;
  onSelectAction?: (actionId: string) => void;
  onClose: () => void;
  position?: { top: number; left: number };
}

export default function SlashCommandMenu({
  query,
  onSelectBlockType,
  onSelectAction,
  onClose,
  position,
}: SlashCommandMenuProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  const commands: SlashCommand[] = [
    {
      id: "text",
      title: "Text",
      description: "Just start writing with plain text.",
      type: "paragraph",
      icon: <Type className="h-4 w-4" />,
      category: "Basic",
    },
    {
      id: "h1",
      title: "Heading 1",
      description: "Large section heading.",
      type: "heading_1",
      icon: <Heading1 className="h-4 w-4" />,
      category: "Basic",
    },
    {
      id: "h2",
      title: "Heading 2",
      description: "Medium section heading.",
      type: "heading_2",
      icon: <Heading2 className="h-4 w-4" />,
      category: "Basic",
    },
    {
      id: "h3",
      title: "Heading 3",
      description: "Small section heading.",
      type: "heading_3",
      icon: <Heading3 className="h-4 w-4" />,
      category: "Basic",
    },
    {
      id: "todo",
      title: "To-do list",
      description: "Track tasks with a checklist.",
      type: "checklist",
      icon: <CheckSquare className="h-4 w-4" />,
      category: "Lists",
    },
    {
      id: "bullet",
      title: "Bulleted list",
      description: "Create a simple bulleted list.",
      type: "bullet_list",
      icon: <List className="h-4 w-4" />,
      category: "Lists",
    },
    {
      id: "numbered",
      title: "Numbered list",
      description: "Create a list with numbering.",
      type: "numbered_list",
      icon: <ListOrdered className="h-4 w-4" />,
      category: "Lists",
    },
    {
      id: "quote",
      title: "Quote",
      description: "Capture a thought or quotation.",
      type: "quote",
      icon: <Quote className="h-4 w-4" />,
      category: "Advanced",
    },
    {
      id: "callout",
      title: "Callout",
      description: "Make important notes stand out.",
      type: "callout",
      icon: <Lightbulb className="h-4 w-4" />,
      category: "Advanced",
    },
    {
      id: "divider",
      title: "Divider",
      description: "Visually divide blocks with a line.",
      type: "divider",
      icon: <Minus className="h-4 w-4" />,
      category: "Advanced",
    },
    {
      id: "code",
      title: "Code",
      description: "Capture code snippets with formatting.",
      type: "code",
      icon: <Code className="h-4 w-4" />,
      category: "Advanced",
    },
    {
      id: "ask_ai",
      title: "Ask Fogg AI",
      description: "Brainstorm, summarize or draft with Gemini.",
      icon: <Sparkles className="h-4 w-4 text-indigo-600" />,
      category: "AI & Action",
    },
    {
      id: "extract_action",
      title: "Create Focus Action",
      description: "Turn this item into an executable Fogg AI task.",
      icon: <Zap className="h-4 w-4 text-amber-600" />,
      category: "AI & Action",
    },
  ];

  // Filter commands by query
  const filtered = commands.filter((cmd) => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      cmd.title.toLowerCase().includes(q) ||
      cmd.description.toLowerCase().includes(q) ||
      cmd.id.includes(q)
    );
  });

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === "Enter") {
        e.preventDefault();
        const selected = filtered[selectedIndex];
        if (selected) {
          if (selected.type) {
            onSelectBlockType(selected.type);
          } else if (onSelectAction) {
            onSelectAction(selected.id);
          }
          onClose();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [filtered, selectedIndex, onSelectBlockType, onSelectAction, onClose]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose]);

  if (filtered.length === 0) return null;

  return (
    <div
      ref={menuRef}
      style={
        position
          ? {
              top: `${position.top}px`,
              left: `${position.left}px`,
            }
          : undefined
      }
      className="absolute z-50 w-72 max-h-80 bg-white rounded-lg shadow-xl border border-[#e9e9e6] py-1.5 overflow-y-auto text-xs text-[#37352f] notion-scrollbar animate-in fade-in duration-100"
    >
      <div className="px-3 py-1 text-[10px] font-semibold text-[#9b9a97] uppercase tracking-wider">
        Basic & Action Blocks
      </div>

      {filtered.map((cmd, idx) => {
        const isSelected = idx === selectedIndex;
        return (
          <button
            key={cmd.id}
            onClick={() => {
              if (cmd.type) {
                onSelectBlockType(cmd.type);
              } else if (onSelectAction) {
                onSelectAction(cmd.id);
              }
              onClose();
            }}
            onMouseEnter={() => setSelectedIndex(idx)}
            className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors cursor-pointer ${
              isSelected ? "bg-[#f1f1ef]" : "hover:bg-[#f7f7f5]"
            }`}
          >
            <div className="h-7 w-7 rounded border border-[#e9e9e6] bg-white flex items-center justify-center shrink-0 text-[#37352f] shadow-2xs">
              {cmd.icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-medium text-xs text-[#37352f] truncate">
                {cmd.title}
              </div>
              <div className="text-[11px] text-[#787774] truncate">
                {cmd.description}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
