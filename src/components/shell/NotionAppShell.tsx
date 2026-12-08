/**
 * src/components/shell/NotionAppShell.tsx
 *
 * Master Notion-Inspired Application Shell for Fogg AI.
 * Hosts the entire authenticated product experience:
 * - Persistent Collapsible Notion Sidebar
 * - 44px Topbar with Breadcrumbs & Controls
 * - Dynamic View Switching: Home, Tasks Database, Goals, Document Canvas, History, Settings
 * - Contextual AI Drawer, Cmd+K Search, Templates Dialog, and Trash Recovery.
 */

import React, { useState, useEffect, useCallback } from "react";
import { User } from "../../lib/auth";
import {
  Workspace,
  WorkspacePage,
  Task,
  UserStats,
  WorkspaceTaskSuggestion
} from "../../types";
import {
  getOrCreateUserWorkspace,
  listWorkspacePages,
  getLocalWorkspace,
  getLocalPages,
  createPage,
  updatePage,
  moveToTrash,
  savePageBlocks,
  seedDemoWorkspace
} from "../../lib/workspaceService";
import {
  getActiveTasks,
  getLocalTasks,
  createUnifiedTask,
  updateUnifiedTask,
  deleteUnifiedTask,
  seedDemoTasks
} from "../../lib/taskService";
import NotionSidebar from "./NotionSidebar";
import NotionTopbar from "./NotionTopbar";
import NotionHomeView from "../views/NotionHomeView";
import NotionTasksView from "../views/NotionTasksView";
import NotionGoalsView from "../views/NotionGoalsView";
import NotionHistoryView from "../views/NotionHistoryView";
import NotionSettingsView from "../views/NotionSettingsView";
import NotionTemplatesModal, { PageTemplate } from "../views/NotionTemplatesModal";
import NotionTrashModal from "../views/NotionTrashModal";
import GoogleTasksModal from "../views/GoogleTasksModal";
import PageEditor from "../workspace/editor/PageEditor";
import WorkspaceAiDrawer from "../workspace/ai/WorkspaceAiDrawer";
import TaskSuggestionReviewModal from "../workspace/ai/TaskSuggestionReviewModal";
import GlobalSearchModal from "../workspace/search/GlobalSearchModal";

interface NotionAppShellProps {
  user: User | null;
  stats: UserStats;
  onUpdateStats: (stats: UserStats) => void;
  onLogout: () => void;
  onStartFocus: (task: Task) => void;
  initialView?: string;
  onOpenGoogleTasksImport?: () => void;
  onUpdateUser?: (user: User) => void;
}

