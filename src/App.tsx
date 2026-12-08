/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import LandingPage from "./components/LandingPage";
import Login from "./components/Login";
import SmartFocusMode from "./components/focus/SmartFocusMode";
import NotionAppShell from "./components/shell/NotionAppShell";
import { User, getStoredUser, getStoredStats, googleSignIn, guestSignIn, logout, saveStoredStats, subscribeToAuthChanges } from "./lib/auth";
import { updateUnifiedTask } from "./lib/taskService";
import { UserStats, FocusSession } from "./types";
import { AnimatePresence } from "motion/react";

export default function App() {
  // Navigation State: "landing" | "workspace" | "focus"
  const [currentPage, setCurrentPage] = useState<string>("landing");
  const [workspaceInitialView, setWorkspaceInitialView] = useState<string>("home");
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState<UserStats>({
    focusCoins: 100,
    streak: 3,
    tasksCompletedCount: 5,
    lastCompletedDate: null,
  });

  const [showLoginModal, setShowLoginModal] = useState(false);

  // Smart Focus Mode Launch Targets
  const [focusTargetTask, setFocusTargetTask] = useState<any>(null);
  const [focusTargetSession, setFocusTargetSession] = useState<FocusSession | null>(null);

  // Hydrate auth & stats from Local Storage on mount
  useEffect(() => {
    const storedUser = getStoredUser();
    const storedStats = getStoredStats();
    setUser(storedUser);
    setStats(storedStats);

    const handleHashAndSearch = () => {
      if (window.location.hash === "#developer" || window.location.search.includes("dev=true")) {
        setWorkspaceInitialView("settings");
        setCurrentPage("workspace");
      } else if (storedUser) {
        setCurrentPage("workspace");
      }
    };

    handleHashAndSearch();
    window.addEventListener("hashchange", handleHashAndSearch);

    // Sync live Firebase auth state (e.g. after Google OAuth or token refresh)
    const unsubscribeAuth = subscribeToAuthChanges((firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
      }
    });

    return () => {
      window.removeEventListener("hashchange", handleHashAndSearch);
      unsubscribeAuth();
    };
  }, []);

  // Auth-aware route protection and landing page redirection
  useEffect(() => {
    if (user) {
      if (currentPage === "landing") {
        setCurrentPage("workspace");
      }
    } else {
      if (currentPage === "workspace" || currentPage === "focus") {
        setCurrentPage("landing");
        setShowLoginModal(true);
      }
    }
  }, [user, currentPage]);

  const handleLoginSuccess = (authenticatedUser: User) => {
    setUser(authenticatedUser);
    setShowLoginModal(false);
    setCurrentPage("workspace");
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setCurrentPage("landing");
  };

  const handleUpdateStats = (nextStats: UserStats) => {
    setStats(nextStats);
    saveStoredStats(nextStats);
  };

  const handleStartFocus = (task?: any, session?: FocusSession | null) => {
    setFocusTargetTask(task || null);
    setFocusTargetSession(session || null);
    setCurrentPage("focus");
  };

  return (
    <div className="min-h-screen bg-white font-sans selection:bg-indigo-500/35 selection:text-white antialiased text-[#37352f]">
      {/* 1. PUBLIC LANDING PAGE (for unauthenticated visitors) */}
      {currentPage === "landing" && (
        <LandingPage
          onGetStarted={() => {
            if (user) {
              setCurrentPage("workspace");
            } else {
              setShowLoginModal(true);
            }
          }}
          onLearnMore={() => {
            setShowLoginModal(true);
          }}
        />
      )}

      {/* 2. UNIFIED NOTION WORKSPACE SHELL (for all authenticated features) */}
      {currentPage === "workspace" && (
        <NotionAppShell
          user={user}
          stats={stats}
          onUpdateStats={handleUpdateStats}
          onLogout={handleLogout}
          onStartFocus={handleStartFocus}
          initialView={workspaceInitialView}
          onUpdateUser={handleLoginSuccess}
        />
      )}

      {/* 3. DISTRACTION-FREE FULLSCREEN FOCUS MODE */}
      {currentPage === "focus" && (
        <SmartFocusMode
          user={user}
          stats={stats}
          initialTask={focusTargetTask}
          existingSession={focusTargetSession}
          onUpdateStats={handleUpdateStats}
          onExit={() => {
            setFocusTargetTask(null);
            setFocusTargetSession(null);
            setCurrentPage("workspace");
          }}
          onCompleteParentTask={async (taskId) => {
            try {
              await updateUnifiedTask(user, taskId, {
                status: "completed",
                completedAt: new Date().toISOString(),
              });
            } catch (err) {
              console.warn("Failed to mark parent task complete:", err);
            }
          }}
        />
      )}

      {/* Interactive Modal Login Overlay */}
      <AnimatePresence>
        {showLoginModal && (
          <Login
            onLoginSuccess={handleLoginSuccess}
            onClose={() => setShowLoginModal(false)}
            googleSignIn={googleSignIn}
            guestSignIn={guestSignIn}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
