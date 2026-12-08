/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Type } from "@google/genai";
import {
  generateStructuredContent,
  sanitizeUserInput,
  wrapUserContext,
  GeminiServiceError,
} from "./geminiService";
import { isGeminiConfigured } from "./geminiClient";

export interface GeneratedQuestion {
  id: string;
  text: string;
  type: "choice" | "slider";
  choices?: string[];
  min?: number;
  max?: number;
  minLabel?: string;
  maxLabel?: string;
  dimension?: "motivation" | "confidence" | "difficulty" | "progress" | "blocker";
  contextualHint?: string;
}

export interface AdaptiveQuestionResult {
  goalCategory: string;
  questions: GeneratedQuestion[];
  isAIGenerated: boolean;
  contextualObservation?: string;
  fallbackNotice?: string;
}

const FALLBACK_CATEGORY_KEYWORDS: Record<string, string[]> = {
  Study: ["study", "exam", "learn", "read", "lecture", "course", "assignment", "homework", "math", "class", "history", "science", "quiz", "test"],
  Work: ["work", "project", "report", "email", "resume", "cv", "presentation", "client", "meeting", "code", "develop", "write", "draft", "paper", "doc"],
  Fitness: ["exercise", "run", "gym", "workout", "yoga", "fit", "stretch", "health", "walk", "sport", "train", "swim", "hike"],
  Business: ["business", "start", "marketing", "revenue", "pitch", "fund", "strategy", "sales", "launch", "pricing", "customer"],
};

export function detectCategoryLocally(title: string, description = ""): string {
  const combined = `${title.toLowerCase()} ${description.toLowerCase()}`;
  for (const [cat, words] of Object.entries(FALLBACK_CATEGORY_KEYWORDS)) {
    if (words.some((w) => combined.includes(w))) {
      return cat;
    }
  }
  return "Personal";
}

export function getStructuredFallbackQuestions(category: string, title: string): GeneratedQuestion[] {
  switch (category) {
    case "Study":
      return [
        {
          id: "q_friction",
          text: `What feels like the heaviest cognitive barrier for "${title}" right now?`,
          type: "choice",
          choices: [
            "The volume of material is overwhelming",
            "I don't know which concept or page to start with",
            "I keep drifting to tabs, phone, or distractions",
            "Fear of not understanding it or performing poorly",
          ],
          dimension: "blocker",
        },
        {
          id: "q_progress",
          text: "Have you started reviewing this material yet?",
          type: "choice",
          choices: [
            "Haven't opened the material yet",
            "Skimmed or opened it briefly",
            "Studied a decent chunk already",
            "Almost fully prepared",
          ],
          dimension: "progress",
        },
        {
          id: "q_confidence",
          text: "How confident are you that you can finish this by the deadline?",
          type: "slider",
          min: 1,
          max: 10,
          minLabel: "Struggling",
          maxLabel: "Fully Confident",
          dimension: "confidence",
        },
      ];
    case "Work":
      return [
        {
          id: "q_friction",
          text: `What is causing the highest starting friction for "${title}"?`,
          type: "choice",
          choices: [
            "The task feels massive, dry, or tedious",
            "Expectations are vague or first step is unclear",
            "Fear of doing an imperfect job and being judged",
            "Mental or physical fatigue from other tasks",
          ],
          dimension: "blocker",
        },
        {
          id: "q_progress",
          text: "Where do you stand on this deliverable?",
          type: "choice",
          choices: [
            "Blank page / haven't started",
            "Rough outline or headline drafted",
            "First sections partially completed",
            "Polishing and finalizing",
          ],
          dimension: "progress",
        },
        {
          id: "q_confidence",
          text: "How confident are you that you will submit this on time with high quality?",
          type: "slider",
          min: 1,
          max: 10,
          minLabel: "Very Low",
          maxLabel: "Extremely Confident",
          dimension: "confidence",
        },
      ];
    case "Fitness":
      return [
        {
          id: "q_friction",
          text: "What is keeping you from starting your active movement right now?",
          type: "choice",
          choices: [
            "Initial physical inertia feels high",
            "Mind wants comfort or instant distraction",
            "No clear structured routine prepared",
            "Feeling low energy or drained",
          ],
          dimension: "blocker",
        },
        {
          id: "q_confidence",
          text: "How motivated are you to complete this session today?",
          type: "slider",
          min: 1,
          max: 10,
          minLabel: "Dragging myself",
          maxLabel: "Fully Ready",
          dimension: "motivation",
        },
      ];
    default:
      return [
        {
          id: "q_friction",
          text: `What is the primary friction point delaying "${title}"?`,
          type: "choice",
          choices: [
            "The task feels too big or ambiguous",
            "High setup friction or missing materials",
            "Perfectionist block / fear of doing it badly",
            "Lack of urgency / easy to postpone",
          ],
          dimension: "blocker",
        },
        {
          id: "q_confidence",
          text: "How confident are you that you can take the first step today?",
          type: "slider",
          min: 1,
          max: 10,
          minLabel: "Low Confidence",
          maxLabel: "High Confidence",
          dimension: "confidence",
        },
      ];
  }
}

/**
 * Generates tailored, contextual behavioral questions for a given task using Gemini.
 */