export default function NotionAppShell({
  user,
  stats,
  onUpdateStats,
  onLogout,
  onStartFocus,
  initialView = "home",
  onOpenGoogleTasksImport,
  onUpdateUser,
}: NotionAppShellProps) {
  // Navigation & View State
  const [activeView, setActiveView] = useState<string>(initialView);
  const [activePageId, setActivePageId] = useState<string | null>(null);

  // Data State - hydrated immediately from local storage for 0ms initial load
  const [workspace, setWorkspace] = useState<Workspace | null>(() => getLocalWorkspace());
  const [pages, setPages] = useState<WorkspacePage[]>(() => getLocalPages());
  const [tasks, setTasks] = useState<Task[]>(() => getLocalTasks());
  const [loading, setLoading] = useState(false);

  // Panel & Modal Toggles
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isTrashOpen, setIsTrashOpen] = useState(false);
  const [isGoogleModalOpen, setIsGoogleModalOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "error">("saved");

  // AI Task Suggestion Approval Modal State
  const [reviewSuggestions, setReviewSuggestions] = useState<WorkspaceTaskSuggestion[]>([]);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [targetGoalIdForReview, setTargetGoalIdForReview] = useState<string | null>(null);
  const [targetGoalTitleForReview, setTargetGoalTitleForReview] = useState<string | null>(null);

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

  // Active page
  const activePage = pages.find((p) => p.id === activePageId) || null;
  const linkedTasksForActivePage = activePage
    ? tasks.filter((t) => t.sourcePageId === activePage.id)
    : [];

  // Page Actions
  const handleSelectPage = (pageId: string) => {
    setActivePageId(pageId);
    setActiveView("document");
  };

  const handleCreatePage = async (
    parentId?: string | null,
    customTitle?: string,
    initialBlocks?: any[]
  ) => {
    try {
      const ws = workspace || (await getOrCreateUserWorkspace(user));
      if (!workspace) setWorkspace(ws);
      const newPage = await createPage(user, {
        workspaceId: ws.id,
        title: customTitle || "Untitled Page",
        parentId: parentId || null,
      });

      if (initialBlocks && initialBlocks.length > 0) {
        newPage.blocks = initialBlocks;
        await savePageBlocks(user, newPage.id, initialBlocks);
      }

      setPages((prev) => [...prev, newPage]);
      setActivePageId(newPage.id);
      setActiveView("document");
    } catch (err) {
      console.error("Failed to create page:", err);
    }
  };

  const handleApplyTemplate = async (template: PageTemplate) => {
    try {
      const ws = workspace || (await getOrCreateUserWorkspace(user));
      if (!workspace) setWorkspace(ws);
      const newPage = await createPage(user, {
        workspaceId: ws.id,
        title: template.title,
        icon: template.icon,
      });
      if (template.blocks && template.blocks.length > 0) {
        newPage.blocks = template.blocks;
        await savePageBlocks(user, newPage.id, template.blocks);
      }
      setPages((prev) => [...prev, newPage]);
      setActivePageId(newPage.id);
      setActiveView("document");
    } catch (err) {
      console.error("Failed to apply template:", err);
    }
  };

  const handleDeletePage = async (pageId: string) => {
    try {
      await moveToTrash(user, pageId);
      setPages((prev) => prev.filter((p) => p.id !== pageId));
      if (activePageId === pageId) {
        setActivePageId(null);
        setActiveView("home");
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
      if (pageToDup.blocks && pageToDup.blocks.length > 0) {
        duplicated.blocks = pageToDup.blocks;
        await savePageBlocks(user, duplicated.id, pageToDup.blocks);
      }
      setPages((prev) => [...prev, duplicated]);
      setActivePageId(duplicated.id);
      setActiveView("document");
    } catch (err) {
      console.error("Failed to duplicate page:", err);
    }
  };

  const handlePageUpdated = (updatedPage: WorkspacePage) => {
    setPages((prev) => prev.map((p) => (p.id === updatedPage.id ? updatedPage : p)));
  };

  // Task Actions
  const handleCreateTask = async (
    title: string,
    tinyAction?: string,
    estimatedMinutes?: number,
    goalId?: string
  ) => {
    try {
      const ws = workspace || (await getOrCreateUserWorkspace(user));
      if (!workspace) setWorkspace(ws);
      const newTask = await createUnifiedTask(user, {
        title,
        source: activeView === "document" && activePage ? "workspace_page" : "manual",
        sourcePageId: activeView === "document" && activePage ? activePage.id : undefined,
        sourceWorkspaceId: ws.id,
        tinyFirstAction: tinyAction,
        estimatedMinutes: estimatedMinutes || 10,
        status: "pending",
        goalId: goalId,
      });
      setTasks((prev) => [newTask, ...prev]);
    } catch (err) {
      console.error("Failed to create task:", err);
    }
  };

  const handleUpdateTask = async (taskId: string, updates: Partial<Task>) => {
    try {
      const updated = await updateUnifiedTask(user, taskId, updates);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    } catch (err) {
      console.error("Failed to update task:", err);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await deleteUnifiedTask(user, taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    } catch (err) {
      console.error("Failed to delete task:", err);
    }
  };

  const handleLoadDemoData = async () => {
    if (!workspace) return;
    try {
      const seededPages = await seedDemoWorkspace(user, workspace.id);
      const seededTasks = await seedDemoTasks(user, workspace.id);
      setPages(
        seededPages.filter(
          (p) => p.workspaceId === workspace.id && !p.archivedAt && !p.isDeleted
        )
      );
      setTasks(seededTasks);
      setActivePageId("page-demo-ai-career");
      setActiveView("document");
    } catch (err) {
      console.error("Failed to seed demo workspace:", err);
    }
  };

  // AI Task Extraction & Review
  const handleSuggestionsReady = (suggestions: WorkspaceTaskSuggestion[]) => {
    if (!suggestions || suggestions.length === 0) return;
    setReviewSuggestions(suggestions);
    setIsReviewModalOpen(true);
  };

  const handleOpenAiDrawer = () => {
    setIsReviewModalOpen(false);
    setIsAiDrawerOpen(true);
  };

  const handleUploadNotesFile = async (file: File): Promise<WorkspacePage | null> => {
    try {
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
      });
      reader.readAsDataURL(file);
      const base64Data = await base64Promise;

      const res = await fetch("/api/workspace/ai/upload-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          fileType: file.type,
          base64Data,
        }),
      });

      if (!res.ok) throw new Error("Failed to process uploaded notes file");
      const data = await res.json();

      const ws = workspace || (await getOrCreateUserWorkspace(user));
      if (!workspace) setWorkspace(ws);

      const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type.includes("pdf");
      const isImg = file.type.startsWith("image/");
      const icon = isPdf ? "📑" : isImg ? "📸" : "📝";

      const newPage = await createPage(user, {
        workspaceId: ws.id,
        title: data.pageTitle || file.name,
        icon,
      });

      if (data.blocks && data.blocks.length > 0) {
        newPage.blocks = data.blocks;
        await savePageBlocks(user, newPage.id, data.blocks);
      }

      setPages((prev) => [...prev, newPage]);
      setActivePageId(newPage.id);
      setActiveView("document");

      if (data.suggestions && data.suggestions.length > 0) {
        setTargetGoalTitleForReview(data.pageTitle || file.name);
        handleSuggestionsReady(data.suggestions);
      }

      return newPage;
    } catch (err) {
      console.error("Failed to upload notes file:", err);
      throw err;
    }
  };

  const handleApproveTasks = async (approvedList: WorkspaceTaskSuggestion[]) => {
    const ws = workspace || (await getOrCreateUserWorkspace(user));
    if (!workspace) setWorkspace(ws);
    for (const sugg of approvedList) {
      await handleCreateTask(
        sugg.title,
        sugg.tinyFirstAction,
        sugg.estimatedMinutes,
        targetGoalIdForReview || undefined
      );
    }
    setTargetGoalIdForReview(null);
    setTargetGoalTitleForReview(null);
  };

  const handleImportGoogleTasks = async (
    importedList: Array<{ title: string; description?: string; deadline?: string }>
  ) => {
    for (const item of importedList) {
      await handleCreateTask(
        item.title,
        "Review task description and complete tiny starting action",
        10
      );
    }
  };

  const handleBreakdownGoalWithAi = async (goalTitle: string, goalId?: string) => {
    setTargetGoalIdForReview(goalId || null);
    setTargetGoalTitleForReview(goalTitle || null);
    try {
      const res = await fetch("/api/workspace/ai/breakdown-goal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalText: goalTitle,
          pageContext: "",
        }),
      });
      if (!res.ok) throw new Error("Failed to break down goal");
      const data = await res.json();
      if (data.suggestions && data.suggestions.length > 0) {
        handleSuggestionsReady(data.suggestions);
      }
    } catch (err) {
      console.warn("AI goal breakdown failed, providing resilient starting steps:", err);
      handleSuggestionsReady([
        {
          temporaryId: `sugg-${Date.now()}-1`,
          title: `Initial research and scoping for ${goalTitle}`,
          description: "Explore core requirements and define the target scope.",
          tinyFirstAction: "Jot down 3 concrete objectives in a fresh note",
          estimatedMinutes: 10,
        },
        {
          temporaryId: `sugg-${Date.now()}-2`,
          title: `Establish first tangible milestone for ${goalTitle}`,
          description: "Break the first deliverable into specific sub-steps.",
          tinyFirstAction: "Define definition of done for step 1",
          estimatedMinutes: 15,
        },
      ]);
    }
  };

  if (loading && !workspace) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-white">
        <div className="flex items-center gap-2 text-[#787774] text-xs font-medium">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-600 animate-ping" />
          Loading Fogg AI Workspace...
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-white relative text-[#37352f]">
      {/* 1. Persistent Notion Sidebar */}
      <NotionSidebar
        user={user}
        workspace={workspace}
        pages={pages}
        activeView={activeView}
        activePageId={activePageId}
        onNavigateView={(v) => {
          if (v === "focus") {
            const firstTask: Task =
              tasks.find((t) => t.status !== "completed") ||
              tasks[0] || {
                id: "quick-focus",
                title: "Deep Work Focus Session",
                source: "manual" as const,
                tinyFirstAction: "Take first 5 minutes to start",
                estimatedMinutes: 10,
                status: "pending" as const,
              };
            onStartFocus(firstTask);
          } else {
            setActiveView(v);
          }
        }}
        onSelectPage={handleSelectPage}
        onCreatePage={(parentId) => handleCreatePage(parentId)}
        onDeletePage={handleDeletePage}
        onRenamePage={handleRenamePage}
        onToggleFavorite={handleToggleFavorite}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenAiDrawer={handleOpenAiDrawer}
        onOpenTemplates={() => setIsTemplatesOpen(true)}
        onOpenTrash={() => setIsTrashOpen(true)}
        onUploadFile={handleUploadNotesFile}
        isOpen={isSidebarOpen}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
      />

      {/* 2. Main Workspace Canvas */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-white">
        {/* Topbar */}
        <NotionTopbar
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          activeView={activeView}
          activePage={activePage}
          allPages={pages}
          onNavigateView={(v) => setActiveView(v)}
          onSelectPage={handleSelectPage}
          onToggleFavorite={handleToggleFavorite}
          onToggleFullWidth={handleToggleFullWidth}
          onDeletePage={handleDeletePage}
          onDuplicatePage={handleDuplicatePage}
          onOpenAiDrawer={handleOpenAiDrawer}
          saveStatus={saveStatus}
        />

        {/* Dynamic View Canvas */}
        <main className="flex-1 overflow-hidden flex flex-col">
          {/* HOME VIEW */}
          {activeView === "home" && (
            <NotionHomeView
              user={user}
              stats={stats}
              pages={pages}
              tasks={tasks}
              onSelectPage={handleSelectPage}
              onCreatePage={(title) => handleCreatePage(null, title)}
              onCreateTask={handleCreateTask}
              onUploadFile={handleUploadNotesFile}
              onOpenTemplates={() => setIsTemplatesOpen(true)}
              onStartFocus={onStartFocus}
              onLoadDemoData={handleLoadDemoData}
            />
          )}

          {/* TASKS DATABASE VIEW */}
          {activeView === "tasks" && (
            <NotionTasksView
              tasks={tasks}
              pages={pages}
              onCreateTask={handleCreateTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onStartFocus={onStartFocus}
              onOpenSourcePage={handleSelectPage}
              onOpenGoogleImport={() => setIsGoogleModalOpen(true)}
            />
          )}

          {/* GOALS DATABASE VIEW */}
          {activeView === "goals" && (
            <NotionGoalsView
              tasks={tasks}
              onStartFocus={onStartFocus}
              onBreakdownGoalWithAi={handleBreakdownGoalWithAi}
              onCreateTask={handleCreateTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
            />
          )}

          {/* FOCUS HISTORY VIEW */}
          {activeView === "history" && (
            <NotionHistoryView
              user={user}
              stats={stats}
              tasks={tasks}
              onStartFocus={onStartFocus}
            />
          )}

          {/* SETTINGS VIEW */}
          {activeView === "settings" && (
            <NotionSettingsView
              user={user}
              onLogout={onLogout}
              onOpenGoogleTasksImport={() => setIsGoogleModalOpen(true)}
              onUpdateUser={onUpdateUser}
            />
          )}

          {/* DOCUMENT PAGE VIEW */}
          {activeView === "document" && (
            <div className="flex-1 overflow-y-auto notion-scrollbar bg-white">
              {activePage ? (
                <PageEditor
                  key={activePage.id}
                  page={activePage}
                  user={user}
                  linkedTasks={linkedTasksForActivePage}
                  onPageUpdated={handlePageUpdated}
                  onCreateTask={(title, tinyAction, mins) =>
                    handleCreateTask(title, tinyAction, mins)
                  }
                  onStartFocus={onStartFocus}
                  onOpenAiAssistant={() => handleOpenAiDrawer()}
                  onToggleTaskComplete={(id, curr) => {
                    const next = curr === "completed" ? "pending" : "completed";
                    handleUpdateTask(id, {
                      status: next,
                      completedAt: next === "completed" ? new Date().toISOString() : undefined,
                    });
                  }}
                  saveStatus={saveStatus}
                  onSaveStatusChange={setSaveStatus}
                />
              ) : (
                <NotionHomeView
                  user={user}
                  stats={stats}
                  pages={pages}
                  tasks={tasks}
                  onSelectPage={handleSelectPage}
                  onCreatePage={(title) => handleCreatePage(null, title)}
                  onOpenTemplates={() => setIsTemplatesOpen(true)}
                  onStartFocus={onStartFocus}
                  onLoadDemoData={handleLoadDemoData}
                />
              )}
            </div>
          )}
        </main>
      </div>

      {/* 3. Contextual AI Assistant Drawer */}
      <WorkspaceAiDrawer
        isOpen={isAiDrawerOpen}
        onClose={() => setIsAiDrawerOpen(false)}
        page={activePage}
        onExtractedSuggestionsReady={handleSuggestionsReady}
      />

      {/* 4. Global Search Modal (Cmd+K) */}
      <GlobalSearchModal
        isOpen={isSearchOpen}
        pages={pages}
        tasks={tasks}
        onClose={() => setIsSearchOpen(false)}
        onSelectPage={handleSelectPage}
        onStartFocus={onStartFocus}
      />

      {/* 5. Starter Templates Modal */}
      <NotionTemplatesModal
        isOpen={isTemplatesOpen}
        onClose={() => setIsTemplatesOpen(false)}
        onApplyTemplate={handleApplyTemplate}
      />

      {/* 6. Trash Recovery Modal */}
      {workspace && (
        <NotionTrashModal
          isOpen={isTrashOpen}
          user={user}
          workspaceId={workspace.id}
          onClose={() => setIsTrashOpen(false)}
          onPageRestored={(restored) => {
            setPages((prev) => [...prev, restored]);
            handleSelectPage(restored.id);
          }}
        />
      )}

      {/* 7. AI Task Suggestion Approval & Editing Modal */}
      <TaskSuggestionReviewModal
        isOpen={isReviewModalOpen}
        pageTitle={targetGoalTitleForReview ? `Goal: ${targetGoalTitleForReview}` : (activePage?.title || "Active Topic")}
        suggestions={reviewSuggestions}
        onClose={() => {
          setIsReviewModalOpen(false);
          setTargetGoalIdForReview(null);
          setTargetGoalTitleForReview(null);
        }}
        onApproveTasks={handleApproveTasks}
      />

      {/* 8. Google Tasks Import Dialog */}
      <GoogleTasksModal
        isOpen={isGoogleModalOpen}
        onClose={() => setIsGoogleModalOpen(false)}
        user={user}
        onImportTasks={handleImportGoogleTasks}
        onLoginSuccess={onUpdateUser}
      />
    </div>
  );
}
