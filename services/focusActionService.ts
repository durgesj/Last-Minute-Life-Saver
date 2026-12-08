/**
 * services/focusActionService.ts
 *
 * Centralized Smart Focus Mode Action Service for Fogg AI.
 * Implements the core product workflow:
 * Select Task -> Generate First Action -> Start Focus -> Execute -> Record Outcome -> Adapt Next Action.
 *
 * Grounded in BJ Fogg's Behavior Model (B = MAP: Behavior = Motivation * Ability * Prompt).
 */

import { generateStructuredContent, sanitizeUserInput, wrapUserContext, GeminiServiceError } from "./geminiService";
import { isGeminiConfigured } from "./geminiClient";

export interface FocusAction {
  action_title: string;
  action_description: string;
  estimated_minutes: number;
  definition_of_done: string;
  reason: string;
  isAIGenerated?: boolean;
}

export interface FocusFirstActionInput {
  taskTitle: string;
  taskDescription?: string;
  taskCategory?: string;
  taskDeadline?: string;
  existingProgress?: string;
  previouslyCompletedSteps?: string[];
}

export interface FocusNextActionInput {
  taskTitle: string;
  taskDescription?: string;
  taskCategory?: string;
  taskDeadline?: string;
  previousAction: {
    action_title: string;
    action_description?: string;
  };
  actualDurationSeconds?: number;
  difficultyFeedback?: string;
  blockerFeedback?: string;
  completedActionsHistory?: Array<{
    action?: { action_title?: string };
    title?: string;
    difficultyFeedback?: string;
  }>;
  previousIntervention?: string;
}

export interface StuckInterventionInput {
  taskTitle: string;
  taskDescription?: string;
  currentAction: {
    action_title: string;
    action_description?: string;
    estimated_minutes?: number;
  };
  stuckReason?: string;
}

export interface StuckInterventionResult {
  intervention_type: "simplify" | "guide" | "breakdown" | "unblock";
  guidance: string;
  suggested_action: FocusAction;
  isAIGenerated?: boolean;
}

const FIRST_ACTION_SCHEMA = {
  type: "OBJECT",
  properties: {
    action_title: {
      type: "STRING",
      description: "A concrete, executable starting action title (5-12 words)"
    },
    action_description: {
      type: "STRING",
      description: "Clear instructions on how to perform this specific step right now."
    },
    estimated_minutes: {
      type: "INTEGER",
      description: "Estimated duration in minutes (prefer 5 to 10 minutes)"
    },
    definition_of_done: {
      type: "STRING",
      description: "Clear, verifiable criteria for when this action is complete."
    },
    reason: {
      type: "STRING",
      description: "Brief behavioral rationale for why this is the optimal friction-free starting point."
    }
  },
  required: ["action_title", "action_description", "estimated_minutes", "definition_of_done", "reason"]
};

const NEXT_ACTION_SCHEMA = {
  type: "OBJECT",
  properties: {
    action_title: {
      type: "STRING",
      description: "Concise, specific next action title (5-12 words)"
    },
    action_description: {
      type: "STRING",
      description: "Clear instructions for the next action."
    },
    estimated_minutes: {
      type: "INTEGER",
      description: "Estimated duration in minutes (5 to 15 minutes based on difficulty feedback)"
    },
    definition_of_done: {
      type: "STRING",
      description: "Clear, verifiable completion criteria."
    },
    reason: {
      type: "STRING",
      description: "Adaptive explanation connecting this step to previous progress."
    }
  },
  required: ["action_title", "action_description", "estimated_minutes", "definition_of_done", "reason"]
};

const STUCK_INTERVENTION_SCHEMA = {
  type: "OBJECT",
  properties: {
    intervention_type: {
      type: "STRING",
      description: "One of: simplify, guide, breakdown, unblock"
    },
    guidance: {
      type: "STRING",
      description: "Empathetic, reassuring behavioral advice in 1-2 sentences"
    },
    suggested_action: {
      type: "OBJECT",
      properties: {
        action_title: { type: "STRING", description: "Super small micro-action title (under 10 words)" },
        action_description: { type: "STRING", description: "Ultra-simple instructions to unblock them right now." },
        estimated_minutes: { type: "INTEGER", description: "2 to 5 minutes max" },
        definition_of_done: { type: "STRING", description: "Simple verifiable finish line" },
        reason: { type: "STRING", description: "Why this unblocks resistance" }
      },
      required: ["action_title", "action_description", "estimated_minutes", "definition_of_done", "reason"]
    }
  },
  required: ["intervention_type", "guidance", "suggested_action"]
};

