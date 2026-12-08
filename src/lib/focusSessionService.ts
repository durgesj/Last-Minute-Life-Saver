/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { doc, setDoc, getDocs, query, collection, where, limit } from "firebase/firestore";
import { db, auth, User } from "./auth";
import { FocusSession, FocusAction, FocusSessionStatus, FocusActionRecord } from "../types";

const LOCAL_ACTIVE_SESSION_KEY = "fogg_ai_active_focus_session";
const LOCAL_SESSION_HISTORY_KEY = "fogg_ai_focus_sessions_history";

function isCloudSyncable(user: User | null): boolean {
  return Boolean(
    user &&
    !user.isGuest &&
    user.uid &&
    !user.uid.startsWith("guest-") &&
    user.uid !== "google-oauth-user-123"
  );
}

/**
 * Valid state transitions for the Focus Session state machine:
 * READY -> RUNNING
 * RUNNING -> PAUSED
 * PAUSED -> RUNNING
 * RUNNING -> COMPLETED
 * PAUSED -> ABANDONED
 * READY -> ABANDONED
 */
export function isValidStateTransition(from: FocusSessionStatus, to: FocusSessionStatus): boolean {
  switch (from) {
    case "READY":
      return to === "RUNNING" || to === "ABANDONED";
    case "RUNNING":
      return to === "PAUSED" || to === "COMPLETED";
    case "PAUSED":
      return to === "RUNNING" || to === "ABANDONED";
    case "COMPLETED":
    case "ABANDONED":
      return false; // Terminal states
    default:
      return false;
  }
}

/**
 * Creates and initializes a new Focus Session in the READY state.
 */
