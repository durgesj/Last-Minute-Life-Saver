/**
 * src/components/workspace/editor/PageHeader.tsx
 *
 * Notion-inspired Page Header with Cover, Icon Picker,
 * and auto-expanding Title input.
 */

import React, { useState, useRef, useEffect } from "react";
import { Smile, Image as ImageIcon, X, Trash2, Clock, CheckSquare } from "lucide-react";
import { WorkspacePage } from "../../../types";

interface PageHeaderProps {
  page: WorkspacePage;
  onUpdateTitle: (newTitle: string) => void;
  onUpdateIcon: (newIcon: string) => void;
  onUpdateCover?: (newCoverUrl: string | undefined) => void;
  onEnterPress?: () => void;
  linkedTaskCount?: number;
}

const COMMON_EMOJIS = [
  "📄", "🎯", "🚀", "💡", "📝", "⚡", "🧠", "📚", "🛠️", "⭐",
  "🔥", "📌", "💼", "📊", "✅", "✨", "🌱", "🏆", "🎨", "🔬"
];

const PRESET_COVERS = [
  "https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=1200&q=80", // gradient color
  "https://images.unsplash.com/photo-1518655048521-f130df041f66?w=1200&q=80", // clean desk
  "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&q=80", // serene beach
  "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1200&q=80", // mountains
  "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=1200&q=80", // northern lights
];

export default function PageHeader({
  page,
  onUpdateTitle,
  onUpdateIcon,
  onUpdateCover,
  onEnterPress,
  linkedTaskCount = 0,
}: PageHeaderProps) {
  const [title, setTitle] = useState(page.title);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const titleTextareaRef = useRef<HTMLTextAreaElement>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTitle(page.title);
  }, [page.title]);

  // Auto-resize title textarea height
  useEffect(() => {
    if (titleTextareaRef.current) {
      titleTextareaRef.current.style.height = "auto";
      titleTextareaRef.current.style.height = `${titleTextareaRef.current.scrollHeight}px`;
    }
  }, [title]);

  // Close emoji picker on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target as Node)) {
        setShowEmojiPicker(false);
      }
    };
    if (showEmojiPicker) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showEmojiPicker]);

  const handleTitleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setTitle(val);
    onUpdateTitle(val);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (onEnterPress) {
        onEnterPress();
      }
    }
  };

  return (
    <div className="group/header mb-6 relative">
      {/* Optional Cover Image */}
      {page.coverUrl && (
        <div className="relative h-44 sm:h-52 w-full rounded-t-lg overflow-hidden group/cover mb-6">
          <img
            src={page.coverUrl}
            alt="Page cover"
            className="w-full h-full object-cover"
          />
          <div className="absolute top-3 right-3 opacity-0 group-hover/cover:opacity-100 transition-opacity flex items-center gap-1.5 bg-black/60 backdrop-blur-xs px-2 py-1 rounded text-xs text-white">
            <button
              onClick={() => setShowCoverPicker(true)}
              className="hover:text-indigo-200 transition-colors cursor-pointer"
            >
              Change cover
            </button>
            <span>•</span>
            <button
              onClick={() => onUpdateCover && onUpdateCover(undefined)}
              className="hover:text-rose-300 transition-colors cursor-pointer"
            >
              Remove
            </button>
          </div>
        </div>
      )}

      {/* Hover buttons for Cover / Icon if not set */}
      <div className="flex items-center gap-2 mb-2 opacity-0 group-hover/header:opacity-100 transition-opacity text-xs text-[#787774]">
        {!page.icon && (
          <button
            onClick={() => setShowEmojiPicker(true)}
            className="flex items-center gap-1 px-2 py-1 rounded hover:bg-[#f1f1ef] transition-colors cursor-pointer"
          >
            <Smile className="h-3.5 w-3.5" />
            <span>Add icon</span>
          </button>
        )}
        {!page.coverUrl && onUpdateCover && (
          <button
            onClick={() => setShowCoverPicker(true)}
            className="flex items-center gap-1 px-2 py-1 rounded hover:bg-[#f1f1ef] transition-colors cursor-pointer"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>Add cover</span>
          </button>
        )}
      </div>

      {/* Page Icon */}
      <div className="relative inline-block mb-3">
        <button
          onClick={() => setShowEmojiPicker(!showEmojiPicker)}
          className="text-4xl sm:text-5xl hover:bg-[#f1f1ef] p-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-center leading-none select-none"
          title="Change icon"
        >
          {page.icon || "📄"}
        </button>

        {/* Emoji Selector Popover */}
        {showEmojiPicker && (
          <div
            ref={emojiPickerRef}
            className="absolute left-0 top-full mt-2 w-64 bg-white rounded-lg shadow-xl border border-[#e9e9e6] p-3 z-40 animate-in fade-in duration-100"
          >
            <div className="text-xs font-semibold text-[#787774] mb-2 px-1">
              Select Page Icon
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {COMMON_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => {
                    onUpdateIcon(emoji);
                    setShowEmojiPicker(false);
                  }}
                  className="text-2xl h-10 w-10 flex items-center justify-center rounded hover:bg-[#f1f1ef] transition-colors cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
            <div className="mt-2 pt-2 border-t border-[#e9e9e6] flex justify-between items-center text-xs">
              <button
                onClick={() => {
                  onUpdateIcon("📄");
                  setShowEmojiPicker(false);
                }}
                className="text-[#787774] hover:text-[#37352f]"
              >
                Reset to default
              </button>
              <button
                onClick={() => setShowEmojiPicker(false)}
                className="text-[#9b9a97] hover:text-[#37352f]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Cover Image Picker Modal/Popover */}
      {showCoverPicker && onUpdateCover && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#e9e9e6] p-5 max-w-lg w-full">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-[#37352f]">Choose a Cover Image</h3>
              <button
                onClick={() => setShowCoverPicker(false)}
                className="p-1 rounded text-[#787774] hover:bg-[#f1f1ef]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {PRESET_COVERS.map((url, i) => (
                <button
                  key={i}
                  onClick={() => {
                    onUpdateCover(url);
                    setShowCoverPicker(false);
                  }}
                  className="h-24 rounded-lg overflow-hidden border border-[#e9e9e6] hover:ring-2 hover:ring-indigo-500 transition-all cursor-pointer"
                >
                  <img src={url} alt="Cover preset" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setShowCoverPicker(false)}
                className="px-3 py-1.5 text-xs text-[#787774] hover:bg-[#f1f1ef] rounded-md"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auto-Expanding Document Title */}
      <textarea
        ref={titleTextareaRef}
        rows={1}
        value={title}
        onChange={handleTitleChange}
        onKeyDown={handleKeyDown}
        placeholder="Untitled"
        className="w-full text-3xl sm:text-4xl font-extrabold text-[#37352f] tracking-tight placeholder-[#9b9a97] bg-transparent border-none outline-none resize-none leading-tight"
      />

      {/* Metadata strip (Subtle) */}
      <div className="flex items-center gap-3 text-xs text-[#9b9a97] mt-1.5 pb-2 border-b border-[#f1f1ef]">
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {new Date(page.updatedAt || page.createdAt).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
        {linkedTaskCount > 0 && (
          <span className="flex items-center gap-1 text-indigo-600 font-medium">
            <CheckSquare className="h-3 w-3" />
            {linkedTaskCount} linked {linkedTaskCount === 1 ? "action" : "actions"}
          </span>
        )}
      </div>
    </div>
  );
}
