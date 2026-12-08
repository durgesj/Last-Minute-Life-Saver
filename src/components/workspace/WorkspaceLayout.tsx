/**
 * src/components/workspace/WorkspaceLayout.tsx
 *
 * Notion-inspired Workspace Shell for Fogg AI.
 * Integrates WorkspaceSidebar, WorkspaceTopbar, PageEditor, WorkspaceHome,
 * WorkspaceAiDrawer, GlobalSearchModal, and TaskSuggestionReviewModal.
 * Features full-viewport layout (h-screen), Ctrl+\ sidebar toggle,
 * and seamless execution into Fogg AI Smart Focus Mode.
 */

import React, { useState, useEffect, useCallback } from "react";
import { User } from "../../lib/auth";
import { Workspace, WorkspacePage, Task, WorkspaceTaskSuggestion } from "../../types";
import {
  getOrCreateUserWorkspace,
  listWorkspacePages,
  getLocalWorkspace,
  getLocalPages,
  createPage,
  updatePage,
  deletePage,
  seedDemoWorkspace
} from "../../lib/workspaceService";
import {
  getActiveTasks,
  getLocalTasks,
  createUnifiedTask,
  updateUnifiedTask,
  seedDemoTasks
} from "../../lib/taskService";
import WorkspaceSidebar from "./WorkspaceSidebar";
import WorkspaceTopbar from "./WorkspaceTopbar";
import WorkspaceHome from "./WorkspaceHome";
import PageEditor from "./editor/PageEditor";
import WorkspaceAiDrawer from "./ai/WorkspaceAiDrawer";
import TaskSuggestionReviewModal from "./ai/TaskSuggestionReviewModal";
import GlobalSearchModal from "./search/GlobalSearchModal";

interface WorkspaceLayoutProps {
  user: User | null;
  onStartFocus: (task: Task) => void;
  onNavigate: (page: string) => void;
}

