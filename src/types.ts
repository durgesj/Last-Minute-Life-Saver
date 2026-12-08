/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface MicroAction {
  title: string;
  duration: string;
  instructions: string;
}

export interface BehaviorAnalysis {
  psychologicalBarrier: string;
  explanation: string;
  microAction: MicroAction;
  todayLossWarning: string;
  microReward: string;
  identityAffirmation: string;
  recommendedIntervention: string;
  // Stage 2 properties
  goalCategory?: string;
  primaryBarrier?: string;
  secondaryBarrier?: string;
  confidence?: number;
  readinessScore?: number;
  readinessRationale?: string;
  strengths?: string[];
  areasForImprovement?: string[];
  reason?: string;
  isAIGenerated?: boolean;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  deadline?: string;
  status: "pending" | "analyzed" | "completed";
  source: "manual" | "google_tasks" | "workspace_page";
  sourcePageId?: string;
  sourceWorkspaceId?: string;
  goalId?: string;
  priority?: "low" | "medium" | "high";
  tinyFirstAction?: string;
  estimatedMinutes?: number;
  googleTaskId?: string;
  googleTaskListId?: string;
  analysis?: BehaviorAnalysis;
  completedAt?: string;
}

export interface UserStats {
  focusCoins: number;
  streak: number;
  tasksCompletedCount: number;
  lastCompletedDate: string | null;
}

export interface CoachMessage {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp: string;
}

// ==========================================
// Smart Focus Mode Types
// ==========================================

export interface FocusAction {
  id?: string;
  action_title: string;
  action_description: string;
  estimated_minutes: number;
  definition_of_done: string;
  reason?: string;
  isManual?: boolean;
}

export type FocusSessionStatus = "READY" | "RUNNING" | "PAUSED" | "COMPLETED" | "ABANDONED";

export interface FocusActionRecord {
  id: string;
  action: FocusAction;
  completedAt: string;
  durationSeconds: number;
  difficultyFeedback?: "Easy" | "Manageable" | "Difficult" | "skipped";
  blockerFeedback?: string | null;
  coinsAwarded: number;
}

export interface FocusSession {
  id: string;
  userId: string;
  taskId: string;
  taskTitle: string;
  taskDescription?: string;
  taskCategory?: string;
  taskDeadline?: string;
  status: FocusSessionStatus;
  currentAction: FocusAction;
  startedAt: string | null;
  pausedAt: string | null;
  completedAt: string | null;
  accumulatedFocusSeconds: number;
  lastResumedAt?: number | null; // Unix epoch ms
  difficultyFeedback?: string | null;
  blockerFeedback?: string | null;
  actionHistory: FocusActionRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface StuckInterventionResponse {
  intervention_type: "simplify" | "guide" | "breakdown" | "unblock";
  guidance: string;
  suggested_action: FocusAction;
}

// ==========================================
// Focus Workspace Types
// ==========================================

export interface Workspace {
  id: string;
  ownerId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export type BlockType =
  | "paragraph"
  | "heading_1"
  | "heading_2"
  | "heading_3"
  | "bullet_list"
  | "numbered_list"
  | "checklist"
  | "quote"
  | "callout"
  | "divider"
  | "code";

export interface EditorBlock {
  id: string;
  type: BlockType;
  content: string;
  checked?: boolean; // For checklists
  language?: string; // For code blocks
}

export interface WorkspacePage {
  id: string;
  workspaceId: string;
  ownerId: string;
  parentId: string | null;
  title: string;
  icon?: string;
  coverUrl?: string;
  isFavorite?: boolean;
  fullWidth?: boolean;
  isDeleted?: boolean;
  deletedAt?: string | null;
  sortOrder: number;
  blocks: EditorBlock[];
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
}

export interface WorkspaceTaskSuggestion {
  temporaryId: string;
  title: string;
  description: string;
  estimatedMinutes: number;
  tinyFirstAction: string;
  priority?: "low" | "medium" | "high";
  approved?: boolean;
}

export interface PageSummaryResult {
  summary: string;
  keyPoints: string[];
  suggestedActions: string[];
}

export interface GoalBreakdownResult {
  projectName?: string;
  suggestions: WorkspaceTaskSuggestion[];
  strategicAdvice?: string;
}

