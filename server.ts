/**
 * server.ts
 *
 * Fogg AI Application Server
 * Express + Vite Development Server & Production Host with Centralized Gemini Services.
 *
 * @license Apache-2.0
 */

import express, { Request, Response } from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

import { validateGeminiStartupConfig, isGeminiConfigured, getConfiguredModel, updateGeminiApiKey } from "./services/geminiClient";
import { GeminiServiceError } from "./services/geminiService";
import { generateAdaptiveQuestions, generateSuggestedAnswers } from "./services/aiQuestionService";
import { analyzeTaskBehavior } from "./services/behaviorAnalysisService";
import { breakdownTask, generateNextContinuousStep } from "./services/taskBreakdownService";
import {
  generateSmartFocusFirstAction,
  generateSmartFocusNextAction,
  generateSmartFocusStuckIntervention,
  getFallbackFirstAction,
  getFallbackNextAction,
  getFallbackStuckIntervention
} from "./services/focusActionService";
import { generateCoachResponse } from "./services/aiCoachService";
import {
  summarizeWorkspacePage,
  extractTasksFromWorkspacePage,
  breakdownGoalWorkspace,
  askQuestionAboutPage,
  processUploadedNotesFile
} from "./services/workspaceAiService";

dotenv.config();

const app = express();
app.use(express.json({ limit: "30mb" }));
app.use(express.urlencoded({ limit: "30mb", extended: true }));

const PORT = 3000;

// Validate configuration on startup
const startupConfig = validateGeminiStartupConfig();
if (!startupConfig.configured) {
  console.warn(`[Startup Warning] ${startupConfig.message}`);
} else {
  console.log(`[Gemini Initialized] Configured model: ${startupConfig.model}`);
}

// ---------------------------------------------------------------------------
// Health & Diagnostic Endpoint
// ---------------------------------------------------------------------------
app.get("/api/health", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    app: "Fogg AI",
    timestamp: new Date().toISOString(),
    gemini: {
      configured: isGeminiConfigured(),
      model: getConfiguredModel()
    }
  });
});

app.get("/api/config/gemini-status", (_req: Request, res: Response) => {
  const configured = isGeminiConfigured();
  const rawKey = process.env.GEMINI_API_KEY || "";
  const maskedKey = configured && rawKey.length > 8
    ? `${rawKey.slice(0, 4)}...${rawKey.slice(-4)}`
    : null;

  res.json({
    configured,
    model: getConfiguredModel(),
    maskedKey,
  });
});

app.post("/api/config/gemini-key", async (req: Request, res: Response) => {
  const { apiKey } = req.body;
  if (!apiKey || typeof apiKey !== "string" || apiKey.trim().length < 15) {
    res.status(400).json({ error: "A valid Gemini API key is required." });
    return;
  }

  const cleanKey = apiKey.trim();

  // Test the key against Google Gemini API before saving
  try {
    const { GoogleGenAI } = await import("@google/genai");
    const testClient = new GoogleGenAI({ apiKey: cleanKey });
    await testClient.models.generateContent({
      model: "gemini-2.5-flash",
      contents: "Hi",
    });
  } catch (err: any) {
    console.warn("[Gemini Config] Provided key verification failed:", err?.message || err);
    res.status(400).json({
      error: `Gemini verification failed: ${err?.message || "Invalid API key"}. Please check that your key is active in Google AI Studio.`
    });
    return;
  }

  // Persist to .env file
  try {
    const envPath = path.join(process.cwd(), ".env");
    let envContent = "";
    if (fs.existsSync(envPath)) {
      envContent = fs.readFileSync(envPath, "utf-8");
    }
    if (/^GEMINI_API_KEY=.*/m.test(envContent)) {
      envContent = envContent.replace(/^GEMINI_API_KEY=.*/m, `GEMINI_API_KEY="${cleanKey}"`);
    } else {
      envContent += `\nGEMINI_API_KEY="${cleanKey}"\n`;
    }
    fs.writeFileSync(envPath, envContent, "utf-8");
  } catch (fsErr: any) {
    console.warn("[Gemini Config] Could not write to .env:", fsErr);
  }

  // Update in-memory runtime
  updateGeminiApiKey(cleanKey);

  res.json({
    success: true,
    message: "Gemini API key verified and integrated successfully across all workspace features!",
    maskedKey: `${cleanKey.slice(0, 4)}...${cleanKey.slice(-4)}`,
  });
});

