/**
 * services/behaviorAnalysisService.ts
 *
 * Centralized Behavioral Analysis Service for Fogg AI.
 * Grounded in BJ Fogg's Behavior Model (B = MAP), Loss Aversion, and Temporal Discounting.
 *
 * Produces structured psychological diagnoses, grounded readiness evaluations,
 * strengths & areas for improvement, and friction-free micro-actions.
 */

import { generateStructuredContent, sanitizeUserInput, wrapUserContext } from "./geminiService";
import { isGeminiConfigured } from "./geminiClient";

export interface QuestionnaireAnswer {
  questionId?: string;
  questionText: string;
  answer: string | number;
}

export interface TaskAnalysisInput {
  title: string;
  description?: string;
  deadline?: string;
  goalCategory?: string;
  answers?: QuestionnaireAnswer[];
}

export interface MicroAction {
  title: string;
  duration: string;
  instructions: string;
}

export interface BehaviorAnalysisResult {
  goalCategory: string;
  primaryBarrier: string;
  secondaryBarrier: string;
  confidence: number;
  readinessScore: number;
  readinessRationale: string;
  strengths: string[];
  areasForImprovement: string[];
  reason: string;
  psychologicalBarrier: string;
  explanation: string;
  microAction: MicroAction;
  todayLossWarning: string;
  microReward: string;
  identityAffirmation: string;
  recommendedIntervention: string;
  isAIGenerated: boolean;
}

const BEHAVIOR_ANALYSIS_SCHEMA = {
  type: "OBJECT",
  properties: {
    goalCategory: {
      type: "STRING",
      description: "One of: Study, Work, Fitness, Business, Personal"
    },
    primaryBarrier: {
      type: "STRING",
      description: "Primary psychological barrier, e.g. 'Task Aversion', 'Perfectionism', 'Planning Fallacy', 'Distal Rewards', 'Cognitive Fatigue'"
    },
    secondaryBarrier: {
      type: "STRING",
      description: "Secondary psychological barrier"
    },
    confidence: {
      type: "INTEGER",
      description: "Estimated follow-through confidence score from 0 to 100 directly grounded in user answers"
    },
    readinessScore: {
      type: "INTEGER",
      description: "Readiness score from 0 to 100 evaluated logically from user responses"
    },
    readinessRationale: {
      type: "STRING",
      description: "A clear, grounded explanation of why this readiness score was assigned based on the user's specific answers"
    },
    strengths: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "2-3 genuine behavioral strengths or leverage points identified from their responses"
    },
    areasForImprovement: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "2-3 specific behavioral friction points or areas to improve execution ability"
    },
    reason: {
      type: "STRING",
      description: "A concise summary (max 2 sentences) of their psychological diagnosis from their answers."
    },
    psychologicalBarrier: {
      type: "STRING",
      description: "The primary psychological barrier identified (e.g. Perfectionism, Task Aversion, Distal Rewards, Cognitive Overload, Amotivation)."
    },
    explanation: {
      type: "STRING",
      description: "A warm, empathetic, concise explanation of why their brain is delaying this task."
    },
    microAction: {
      type: "OBJECT",
      properties: {
        title: {
          type: "STRING",
          description: "Exactly ONE micro-action that takes less than 2 minutes and has absolute zero friction."
        },
        duration: {
          type: "STRING",
          description: "Estimated time, e.g., '60 seconds', '2 minutes'."
        },
        instructions: {
          type: "STRING",
          description: "Reassuring, step-by-step guidance on how to do this tiny step."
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
      description: "A tiny gamified reward description to trigger a dopamine loop (e.g. '+10 Focus Coins and guilt-free relaxation')."
    },
    identityAffirmation: {
      type: "STRING",
      description: "A supportive coaching affirmation labeling them with an identity-based action-taker prefix."
    },
    recommendedIntervention: {
      type: "STRING",
      description: "The specific intervention type, e.g. 'Fogg B=MAP: Boost Ability by minimizing friction'"
    }
  },
  required: [
    "goalCategory",
    "primaryBarrier",
    "secondaryBarrier",
    "confidence",
    "readinessScore",
    "readinessRationale",
    "strengths",
    "areasForImprovement",
    "reason",
    "psychologicalBarrier",
    "explanation",
    "microAction",
    "todayLossWarning",
    "microReward",
    "identityAffirmation",
    "recommendedIntervention"
  ]
};

/**
 * Deterministically computes a grounded baseline readiness score from user answers
 * when running fallback, avoiding pseudo-scientific random string length formulas.
 */