/**
 * Fallback generator for first focus action grounded in BJ Fogg B=MAP principles.
 */
export function getFallbackFirstAction(input: FocusFirstActionInput): FocusAction {
  const cleanTitle = sanitizeUserInput(input.taskTitle || "Task", 150);
  const category = (input.taskCategory || "General").toLowerCase();
  const lowerTitle = cleanTitle.toLowerCase();

  // 1. Study / Reading / Learning
  if (
    category.includes("study") ||
    lowerTitle.includes("study") ||
    lowerTitle.includes("read") ||
    lowerTitle.includes("chapter") ||
    lowerTitle.includes("exam") ||
    lowerTitle.includes("learn")
  ) {
    return {
      action_title: `Open notes and read first heading for "${cleanTitle.slice(0, 35)}"`,
      action_description: "Open your primary textbook, notes, or slide deck. Skim the introductory section to establish mental orientation.",
      estimated_minutes: 5,
      definition_of_done: "Material open and first section skimmed.",
      reason: "BJ Fogg starting cue: physical orientation reduces mental activation barrier to zero.",
      isAIGenerated: false,
    };
  }

  // 2. Writing / Documentation / Presentation
  if (
    category.includes("write") ||
    lowerTitle.includes("write") ||
    lowerTitle.includes("draft") ||
    lowerTitle.includes("doc") ||
    lowerTitle.includes("essay") ||
    lowerTitle.includes("presentation") ||
    lowerTitle.includes("slide")
  ) {
    return {
      action_title: `Open document and jot down 3 bullet points for "${cleanTitle.slice(0, 35)}"`,
      action_description: "Open a blank document or presentation. Type the title and jot down 3 preliminary bullet points without filtering yourself.",
      estimated_minutes: 5,
      definition_of_done: "3 bullet points recorded on page or screen.",
      reason: "Eliminates blank page paralysis by converting contemplation into low-effort physical typing.",
      isAIGenerated: false,
    };
  }

  // 3. Coding / Engineering / Technical
  if (
    category.includes("code") ||
    category.includes("dev") ||
    lowerTitle.includes("code") ||
    lowerTitle.includes("bug") ||
    lowerTitle.includes("feature") ||
    lowerTitle.includes("build") ||
    lowerTitle.includes("api") ||
    lowerTitle.includes("deploy")
  ) {
    return {
      action_title: `Open codebase and inspect primary file for "${cleanTitle.slice(0, 35)}"`,
      action_description: "Launch your editor or terminal. Locate the target component, file, or test and read the top 20 lines.",
      estimated_minutes: 5,
      definition_of_done: "Codebase open and starting file inspected.",
      reason: "Reduces context-switching friction by establishing the digital environment first.",
      isAIGenerated: false,
    };
  }

  // 4. Fitness / Health
  if (
    category.includes("fitness") ||
    category.includes("health") ||
    lowerTitle.includes("workout") ||
    lowerTitle.includes("run") ||
    lowerTitle.includes("exercise") ||
    lowerTitle.includes("gym")
  ) {
    return {
      action_title: "Put on workout gear and do 2 minutes of light stretching",
      action_description: "Change into comfortable activewear, take 3 deep breaths, and do light movement to signal your body it's time to start.",
      estimated_minutes: 3,
      definition_of_done: "Workout attire on and light stretching done.",
      reason: "Fogg Tiny Habit rule: shrinking the physical cue triggers natural behavioural follow-through.",
      isAIGenerated: false,
    };
  }

  // 5. Default / Work / General
  return {
    action_title: `Set up workspace and outline first step for "${cleanTitle.slice(0, 35)}"`,
    action_description: "Open the primary tool or window you need. Jot down one clear outcome you want to achieve in this initial focus block.",
    estimated_minutes: 5,
    definition_of_done: "Workspace ready and first micro-outcome written.",
    reason: "Lowers cognitive activation hurdle by narrowing focus to an immediate 5-minute milestone.",
    isAIGenerated: false,
  };
}

