# Fogg AI — Behavioral Execution Companion & Knowledge-to-Action Workspace

**Fogg AI** is a full-stack behavioral intervention and productivity web application grounded in **BJ Fogg's Behavior Model ($B = MAP$)**, **Choice Isolation**, and **Behavioral Economics** (Loss Aversion & Hyperbolic Discounting). It bridges the gap between capturing knowledge and executing tasks by combining a **Notion-inspired block workspace** with an **AI-powered behavioral execution engine**.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS 4, Motion (`motion/react`), Lucide Icons, React Markdown, Canvas Confetti
- **Backend:** Node.js, Express 4 (`server.ts`) with Vite middleware in development and static serving in production
- **AI Engine:** Google Gemini API (`@google/genai`) via server-side endpoints (`gemini-2.0-flash` with `gemini-1.5-flash` fallback) + deterministic offline behavioral simulation fallback
- **Auth & Integrations:** Firebase Authentication (Google Sign-In + Guest/Sandbox mode), Google Tasks REST API (OAuth)
- **Database & Persistence:** Cloud Firestore (protected by `firestore.rules`) + `localStorage` offline-first synchronization

---

## Problems Solved & How We Solved Them

### 1. Procrastination & Task Overwhelm ("Blank Page Paralysis")
- **Problem:** Traditional to-do apps show overwhelming lists of *what* to do without addressing *why* a user is avoiding a task.
- **Solution:** Implemented an adaptive 3–5 question cognitive barrier assessment (`services/aiQuestionService.ts`, `services/behaviorAnalysisService.ts`) that diagnoses psychological barriers (e.g., *Task Aversion*, *Perfectionism*, *Cognitive Fatigue*, *Distal Rewards*), computes a `readinessScore` (0–100), and isolates **one zero-friction micro-action** (under 2 minutes) paired with a "Today's Loss Warning" and "Identity Affirmation".

### 2. Disconnected Notes vs. Actionable Execution
- **Problem:** Note-taking tools help organize ideas, but turning unstructured notes into executed work still requires manual effort.
- **Solution:** Built a Notion-style block workspace (`src/components/shell/NotionAppShell.tsx`, `src/components/workspace/editor/PageEditor.tsx`) featuring markdown shortcuts, `/` slash commands, a floating formatting toolbar, nested page trees, starter templates, and soft-delete trash recovery. A context-scoped AI drawer (`src/components/workspace/ai/WorkspaceAiDrawer.tsx`, `services/workspaceAiService.ts`) extracts actionable tasks with pre-computed `tinyFirstAction` steps—gated through a human-in-the-loop review modal (`src/components/workspace/ai/TaskSuggestionReviewModal.tsx`) before entering the task database.

### 3. Losing Momentum Mid-Task ("Getting Stuck")
- **Problem:** Static timers don't adapt when a user hits a blocker or feels overwhelmed mid-session.
- **Solution:** Engineered **Smart Focus Mode** (`src/components/focus/SmartFocusMode.tsx`, `src/lib/focusSessionService.ts`, `services/focusActionService.ts`) around a deterministic session state machine (`READY` → `RUNNING` ↔ `PAUSED` → `COMPLETED` / `ABANDONED`). After each step, users log difficulty feedback (`Easy`, `Manageable`, `Difficult`) to dynamically calibrate the next action, or trigger an **"I'm Stuck" intervention** (`/api/focus/stuck-intervention`) that simplifies or unblocks the current step.

### 4. Lack of Long-Term Behavioral Self-Awareness
- **Problem:** Users rarely see patterns in when they procrastinate or which strategies actually help them finish work.
- **Solution:** Built **AI Memory Analytics** (`calculateAIMemory` in `src/lib/firestore.ts`) to aggregate completed session data—tracking most common barriers, most successful interventions, average readiness, and most productive working hours—alongside Focus Coins, daily streaks, and an interactive AI Coach (`services/aiCoachService.ts`).

### 5. API Key Security, Prompt Injection & AI Downtime
- **Problem:** Exposing LLM keys on the client is insecure, untrusted user text can cause prompt injection, and external API failures can stall the app.
- **Solution:** Routed all Gemini calls strictly through Express backend endpoints (`server.ts`), enforced structured JSON schemas (`services/geminiService.ts`), added input sanitization and boundary wrapping (`sanitizeUserInput`, `wrapUserContext`), configured automatic model fallbacks (`services/geminiClient.ts`), and built deterministic offline simulators so every workflow remains functional without a live API key.