function computeGroundedReadiness(answers: QuestionnaireAnswer[] = []): { score: number; rationale: string; confidence: number } {
  let sliderTotal = 0;
  let sliderCount = 0;
  let hasLowEnergy = false;
  let hasHighOverwhelm = false;

  for (const ans of answers) {
    const rawVal = Number(ans.answer);
    if (!Number.isNaN(rawVal) && rawVal >= 1 && rawVal <= 10) {
      sliderTotal += rawVal;
      sliderCount++;
    }
    const txt = String(ans.answer).toLowerCase();
    if (txt.includes("tired") || txt.includes("exhausted") || txt.includes("drained") || txt.includes("low")) {
      hasLowEnergy = true;
    }
    if (txt.includes("overwhelm") || txt.includes("don't know where") || txt.includes("too big") || txt.includes("mess")) {
      hasHighOverwhelm = true;
    }
  }

  let baseline = sliderCount > 0 ? Math.round((sliderTotal / (sliderCount * 10)) * 100) : 55;
  if (hasLowEnergy) baseline = Math.max(20, baseline - 15);
  if (hasHighOverwhelm) baseline = Math.max(20, baseline - 15);

  const confidence = Math.max(20, Math.min(95, baseline + 5));
  const score = Math.max(15, Math.min(95, baseline));

  const rationale = `Evaluated directly from your questionnaire responses: average self-assessed readiness was ${score}/100 with ${sliderCount} numerical check-ins${hasLowEnergy ? ', adjusted for low energy' : ''}${hasHighOverwhelm ? ', adjusted for cognitive overwhelm' : ''}.`;

  return { score, rationale, confidence };
}

/**
 * Structured fallback analysis when Gemini is unavailable or rate-limited.
 * Sets `isAIGenerated: false`.
 */
export function getFallbackBehaviorAnalysis(input: TaskAnalysisInput): BehaviorAnalysisResult {
  const cleanTitle = sanitizeUserInput(input.title, 200);
  const cleanDesc = sanitizeUserInput(input.description || "", 500);
  const category = input.goalCategory || "Work";
  const answers = input.answers || [];

  const { score, rationale, confidence } = computeGroundedReadiness(answers);

  let primaryBarrier = "Task Aversion";
  let secondaryBarrier = "Planning Fallacy";
  let microAction: MicroAction = {
    title: "Open the workspace and write 1 single bullet point",
    duration: "60 seconds",
    instructions: "Simply open your main document, tab, or notebook. Write a single bullet point regarding your immediate next thought. You are free to stop right after."
  };
  let explanation = `Your brain perceives "${cleanTitle}" as a large energy expenditure. The initial friction barrier is creating hesitation.`;
  let strengths = [
    "Clear recognition of the goal and willingness to assess execution friction",
    "Self-awareness of initial resistance before starting"
  ];
  let areasForImprovement = [
    "Deconstructing initial task into sub-2-minute micro-steps",
    "Separating planning time from immediate execution time"
  ];

  if (category === "Study") {
    primaryBarrier = "Cognitive Fatigue";
    secondaryBarrier = "Perfectionism";
    microAction = {
      title: "Read exactly one paragraph or single slide",
      duration: "60 seconds",
      instructions: "Open your study materials or lecture notes. Find the first paragraph or slide. Read it once, then pause. No commitment to finish the whole chapter."
    };
    explanation = `The sheer volume of material in "${cleanTitle}" is triggering cognitive overload. Shrinking the entry threshold bypasses this fatigue.`;
    strengths = [
      "Commitment to academic progress and understanding key concepts",
      "Willingness to seek structured focus interventions"
    ];
    areasForImprovement = [
      "Managing study chunk sizes to prevent cognitive exhaustion",
      "Avoiding all-or-nothing study session expectations"
    ];
  } else if (category === "Fitness") {
    primaryBarrier = "Temporal Discounting";
    secondaryBarrier = "Physical Inertia";
    microAction = {
      title: "Put on workout shoes and stand up",
      duration: "45 seconds",
      instructions: "Put on your training shoes and take a standing posture. You do not have to begin the workout yet—just complete the physical transition cue."
    };
    explanation = "The immediate physical effort feels high while the health rewards are in the future. Lowering the initial movement friction makes starting effortless.";
    strengths = [
      "Desire to improve physical vitality and health",
      "Receptive to behavioral habit priming cues"
    ];
    areasForImprovement = [
      "Establishing frictionless environment setup prior to exercise",
      "Rewarding movement immediately instead of delaying gratification"
    ];
  }

  return {
    goalCategory: category,
    primaryBarrier,
    secondaryBarrier,
    confidence,
    readinessScore: score,
    readinessRationale: rationale,
    strengths,
    areasForImprovement,
    reason: `Grounded assessment based on ${answers.length} user inputs. Readiness is ${score}/100 with ${primaryBarrier} as key friction factor.`,
    psychologicalBarrier: primaryBarrier,
    explanation,
    microAction,
    todayLossWarning: `If you do not complete this 2-minute action today, you risk carrying the mental burden of "${cleanTitle}" into tomorrow and losing momentum.`,
    microReward: "+12 Focus Coins and instant cognitive momentum",
    identityAffirmation: "You are an intentional action-taker who masters progress through micro-habits.",
    recommendedIntervention: "Fogg Behavior Model (B=MAP): Boost Ability by minimizing starting friction (Offline Fallback)",
    isAIGenerated: false
  };
}

