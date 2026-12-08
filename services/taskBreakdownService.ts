/**
 * services/taskBreakdownService.ts
 *
 * Centralized Task Breakdown and Progressive Micro-Step Generation Service for Fogg AI.
 * Powers sequential task decomposition and continuous execution steps based on
 * BJ Fogg's Behavior Model (B = MAP).
 */

import { generateStructuredContent, sanitizeUserInput, wrapUserContext } from "./geminiService";
import { isGeminiConfigured } from "./geminiClient";

export interface TaskBreakdownInput {
  title: string;
  description?: string;
  deadline?: string;
  goalCategory?: string;
  estimatedTotalMinutes?: number;
}

export interface TaskStep {
  stepNumber: number;
  title: string;
  duration: string;
  instructions: string;
  definitionOfDone: string;
}

export interface TaskBreakdownResult {
  goalCategory: string;
  totalEstimatedMinutes: number;
  steps: TaskStep[];
  rationale: string;
  isAIGenerated: boolean;
}

export interface NextStepInput {
  originalGoal: string;
  description?: string;
  deadline?: string;
  goalCategory?: string;
  behavioralDiagnosis?: {
    primaryBarrier?: string;
    secondaryBarrier?: string;
    readinessScore?: number;
  };
  previousCompletedSteps?: string[];
  lastStepFeeling?: string;
  currentStepNumber?: number;
}

export interface NextStepResult {
  microAction: {
    title: string;
    duration: string;
    instructions: string;
  };
  todayLossWarning: string;
  microReward: string;
  identityAffirmation: string;
  isAIGenerated: boolean;
}

const TASK_BREAKDOWN_SCHEMA = {
  type: "OBJECT",
  properties: {
    goalCategory: { type: "STRING" },
    totalEstimatedMinutes: { type: "INTEGER" },
    steps: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          stepNumber: { type: "INTEGER" },
          title: { type: "STRING", description: "Concise step title under 12 words" },
          duration: { type: "STRING", description: "e.g., '5 minutes', '10 minutes'" },
          instructions: { type: "STRING", description: "Clear instructions" },
          definitionOfDone: { type: "STRING", description: "Verifiable completion criteria" }
        },
        required: ["stepNumber", "title", "duration", "instructions", "definitionOfDone"]
      }
    },
    rationale: { type: "STRING", description: "Why this progression minimizes friction" }
  },
  required: ["goalCategory", "totalEstimatedMinutes", "steps", "rationale"]
};

const NEXT_STEP_SCHEMA = {
  type: "OBJECT",
  properties: {
    microAction: {
      type: "OBJECT",
      properties: {
        title: {
          type: "STRING",
          description: "A hyper-focused, extremely concise next micro-action (under 15 words) that represents the immediate next step."
        },
        duration: {
          type: "STRING",
          description: "Estimated duration of this micro-action, e.g. '60 seconds', '2 minutes', '5 minutes'."
        },
        instructions: {
          type: "STRING",
          description: "Clear, encouraging, step-by-step guidance on how to do this tiny step."
        }
      },
      required: ["title", "duration", "instructions"]
    },
    todayLossWarning: {
      type: "STRING",
      description: "A sharp, personal, context-aware Today's Loss Warning based on Loss Aversion/Hyperbolic Discounting."
    },
    microReward: {
      type: "STRING",
      description: "A tiny gamified reward description to trigger a dopamine loop."
    },
    identityAffirmation: {
      type: "STRING",
      description: "A supportive coaching affirmation that labels them with an identity-based action-taker prefix."
    }
  },
  required: ["microAction"]
};

/**
 * Fallback generator for progressive next step in a continuous session
 */