/**
 * Fallback generator for adaptive next action based on feedback.
 */
export function getFallbackNextAction(input: FocusNextActionInput): FocusAction {
  const cleanTitle = sanitizeUserInput(input.taskTitle || "Task", 150);
  const feeling = input.difficultyFeedback || "Neutral";
  const prevTitle = input.previousAction?.action_title || "previous step";

  if (feeling === "Difficult" || feeling === "Very Difficult") {
    return {
      action_title: `Take a breath and do a 3-minute review of ${prevTitle.slice(0, 30)}`,
      action_description: "Since the previous step felt challenging, we are lowering the friction. Do not rush to produce new work; simply glance over what you just did and make one tiny polish.",
      estimated_minutes: 3,
      definition_of_done: "One small improvement made or brief review completed.",
      reason: "Adaptive friction reduction: restores momentum after cognitive resistance.",
      isAIGenerated: false,
    };
  }

  if (feeling === "Easy") {
    return {
      action_title: `Deep dive: complete the main section for "${cleanTitle.slice(0, 35)}"`,
      action_description: "Your momentum is high! Capitalize on this flow state by drafting the core content or tackling the primary milestone directly.",
      estimated_minutes: 10,
      definition_of_done: "Core section drafted or main milestone completed.",
      reason: "Momentum escalation: increases challenge when self-efficacy and focus are peak.",
      isAIGenerated: false,
    };
  }

  // Manageable / Neutral / Skipped
  return {
    action_title: `Continue next phase: expand upon ${prevTitle.slice(0, 30)}`,
    action_description: "Build directly on the step you just completed. Spend 7 minutes advancing the next logical detail or section.",
    estimated_minutes: 7,
    definition_of_done: "Next sequential milestone reached.",
    reason: "Steady progressive pacing maintaining focus without fatigue.",
    isAIGenerated: false,
  };
}

/**
 * Fallback generator for stuck intervention.
 */
export function getFallbackStuckIntervention(input: StuckInterventionInput): StuckInterventionResult {
  const currentTitle = input.currentAction?.action_title || "current action";
  return {
    intervention_type: "simplify",
    guidance: "Feeling resistance is completely normal when cognitive load spikes. Let's shrink this step down to an effortless 2-minute micro-action to break the paralysis.",
    suggested_action: {
      action_title: `2-Minute Shrink: Read or edit just the first line of "${currentTitle.slice(0, 25)}"`,
      action_description: "Ignore the rest of the task for now. Focus entirely on looking at the very first sentence or item for 120 seconds.",
      estimated_minutes: 2,
      definition_of_done: "First line viewed or one single edit made.",
      reason: "BJ Fogg Ability Rule: reducing task complexity below current motivation restores immediate action.",
      isAIGenerated: false,
    },
    isAIGenerated: false,
  };
}

/**
 * Generates the first action for Smart Focus Mode using Gemini with instant behavioral fallback.
 * Returns a high-ability, low-friction starting action.
 */