### 6. Vendor Lock-In & Offline Friction
- **Problem:** Requiring cloud setup or external accounts blocks quick onboarding and offline usage.
- **Solution:** Built a dual-mode persistence layer (`src/lib/taskService.ts`, `src/lib/workspaceService.ts`) supporting both Guest Mode (`localStorage`) and authenticated Cloud Firestore sync, plus OAuth-based Google Tasks import/sync (`src/lib/googleTasks.ts`).

---

## How Fogg AI Is Different From Other Tools

| Category | Typical Tools | Fogg AI's Approach |
| :--- | :--- | :--- |
| **To-Do Lists** (Todoist, Google Tasks) | List *what* needs to be done, often increasing overwhelm. | Diagnoses *why* you're delaying and isolates a single `< 2-minute` **Tiny First Action** ($B = MAP$). |
| **Note Apps** (Notion, Obsidian) | Store and organize knowledge, leaving execution separate. | Embeds a **Knowledge-to-Action pipeline** inside the editor that extracts tasks and launches straight into Smart Focus Mode. |
| **AI Chatbots** (ChatGPT, Claude) | Free-form chat requiring manual prompting and copy-pasting. | Enforces **strict JSON-schema pipelines**, human-in-the-loop approval modals, stateful focus adaptation, and prompt-injection boundaries. |
| **Resilience** | Break when API keys are missing or rate-limited. | **Offline-first dual mode** across AI, Auth, and Storage keeps the entire app usable without external dependencies. |

---

## Key Architecture & Files

- **Server & AI Gateway:** `server.ts`, `services/geminiClient.ts`, `services/geminiService.ts`
- **Behavioral & Focus AI Services:** `services/aiQuestionService.ts`, `services/behaviorAnalysisService.ts`, `services/taskBreakdownService.ts`, `services/focusActionService.ts`, `services/aiCoachService.ts`, `services/workspaceAiService.ts`
- **Notion-Style Shell & Views:** `src/components/shell/NotionAppShell.tsx`, `src/components/views/NotionHomeView.tsx`, `src/components/views/NotionTasksView.tsx`, `src/components/views/NotionGoalsView.tsx`, `src/components/views/NotionHistoryView.tsx`, `src/components/views/NotionSettingsView.tsx`
- **Block Editor & Workspace AI:** `src/components/workspace/editor/PageEditor.tsx`, `src/components/workspace/ai/WorkspaceAiDrawer.tsx`, `src/components/workspace/ai/TaskSuggestionReviewModal.tsx`
- **Smart Focus Engine:** `src/components/focus/SmartFocusMode.tsx`, `src/lib/focusSessionService.ts`
- **Data, Auth & Sync:** `src/lib/auth.ts`, `src/lib/firestore.ts`, `src/lib/taskService.ts`, `src/lib/workspaceService.ts`, `src/lib/googleTasks.ts`, `firestore.rules`

---

## Resume-Ready Bullet Points

- **Full-Stack Architecture & AI Gateway:** Architected a React 19 + TypeScript SPA and Express 4 backend integrating Google Gemini (`@google/genai`) with strict JSON schema enforcement, model fallback (`gemini-2.0-flash` → `gemini-1.5-flash`), prompt-injection sanitization, and an offline behavioral simulation fallback.
- **Behavioral Execution Engine:** Engineered a deterministic **Smart Focus Mode** state machine (`READY`/`RUNNING`/`PAUSED`/`COMPLETED`) that adapts next-step difficulty and triggers real-time "I'm Stuck" AI interventions based on user feedback.
- **Notion-Style Block Workspace:** Built a custom block-based document editor with markdown triggers, `/` slash commands, nested page trees, soft-delete trash recovery, multi-view task databases (Table, List, Kanban), and a context-scoped AI drawer with human-in-the-loop task approval.
- **Hybrid Auth, Sync & Security:** Implemented Firebase Google OAuth with Google Tasks API sync, Cloud Firestore persistence secured by owner-scoped rules (`firestore.rules`), and seamless `localStorage` offline/guest synchronization.