// ---------------------------------------------------------------------------
// 1. AI Question Generation & AI-Suggested Answers
// ---------------------------------------------------------------------------
app.post("/api/generate-questions", async (req: Request, res: Response) => {
  const { title, description, deadline } = req.body;

  if (!title || typeof title !== "string" || !title.trim()) {
    res.status(400).json({ error: "Goal title is required." });
    return;
  }

  try {
    const result = await generateAdaptiveQuestions({
      title: title.trim(),
      description: description ? String(description).trim() : undefined,
      deadline: deadline ? String(deadline).trim() : undefined
    });
    res.json(result);
  } catch (err: any) {
    console.error("[API Error] /api/generate-questions:", err?.message || err);
    res.status(err instanceof GeminiServiceError ? err.statusCode : 500).json({
      error: err?.message || "Failed to generate questions"
    });
  }
});

app.post("/api/suggest-answers", async (req: Request, res: Response) => {
  const { question, goalTitle, goalCategory } = req.body;

  if (!question || !goalTitle) {
    res.status(400).json({ error: "Question and goalTitle are required." });
    return;
  }

  try {
    const suggestions = await generateSuggestedAnswers({
      question: String(question),
      goalTitle: String(goalTitle),
      goalCategory: goalCategory ? String(goalCategory) : undefined
    });
    res.json({ suggestions });
  } catch (err: any) {
    console.error("[API Error] /api/suggest-answers:", err?.message || err);
    res.status(500).json({ error: err?.message || "Failed to generate suggested answers" });
  }
});

// ---------------------------------------------------------------------------
// 2. Behavioral Analysis & Readiness Evaluation (BJ Fogg B=MAP)
// ---------------------------------------------------------------------------
app.post("/api/analyze-task", async (req: Request, res: Response) => {
  const { title, description, deadline, goalCategory, answers } = req.body;

  if (!title || typeof title !== "string" || !title.trim()) {
    res.status(400).json({ error: "Task title is required." });
    return;
  }

  try {
    const analysis = await analyzeTaskBehavior({
      title: title.trim(),
      description: description ? String(description).trim() : undefined,
      deadline: deadline ? String(deadline).trim() : undefined,
      goalCategory: goalCategory ? String(goalCategory).trim() : undefined,
      answers: Array.isArray(answers) ? answers : []
    });
    res.json(analysis);
  } catch (err: any) {
    console.error("[API Error] /api/analyze-task:", err?.message || err);
    res.status(err instanceof GeminiServiceError ? err.statusCode : 500).json({
      error: err?.message || "Failed to analyze task"
    });
  }
});

// ---------------------------------------------------------------------------
// 3. Task Breakdown & Progressive Micro-Steps
// ---------------------------------------------------------------------------
app.post("/api/task-breakdown", async (req: Request, res: Response) => {
  const { title, description, deadline, goalCategory, estimatedTotalMinutes } = req.body;

  if (!title || typeof title !== "string" || !title.trim()) {
    res.status(400).json({ error: "Task title is required." });
    return;
  }

  try {
    const breakdown = await breakdownTask({
      title: title.trim(),
      description: description ? String(description).trim() : undefined,
      deadline: deadline ? String(deadline).trim() : undefined,
      goalCategory: goalCategory ? String(goalCategory).trim() : undefined,
      estimatedTotalMinutes: Number(estimatedTotalMinutes) || undefined
    });
    res.json(breakdown);
  } catch (err: any) {
    console.error("[API Error] /api/task-breakdown:", err?.message || err);
    res.status(err instanceof GeminiServiceError ? err.statusCode : 500).json({
      error: err?.message || "Failed to breakdown task"
    });
  }
});

app.post("/api/generate-next-step", async (req: Request, res: Response) => {
  const {
    originalGoal,
    description,
    deadline,
    goalCategory,
    behavioralDiagnosis,
    previousCompletedSteps,
    lastStepFeeling,
    currentStepNumber
  } = req.body;

  if (!originalGoal || typeof originalGoal !== "string" || !originalGoal.trim()) {
    res.status(400).json({ error: "Original goal title is required." });
    return;
  }

  try {
    const nextStep = await generateNextContinuousStep({
      originalGoal: originalGoal.trim(),
      description: description ? String(description).trim() : undefined,
      deadline: deadline ? String(deadline).trim() : undefined,
      goalCategory: goalCategory ? String(goalCategory).trim() : undefined,
      behavioralDiagnosis,
      previousCompletedSteps: Array.isArray(previousCompletedSteps) ? previousCompletedSteps : [],
      lastStepFeeling: lastStepFeeling ? String(lastStepFeeling) : undefined,
      currentStepNumber: Number(currentStepNumber) || undefined
    });
    res.json(nextStep);
  } catch (err: any) {
    console.error("[API Error] /api/generate-next-step:", err?.message || err);
    res.status(err instanceof GeminiServiceError ? err.statusCode : 500).json({
      error: err?.message || "Failed to generate next step"
    });
  }
});

