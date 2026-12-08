/**
 * src/components/views/GoogleTasksModal.tsx
 *
 * Modal Dialog for importing tasks from Google Tasks or Demo Sandbox.
 * Allows account connection, list switching, task selection, and batch import.
 */

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  FolderSync,
  X,
  AlertCircle,
  RefreshCw,
  Plus,
  Calendar,
  Check
} from "lucide-react";
import { User, getAccessToken, googleSignIn } from "../../lib/auth";
import { fetchGoogleTaskLists, fetchGoogleTasks, GoogleTaskList } from "../../lib/googleTasks";
import { Task } from "../../types";

interface GoogleTasksModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  onImportTasks: (tasks: Array<{ title: string; description?: string; deadline?: string }>) => void;
  onLoginSuccess?: (user: User) => void;
}

export default function GoogleTasksModal({
  isOpen,
  onClose,
  user,
  onImportTasks,
  onLoginSuccess,
}: GoogleTasksModalProps) {
  const [gLists, setGLists] = useState<GoogleTaskList[]>([]);
  const [selectedGList, setSelectedGList] = useState<string>("");
  const [gTasks, setGTasks] = useState<any[]>([]);
  const [selectedGTaskIds, setSelectedGTaskIds] = useState<string[]>([]);
  const [loadingGLists, setLoadingGLists] = useState<boolean>(false);
  const [gImportError, setGImportError] = useState<string | null>(null);
  const [needsGConnection, setNeedsGConnection] = useState<boolean>(false);
  const [gStatusText, setGStatusText] = useState<string | null>(null);
  const [usingGSandbox, setUsingGSandbox] = useState<boolean>(false);

  // Load Google Task lists
  const loadGoogleLists = async () => {
    setLoadingGLists(true);
    setGStatusText("Connecting to Google Tasks...");
    setGImportError(null);
    try {
      const isAuthenticated = user && !user.isGuest;
      const token = await getAccessToken();

      if ((!isAuthenticated || !token) && !usingGSandbox) {
        setNeedsGConnection(true);
        setLoadingGLists(false);
        setGStatusText(null);
        return;
      }

      setNeedsGConnection(false);
      const effectiveToken = token || "ya29.mock_token";

      setGStatusText("Fetching Task Lists...");
      const lists = await fetchGoogleTaskLists(effectiveToken);
      setGLists(lists);
      if (lists.length > 0) {
        setSelectedGList(lists[0].id);
        setGStatusText("Loading Tasks...");
        await loadTasksForList(effectiveToken, lists[0].id);
      }
    } catch (err: any) {
      console.warn("Failed to load Google Task lists:", err);
      setGImportError(err.message || "Failed to load Google Task lists.");
      setNeedsGConnection(true);
    } finally {
      setLoadingGLists(false);
      setGStatusText(null);
    }
  };

  const loadTasksForList = async (token: string, listId: string) => {
    setGImportError(null);
    setLoadingGLists(true);
    try {
      const items = await fetchGoogleTasks(token, listId);
      setGTasks(items);
      setSelectedGTaskIds([]);
    } catch (err: any) {
      console.warn("Failed to retrieve Google Tasks:", err);
      setGImportError(err.message || "Failed to load tasks from this list.");
    } finally {
      setLoadingGLists(false);
      setGStatusText(null);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadGoogleLists();
    }
  }, [isOpen, user, usingGSandbox]);

  const handleListChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const listId = e.target.value;
    setSelectedGList(listId);
    const token = await getAccessToken();
    await loadTasksForList(token || "ya29.mock_token", listId);
  };

  const handleConnectGTasks = async () => {
    setLoadingGLists(true);
    setGStatusText("Requesting Google Tasks Permission...");
    setGImportError(null);
    try {
      const res = await googleSignIn({ requestTasksScopes: true });
      if (res && res.accessToken) {
        setNeedsGConnection(false);
        setUsingGSandbox(false);
        if (onLoginSuccess) {
          onLoginSuccess(res.user);
        }
        const lists = await fetchGoogleTaskLists(res.accessToken);
        setGLists(lists);
        if (lists.length > 0) {
          setSelectedGList(lists[0].id);
          await loadTasksForList(res.accessToken, lists[0].id);
        }
      }
    } catch (err: any) {
      console.warn("Failed to connect Google Tasks:", err);
      setGImportError(err.message || "Google account connection failed.");
      setNeedsGConnection(true);
    } finally {
      setLoadingGLists(false);
      setGStatusText(null);
    }
  };

  const handleUseGSandbox = () => {
    setUsingGSandbox(true);
    setNeedsGConnection(false);
    setGImportError(null);
    setLoadingGLists(true);
    setGStatusText("Loading Sandbox Lists...");
    fetchGoogleTaskLists("ya29.mock_token")
      .then((lists) => {
        setGLists(lists);
        if (lists.length > 0) {
          setSelectedGList(lists[0].id);
          return loadTasksForList("ya29.mock_token", lists[0].id);
        }
      })
      .catch((err) => {
        console.error("Sandbox fallback failed:", err);
        setGImportError("Failed to load demo tasks.");
      })
      .finally(() => {
        setLoadingGLists(false);
        setGStatusText(null);
      });
  };

  const handleToggleSelectTask = (taskId: string) => {
    setSelectedGTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const handleImportSelected = () => {
    const selected = gTasks.filter((t) => selectedGTaskIds.includes(t.id));
    if (selected.length === 0) return;
    onImportTasks(
      selected.map((t) => ({
        title: t.title,
        description: t.description,
        deadline: t.deadline,
      }))
    );
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5 text-slate-800"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <FolderSync className="h-5 w-5 text-indigo-600" />
            <h3 className="font-bold text-base text-slate-900">Import from Google Tasks</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Error Alert Display */}
        {gImportError && (
          <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/70 text-rose-800 space-y-2 text-xs">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Sync Notice</p>
                <p className="text-[11px] text-rose-700 leading-normal font-normal">
                  {gImportError}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setGImportError(null);
                  loadGoogleLists();
                }}
                className="px-2.5 py-1 rounded bg-rose-100 hover:bg-rose-200 text-[10px] font-bold text-rose-800 cursor-pointer"
              >
                Retry
              </button>
              {!usingGSandbox && (
                <button
                  type="button"
                  onClick={handleUseGSandbox}
                  className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 cursor-pointer"
                >
                  Use Demo / Sandbox Tasks
                </button>
              )}
            </div>
          </div>
        )}

        {/* Content Area */}
        {loadingGLists ? (
          <div className="flex flex-col items-center justify-center py-10 space-y-3">
            <RefreshCw className="h-6 w-6 text-indigo-600 animate-spin" />
            <span className="text-xs text-indigo-600 font-medium">
              {gStatusText || "Connecting to Google Tasks..."}
            </span>
          </div>
        ) : needsGConnection ? (
          <div className="py-6 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100">
              <FolderSync className="h-6 w-6" />
            </div>
            <div className="space-y-1 max-w-sm mx-auto">
              <h4 className="font-bold text-sm text-slate-800">Connect Google Tasks</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Import your tasks directly from your real Google account or explore with our demo sandbox tasks.
              </p>
            </div>
            <div className="flex flex-col gap-2 max-w-xs mx-auto pt-2">
              <button
                onClick={handleConnectGTasks}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 py-2.5 px-4 text-xs font-semibold text-white shadow-md transition-all cursor-pointer"
              >
                <span>Connect Google Account</span>
              </button>
              <button
                onClick={handleUseGSandbox}
                className="w-full py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 text-xs font-semibold hover:bg-slate-50 transition-all cursor-pointer bg-white"
              >
                Use Demo Sandbox Tasks
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* List Picker Toolbar */}
            <div className="flex items-center justify-between gap-3 bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 text-xs">
              <div className="flex items-center gap-2 flex-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase shrink-0">
                  List:
                </label>
                <select
                  value={selectedGList}
                  onChange={handleListChange}
                  className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer font-medium"
                >
                  {gLists.map((list) => (
                    <option key={list.id} value={list.id}>
                      {list.title}
                    </option>
                  ))}
                </select>
              </div>

              {gTasks.length > 0 && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedGTaskIds(gTasks.map((t) => t.id))}
                    className="px-2 py-1 rounded border border-slate-200 text-[10px] font-medium text-slate-600 hover:bg-white cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedGTaskIds([])}
                    className="px-2 py-1 rounded border border-slate-200 text-[10px] font-medium text-slate-600 hover:bg-white cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {/* Task Checklist Items */}
            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 notion-scrollbar">
              {gTasks.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No active tasks found in this list.
                </div>
              ) : (
                gTasks.map((t) => {
                  const isChecked = selectedGTaskIds.includes(t.id);
                  return (
                    <div
                      key={t.id}
                      onClick={() => handleToggleSelectTask(t.id)}
                      className={`p-2.5 rounded-lg border text-xs cursor-pointer transition-all flex items-start gap-2.5 ${
                        isChecked
                          ? "border-indigo-400 bg-indigo-50/40"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        className="mt-0.5 rounded text-indigo-600 focus:ring-0 cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-slate-900 truncate">{t.title}</div>
                        {t.description && (
                          <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                            {t.description}
                          </div>
                        )}
                        {t.deadline && (
                          <div className="text-[10px] text-indigo-600 font-medium flex items-center gap-1 mt-1">
                            <Calendar className="h-3 w-3" />
                            <span>Due: {t.deadline}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Import Action */}
            <div className="pt-2 flex items-center justify-between border-t border-slate-100">
              <span className="text-[11px] text-slate-500">
                {selectedGTaskIds.length} task(s) selected
              </span>
              <button
                type="button"
                onClick={handleImportSelected}
                disabled={selectedGTaskIds.length === 0}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Import to Fogg AI</span>
              </button>
            </div>
          </div>
        )}

        {/* Mode Indicator Footer */}
        <div className="text-[10px] text-slate-400 border-t border-slate-100 pt-2 flex items-center justify-between">
          <span>{usingGSandbox ? "Using Demo Sandbox Tasks" : "Connected Google Account"}</span>
          {!usingGSandbox && (
            <button
              onClick={handleUseGSandbox}
              className="text-indigo-600 hover:underline cursor-pointer"
            >
              Switch to Sandbox
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