export async function generateAdaptiveQuestions(params: {
  title: string;
  description?: string;
  deadline?: string;
}): Promise<AdaptiveQuestionResult> {
  const cleanTitle = sanitizeUserInput(params.title, 200);
  const cleanDescription = sanitizeUserInput(params.description, 400);
  const cleanDeadline = sanitizeUserInput(params.deadline, 50);

  if (!cleanTitle) {
    throw new GeminiServiceError("Task title is required to generate questions.", "INVALID_REQUEST", 400);
  }

  // If Gemini is not configured, transparently return structured fallback
  if (!isGeminiConfigured()) {
    const category = detectCategoryLocally(cleanTitle, cleanDescription);
    return {
      goalCategory: category,
      questions: getStructuredFallbackQuestions(category, cleanTitle),
      isAIGenerated: false,
      fallbackNotice: "Standard assessment questions (Gemini unconfigured).",
    };
  }

  const prompt = `Analyze this user task and generate 3 to 4 hyper-specific, contextual diagnostic questions to uncover their cognitive blocks (Motivation, Ability, Prompt barriers).
Also generate relevant AI-suggested answers for each multiple choice question that reflect the specific context of this task.

${wrapUserContext("Task Details", `Title: "${cleanTitle}"\nDescription: "${cleanDescription || 'None'}"\nDeadline: "${cleanDeadline || 'None'}"`)}

CRITICAL GUIDELINES:
1. Detect the most accurate category: Study, Work, Fitness, Business, Personal, Creative, Health, Finance, Career, or Other.
2. Formulate questions that directly reflect the subject matter (e.g., if preparing for an AI exam, ask about mathematical models vs coding vs volume of lecture slides).
3. Provide 3 to 4 tailored multiple choice options (AI-suggested answers) per choice question. Keep choices under 15 words.
4. Include at least 1 confidence or energy slider question (1 to 10 scale).
5. Add a 1-sentence contextual observation regarding the task's starting friction.
6. Return structured JSON matching the schema.`;

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      goalCategory: {
        type: Type.STRING,
        description: "One of: Study, Work, Fitness, Business, Personal, Creative, Health, Finance, Career, Other",
      },
      contextualObservation: {
        type: Type.STRING,
        description: "A concise 1-sentence behavioral observation of the task's starting friction.",
      },
      questions: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            text: { type: Type.STRING, description: "Direct, contextual diagnostic question." },
            type: { type: Type.STRING, description: "'choice' or 'slider'" },
            choices: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "3 to 4 contextual AI-suggested answers.",
            },
            min: { type: Type.INTEGER, description: "Slider minimum (e.g. 1)" },
            max: { type: Type.INTEGER, description: "Slider maximum (e.g. 10)" },
            minLabel: { type: Type.STRING, description: "Slider min label" },
            maxLabel: { type: Type.STRING, description: "Slider max label" },
            dimension: {
              type: Type.STRING,
              description: "One of: motivation, confidence, difficulty, progress, blocker",
            },
          },
          required: ["id", "text", "type"],
        },
      },
    },
    required: ["goalCategory", "questions"],
  };

  try {
    const result = await generateStructuredContent<{
      goalCategory: string;
      contextualObservation?: string;
      questions: GeneratedQuestion[];
    }>({
      prompt,
      systemInstruction:
        "You are Fogg AI's Assessment Specialist based on BJ Fogg's Behavior Model (B=MAP). You diagnose cognitive friction with precision and empathy.",
      responseSchema,
      temperature: 0.2,
    });

    if (!result.questions || !Array.isArray(result.questions) || result.questions.length === 0) {
      throw new Error("No questions were generated by the model.");
    }

    return {
      goalCategory: result.goalCategory || detectCategoryLocally(cleanTitle, cleanDescription),
      questions: result.questions,
      contextualObservation: result.contextualObservation,
      isAIGenerated: true,
    };
  } catch (err: any) {
    console.warn("[aiQuestionService] Gemini call failed, returning transparent fallback:", err?.message || err);
    const category = detectCategoryLocally(cleanTitle, cleanDescription);
    return {
      goalCategory: category,
      questions: getStructuredFallbackQuestions(category, cleanTitle),
      isAIGenerated: false,
      fallbackNotice: "Standard assessment questions (Gemini service unavailable).",
    };
  }
}

export interface SuggestedAnswersInput {
  question: string;
  goalTitle: string;
  goalCategory?: string;
}

export async function generateSuggestedAnswers(input: SuggestedAnswersInput): Promise<string[]> {
  const cleanQ = sanitizeUserInput(input.question, 200);
  const cleanGoal = sanitizeUserInput(input.goalTitle, 200);
  const category = input.goalCategory || detectCategoryLocally(cleanGoal);

  if (!isGeminiConfigured()) {
    return [
      "The task feels too big and amorphous",
      "I lack the energy or physical stamina right now",
      "I am worried the outcome won't meet my standards",
      "I am distracted by other priorities or notifications",
    ];
  }

  const prompt = `Generate exactly 3 to 4 concise, empathetic, AI-suggested answers (each under 10 words) that a procrastinator might select for this question:
Question: "${cleanQ}"
Task: "${cleanGoal}"
Category: "${category}"`;

  try {
    const result = await generateStructuredContent<{ suggestions: string[] }>({
      prompt,
      systemInstruction: "You generate concise multiple choice answer suggestions for behavioral assessments. Return JSON strictly.",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          suggestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "3 to 4 concise answer options",
          },
        },
        required: ["suggestions"],
      },
      temperature: 0.2,
    });
    return result.suggestions || [];
  } catch {
    return [
      "The task feels too big and amorphous",
      "I lack the energy or physical stamina right now",
      "I am worried the outcome won't meet my standards",
      "I am distracted by other priorities or notifications",
    ];
  }
}