export function getFallbackNextStep(input: NextStepInput): NextStepResult {
  const goalCategory = input.goalCategory || "Work";
  const lastStepFeeling = input.lastStepFeeling || "Neutral";
  const currentStepNumber = input.currentStepNumber || 2;

  const stepsByCategory: Record<string, string[]> = {
    Study: [
      "Open your textbook or lecture slides to the first page.",
      "Read the first subheading and summarize it in one sentence.",
      "Write down the three main keywords or formulas on a blank paper.",
      "Read the next two paragraphs of the most important chapter.",
      "Do one single practice question or write a definition.",
      "Review the notes you just wrote for exactly 2 minutes.",
      "Skim the chapter summary to consolidate your learning."
    ],
    Work: [
      "Open the project document or codebase and create the main workspace/file.",
      "Write down the title and three bullet points outlining the core objective.",
      "Draft the introductory paragraph or the first function header.",
      "Flesh out the next section of the report or write the first test case.",
      "Add two sentences of detail to each of your bullet points.",
      "Do a quick self-review and fix any immediate formatting errors.",
      "Draft a brief summary email or comment explaining your progress."
    ],
    Business: [
      "Create a document named 'Business_Plan_Notes.txt' or open your dashboard.",
      "Draft the core value proposition of your business idea in one sentence.",
      "List three potential customers or target audience groups.",
      "Research one direct competitor and list their main strength.",
      "Draft a 2-sentence outreach or elevator pitch draft.",
      "Define the pricing structure or your main revenue model in simple numbers.",
      "Identify the next major technical or physical hurdle to launch."
    ],
    Fitness: [
      "Put on your activewear and stand in your designated workout area.",
      "Do a gentle 2-minute warmup: stretch your arms and legs or do light pacing.",
      "Perform exactly 5 bodyweight squats or 5 jumping jacks.",
      "Do 5 pushups or a 20-second plank to engage your core.",
      "Walk/jog in place for 3 minutes or do another round of light stretching.",
      "Take 3 deep breaths and record your physical status in a notebook.",
      "Celebrate your movement by drinking a full glass of water."
    ],
    Personal: [
      "Walk to the target room or area and pick up exactly one misplaced item.",
      "Declutter or clean one tiny surface area (e.g. half of your desk).",
      "Put away five items that are currently out of place.",
      "Wipe down or dust the area you just cleared for 60 seconds.",
      "Take a trash bag and throw away or recycle any immediate waste in the room.",
      "Sort the remaining items into two simple piles: 'Keep' and 'Donate/Trash'.",
      "Organize the 'Keep' items back into their designated storage locations."
    ]
  };

  const steps = stepsByCategory[goalCategory] || stepsByCategory["Work"];
  const stepIndex = Math.max(0, (currentStepNumber - 1) % steps.length);
  let baseTitle = steps[stepIndex];

  let duration = "2 minutes";
  let instructions = "Take a deep breath. Focus ONLY on this micro-step. Do not think about the rest of the goal.";

  if (lastStepFeeling === "Difficult" || lastStepFeeling === "Very Difficult") {
    baseTitle = `Shrunk: ${baseTitle.replace(/\b(read|write|do|perform|clean|research|list|wipe)\b/gi, "Quickly glance at / prep for")}`;
    duration = "60 seconds";
    instructions = "Since the last step felt challenging, we've reduced the size of this step to zero friction. Execute this lightweight preparation action without pressure.";
  } else if (lastStepFeeling === "Easy") {
    baseTitle = `Expanded: ${baseTitle} + spend 2 more minutes refining it`;
    duration = "5 minutes";
    instructions = "Since the last step felt easy, your momentum is high! Let's maintain it with a progressive challenge. Take your time and go slightly deeper.";
  }

  return {
    microAction: {
      title: baseTitle,
      duration,
      instructions
    },
    todayLossWarning: `If you pause now, you risk breaking your momentum score of ${Math.min(99, 15 + currentStepNumber * 8)}% and re-inviting starting friction.`,
    microReward: `+${lastStepFeeling === "Easy" ? 20 : 15} Focus Coins & Momentum level up!`,
    identityAffirmation: `You are an action-taker who navigates ${lastStepFeeling.toLowerCase()} challenges with resilience.`,
    isAIGenerated: false
  };
}

/**
 * Fallback task breakdown when Gemini is not configured or fails
 */
export function getFallbackTaskBreakdown(cleanTitle: string, cleanCategory: string = "Work"): TaskBreakdownResult {
  return {
    goalCategory: cleanCategory,
    totalEstimatedMinutes: 25,
    steps: [
      {
        stepNumber: 1,
        title: `Set up workspace for ${cleanTitle.slice(0, 35)}`,
        duration: "3 minutes",
        instructions: "Open the file or clear desk surface. Get the starting cue ready.",
        definitionOfDone: "Workspace is active and ready to edit."
      },
      {
        stepNumber: 2,
        title: "Draft first 3 outline bullet points",
        duration: "7 minutes",
        instructions: "Jot down the essential points without editing yourself.",
        definitionOfDone: "3 bullets recorded on paper or screen."
      },
      {
        stepNumber: 3,
        title: "Complete the initial draft or primary section",
        duration: "10 minutes",
        instructions: "Focus on continuous execution without checking notifications.",
        definitionOfDone: "Core section written or completed."
      },
      {
        stepNumber: 4,
        title: "Perform brief self-review and clean up",
        duration: "5 minutes",
        instructions: "Quick polish and confirm outcome.",
        definitionOfDone: "Final check done and logged."
      }
    ],
    rationale: "Default linear progressive breakdown minimizing initial cognitive friction.",
    isAIGenerated: false
  };
}

