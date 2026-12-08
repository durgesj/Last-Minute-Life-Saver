/**
 * src/lib/taskService.ts
 *
 * Unified Task Repository for Fogg AI.
 * Bridges Focus Workspace and Dashboard tasks into a single source of truth.
 * Supports source-page references, local cache for Guest Mode, and Firestore sync.
 */

import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  query,
  where
} from "firebase/firestore";
import { db, User, withFirestoreTimeout } from "./auth";
import { Task } from "../types";

const LOCAL_TASKS_KEY = "fogg_ai_tasks";

function isCloudSyncable(user: User | null): boolean {
  return Boolean(
    user &&
    !user.isGuest &&
    user.uid &&
    !user.uid.startsWith("guest-") &&
    user.uid !== "google-oauth-user-123"
  );
}

export function getLocalTasks(): Task[] {
  const data = localStorage.getItem(LOCAL_TASKS_KEY);
  if (!data) return [];
  try {
    return JSON.parse(data);
  } catch {
    return [];
  }
}

export function saveLocalTasks(tasks: Task[]): void {
  localStorage.setItem(LOCAL_TASKS_KEY, JSON.stringify(tasks));
}

/**
 * Retrieves all active tasks.
 */
export async function getActiveTasks(user: User | null): Promise<Task[]> {
  const local = getLocalTasks();

  if (isCloudSyncable(user)) {
    try {
      const q = query(
        collection(db, "active_tasks"),
        where("userId", "==", user!.uid)
      );
      const snapshot = await withFirestoreTimeout(getDocs(q), 1500);
      const remoteTasks: Task[] = [];
      snapshot.forEach((d) => remoteTasks.push(d.data() as Task));

      const map = new Map<string, Task>();
      remoteTasks.forEach((t) => map.set(t.id, t));
      local.forEach((t) => {
        if (!map.has(t.id)) map.set(t.id, t);
      });

      const merged = Array.from(map.values());
      saveLocalTasks(merged);
      return merged;
    } catch (err) {
      console.warn("[TaskService] Cloud fetch failed, returning local tasks:", err);
    }
  }

  return local;
}

/**
 * Creates a new task (optionally linked to a workspace page).
 */
export async function createUnifiedTask(
  user: User | null,
  taskInput: Partial<Task> & { title: string }
): Promise<Task> {
  const now = new Date().toISOString();
  const newTask: Task = {
    id: taskInput.id || `task-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    title: taskInput.title.trim(),
    description: taskInput.description?.trim() || "",
    deadline: taskInput.deadline || undefined,
    status: taskInput.status || "pending",
    source: taskInput.source || "manual",
    sourcePageId: taskInput.sourcePageId,
    sourceWorkspaceId: taskInput.sourceWorkspaceId,
    goalId: taskInput.goalId,
    priority: taskInput.priority || "medium",
    tinyFirstAction: taskInput.tinyFirstAction,
    estimatedMinutes: taskInput.estimatedMinutes,
    analysis: taskInput.analysis,
    completedAt: taskInput.completedAt,
  };

  const tasks = getLocalTasks();
  // Avoid duplicate by ID
  if (!tasks.some((t) => t.id === newTask.id)) {
    tasks.unshift(newTask);
    saveLocalTasks(tasks);
  }

  if (isCloudSyncable(user)) {
    withFirestoreTimeout(
      setDoc(doc(db, "active_tasks", newTask.id), {
        ...newTask,
        userId: user!.uid,
        updatedAt: now,
      }),
      1500
    ).catch((err) => {
      console.warn("[TaskService] Firestore task creation failed, saved locally:", err);
    });
  }

  return newTask;
}

/**
 * Updates an existing task.
 */
export async function updateUnifiedTask(
  user: User | null,
  taskId: string,
  updates: Partial<Task>
): Promise<Task> {
  const tasks = getLocalTasks();
  const idx = tasks.findIndex((t) => t.id === taskId);
  if (idx === -1) {
    throw new Error(`Task ${taskId} not found.`);
  }

  const updated: Task = {
    ...tasks[idx],
    ...updates,
  };

  tasks[idx] = updated;
  saveLocalTasks(tasks);

  if (isCloudSyncable(user)) {
    withFirestoreTimeout(
      setDoc(doc(db, "active_tasks", taskId), {
        ...updated,
        userId: user!.uid,
        updatedAt: new Date().toISOString(),
      }, { merge: true }),
      1500
    ).catch((err) => {
      console.warn("[TaskService] Firestore task update failed:", err);
    });
  }

  return updated;
}

/**
 * Deletes a task by ID from local cache and Firestore.
 */
export async function deleteUnifiedTask(
  user: User | null,
  taskId: string
): Promise<void> {
  const local = getLocalTasks().filter((t) => t.id !== taskId);
  saveLocalTasks(local);

  if (isCloudSyncable(user)) {
    withFirestoreTimeout(
      deleteDoc(doc(db, "active_tasks", taskId)),
      1500
    ).catch((err) => {
      console.warn("[TaskService] Firestore task deletion failed:", err);
    });
  }
}

/**
 * Returns tasks specifically linked to a given workspace page.
 */
export async function getTasksLinkedToPage(
  pageId: string,
  user: User | null
): Promise<Task[]> {
  const allTasks = await getActiveTasks(user);
  return allTasks.filter((t) => t.sourcePageId === pageId);
}

/**
 * Seeds demo tasks linked to demo workspace pages for immediate testing.
 */
export async function seedDemoTasks(
  user: User | null,
  workspaceId: string
): Promise<Task[]> {
  const demoTasks: Task[] = [
    {
      id: "task-demo-n8n-intro",
      title: "Watch n8n Introduction & Node Basics Tutorial",
      description: "Learn how triggers and nodes connect in an automated workflow.",
      status: "pending",
      source: "workspace_page",
      sourcePageId: "page-demo-ai-career",
      sourceWorkspaceId: workspaceId,
      estimatedMinutes: 10,
      tinyFirstAction: "Open the n8n tutorial video and watch the first 10 minutes.",
    },
    {
      id: "task-demo-n8n-webhook",
      title: "Build First Webhook & Google Sheets Workflow",
      description: "Create an incoming webhook endpoint that writes data to a spreadsheet.",
      status: "pending",
      source: "workspace_page",
      sourcePageId: "page-demo-ai-career",
      sourceWorkspaceId: workspaceId,
      estimatedMinutes: 15,
      tinyFirstAction: "Create a blank workflow in n8n and drag the Webhook trigger node.",
    },
    {
      id: "task-demo-distributed-raft",
      title: "Review Raft Consensus Leader Election Rules",
      description: "Prepare short 3-bullet summary on Raft heartbeat timeouts for Friday's exam.",
      status: "pending",
      source: "workspace_page",
      sourcePageId: "page-demo-college-notes",
      sourceWorkspaceId: workspaceId,
      estimatedMinutes: 10,
      tinyFirstAction: "Open Raft lecture slides to slide 14.",
    },
  ];

  const local = getLocalTasks();
  const filtered = local.filter((t) => !demoTasks.some((dt) => dt.id === t.id));
  const merged = [...demoTasks, ...filtered];
  saveLocalTasks(merged);

  if (isCloudSyncable(user)) {
    for (const dt of demoTasks) {
      try {
        await setDoc(doc(db, "active_tasks", dt.id), {
          ...dt,
          userId: user!.uid,
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        console.warn("[TaskService] Cloud demo task sync fallback to local:", err);
      }
    }
  }

  return merged;
}