export async function generateSmartFocusFirstAction(input: FocusFirstActionInput): Promise<FocusAction> {
  const cleanTitle = sanitizeUserInput(input.taskTitle, 200);
  if (!cleanTitle) {
    throw new Error("Task title is required.");
  }

  if (!isGeminiConfigured()) {
    console.log("[FocusActionService] Gemini not configured, using instant behavioral fallback.");
    return getFallbackFirstAction(input);
  }

  const cleanDescription = sanitizeUserInput(input.taskDescription || "", 500);
  const cleanCategory = sanitizeUserInput(input.taskCategory || "General", 50);
  const cleanDeadline = sanitizeUserInput(input.taskDeadline || "None", 50);
  const cleanProgress = sanitizeUserInput(input.existingProgress || "None", 300);

  const completedList = Array.isArray(input.previouslyCompletedSteps)
    ? input.previouslyCompletedSteps.map((s, idx) => `${idx + 1}. ${sanitizeUserInput(String(s), 100)}`).join("\n")
    : "None";

  const systemInstruction = "You are Fogg AI's Smart Focus Action Generator. Return concise, structured JSON without conversational commentary.";

  const prompt = `You are Fogg AI's Smart Focus First-Action Generator, based on BJ Fogg's Behavior Model (B = MAP: Behavior = Motivation * Ability * Prompt).
Your objective is to help the user begin working on their task immediately with zero cognitive friction.

Generate ONE meaningful, concrete, actionable first step that takes approximately 5–10 minutes.

${wrapUserContext({
  taskTitle: cleanTitle,
  description: cleanDescription || "None",
  category: cleanCategory,
  deadline: cleanDeadline,
  existingProgress: cleanProgress,
  previouslyCompletedSteps: completedList
})}

CRITICAL REQUIREMENTS:
1. The first action must be specific and executable immediately.
2. Prefer actions that take approximately 5–10 minutes.
3. Never generate vague actions like "Work on your goal" or "Study Artificial Intelligence".
4. Include a clear, verifiable Definition of Done.
5. Do not make an entire large project the first action.`;

  try {
    const parsed = await generateStructuredContent<FocusAction>({
      prompt,
      systemInstruction,
      responseSchema: FIRST_ACTION_SCHEMA,
      temperature: 0.2
    });

    return {
      action_title: String(parsed.action_title).slice(0, 150),
      action_description: String(parsed.action_description).slice(0, 500),
      estimated_minutes: Math.max(1, Math.min(30, Math.round(Number(parsed.estimated_minutes) || 10))),
      definition_of_done: String(parsed.definition_of_done || "Action completed as instructed.").slice(0, 300),
      reason: String(parsed.reason || "High ability starting point.").slice(0, 300),
      isAIGenerated: true
    };
  } catch (err: any) {
    console.warn("[FocusActionService] Gemini First Action failed, falling back to behavioral action:", err?.message || err);
    return getFallbackFirstAction(input);
  }
}

/**
 * Generates the adaptive next action after an action is completed in Smart Focus Mode.
 */
export async function generateSmartFocusNextAction(input: FocusNextActionInput): Promise<FocusAction> {
  const cleanTitle = sanitizeUserInput(input.taskTitle, 200);
  if (!cleanTitle || !input.previousAction) {
    throw new Error("Task title and previous action are required.");
  }

  if (!isGeminiConfigured()) {
    console.log("[FocusActionService] Gemini not configured, using adaptive behavioral fallback.");
    return getFallbackNextAction(input);
  }

  const cleanDescription = sanitizeUserInput(input.taskDescription || "", 500);
  const cleanCategory = sanitizeUserInput(input.taskCategory || "General", 50);
  const cleanDifficulty = sanitizeUserInput(input.difficultyFeedback || "Neutral", 30);
  const cleanBlocker = sanitizeUserInput(input.blockerFeedback || "", 200);

  const historyText = Array.isArray(input.completedActionsHistory) && input.completedActionsHistory.length > 0
    ? input.completedActionsHistory.map((rec, idx) => {
        const title = rec?.action?.action_title || rec?.title || "Completed step";
        const feeling = rec?.difficultyFeedback || "Done";
        return `${idx + 1}. "${sanitizeUserInput(title, 100)}" (User felt: ${feeling})`;
      }).join("\n")
    : "None yet (this was the first step).";

  const systemInstruction = "You are Fogg AI's Adaptive Next-Action Generator. Return concise, structured JSON without conversational commentary.";

  const prompt = `You are Fogg AI's Adaptive Next-Action Generator.
The user just completed a focus action towards their task and is ready for the next logical step.

${wrapUserContext({
  originalTask: cleanTitle,
  description: cleanDescription || "None",
  category: cleanCategory,
  previousCompletedAction: sanitizeUserInput(input.previousAction.action_title, 150),
  actionSessionDuration: input.actualDurationSeconds ? `${Math.round(Number(input.actualDurationSeconds) / 60)} minutes` : "Not recorded",
  userExperience: cleanDifficulty,
  reportedBlocker: cleanBlocker || "None",
  previousIntervention: input.previousIntervention ? sanitizeUserInput(input.previousIntervention, 200) : "None",
  previouslyCompletedActions: historyText
})}

CRITICAL BEHAVIORAL ADAPTATION RULES:
1. If the user reported "Difficult": automatically REDUCE the scope and friction of the next action. Make it a smaller, manageable 3-5 minute step or prep task.
2. If the user reported "Easy": build on their high momentum and confidence. You can suggest a focused 8-12 minute action to make deep progress.
3. If the user reported "Manageable" or skipped: maintain a steady, comfortable pace (5-10 minutes).
4. Never repeat a completed action without a clear reason.
5. Do not generate an infinite checklist. Generate ONE concrete next action that builds directly on the previous step.`;

  try {
    const parsed = await generateStructuredContent<FocusAction>({
      prompt,
      systemInstruction,
      responseSchema: NEXT_ACTION_SCHEMA,
      temperature: 0.25
    });

    return {
      action_title: String(parsed.action_title).slice(0, 150),
      action_description: String(parsed.action_description).slice(0, 500),
      estimated_minutes: Math.max(1, Math.min(30, Math.round(Number(parsed.estimated_minutes) || 10))),
      definition_of_done: String(parsed.definition_of_done || "Action completed as instructed.").slice(0, 300),
      reason: String(parsed.reason || "Logical next step.").slice(0, 300),
      isAIGenerated: true
    };
  } catch (err: any) {
    console.warn("[FocusActionService] Gemini Next Action failed, falling back to adaptive behavioral action:", err?.message || err);
    return getFallbackNextAction(input);
  }
}