export async function createFocusSession(
  user: User | null,
  task: { id: string; title: string; description?: string; category?: string; deadline?: string },
  firstAction: FocusAction
): Promise<FocusSession> {
  const userId = user?.uid || (auth.currentUser?.uid || "guest-user");
  const now = new Date().toISOString();

  const newSession: FocusSession = {
    id: `fsess-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
    userId,
    taskId: task.id,
    taskTitle: task.title,
    taskDescription: task.description || "",
    taskCategory: task.category || "General",
    taskDeadline: task.deadline || "",
    status: "READY",
    currentAction: firstAction,
    startedAt: null,
    pausedAt: null,
    completedAt: null,
    accumulatedFocusSeconds: 0,
    lastResumedAt: null,
    difficultyFeedback: null,
    blockerFeedback: null,
    actionHistory: [],
    createdAt: now,
    updatedAt: now,
  };

  await saveFocusSession(user, newSession);
  return newSession;
}

/**
 * Saves a Focus Session to local cache and persists to Firestore if authenticated.
 */
export async function saveFocusSession(user: User | null, session: FocusSession): Promise<void> {
  const updatedSession: FocusSession = {
    ...session,
    updatedAt: new Date().toISOString(),
  };

  // 1. Local Storage Persistence
  if (updatedSession.status === "COMPLETED" || updatedSession.status === "ABANDONED") {
    // Clear active session pointer
    const active = getLocalActiveSession();
    if (active?.id === updatedSession.id) {
      localStorage.removeItem(LOCAL_ACTIVE_SESSION_KEY);
    }
    // Record in history list
    upsertLocalHistory(updatedSession);
  } else {
    // Active session (READY, RUNNING, PAUSED)
    localStorage.setItem(LOCAL_ACTIVE_SESSION_KEY, JSON.stringify(updatedSession));
    upsertLocalHistory(updatedSession);
  }

  // 2. Cloud Firestore Persistence
  const isAuthSynced = user && !user.isGuest && !user.uid.startsWith("guest-") && user.uid !== "google-oauth-user-123";
  if (isAuthSynced) {
    try {
      const docRef = doc(db, "focus_sessions", updatedSession.id);
      await setDoc(docRef, {
        ...updatedSession,
        userId: user.uid,
      });
    } catch (err) {
      console.warn("Could not sync Focus Session to Firestore (cached locally).", err);
    }
  }
}

/**
 * Retrieves the currently active Focus Session (READY, RUNNING, PAUSED).
 * Checks localStorage first, and verifies with Firestore for authenticated users.
 */
export async function getActiveFocusSession(user: User | null): Promise<FocusSession | null> {
  // Check local active session first for immediate zero-lag recovery
  const localActive = getLocalActiveSession();
  if (localActive) {
    // If user changed or guest vs signed-in mismatch
    if (user && !user.isGuest && localActive.userId !== user.uid && !localActive.userId.startsWith("guest-")) {
      // Belongs to another user, do not load
    } else {
      return localActive;
    }
  }

  // Remote check for authenticated users
  const isAuthSynced = user && !user.isGuest && !user.uid.startsWith("guest-") && user.uid !== "google-oauth-user-123";
  if (isAuthSynced) {
    try {
      const q = query(
        collection(db, "focus_sessions"),
        where("userId", "==", user.uid),
        limit(5)
      );
      const snapshot = await getDocs(q);
      let remoteActive: FocusSession | null = null;
      snapshot.forEach((d) => {
        const data = d.data() as FocusSession;
        if (data.status === "READY" || data.status === "RUNNING" || data.status === "PAUSED") {
          if (!remoteActive || new Date(data.updatedAt) > new Date(remoteActive.updatedAt)) {
            remoteActive = data;
          }
        }
      });

      if (remoteActive) {
        localStorage.setItem(LOCAL_ACTIVE_SESSION_KEY, JSON.stringify(remoteActive));
        return remoteActive;
      }
    } catch (err) {
      console.warn("Failed to query remote active focus session, using local.", err);
    }
  }

  return null;
}

/**
 * Removes the active session pointer from localStorage.
 */
export function clearActiveFocusSession(): void {
  localStorage.removeItem(LOCAL_ACTIVE_SESSION_KEY);
}

/**
 * Transitions a session's lifecycle state safely according to state machine rules.
 */
export async function transitionSessionStatus(
  user: User | null,
  session: FocusSession,
  targetStatus: FocusSessionStatus
): Promise<FocusSession> {
  const from = session.status;

  // Idempotency: no-op if already in target status
  if (from === targetStatus) {
    return session;
  }

  if (!isValidStateTransition(from, targetStatus)) {
    throw new Error(`Invalid session state transition from ${from} to ${targetStatus}.`);
  }

  const nowEpoch = Date.now();
  const nowIso = new Date(nowEpoch).toISOString();
  let updatedAccumulated = session.accumulatedFocusSeconds;
  let nextStartedAt = session.startedAt;
  let nextPausedAt = session.pausedAt;
  let nextCompletedAt = session.completedAt;
  let nextLastResumedAt: number | null = session.lastResumedAt || null;

  if (targetStatus === "RUNNING") {
    if (!nextStartedAt) {
      nextStartedAt = nowIso;
    }
    nextPausedAt = null;
    nextLastResumedAt = nowEpoch;
  } else if (targetStatus === "PAUSED") {
    if (session.lastResumedAt) {
      const additionalSeconds = Math.max(0, Math.floor((nowEpoch - session.lastResumedAt) / 1000));
      updatedAccumulated += additionalSeconds;
    }
    nextLastResumedAt = null;
    nextPausedAt = nowIso;
  } else if (targetStatus === "COMPLETED") {
    if (session.lastResumedAt) {
      const additionalSeconds = Math.max(0, Math.floor((nowEpoch - session.lastResumedAt) / 1000));
      updatedAccumulated += additionalSeconds;
    }
    nextLastResumedAt = null;
    nextCompletedAt = nowIso;
  } else if (targetStatus === "ABANDONED") {
    nextLastResumedAt = null;
    // Abandoned session is not marked as completed
  }

  const updated: FocusSession = {
    ...session,
    status: targetStatus,
    startedAt: nextStartedAt,
    pausedAt: nextPausedAt,
    completedAt: nextCompletedAt,
    accumulatedFocusSeconds: updatedAccumulated,
    lastResumedAt: nextLastResumedAt,
  };

  await saveFocusSession(user, updated);
  return updated;
}

/**
 * Records a completed micro-action with idempotency guard.
 * Prevents duplicate completion records and duplicate Focus Coin rewards.
 */
export async function recordCompletedAction(
  user: User | null,
  session: FocusSession,
  durationSeconds: number,
  feedback?: { difficulty?: "Easy" | "Manageable" | "Difficult" | "skipped"; blocker?: string | null }
): Promise<{ session: FocusSession; coinsAwarded: number; alreadyAwarded: boolean }> {
  // Unique identification for current action instance
  const currentAction = session.currentAction;
  const actionTitle = currentAction.action_title.trim();

  // Check if an identical action was already recorded in actionHistory
  const existingRecord = session.actionHistory.find(
    (r) => r.action.action_title.trim().toLowerCase() === actionTitle.toLowerCase() &&
           (Date.now() - new Date(r.completedAt).getTime()) < 60000 // completed in last 60 seconds
  );

  if (existingRecord) {
    return { session, coinsAwarded: 0, alreadyAwarded: true };
  }

  const coinsAwarded = 15;
  const newRecord: FocusActionRecord = {
    id: `act-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    action: currentAction,
    completedAt: new Date().toISOString(),
    durationSeconds,
    difficultyFeedback: feedback?.difficulty,
    blockerFeedback: feedback?.blocker || null,
    coinsAwarded,
  };

  const updatedHistory = [...session.actionHistory, newRecord];
  const updatedSession: FocusSession = {
    ...session,
    actionHistory: updatedHistory,
    difficultyFeedback: feedback?.difficulty || null,
    blockerFeedback: feedback?.blocker || null,
  };

  await saveFocusSession(user, updatedSession);
  return { session: updatedSession, coinsAwarded, alreadyAwarded: false };
}

