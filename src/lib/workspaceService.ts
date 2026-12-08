/**
 * src/lib/workspaceService.ts
 *
 * Core Workspace & Page Management Service for Fogg AI Focus Workspace.
 * Handles workspaces, hierarchical pages (parent-child), block persistence,
 * cycle-prevention on moves, LocalStorage caching for Guest Mode,
 * and Cloud Firestore synchronization for authenticated accounts.
 */

import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  getDoc,
  query,
  where
} from "firebase/firestore";
import { db, User, withFirestoreTimeout } from "./auth";
import { Workspace, WorkspacePage, EditorBlock } from "../types";

const LOCAL_WORKSPACE_KEY = "fogg_ai_workspace";
const LOCAL_PAGES_KEY = "fogg_ai_workspace_pages";

function isCloudSyncable(user: User | null): boolean {
  return Boolean(
    user &&
    !user.isGuest &&
    user.uid &&
    !user.uid.startsWith("guest-") &&
    user.uid !== "google-oauth-user-123"
  );
}

// ---------------------------------------------------------------------------
// Local Cache Helpers
// ---------------------------------------------------------------------------

export function getLocalWorkspace(): Workspace | null {
  const data = localStorage.getItem(LOCAL_WORKSPACE_KEY);
  if (!data) return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

export function saveLocalWorkspace(workspace: Workspace): void {
  localStorage.setItem(LOCAL_WORKSPACE_KEY, JSON.stringify(workspace));
}

export function getLocalPages(): WorkspacePage[] {
  const data = localStorage.getItem(LOCAL_PAGES_KEY);
  if (!data) return [];
  try {
    return JSON.parse(data);
  } catch {
    return [];
  }
}

export function saveLocalPages(pages: WorkspacePage[]): void {
  localStorage.setItem(LOCAL_PAGES_KEY, JSON.stringify(pages));
}

// ---------------------------------------------------------------------------
// Workspace Operations
// ---------------------------------------------------------------------------

/**
 * Resolves or creates the personal workspace for the current user.
 */
export async function getOrCreateUserWorkspace(user: User | null): Promise<Workspace> {
  const ownerId = user?.uid || "guest-user";
  const local = getLocalWorkspace();

  if (local && local.ownerId === ownerId) {
    return local;
  }

  const now = new Date().toISOString();
  let resolvedWorkspace: Workspace = {
    id: `ws-${ownerId.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
    ownerId,
    name: user?.displayName ? `${user.displayName}'s Workspace` : "My Focus Workspace",
    createdAt: now,
    updatedAt: now,
  };

  if (isCloudSyncable(user)) {
    try {
      const q = query(collection(db, "workspaces"), where("ownerId", "==", user!.uid));
      const snapshot = await withFirestoreTimeout(getDocs(q), 1500);
      if (!snapshot.empty) {
        resolvedWorkspace = snapshot.docs[0].data() as Workspace;
      } else {
        await withFirestoreTimeout(
          setDoc(doc(db, "workspaces", resolvedWorkspace.id), resolvedWorkspace),
          1500
        );
      }
    } catch (err) {
      console.warn("[WorkspaceService] Firestore workspace resolve fallback to local:", err);
    }
  }

  saveLocalWorkspace(resolvedWorkspace);
  return resolvedWorkspace;
}

// ---------------------------------------------------------------------------
// Page Operations
// ---------------------------------------------------------------------------

/**
 * Lists all non-archived pages for a workspace, maintaining sortOrder.
 */
export async function listWorkspacePages(
  workspaceId: string,
  user: User | null
): Promise<WorkspacePage[]> {
  const localPages = getLocalPages().filter(
    (p) => p.workspaceId === workspaceId && !p.archivedAt && !p.isDeleted
  );

  if (isCloudSyncable(user)) {
    try {
      const q = query(
        collection(db, "workspace_pages"),
        where("ownerId", "==", user!.uid),
        where("workspaceId", "==", workspaceId)
      );
      const snapshot = await withFirestoreTimeout(getDocs(q), 1500);
      const remotePages: WorkspacePage[] = [];
      snapshot.forEach((d) => {
        const page = d.data() as WorkspacePage;
        if (!page.archivedAt && !page.isDeleted) remotePages.push(page);
      });

      // Merge remote pages with local cache
      const map = new Map<string, WorkspacePage>();
      remotePages.forEach((p) => map.set(p.id, p));
      localPages.forEach((p) => {
        if (!map.has(p.id)) map.set(p.id, p);
      });

      const merged = Array.from(map.values()).sort((a, b) => a.sortOrder - b.sortOrder);
      // Preserve archived, soft-deleted (Trash), and other-workspace pages in localStorage
      const preserved = getLocalPages().filter(
        (p) => p.workspaceId !== workspaceId || Boolean(p.archivedAt) || Boolean(p.isDeleted)
      );
      saveLocalPages([...merged, ...preserved]);
      return merged;
    } catch (err) {
      console.warn("[WorkspaceService] Firestore list pages failed, using local cache:", err);
    }
  }

  return localPages.sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Lists soft-deleted pages in Trash for a workspace.
 */
export async function listTrashPages(
  workspaceId: string,
  user: User | null
): Promise<WorkspacePage[]> {
  return getLocalPages().filter(
    (p) => p.workspaceId === workspaceId && p.isDeleted === true
  );
}

/**
 * Retrieves a single page by its ID.
 */
export async function getPage(pageId: string, user: User | null): Promise<WorkspacePage | null> {
  const local = getLocalPages().find((p) => p.id === pageId);
  if (local) return local;

  if (isCloudSyncable(user)) {
    try {
      const snap = await getDoc(doc(db, "workspace_pages", pageId));
      if (snap.exists()) {
        const page = snap.data() as WorkspacePage;
        if (page.ownerId === user!.uid) {
          const pages = getLocalPages().filter((p) => p.id !== pageId);
          pages.push(page);
          saveLocalPages(pages);
          return page;
        }
      }
    } catch (err) {
      console.warn("[WorkspaceService] Firestore getPage failed:", err);
    }
  }

  return null;
}

/**
 * Creates a new page within a workspace (optionally nested).
 */
export async function createPage(
  user: User | null,
  params: {
    workspaceId: string;
    title?: string;
    parentId?: string | null;
    icon?: string;
  }
): Promise<WorkspacePage> {
  const ownerId = user?.uid || "guest-user";
  const now = new Date().toISOString();
  const pageId = `page-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

  const existingPages = getLocalPages().filter(
    (p) => p.workspaceId === params.workspaceId && p.parentId === (params.parentId || null)
  );
  const nextSortOrder = (existingPages.length + 1) * 1000;

  const defaultInitialBlocks: EditorBlock[] = [
    {
      id: `block-${Date.now()}-1`,
      type: "paragraph",
      content: "",
    },
  ];

  const newPage: WorkspacePage = {
    id: pageId,
    workspaceId: params.workspaceId,
    ownerId,
    parentId: params.parentId || null,
    title: params.title?.trim() || "Untitled Page",
    icon: params.icon || "📄",
    sortOrder: nextSortOrder,
    blocks: defaultInitialBlocks,
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
  };

  // Update local cache immediately
  const localPages = getLocalPages();
  localPages.push(newPage);
  saveLocalPages(localPages);

  // Sync to Firestore in background without blocking local navigation
  if (isCloudSyncable(user)) {
    withFirestoreTimeout(
      setDoc(doc(db, "workspace_pages", pageId), newPage),
      1500
    ).catch((err) => {
      console.warn("[WorkspaceService] Firestore createPage failed, cached locally:", err);
    });
  }

  return newPage;
}

/**
 * Checks whether candidateParentId is a descendant of pageId to prevent hierarchy cycles.
 */
export function wouldCreateCycle(
  allPages: WorkspacePage[],
  pageId: string,
  candidateParentId: string | null
): boolean {
  if (!candidateParentId) return false;
  if (candidateParentId === pageId) return true;

  const pageMap = new Map<string, WorkspacePage>(allPages.map((p) => [p.id, p]));
  let currentParentId: string | null = candidateParentId;

  while (currentParentId) {
    if (currentParentId === pageId) {
      return true; // Cycle detected
    }
    const parentPage = pageMap.get(currentParentId);
    currentParentId = parentPage?.parentId || null;
  }

  return false;
}

/**
 * Updates page attributes (title, icon, parentId, sortOrder).
 */
export async function updatePage(
  user: User | null,
  pageId: string,
  updates: Partial<Pick<WorkspacePage, "title" | "icon" | "coverUrl" | "isFavorite" | "fullWidth" | "parentId" | "sortOrder">>
): Promise<WorkspacePage> {
  const allPages = getLocalPages();
  const pageIndex = allPages.findIndex((p) => p.id === pageId);

  if (pageIndex === -1) {
    throw new Error(`Page with ID ${pageId} not found.`);
  }

  const existingPage = allPages[pageIndex];

  // Prevent hierarchy cycles
  if (updates.parentId !== undefined && updates.parentId !== existingPage.parentId) {
    if (wouldCreateCycle(allPages, pageId, updates.parentId)) {
      throw new Error("Cannot move a page inside its own descendant subpage.");
    }
  }

  const updatedPage: WorkspacePage = {
    ...existingPage,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  allPages[pageIndex] = updatedPage;
  saveLocalPages(allPages);

  if (isCloudSyncable(user)) {
    withFirestoreTimeout(
      setDoc(doc(db, "workspace_pages", pageId), updatedPage, { merge: true }),
      1500
    ).catch((err) => {
      console.warn("[WorkspaceService] Firestore updatePage failed, updated locally:", err);
    });
  }

  return updatedPage;
}

/**
 * Persists updated block contents for a page.
 */
export async function savePageBlocks(
  user: User | null,
  pageId: string,
  blocks: EditorBlock[]
): Promise<void> {
  const allPages = getLocalPages();
  const pageIndex = allPages.findIndex((p) => p.id === pageId);

  if (pageIndex === -1) {
    throw new Error(`Page with ID ${pageId} not found.`);
  }

  const updatedPage: WorkspacePage = {
    ...allPages[pageIndex],
    blocks,
    updatedAt: new Date().toISOString(),
  };

  allPages[pageIndex] = updatedPage;
  saveLocalPages(allPages);

  if (isCloudSyncable(user)) {
    withFirestoreTimeout(
      setDoc(doc(db, "workspace_pages", pageId), {
        blocks,
        updatedAt: updatedPage.updatedAt,
      }, { merge: true }),
      1500
    ).catch((err) => {
      console.warn("[WorkspaceService] Firestore savePageBlocks failed:", err);
    });
  }
}

/**
 * Moves a page to Trash (soft deletion).
 */
export async function moveToTrash(user: User | null, pageId: string): Promise<void> {
  const allPages = getLocalPages();
  const pageIndex = allPages.findIndex((p) => p.id === pageId);
  if (pageIndex === -1) return;

  const now = new Date().toISOString();
  allPages[pageIndex] = {
    ...allPages[pageIndex],
    isDeleted: true,
    deletedAt: now,
    updatedAt: now,
  };
  saveLocalPages(allPages);

  if (isCloudSyncable(user)) {
    withFirestoreTimeout(
      setDoc(doc(db, "workspace_pages", pageId), {
        isDeleted: true,
        deletedAt: now,
        updatedAt: now,
      }, { merge: true }),
      1500
    ).catch((err) => {
      console.warn("[WorkspaceService] Firestore moveToTrash failed:", err);
    });
  }
}

/**
 * Restores a page from Trash.
 */
export async function restorePage(user: User | null, pageId: string): Promise<WorkspacePage | null> {
  const allPages = getLocalPages();
  const pageIndex = allPages.findIndex((p) => p.id === pageId);
  if (pageIndex === -1) return null;

  const now = new Date().toISOString();
  allPages[pageIndex] = {
    ...allPages[pageIndex],
    isDeleted: false,
    deletedAt: null,
    updatedAt: now,
  };
  saveLocalPages(allPages);

  if (isCloudSyncable(user)) {
    withFirestoreTimeout(
      setDoc(doc(db, "workspace_pages", pageId), {
        isDeleted: false,
        deletedAt: null,
        updatedAt: now,
      }, { merge: true }),
      1500
    ).catch((err) => {
      console.warn("[WorkspaceService] Firestore restorePage failed:", err);
    });
  }

  return allPages[pageIndex];
}

/**
 * Permanently deletes a page from local cache and Firestore.
 */
export async function deletePage(user: User | null, pageId: string): Promise<void> {
  const allPages = getLocalPages();
  const targetPage = allPages.find((p) => p.id === pageId);
  if (!targetPage) return;

  const newParentId = targetPage.parentId;

  // Reparent children
  const updatedPages = allPages
    .filter((p) => p.id !== pageId)
    .map((p) => (p.parentId === pageId ? { ...p, parentId: newParentId } : p));

  saveLocalPages(updatedPages);

  if (isCloudSyncable(user)) {
    withFirestoreTimeout(deleteDoc(doc(db, "workspace_pages", pageId)), 1500)
      .then(async () => {
        const children = allPages.filter((p) => p.parentId === pageId);
        for (const child of children) {
          await withFirestoreTimeout(
            setDoc(
              doc(db, "workspace_pages", child.id),
              { parentId: newParentId, updatedAt: new Date().toISOString() },
              { merge: true }
            ),
            1500
          );
        }
      })
      .catch((err) => {
        console.warn("[WorkspaceService] Firestore deletePage failed:", err);
      });
  }
}

/**
 * Seeds a comprehensive starter demo workspace for testing and onboarding.
 */
export async function seedDemoWorkspace(
  user: User | null,
  workspaceId: string
): Promise<WorkspacePage[]> {
  const ownerId = user?.uid || "guest-user";
  const now = new Date().toISOString();

  // Root Page 1: AI Automation Career
  const page1Id = `page-demo-ai-career`;
  const page1: WorkspacePage = {
    id: page1Id,
    workspaceId,
    ownerId,
    parentId: null,
    title: "AI Automation Career",
    icon: "🚀",
    sortOrder: 1000,
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
    blocks: [
      {
        id: "b1",
        type: "heading_1",
        content: "30-Day Plan: Junior AI Automation Specialist",
      },
      {
        id: "b2",
        type: "callout",
        content: "Core Objective: Master n8n workflow orchestration, connect external APIs, and build a working portfolio project.",
      },
      {
        id: "b3",
        type: "paragraph",
        content: "Key milestones to complete over the next 4 weeks to land freelance automation gigs or internships:",
      },
      {
        id: "b4",
        type: "checklist",
        content: "Understand n8n node architecture and webhook triggers",
        checked: true,
      },
      {
        id: "b5",
        type: "checklist",
        content: "Build Stripe payment webhook that writes customer data to Google Sheets",
        checked: false,
      },
      {
        id: "b6",
        type: "checklist",
        content: "Automate Gmail customer support responses using Gemini API node",
        checked: false,
      },
      {
        id: "b7",
        type: "checklist",
        content: "Record a 3-minute Loom video walking through the live automation and post to LinkedIn",
        checked: false,
      },
      {
        id: "b8",
        type: "quote",
        content: "Tiny behaviors done consistently beat massive plans executed once. Lower the starting bar to zero friction.",
      },
    ],
  };

  // Subpage 1.1: n8n Technical Knowledge Base (Nested under Page 1)
  const page2Id = `page-demo-n8n-roadmap`;
  const page2: WorkspacePage = {
    id: page2Id,
    workspaceId,
    ownerId,
    parentId: page1Id,
    title: "n8n Learning Roadmap",
    icon: "📚",
    sortOrder: 2000,
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
    blocks: [
      {
        id: "b9",
        type: "heading_1",
        content: "n8n Essential Nodes & Patterns",
      },
      {
        id: "b10",
        type: "paragraph",
        content: "Technical reference notes for building robust automated workflows:",
      },
      {
        id: "b11",
        type: "bullet_list",
        content: "Webhook Node: Listens to incoming HTTP POST requests in JSON format.",
      },
      {
        id: "b12",
        type: "bullet_list",
        content: "Code Node: Executes custom JavaScript or Python scripts for complex data reshaping.",
      },
      {
        id: "b13",
        type: "bullet_list",
        content: "HTTP Request Node: Queries external REST APIs with API key or Bearer token auth.",
      },
      {
        id: "b14",
        type: "bullet_list",
        content: "Schedule Trigger: Runs recurrent workflows on cron intervals.",
      },
      {
        id: "b15",
        type: "callout",
        content: "Pro Tip: Always test your webhook payloads with curl or mock payloads before deploying live triggers.",
      },
    ],
  };

  // Root Page 2: College Semester Notes
  const page3Id = `page-demo-college-notes`;
  const page3: WorkspacePage = {
    id: page3Id,
    workspaceId,
    ownerId,
    parentId: null,
    title: "College Semester Notes",
    icon: "🎓",
    sortOrder: 3000,
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
    blocks: [
      {
        id: "b16",
        type: "heading_1",
        content: "Distributed Systems & Cloud Computing",
      },
      {
        id: "b17",
        type: "paragraph",
        content: "Exam revision roadmap and project milestones for Week 8:",
      },
      {
        id: "b18",
        type: "checklist",
        content: "Review Raft and Paxos leader election consensus algorithms",
        checked: false,
      },
      {
        id: "b19",
        type: "checklist",
        content: "Complete Docker multi-container compose lab assignment",
        checked: true,
      },
      {
        id: "b20",
        type: "checklist",
        content: "Submit final report PDF to university portal before deadline",
        checked: false,
      },
      {
        id: "b21",
        type: "quote",
        content: "A distributed system is one in which the failure of a computer you didn't even know existed can render your own computer unusable.",
      },
    ],
  };

  const demoPages = [page1, page2, page3];

  // Update local cache
  const local = getLocalPages();
  const filteredLocal = local.filter((p) => !demoPages.some((dp) => dp.id === p.id));
  const mergedPages = [...filteredLocal, ...demoPages];
  saveLocalPages(mergedPages);

  // Sync with Firestore if user is authenticated
  if (isCloudSyncable(user)) {
    for (const p of demoPages) {
      try {
        await setDoc(doc(db, "workspace_pages", p.id), p);
      } catch (err) {
        console.warn("[WorkspaceService] Firestore demo seeding fallback to local:", err);
      }
    }
  }

  return mergedPages;
}
