/**
 * src/components/workspace/editor/PageEditor.tsx
 *
 * Notion-inspired Document Editor for Fogg AI Focus Workspace.
 * Centered 760px canvas (with full-width toggle), Notion left-gutter block handles,
 * slash commands, markdown triggers, floating selection toolbar, and integrated
 * database-style Linked Actions section.
 */

import React, { useState, useEffect, useRef, useCallback } from "react";
import { WorkspacePage, EditorBlock, BlockType, Task } from "../../../types";
import { savePageBlocks, updatePage } from "../../../lib/workspaceService";
import { User } from "../../../lib/auth";
import PageHeader from "./PageHeader";
import EditorBlockItem from "./EditorBlockItem";
import FloatingFormatToolbar from "./FloatingFormatToolbar";
import LinkedTasksSection from "./LinkedTasksSection";

interface PageEditorProps {
  page: WorkspacePage;
  user: User | null;
  linkedTasks: Task[];
  onPageUpdated: (updatedPage: WorkspacePage) => void;
  onCreateTask: (title: string, tinyAction?: string, estimatedMinutes?: number) => void;
  onStartFocus: (task: Task) => void;
  onOpenAiAssistant: (action?: "summarize" | "extract" | "breakdown", contextText?: string) => void;
  onToggleTaskComplete?: (taskId: string, currentStatus: string) => void;
  saveStatus?: "saved" | "saving" | "error";
  onSaveStatusChange?: (status: "saved" | "saving" | "error") => void;
}

