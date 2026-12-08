/**
 * src/components/views/NotionSettingsView.tsx
 *
 * Notion-style Settings View with Left Sub-Navigation.
 * Configures Account, Appearance, AI Preferences, Integrations (Google Tasks),
 * and About documentation.
 */

import React, { useState, useEffect } from "react";
import {
  User as UserIcon,
  Sun,
  Moon,
  Sparkles,
  FolderSync,
  Info,
  LogOut,
  Shield,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Key,
  Loader2,
  Eye,
  EyeOff
} from "lucide-react";
import { User, logout, googleSignIn } from "../../lib/auth";

interface NotionSettingsViewProps {
  user: User | null;
  onLogout: () => void;
  onOpenGoogleTasksImport?: () => void;
  onUpdateUser?: (user: User) => void;
}

export default function NotionSettingsView({
  user,
  onLogout,
  onOpenGoogleTasksImport,
  onUpdateUser,
}: NotionSettingsViewProps) {
  const [activeTab, setActiveTab] = useState<
    "account" | "appearance" | "ai" | "integrations" | "about"
  >("account");
  const [geminiStatus, setGeminiStatus] = useState<{
    configured: boolean;
    model: string;
    maskedKey: string | null;
  } | null>(null);
  const [geminiInput, setGeminiInput] = useState("");
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [savingGeminiKey, setSavingGeminiKey] = useState(false);
  const [geminiSuccessMsg, setGeminiSuccessMsg] = useState<string | null>(null);
  const [geminiErrorMsg, setGeminiErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/config/gemini-status")
      .then((res) => res.json())
      .then((data) => setGeminiStatus(data))
      .catch((err) => console.warn("Failed to fetch Gemini status:", err));
  }, []);

  const handleSaveGeminiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!geminiInput.trim()) return;
    setSavingGeminiKey(true);
    setGeminiErrorMsg(null);
    setGeminiSuccessMsg(null);
    try {
      const res = await fetch("/api/config/gemini-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: geminiInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to verify Gemini API key");
      setGeminiSuccessMsg(data.message);
      setGeminiStatus({
        configured: true,
        model: "gemini-2.5-flash",
        maskedKey: data.maskedKey,
      });
      setGeminiInput("");
    } catch (err: any) {
      setGeminiErrorMsg(err?.message || "Failed to configure key.");
    } finally {
      setSavingGeminiKey(false);
    }
  };
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    return (localStorage.getItem("fogg_ai_theme") as "light" | "dark") || "light";
  });

  const handleSelectTheme = (selectedTheme: "light" | "dark") => {
    setTheme(selectedTheme);
    localStorage.setItem("fogg_ai_theme", selectedTheme);
    if (selectedTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const handleConnectGoogle = async () => {
    setConnectingGoogle(true);
    setGoogleError(null);
    try {
      const res = await googleSignIn();
      if (res && res.user && onUpdateUser) {
        onUpdateUser(res.user);
      }
    } catch (err: any) {
      console.warn("Failed to connect Google account from settings:", err);
      setGoogleError(err.message || "Failed to connect Google account.");
    } finally {
      setConnectingGoogle(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col md:flex-row overflow-hidden h-full text-[#37352f] bg-white">
      {/* Left Settings Sub-Navigation */}
      <aside className="w-full md:w-52 border-b md:border-b-0 md:border-r border-[#e9e9e6] bg-[#f7f7f5] p-3 flex md:flex-col gap-1 overflow-x-auto md:overflow-visible shrink-0 select-none">
        <div className="hidden md:block px-2 py-1.5 text-xs font-bold text-[#787774] uppercase tracking-wider mb-1">
          Settings
        </div>

        <button
          onClick={() => setActiveTab("account")}
          className={`whitespace-nowrap flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer shrink-0 ${
            activeTab === "account"
              ? "bg-[#eaeae7] text-[#37352f] font-medium"
              : "text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f]"
          }`}
        >
          <UserIcon className="h-3.5 w-3.5" />
          <span>My Account</span>
        </button>

        <button
          onClick={() => setActiveTab("appearance")}
          className={`whitespace-nowrap flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer shrink-0 ${
            activeTab === "appearance"
              ? "bg-[#eaeae7] text-[#37352f] font-medium"
              : "text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f]"
          }`}
        >
          <Sun className="h-3.5 w-3.5" />
          <span>Appearance</span>
        </button>

        <button
          onClick={() => setActiveTab("ai")}
          className={`whitespace-nowrap flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer shrink-0 ${
            activeTab === "ai"
              ? "bg-[#eaeae7] text-[#37352f] font-medium"
              : "text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f]"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
          <span>AI Preferences</span>
        </button>

        <button
          onClick={() => setActiveTab("integrations")}
          className={`whitespace-nowrap flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer shrink-0 ${
            activeTab === "integrations"
              ? "bg-[#eaeae7] text-[#37352f] font-medium"
              : "text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f]"
          }`}
        >
          <FolderSync className="h-3.5 w-3.5" />
          <span>Integrations</span>
        </button>

        <button
          onClick={() => setActiveTab("about")}
          className={`whitespace-nowrap flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer shrink-0 ${
            activeTab === "about"
              ? "bg-[#eaeae7] text-[#37352f] font-medium"
              : "text-[#787774] hover:bg-[#f1f1ef] hover:text-[#37352f]"
          }`}
        >
          <Info className="h-3.5 w-3.5" />
          <span>About Fogg AI</span>
        </button>
      </aside>

      {/* Main Settings Panel */}
      <div className="flex-1 overflow-y-auto p-8 sm:p-12 max-w-2xl notion-scrollbar">
        {/* ACCOUNT TAB */}
        {activeTab === "account" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-[#37352f]">My Account</h2>
              <p className="text-xs text-[#787774] mt-1">
                Manage your profile, identity, and workspace access.
              </p>
            </div>

            <div className="p-4 rounded-lg border border-[#e9e9e6] space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-lg">
                  {user?.displayName ? user.displayName.charAt(0) : "G"}
                </div>
                <div>
                  <div className="text-sm font-bold text-[#37352f]">
                    {user?.displayName || "Guest Explorer"}
                  </div>
                  <div className="text-xs text-[#787774]">
                    {user?.isGuest ? "Guest Mode (Local Storage)" : user?.email}
                  </div>
                </div>
              </div>

              {user?.isGuest && (
                <div className="p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2.5">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    You are in Guest / Sandbox Mode
                  </div>
                  <p className="leading-relaxed">
                    Your notes, pages, and focus actions are currently stored locally in your browser.
                    Connect your Google account to sync data across devices and enable live Google Tasks.
                  </p>

                  {googleError && (
                    <div className="p-2.5 rounded bg-red-100/70 border border-red-200 text-xs text-red-700 leading-relaxed">
                      ⚠️ {googleError}
                    </div>
                  )}

                  <button
                    onClick={handleConnectGoogle}
                    disabled={connectingGoogle}
                    className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {connectingGoogle ? (
                      <>
                        <div className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        <span>Connecting to Google...</span>
                      </>
                    ) : (
                      <>
                        <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="h-3.5 w-3.5">
                          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                        </svg>
                        <span>Connect Google Account</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="pt-2 flex items-center justify-between border-t border-[#f1f1ef]">
                <button
                  onClick={onLogout}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* APPEARANCE TAB */}
        {activeTab === "appearance" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-[#37352f]">Appearance</h2>
              <p className="text-xs text-[#787774] mt-1">
                Customize your workspace theme and styling tokens.
              </p>
            </div>

            <div className="p-4 rounded-lg border border-[#e9e9e6] space-y-3">
              <div className="text-xs font-bold text-[#37352f]">Theme Preference</div>
              <div className="grid grid-cols-2 gap-3">
                <div
                  onClick={() => handleSelectTheme("light")}
                  className={`p-3 rounded-lg border-2 transition-all cursor-pointer shadow-2xs flex items-center gap-2.5 ${
                    theme === "light"
                      ? "border-indigo-600 bg-white"
                      : "border-[#e9e9e6] bg-white opacity-60 hover:opacity-100"
                  }`}
                >
                  <Sun className="h-4 w-4 text-amber-500" />
                  <div>
                    <div className="text-xs font-semibold text-[#37352f]">Light (Default)</div>
                    <div className="text-[10px] text-[#787774]">Calm Notion neutral palette</div>
                  </div>
                </div>

                <div
                  onClick={() => handleSelectTheme("dark")}
                  className={`p-3 rounded-lg border-2 transition-all cursor-pointer shadow-2xs flex items-center gap-2.5 text-white ${
                    theme === "dark"
                      ? "border-indigo-600 bg-[#222222]"
                      : "border-[#e9e9e6] bg-[#222222] opacity-60 hover:opacity-100"
                  }`}
                >
                  <Moon className="h-4 w-4 text-indigo-400" />
                  <div>
                    <div className="text-xs font-semibold">Dark Mode</div>
                    <div className="text-[10px] text-neutral-400">Low-glare night focus</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* AI PREFERENCES TAB */}
        {activeTab === "ai" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-[#37352f]">AI Preferences & Gemini API</h2>
              <p className="text-xs text-[#787774] mt-1">
                Centralized Google Gemini integration powering multimodal notes transcription, page summarization, action breakdown, and behavioral coaching.
              </p>
            </div>

            {/* Status Card */}
            <div className="p-4 rounded-lg border border-[#e9e9e6] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-[#37352f]">
                  <Shield className="h-4 w-4 text-indigo-600" />
                  <span>Gemini Engine Status</span>
                </div>
                {geminiStatus?.configured ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" /> Live & Connected
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" /> Offline / Fallbacks Active
                  </span>
                )}
              </div>

              <div className="p-3 rounded-md bg-[#f7f7f5] border border-[#e9e9e6] text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#787774]">Primary Model:</span>
                  <span className="font-mono text-[#37352f] font-semibold">{geminiStatus?.model || "gemini-2.5-flash"}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#787774]">Active API Key:</span>
                  <span className="font-mono text-[#37352f]">
                    {geminiStatus?.maskedKey || "No key configured (using local heuristics)"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#787774]">Capabilities:</span>
                  <span className="text-indigo-600 font-medium">Multimodal PDF/OCR, B=MAP Micro-Actions, AI Coach</span>
                </div>
              </div>
            </div>

            {/* API Key Configuration Form */}
            <form onSubmit={handleSaveGeminiKey} className="p-4 rounded-lg border border-[#e9e9e6] space-y-3.5 bg-white">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#37352f]">
                  <Key className="h-4 w-4 text-indigo-600" />
                  <span>Configure Gemini API Key</span>
                </div>
                <p className="text-xs text-[#787774] mt-0.5">
                  Enter your Google AI Studio Gemini API key. Keys are saved securely to your local <code className="bg-slate-100 px-1 py-0.5 rounded text-[11px]">.env</code> file and used only via server-side calls.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="relative flex items-center">
                  <input
                    type={showGeminiKey ? "text" : "password"}
                    value={geminiInput}
                    onChange={(e) => setGeminiInput(e.target.value)}
                    placeholder={geminiStatus?.configured ? "Paste new key to replace active key..." : "AIzaSy..."}
                    className="w-full pl-3 pr-20 py-2 text-xs bg-[#f7f7f5] border border-[#e9e9e6] rounded-md font-mono text-[#37352f] placeholder-[#9b9a97] focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <div className="absolute right-2 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setShowGeminiKey(!showGeminiKey)}
                      className="p-1 text-[#9b9a97] hover:text-[#37352f] cursor-pointer"
                      title={showGeminiKey ? "Hide key" : "Show key"}
                    >
                      {showGeminiKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] pt-1">
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-600 hover:text-indigo-800 flex items-center gap-1 font-medium"
                  >
                    <span>Get a free Gemini API key from Google AI Studio</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {/* Feedback Banners */}
              {geminiSuccessMsg && (
                <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{geminiSuccessMsg}</span>
                </div>
              )}

              {geminiErrorMsg && (
                <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{geminiErrorMsg}</span>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={savingGeminiKey || !geminiInput.trim()}
                  className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-medium text-xs rounded-md shadow-2xs transition-colors cursor-pointer"
                >
                  {savingGeminiKey ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Verifying with Google...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Verify & Save API Key</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* INTEGRATIONS TAB */}
        {activeTab === "integrations" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-[#37352f]">Integrations</h2>
              <p className="text-xs text-[#787774] mt-1">
                Connect external task systems and calendar tools.
              </p>
            </div>

            <div className="p-4 rounded-lg border border-[#e9e9e6] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded bg-blue-50 text-blue-600 flex items-center justify-center">
                    <FolderSync className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-[#37352f]">Google Tasks</h3>
                    <p className="text-[11px] text-[#787774]">
                      Sync task lists and import action items into Focus Mode.
                    </p>
                  </div>
                </div>

                {onOpenGoogleTasksImport && (
                  <button
                    onClick={onOpenGoogleTasksImport}
                    className="px-3 py-1.5 text-xs font-medium rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors cursor-pointer"
                  >
                    Sync Tasks
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ABOUT TAB */}
        {activeTab === "about" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-[#37352f]">About Fogg AI</h2>
              <p className="text-xs text-[#787774] mt-1">
                The science behind the execution engine.
              </p>
            </div>

            <div className="p-4 rounded-lg border border-[#e9e9e6] space-y-3 text-xs leading-relaxed text-[#787774]">
              <p>
                <strong className="text-[#37352f]">BJ Fogg's Behavior Model (B = MAP):</strong>{" "}
                Behavior happens when Motivation, Ability, and a Prompt converge at the same moment.
              </p>
              <p>
                When a task feels daunting, increasing motivation is hard. Fogg AI solves this by{" "}
                <strong className="text-[#37352f]">radically increasing Ability</strong>—shrinking
                tasks into 5-minute tiny starting steps, followed by an immediate Prompt (Smart Focus Mode).
              </p>
              <div className="pt-2 border-t border-[#f1f1ef] text-[11px] text-[#9b9a97]">
                Fogg AI Version 2.0 • Notion-Inspired UI Edition
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