/**
 * Decomposes a task into 3-5 progressive steps.
 */
export async function breakdownTask(input: TaskBreakdownInput): Promise<TaskBreakdownResult> {
  const cleanTitle = sanitizeUserInput(input.title, 200);
  if (!cleanTitle) {
    throw new Error("Task title is required for task breakdown.");
  }

  const cleanDescription = sanitizeUserInput(input.description || "", 500);
  const cleanCategory = sanitizeUserInput(input.goalCategory || "Work", 50);

  if (!isGeminiConfigured()) {
    return getFallbackTaskBreakdown(cleanTitle, cleanCategory);
  }

  const systemInstruction = `You are Fogg AI's Task Breakdown Engine.
Break down complex or daunting goals into 3 to 5 realistic, progressive micro-steps using the Fogg Behavior Model.
The first step must be ultra-low friction (under 5 minutes). Successive steps build momentum gradually.`;

  const prompt = `Decompose this task into 3-5 sequential actionable steps:
${wrapUserContext({
  taskTitle: cleanTitle,
  description: cleanDescription || "None",
  category: cleanCategory,
  deadline: input.deadline || "None specified"
})}`;

  try {
    const result = await generateStructuredContent<TaskBreakdownResult>({
      prompt,
      systemInstruction,
      responseSchema: TASK_BREAKDOWN_SCHEMA,
      temperature: 0.2
    });

    return {
      ...result,
      isAIGenerated: true
    };
  } catch (err: any) {
    console.warn(`[TaskBreakdownService] Gemini breakdown failed (${err.message}), using fallback.`);
    return getFallbackTaskBreakdown(cleanTitle, cleanCategory);
  }
}

/**
 * Generates the next sequential micro-action in an active session, adapting to user feedback.
 */
export async function generateNextContinuousStep(input: NextStepInput): Promise<NextStepResult> {
  const cleanGoal = sanitizeUserInput(input.originalGoal, 200);
  if (!cleanGoal) {
    throw new Error("Original goal title is required.");
  }

  if (!isGeminiConfigured()) {
    return getFallbackNextStep(input);
  }

  const cleanDescription = sanitizeUserInput(input.description || "", 500);
  const cleanCategory = sanitizeUserInput(input.goalCategory || "Work", 50);
  const cleanLastFeeling = sanitizeUserInput(input.lastStepFeeling || "Neutral", 50);
  const currentStepNum = Math.max(1, Math.round(Number(input.currentStepNumber) || 2));

  const completedText = Array.isArray(input.previousCompletedSteps) && input.previousCompletedSteps.length > 0
    ? input.previousCompletedSteps.map((step, idx) => `Step ${idx + 1}: ${sanitizeUserInput(String(step), 150)}`).join("\n")
    : "None yet (first step just completed).";

  const systemInstruction = `You are Fogg AI's Adaptive Next-Step Generator.
You generate personalized and progressive micro-steps based on past performance and user feedback.
CRITICAL BEHAVIORAL ADJUSTMENTS:
1. If the user reported the last step felt "Difficult" or "Very Difficult", you MUST automatically reduce the scope and size of this next micro-action (make it extremely low effort, e.g. a 30-to-60-second preparation task).
2. If the user reported the last step felt "Easy", you can gradually and safely increase the scope, challenge, or depth of this step (make it a 3-to-5-minute focused task to capitalize on high momentum).
3. If the user reported the last step felt "Manageable" or "Neutral", maintain a comfortable, steady, bite-sized pace (under 2 minutes).
Return strictly valid JSON.`;

  const prompt = `Generate the next sequential micro-action:

${wrapUserContext({
  originalGoal: cleanGoal,
  description: cleanDescription || "None",
  goalCategory: cleanCategory,
  currentStepNumber: currentStepNum,
  lastStepFeeling: cleanLastFeeling,
  completedStepsHistory: completedText,
  behavioralDiagnosis: input.behavioralDiagnosis || "None recorded"
})}`;

  try {
    const result = await generateStructuredContent<NextStepResult>({
      prompt,
      systemInstruction,
      responseSchema: NEXT_STEP_SCHEMA,
      temperature: 0.3
    });

    return {
      ...result,
      isAIGenerated: true
    };
  } catch (err: any) {
    console.warn(`[TaskBreakdownService] Gemini next step failed (${err.message}), using fallback.`);
    return getFallbackNextStep(input);
  }
}