export default function PageEditor({
  page,
  user,
  linkedTasks,
  onPageUpdated,
  onCreateTask,
  onStartFocus,
  onOpenAiAssistant,
  onToggleTaskComplete,
  onSaveStatusChange,
}: PageEditorProps) {
  const [blocks, setBlocks] = useState<EditorBlock[]>(
    page.blocks && page.blocks.length > 0
      ? page.blocks
      : [{ id: `block-${Date.now()}`, type: "paragraph", content: "" }]
  );

  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Floating toolbar state
  const [floatingToolbarPos, setFloatingToolbarPos] = useState<{
    top: number;
    left: number;
    selectedText: string;
  } | null>(null);

  // Sync internal state when page ID changes
  useEffect(() => {
    setBlocks(
      page.blocks && page.blocks.length > 0
        ? page.blocks
        : [{ id: `block-${Date.now()}`, type: "paragraph", content: "" }]
    );
    if (onSaveStatusChange) onSaveStatusChange("saved");
  }, [page.id]);

  // Debounced Auto-Save for Blocks
  const triggerAutoSave = useCallback(
    (newBlocks: EditorBlock[]) => {
      if (onSaveStatusChange) onSaveStatusChange("saving");
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

      saveTimeoutRef.current = setTimeout(async () => {
        try {
          await savePageBlocks(user, page.id, newBlocks);
          if (onSaveStatusChange) onSaveStatusChange("saved");
          onPageUpdated({ ...page, blocks: newBlocks });
        } catch (err) {
          console.error("Auto-save failed:", err);
          if (onSaveStatusChange) onSaveStatusChange("error");
        }
      }, 800);
    },
    [user, page, onPageUpdated, onSaveStatusChange]
  );

  // Handle Header Title update
  const handleUpdateTitle = async (newTitle: string) => {
    if (onSaveStatusChange) onSaveStatusChange("saving");
    try {
      const updated = await updatePage(user, page.id, { title: newTitle });
      onPageUpdated(updated);
      if (onSaveStatusChange) onSaveStatusChange("saved");
    } catch (err) {
      console.error("Failed to update page title:", err);
      if (onSaveStatusChange) onSaveStatusChange("error");
    }
  };

  // Handle Header Icon update
  const handleUpdateIcon = async (newIcon: string) => {
    try {
      const updated = await updatePage(user, page.id, { icon: newIcon });
      onPageUpdated(updated);
    } catch (err) {
      console.error("Failed to update icon:", err);
    }
  };

  // Handle Header Cover update
  const handleUpdateCover = async (coverUrl: string | undefined) => {
    try {
      const updated = await updatePage(user, page.id, { coverUrl });
      onPageUpdated(updated);
    } catch (err) {
      console.error("Failed to update cover:", err);
    }
  };

  // Block CRUD operations
  const handleUpdateBlock = (index: number, updatedBlock: EditorBlock) => {
    const updated = [...blocks];
    updated[index] = updatedBlock;
    setBlocks(updated);
    triggerAutoSave(updated);
  };

  const handleInsertBelow = (index: number, type: BlockType = "paragraph") => {
    const newBlock: EditorBlock = {
      id: `block-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      type,
      content: "",
      checked: type === "checklist" ? false : undefined,
    };
    const updated = [...blocks];
    updated.splice(index + 1, 0, newBlock);
    setBlocks(updated);
    triggerAutoSave(updated);
  };

  const handleDeleteBlock = (index: number) => {
    if (blocks.length <= 1) {
      // Keep at least one empty block
      const resetBlock: EditorBlock = {
        id: `block-${Date.now()}`,
        type: "paragraph",
        content: "",
      };
      setBlocks([resetBlock]);
      triggerAutoSave([resetBlock]);
      return;
    }
    const updated = blocks.filter((_, i) => i !== index);
    setBlocks(updated);
    triggerAutoSave(updated);
  };

  const handleDuplicateBlock = (index: number) => {
    const target = blocks[index];
    const duplicated: EditorBlock = {
      ...target,
      id: `block-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    };
    const updated = [...blocks];
    updated.splice(index + 1, 0, duplicated);
    setBlocks(updated);
    triggerAutoSave(updated);
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const updated = [...blocks];
    const temp = updated[index - 1];
    updated[index - 1] = updated[index];
    updated[index] = temp;
    setBlocks(updated);
    triggerAutoSave(updated);
  };

  const handleMoveDown = (index: number) => {
    if (index >= blocks.length - 1) return;
    const updated = [...blocks];
    const temp = updated[index + 1];
    updated[index + 1] = updated[index];
    updated[index] = temp;
    setBlocks(updated);
    triggerAutoSave(updated);
  };

  // Text selection listener for Floating Format Toolbar
  const handleMouseUp = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.toString().trim()) {
      setFloatingToolbarPos(null);
      return;
    }
    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (rect.width > 0) {
      setFloatingToolbarPos({
        top: rect.top,
        left: rect.left + rect.width / 2 - 100,
        selectedText: selection.toString().trim(),
      });
    }
  };

  const handleApplyFormat = (format: "bold" | "italic" | "strike" | "code") => {
    // Basic Markdown wrap on active selection
    if (!floatingToolbarPos?.selectedText) return;
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;

    let wrapper = "**";
    if (format === "italic") wrapper = "*";
    if (format === "strike") wrapper = "~~";
    if (format === "code") wrapper = "`";

    const formatted = `${wrapper}${floatingToolbarPos.selectedText}${wrapper}`;
    document.execCommand("insertText", false, formatted);
    setFloatingToolbarPos(null);
  };

  return (
    <div
      onMouseUp={handleMouseUp}
      className={`min-h-full py-10 px-6 sm:px-12 transition-all ${
        page.fullWidth ? "max-w-full" : "max-w-[760px] mx-auto"
      }`}
    >
      {/* 1. Notion Page Header (Cover, Icon, Title, Metadata) */}
      <PageHeader
        page={page}
        onUpdateTitle={handleUpdateTitle}
        onUpdateIcon={handleUpdateIcon}
        onUpdateCover={handleUpdateCover}
        linkedTaskCount={linkedTasks.length}
        onEnterPress={() => {
          // Focus first block
        }}
      />

      {/* 2. Structured Block List */}
      <div className="space-y-0.5">
        {blocks.map((block, idx) => (
          <EditorBlockItem
            key={block.id}
            block={block}
            index={idx}
            totalBlocks={blocks.length}
            onUpdateBlock={(updated) => handleUpdateBlock(idx, updated)}
            onInsertBelow={(type) => handleInsertBelow(idx, type)}
            onDeleteBlock={() => handleDeleteBlock(idx)}
            onDuplicateBlock={() => handleDuplicateBlock(idx)}
            onMoveUp={() => handleMoveUp(idx)}
            onMoveDown={() => handleMoveDown(idx)}
            onOpenAiAssistant={(context) => onOpenAiAssistant("breakdown", context)}
            onCreateTaskAction={(actionText) =>
              onCreateTask(actionText || block.content || "New Action")
            }
          />
        ))}
      </div>

      {/* Click below last block to add a new paragraph */}
      <div
        onClick={() => handleInsertBelow(blocks.length - 1, "paragraph")}
        className="h-28 cursor-text"
        title="Click to continue writing"
      />

      {/* 3. Floating Format Toolbar (on text selection) */}
      {floatingToolbarPos && (
        <FloatingFormatToolbar
          position={floatingToolbarPos}
          onApplyFormat={handleApplyFormat}
          onAskAiWithSelection={() =>
            onOpenAiAssistant("breakdown", floatingToolbarPos.selectedText)
          }
          onCreateTaskFromSelection={() => {
            onCreateTask(floatingToolbarPos.selectedText);
            setFloatingToolbarPos(null);
          }}
        />
      )}

      {/* 4. Notion Database View: Linked Focus Actions */}
      <LinkedTasksSection
        tasks={linkedTasks}
        pageTitle={page.title}
        onCreateTask={onCreateTask}
        onStartFocus={onStartFocus}
        onOpenAiExtractor={() => onOpenAiAssistant("extract")}
        onToggleTaskComplete={onToggleTaskComplete}
      />
    </div>
  );
}