// ---------------------------------------------------------------------------
// 4. Smart Focus Mode Endpoints
// ---------------------------------------------------------------------------
app.post("/api/focus/first-action", async (req: Request, res: Response) => {
  const {
    taskTitle,
    taskDescription,
    taskCategory,
    taskDeadline,
    existingProgress,
    previouslyCompletedSteps
  } = req.body;

  if (!taskTitle || typeof taskTitle !== "string" || !taskTitle.trim()) {
    res.status(400).json({ error: "Task title is required." });
    return;
  }

  try {
    const firstAction = await generateSmartFocusFirstAction({
      taskTitle: taskTitle.trim(),
      taskDescription: taskDescription ? String(taskDescription).trim() : undefined,
      taskCategory: taskCategory ? String(taskCategory).trim() : undefined,
      taskDeadline: taskDeadline ? String(taskDeadline).trim() : undefined,
      existingProgress: existingProgress ? String(existingProgress).trim() : undefined,
      previouslyCompletedSteps: Array.isArray(previouslyCompletedSteps) ? previouslyCompletedSteps : []
    });
    res.json(firstAction);
  } catch (err: any) {
    console.warn("[API Fallback] /api/focus/first-action:", err?.message || err);
    res.json(getFallbackFirstAction({
      taskTitle: String(taskTitle).trim(),
      taskDescription: taskDescription ? String(taskDescription).trim() : undefined,
      taskCategory: taskCategory ? String(taskCategory).trim() : undefined,
    }));
  }
});

app.post("/api/focus/next-action", async (req: Request, res: Response) => {
  const {
    taskTitle,
    taskDescription,
    taskCategory,
    taskDeadline,
    previousAction,
    actualDurationSeconds,
    difficultyFeedback,
    blockerFeedback,
    completedActionsHistory,
    previousIntervention
  } = req.body;

  if (!taskTitle || !previousAction) {
    res.status(400).json({ error: "Task title and previous action are required." });
    return;
  }

  try {
    const nextAction = await generateSmartFocusNextAction({
      taskTitle: String(taskTitle).trim(),
      taskDescription: taskDescription ? String(taskDescription).trim() : undefined,
      taskCategory: taskCategory ? String(taskCategory).trim() : undefined,
      taskDeadline: taskDeadline ? String(taskDeadline).trim() : undefined,
      previousAction,
      actualDurationSeconds: Number(actualDurationSeconds) || undefined,
      difficultyFeedback: difficultyFeedback ? String(difficultyFeedback).trim() : undefined,
      blockerFeedback: blockerFeedback ? String(blockerFeedback).trim() : undefined,
      completedActionsHistory: Array.isArray(completedActionsHistory) ? completedActionsHistory : [],
      previousIntervention: previousIntervention ? String(previousIntervention).trim() : undefined
    });
    res.json(nextAction);
  } catch (err: any) {
    console.warn("[API Fallback] /api/focus/next-action:", err?.message || err);
    res.json(getFallbackNextAction({
      taskTitle: String(taskTitle).trim(),
      previousAction,
      difficultyFeedback: difficultyFeedback ? String(difficultyFeedback).trim() : undefined,
    }));
  }
});

app.post("/api/focus/stuck-intervention", async (req: Request, res: Response) => {
  const {
    taskTitle,
    taskDescription,
    currentAction,
    stuckReason
  } = req.body;

  if (!taskTitle || !currentAction) {
    res.status(400).json({ error: "Task title and current action are required." });
    return;
  }

  try {
    const intervention = await generateSmartFocusStuckIntervention({
      taskTitle: String(taskTitle).trim(),
      taskDescription: taskDescription ? String(taskDescription).trim() : undefined,
      currentAction,
      stuckReason: stuckReason ? String(stuckReason).trim() : undefined
    });
    res.json(intervention);
  } catch (err: any) {
    console.warn("[API Fallback] /api/focus/stuck-intervention:", err?.message || err);
    res.json(getFallbackStuckIntervention({
      taskTitle: String(taskTitle).trim(),
      currentAction,
      stuckReason: stuckReason ? String(stuckReason).trim() : undefined
    }));
  }
});