export default function WorkspaceLayout({
  user,
  onStartFocus,
  onNavigate,
}: WorkspaceLayoutProps) {
  const [workspace, setWorkspace] = useState<Workspace | null>(() => getLocalWorkspace());
  const [pages, setPages] = useState<WorkspacePage[]>(() => getLocalPages());
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<Task[]>(() => getLocalTasks());
  const [loading, setLoading] = useState(false);

  // Panel toggles
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "error">("saved");

  // AI Task Suggestion Approval Modal State
  const [reviewSuggestions, setReviewSuggestions] = useState<WorkspaceTaskSuggestion[]>([]);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

  // Load Workspace Data
  const loadWorkspaceData = useCallback(async () => {
    const localWs = getLocalWorkspace();
    if (!localWs && !workspace) {
      setLoading(true);
    }
    try {
      const ws = await getOrCreateUserWorkspace(user);
      setWorkspace(ws);

      const [loadedPages, loadedTasks] = await Promise.all([
        listWorkspacePages(ws.id, user),
        getActiveTasks(user),
      ]);

      setPages(loadedPages);
      setTasks(loadedTasks);
    } catch (err) {
      console.error("Failed to load workspace data:", err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  // Global Keyboard Shortcuts (Ctrl+\ for sidebar, Ctrl+K for search)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "\\") {
        e.preventDefault();
        setIsSidebarOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Active page instance
  const activePage = pages.find((p) => p.id === activePageId) || null;
  const linkedTasksForActivePage = activePage
    ? tasks.filter((t) => t.sourcePageId === activePage.id)
    : [];

  // Page CRUD Actions
  const handleCreatePage = async (parentId?: string | null, customTitle?: string) => {
    if (!workspace) return;
    try {
      const newPage = await createPage(user, {
        workspaceId: workspace.id,
        title: customTitle || "Untitled Page",
        parentId: parentId || null,
      });
      setPages((prev) => [...prev, newPage]);
      setActivePageId(newPage.id);
    } catch (err) {
      console.error("Failed to create page:", err);
    }
  };

  const handleDeletePage = async (pageId: string) => {
    try {
      await deletePage(user, pageId);
      setPages((prev) => prev.filter((p) => p.id !== pageId));
      if (activePageId === pageId) {
        setActivePageId(null);
      }
    } catch (err) {
      console.error("Failed to delete page:", err);
    }
  };

  const handleRenamePage = async (pageId: string, newTitle: string) => {
    try {
      const updated = await updatePage(user, pageId, { title: newTitle });
      setPages((prev) => prev.map((p) => (p.id === pageId ? updated : p)));
    } catch (err) {
      console.error("Failed to rename page:", err);
    }
  };

  const handleToggleFavorite = async (pageId: string, current: boolean) => {
    try {
      const updated = await updatePage(user, pageId, { isFavorite: !current });
      setPages((prev) => prev.map((p) => (p.id === pageId ? updated : p)));
    } catch (err) {
      console.error("Failed to toggle favorite:", err);
    }
  };

  const handleToggleFullWidth = async (pageId: string, current: boolean) => {
    try {
      const updated = await updatePage(user, pageId, { fullWidth: !current });
      setPages((prev) => prev.map((p) => (p.id === pageId ? updated : p)));
    } catch (err) {
      console.error("Failed to toggle full width:", err);
    }
  };

  const handleDuplicatePage = async (pageToDup: WorkspacePage) => {
    if (!workspace) return;
    try {
      const duplicated = await createPage(user, {
        workspaceId: workspace.id,
        title: `${pageToDup.title} (Copy)`,
        parentId: pageToDup.parentId,
        icon: pageToDup.icon,
      });
      setPages((prev) => [...prev, duplicated]);
      setActivePageId(duplicated.id);
    } catch (err) {
      console.error("Failed to duplicate page:", err);
    }
  };

  const handlePageUpdated = (updatedPage: WorkspacePage) => {
    setPages((prev) => prev.map((p) => (p.id === updatedPage.id ? updatedPage : p)));
  };

  // Task Creation from Page Actions
  const handleCreateTaskFromPage = async (
    title: string,
    tinyAction?: string,
    estimatedMinutes?: number
  ) => {
    if (!activePage || !workspace) return;
    try {
      const newTask = await createUnifiedTask(user, {
        title,
        source: "workspace_page",
        sourcePageId: activePage.id,
        sourceWorkspaceId: workspace.id,
        tinyFirstAction: tinyAction,
        estimatedMinutes: estimatedMinutes || 10,
        status: "pending",
      });
      setTasks((prev) => [newTask, ...prev]);
    } catch (err) {
      console.error("Failed to create task from page:", err);
    }
  };

  const handleToggleTaskComplete = async (taskId: string, currentStatus: string) => {
    const nextStatus = currentStatus === "completed" ? "pending" : "completed";
    try {
      const updated = await updateUnifiedTask(user, taskId, {
        status: nextStatus,
        completedAt: nextStatus === "completed" ? new Date().toISOString() : null,
      });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    } catch (err) {
      console.error("Failed to toggle task:", err);
    }
  };

  const handleLoadDemoData = async () => {
    if (!workspace) return;
    try {
      const seededPages = await seedDemoWorkspace(user, workspace.id);
      const seededTasks = await seedDemoTasks(user, workspace.id);
      setPages(seededPages);
      setTasks(seededTasks);
      setActivePageId("page-demo-ai-career");
    } catch (err) {
      console.error("Failed to seed demo workspace:", err);
    }
  };

  // Callback when AI extracts task suggestions
  const handleSuggestionsReady = (suggestions: WorkspaceTaskSuggestion[]) => {
    setReviewSuggestions(suggestions);
    setIsReviewModalOpen(true);
  };

  // User confirms approval in the modal
  const handleApproveTasks = async (approvedList: WorkspaceTaskSuggestion[]) => {
    if (!activePage || !workspace) return;
    for (const sugg of approvedList) {
      await handleCreateTaskFromPage(
        sugg.title,
        sugg.tinyFirstAction,
        sugg.estimatedMinutes
      );
    }
  };

  if (loading && !workspace) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#ffffff]">
        <div className="flex items-center gap-2 text-[#787774] text-xs font-medium">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-600 animate-ping" />
          Loading Fogg AI Workspace...
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-white relative text-[#37352f]">
      {/* 1. Notion-style Collapsible Sidebar */}
      <WorkspaceSidebar
        user={user}
        workspace={workspace}
        pages={pages}
        activePageId={activePageId}
        onSelectPage={(id) => setActivePageId(id)}
        onCreatePage={(parentId) => handleCreatePage(parentId)}
        onDeletePage={handleDeletePage}
        onRenamePage={handleRenamePage}
        onToggleFavorite={handleToggleFavorite}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenAiDrawer={() => setIsAiDrawerOpen(true)}
        onNavigate={onNavigate}
        isOpen={isSidebarOpen}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
      />

      {/* 2. Main Workspace Canvas (Topbar + Document Canvas) */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-white">
        {/* Topbar with Breadcrumbs, Controls & AI Button */}
        <WorkspaceTopbar
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          activePage={activePage}
          allPages={pages}
          onSelectPage={(id) => setActivePageId(id)}
          onToggleFavorite={handleToggleFavorite}
          onToggleFullWidth={handleToggleFullWidth}
          onDeletePage={handleDeletePage}
          onDuplicatePage={handleDuplicatePage}
          onOpenAiDrawer={() => setIsAiDrawerOpen(!isAiDrawerOpen)}
          saveStatus={saveStatus}
        />

        {/* Main Document Canvas */}
        <main className="flex-1 overflow-y-auto notion-scrollbar bg-white">
          {activePage ? (
            <PageEditor
              key={activePage.id}
              page={activePage}
              user={user}
              linkedTasks={linkedTasksForActivePage}
              onPageUpdated={handlePageUpdated}
              onCreateTask={handleCreateTaskFromPage}
              onStartFocus={onStartFocus}
              onOpenAiAssistant={(action, context) => {
                setIsAiDrawerOpen(true);
              }}
              onToggleTaskComplete={handleToggleTaskComplete}
              saveStatus={saveStatus}
              onSaveStatusChange={setSaveStatus}
            />
          ) : (
            <WorkspaceHome
              pages={pages}
              tasks={tasks}
              onSelectPage={(id) => setActivePageId(id)}
              onCreatePage={(title) => handleCreatePage(null, title)}
              onStartFocus={onStartFocus}
              onLoadDemoData={handleLoadDemoData}
            />
          )}
        </main>
      </div>

      {/* 3. Right Contextual AI Drawer */}
      <WorkspaceAiDrawer
        isOpen={isAiDrawerOpen}
        onClose={() => setIsAiDrawerOpen(false)}
        page={activePage}
        onExtractedSuggestionsReady={handleSuggestionsReady}
      />

      {/* 4. Global Quick Search Modal (Cmd+K) */}
      <GlobalSearchModal
        isOpen={isSearchOpen}
        pages={pages}
        tasks={tasks}
        onClose={() => setIsSearchOpen(false)}
        onSelectPage={(id) => setActivePageId(id)}
        onStartFocus={onStartFocus}
      />

      {/* 5. AI Task Suggestion Approval & Editing Modal */}
      <TaskSuggestionReviewModal
        isOpen={isReviewModalOpen}
        pageTitle={activePage?.title || "Current Page"}
        suggestions={reviewSuggestions}
        onClose={() => setIsReviewModalOpen(false)}
        onApproveTasks={handleApproveTasks}
      />
    </div>
  );
}