/**
 * Analyzes a task using the Gemini API.
 * Returns grounded psychological diagnostics, strengths, weaknesses, and a friction-free micro-action.
 */
export async function analyzeTaskBehavior(input: TaskAnalysisInput): Promise<BehaviorAnalysisResult> {
  const cleanTitle = sanitizeUserInput(input.title, 200);
  if (!cleanTitle) {
    throw new Error("Task title is required for behavioral analysis.");
  }

  if (!isGeminiConfigured()) {
    return getFallbackBehaviorAnalysis(input);
  }

  const cleanDescription = sanitizeUserInput(input.description || "", 500);
  const cleanDeadline = sanitizeUserInput(input.deadline || "", 100);
  const cleanCategory = sanitizeUserInput(input.goalCategory || "Work", 50);

  let answersSummary = "None provided.";
  if (Array.isArray(input.answers) && input.answers.length > 0) {
    answersSummary = input.answers
      .map((a, idx) => `${idx + 1}. Question: "${sanitizeUserInput(a.questionText, 200)}"\n   User Answer: "${sanitizeUserInput(String(a.answer), 200)}"`)
      .join("\n");
  }

  const systemInstruction = `You are Fogg AI's Behavioral Science & Procrastination Analysis Engine.
You apply BJ Fogg's Behavior Model (B = MAP: Behavior = Motivation * Ability * Prompt), Loss Aversion, and Hyperbolic Discounting.
Your objective:
1. Identify the user's root psychological barrier and follow-through readiness based strictly on their actual answers.
2. Determine genuine strengths and areas for improvement.
3. Formulate exactly ONE frictionless 2-minute micro-action that requires near-zero Ability to trigger immediate behavior.
4. Provide a grounded readiness score (0-100) and an objective readinessRationale explaining how the score was derived from the user's answers. Do NOT invent arbitrary formulas.
5. Return strictly valid JSON adhering to the schema.`;

  const userPrompt = `Analyze the execution friction for this task:

${wrapUserContext({
  taskTitle: cleanTitle,
  description: cleanDescription || "None provided",
  deadline: cleanDeadline || "None specified",
  goalCategory: cleanCategory,
  userQuestionnaireAnswers: answersSummary
})}

Evaluate this dynamically using behavioral science principles. Ensure the microAction takes under 2 minutes and has absolute zero cognitive friction.`;

  try {
    const rawResult = await generateStructuredContent<BehaviorAnalysisResult>({
      prompt: userPrompt,
      systemInstruction,
      responseSchema: BEHAVIOR_ANALYSIS_SCHEMA,
      temperature: 0.2
    });

    return {
      ...rawResult,
      confidence: Math.max(0, Math.min(100, Math.round(Number(rawResult.confidence) || 50))),
      readinessScore: Math.max(0, Math.min(100, Math.round(Number(rawResult.readinessScore) || 50))),
      strengths: Array.isArray(rawResult.strengths) ? rawResult.strengths.slice(0, 3) : ["Consistent focus on taking first step"],
      areasForImprovement: Array.isArray(rawResult.areasForImprovement) ? rawResult.areasForImprovement.slice(0, 3) : ["Lowering starting barrier"],
      isAIGenerated: true
    };
  } catch (err: any) {
    console.warn(`[BehaviorAnalysisService] Gemini analysis failed (${err.message}), using grounded fallback.`);
    return getFallbackBehaviorAnalysis(input);
  }
}