// ---------------------------------------------------------------------------
// 5. Interactive AI Coach Chat
// ---------------------------------------------------------------------------
app.post("/api/coach-chat", async (req: Request, res: Response) => {
  const { message, history, task } = req.body;

  if (!message || typeof message !== "string" || !message.trim()) {
    res.status(400).json({ error: "Message is required." });
    return;
  }

  try {
    const response = await generateCoachResponse({
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
      task
    });
    res.json(response);
  } catch (err: any) {
    console.error("[API Error] /api/coach-chat:", err?.message || err);
    res.status(err instanceof GeminiServiceError ? err.statusCode : 500).json({
      error: err?.message || "Failed to generate coach response"
    });
  }
});

// ---------------------------------------------------------------------------
// 6. Focus Workspace AI Endpoints
// ---------------------------------------------------------------------------
app.post("/api/workspace/ai/summarize", async (req: Request, res: Response) => {
  const { pageTitle, pageContent, instruction } = req.body;
  if (!pageTitle) {
    res.status(400).json({ error: "pageTitle is required." });
    return;
  }
  try {
    const summary = await summarizeWorkspacePage({
      pageTitle: String(pageTitle),
      pageContent: pageContent ? String(pageContent) : "",
      instruction: instruction ? String(instruction) : undefined
    });
    res.json(summary);
  } catch (err: any) {
    console.error("[API Error] /api/workspace/ai/summarize:", err?.message || err);
    res.status(500).json({ error: err?.message || "Failed to summarize page" });
  }
});

app.post("/api/workspace/ai/extract-tasks", async (req: Request, res: Response) => {
  const { pageTitle, pageContent, instruction } = req.body;
  if (!pageTitle) {
    res.status(400).json({ error: "pageTitle is required." });
    return;
  }
  try {
    const extraction = await extractTasksFromWorkspacePage({
      pageTitle: String(pageTitle),
      pageContent: pageContent ? String(pageContent) : "",
      instruction: instruction ? String(instruction) : undefined
    });
    res.json(extraction);
  } catch (err: any) {
    console.error("[API Error] /api/workspace/ai/extract-tasks:", err?.message || err);
    res.status(500).json({ error: err?.message || "Failed to extract tasks" });
  }
});

app.post("/api/workspace/ai/breakdown-goal", async (req: Request, res: Response) => {
  const { goalText, pageContext, constraints } = req.body;
  if (!goalText) {
    res.status(400).json({ error: "goalText is required." });
    return;
  }
  try {
    const breakdown = await breakdownGoalWorkspace({
      goalText: String(goalText),
      pageContext: pageContext ? String(pageContext) : undefined,
      constraints: constraints ? String(constraints) : undefined
    });
    res.json(breakdown);
  } catch (err: any) {
    console.error("[API Error] /api/workspace/ai/breakdown-goal:", err?.message || err);
    res.status(500).json({ error: err?.message || "Failed to break down goal" });
  }
});

app.post("/api/workspace/ai/ask", async (req: Request, res: Response) => {
  const { pageTitle, pageContent, question } = req.body;
  if (!question || !pageTitle) {
    res.status(400).json({ error: "question and pageTitle are required." });
    return;
  }
  try {
    const answer = await askQuestionAboutPage({
      pageTitle: String(pageTitle),
      pageContent: pageContent ? String(pageContent) : "",
      question: String(question)
    });
    res.json(answer);
  } catch (err: any) {
    console.error("[API Error] /api/workspace/ai/ask:", err?.message || err);
    res.status(500).json({ error: err?.message || "Failed to answer question" });
  }
});

app.post("/api/workspace/ai/upload-notes", async (req: Request, res: Response) => {
  const { fileName, fileType, base64Data } = req.body;
  if (!base64Data) {
    res.status(400).json({ error: "base64Data is required." });
    return;
  }
  try {
    const result = await processUploadedNotesFile({
      fileName: fileName || "Uploaded Notes",
      fileType: fileType || "application/octet-stream",
      base64Data,
    });
    res.json(result);
  } catch (err: any) {
    console.error("[API Error] /api/workspace/ai/upload-notes:", err?.message || err);
    res.status(500).json({ error: err?.message || "Failed to process uploaded file" });
  }
});

// ---------------------------------------------------------------------------
// Express Static / Vite Integration
// ---------------------------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Fogg AI Server running on http://localhost:${PORT}`);
  });
}

// In case this file is directly run
if (process.env.NODE_ENV !== "test") {
  startServer();
}

export { app };