/**
 * Generates an empathetic behavioral unblocking intervention when a user is stuck.
 */
export async function generateSmartFocusStuckIntervention(input: StuckInterventionInput): Promise<StuckInterventionResult> {
  const cleanTitle = sanitizeUserInput(input.taskTitle, 200);
  if (!cleanTitle || !input.currentAction) {
    throw new Error("Task title and current action are required.");
  }

  if (!isGeminiConfigured()) {
    console.log("[FocusActionService] Gemini not configured, using behavioral stuck intervention.");
    return getFallbackStuckIntervention(input);
  }

  const cleanDescription = sanitizeUserInput(input.taskDescription || "", 500);
  const cleanReason = sanitizeUserInput(input.stuckReason || "Action feels daunting or unclear", 200);

  const systemInstruction = "You are Fogg AI's Unblocking Coach. Return concise, structured JSON without conversational filler.";

  const prompt = `You are Fogg AI's Behavioral De-escalation & Unblocking Engine (BJ Fogg B=MAP).
The user is currently stuck on an action during Smart Focus Mode.

${wrapUserContext({
  task: cleanTitle,
  description: cleanDescription || "None",
  currentAction: sanitizeUserInput(input.currentAction.action_title, 150),
  currentActionMinutes: input.currentAction.estimated_minutes || 10,
  currentActionInstructions: sanitizeUserInput(input.currentAction.action_description || "", 300),
  userStuckReason: cleanReason
})}

Provide a quick, empathetic behavioral intervention:
1. Short guidance (1-2 sentences) reassuring the user and breaking the freeze state.
2. A simplified replacement action that lowers friction to absolute zero (takes only 2–5 minutes) to restore momentum.`;

  try {
    const parsed = await generateStructuredContent<StuckInterventionResult>({
      prompt,
      systemInstruction,
      responseSchema: STUCK_INTERVENTION_SCHEMA,
      temperature: 0.2
    });

    return {
      intervention_type: parsed.intervention_type || "simplify",
      guidance: String(parsed.guidance).slice(0, 300),
      suggested_action: {
        action_title: String(parsed.suggested_action.action_title).slice(0, 150),
        action_description: String(parsed.suggested_action.action_description).slice(0, 500),
        estimated_minutes: Math.max(1, Math.min(10, Math.round(Number(parsed.suggested_action.estimated_minutes) || 3))),
        definition_of_done: String(parsed.suggested_action.definition_of_done || "Micro-step complete.").slice(0, 300),
        reason: String(parsed.suggested_action.reason || "Low friction starter.").slice(0, 300),
        isAIGenerated: true
      },
      isAIGenerated: true
    };
  } catch (err: any) {
    console.warn("[FocusActionService] Gemini Stuck Intervention failed, using behavioral fallback:", err?.message || err);
    return getFallbackStuckIntervention(input);
  }
}