/**
 * Updates the session with the next adaptive action and resets timer state to READY.
 */
export async function setNextActionInSession(
  user: User | null,
  session: FocusSession,
  nextAction: FocusAction
): Promise<FocusSession> {
  const updated: FocusSession = {
    ...session,
    status: "READY",
    currentAction: nextAction,
    lastResumedAt: null,
    pausedAt: null,
  };

  await saveFocusSession(user, updated);
  return updated;
}

/**
 * Helper to retrieve local active session from localStorage.
 */
function getLocalActiveSession(): FocusSession | null {
  const raw = localStorage.getItem(LOCAL_ACTIVE_SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as FocusSession;
    if (parsed.status === "READY" || parsed.status === "RUNNING" || parsed.status === "PAUSED") {
      return parsed;
    }
    return null;
  } catch (e) {
    return null;
  }
}

/**
 * Lists past focus sessions from local history and Firestore.
 */
export async function listFocusSessions(user: User | null): Promise<FocusSession[]> {
  const raw = localStorage.getItem(LOCAL_SESSION_HISTORY_KEY);
  let localList: FocusSession[] = [];
  if (raw) {
    try {
      localList = JSON.parse(raw);
    } catch (e) {
      localList = [];
    }
  }

  if (isCloudSyncable(user)) {
    try {
      const q = query(
        collection(db, "focus_sessions"),
        where("userId", "==", user!.uid),
        limit(50)
      );
      const snapshot = await getDocs(q);
      const remoteList: FocusSession[] = [];
      snapshot.forEach((d) => remoteList.push(d.data() as FocusSession));

      const map = new Map<string, FocusSession>();
      remoteList.forEach((s) => map.set(s.id, s));
      localList.forEach((s) => {
        if (!map.has(s.id)) map.set(s.id, s);
      });

      const merged = Array.from(map.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      localStorage.setItem(LOCAL_SESSION_HISTORY_KEY, JSON.stringify(merged));
      return merged;
    } catch (err) {
      console.warn("[FocusSessionService] Cloud history sync fallback to local:", err);
    }
  }

  return localList;
}

/**
 * Helper to update local history in localStorage.
 */
function upsertLocalHistory(session: FocusSession): void {
  const raw = localStorage.getItem(LOCAL_SESSION_HISTORY_KEY);
  let list: FocusSession[] = [];
  if (raw) {
    try {
      list = JSON.parse(raw);
    } catch (e) {
      list = [];
    }
  }

  const idx = list.findIndex((s) => s.id === session.id);
  if (idx >= 0) {
    list[idx] = session;
  } else {
    list.unshift(session);
  }

  // Cap local history to 50 sessions
  if (list.length > 50) {
    list = list.slice(0, 50);
  }

  localStorage.setItem(LOCAL_SESSION_HISTORY_KEY, JSON.stringify(list));
}
