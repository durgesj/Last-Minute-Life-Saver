# Fogg AI — Complete Notion-Inspired Architecture & Implementation Report

**Document Status:** Implementation Complete & Visually Verified  
**Date:** November 19, 2026  
**Product:** Fogg AI — Knowledge-to-Action Execution Companion  
**Design Reference:** Notion Product Architecture & Visual System  
**Behavioral Framework:** BJ Fogg's Behavior Model ($B = MAP$)

---

## 1. Executive Summary

The entire authenticated Fogg AI web application has been transformed into a calm, minimal, document-first workspace inspired by Notion. 

Rather than maintaining disjointed dashboards and multiple competing interfaces, all authenticated capabilities—Home, Tasks, Goals, Documents, AI Assistance, Settings, and History—now live inside a **unified, persistent Notion-style application shell**.

### Core Product Distinction
While adopting Notion's quiet aesthetics, collapsible sidebar, block editing, slash commands, and multi-view databases, **Fogg AI remains a behavior-change and execution engine**:
1. **Capture:** Take notes and outline roadmaps without friction.
2. **Organise:** Structure knowledge with nested subpages and headings.
3. **Extract:** Use Google Gemini AI to distill complex notes into small, actionable steps.
4. **Execute:** Overcome psychological friction by starting with a **Tiny First Action ($B=MAP$)** in **Smart Focus Mode**.
5. **Reward:** Track daily streaks and earn Focus Coins for completed execution.

---

## 2. Architecture & File Inventory

```text
d:\Foog Ai\fogg-ai\
├── src/
│   ├── App.tsx                                  # Master router: LandingPage, NotionAppShell, SmartFocusMode
│   ├── index.css                                # Notion design tokens, typography, and scrollbars
│   ├── types.ts                                 # WorkspacePage, EditorBlock, Task, FocusSession, UserStats
│   │
│   ├── components/
│   │   ├── shell/
│   │   │   ├── NotionAppShell.tsx               # Master persistent shell for all authenticated views
│   │   │   ├── NotionSidebar.tsx                # 256px collapsible sidebar with page tree & shortcuts
│   │   │   └── NotionTopbar.tsx                 # 44px topbar with breadcrumbs, view controls & Ask AI
│   │   │
│   │   ├── views/
│   │   │   ├── NotionHomeView.tsx               # Notion Home: Today, Micro-actions, Favorites, Recents
│   │   │   ├── NotionTasksView.tsx              # Tasks Database: Table, List, and Kanban Board views
│   │   │   ├── NotionTaskPeekDrawer.tsx         # Side-peek task detail drawer (non-disruptive editing)
│   │   │   ├── NotionGoalsView.tsx              # Active goals database with progress bars & AI breakdown
│   │   │   ├── NotionHistoryView.tsx            # Focus history, minutes focused, streaks, and coins
│   │   │   ├── NotionSettingsView.tsx           # Settings with left sub-nav (Account, Theme, AI, Tasks)
│   │   │   ├── NotionTemplatesModal.tsx         # Template picker (Daily Focus, Study, Projects, Meetings)
│   │   │   └── NotionTrashModal.tsx             # Soft-delete Trash recovery and permanent delete
│   │   │
│   │   ├── workspace/
│   │   │   ├── editor/
│   │   │   │   ├── PageEditor.tsx               # Centered 760px document canvas with autosave
│   │   │   │   ├── PageHeader.tsx               # Icon picker, cover images, and auto-resizing title
│   │   │   │   ├── EditorBlockItem.tsx          # Gutter handles (+ and ⋮⋮), markdown triggers, auto-resize
│   │   │   │   ├── SlashCommandMenu.tsx         # Floating popover triggered on '/'
│   │   │   │   ├── FloatingFormatToolbar.tsx    # Selection toolbar (Bold, Italic, Code, Action)
│   │   │   │   └── LinkedTasksSection.tsx       # Bottom database section linking actions to the document
│   │   │   │
│   │   │   ├── ai/
│   │   │   │   ├── WorkspaceAiDrawer.tsx        # Context-scoped Gemini assistant panel
│   │   │   │   └── TaskSuggestionReviewModal.tsx# Review & approval modal before tasks enter workspace
│   │   │   │
│   │   │   └── search/
│   │   │       └── GlobalSearchModal.tsx        # Cmd/Ctrl + K quick search dialog across pages and tasks
│   │   │
│   │   └── focus/
│   │       └── SmartFocusMode.tsx               # Distraction-free full-screen execution engine
│   │
│   └── lib/
│       ├── taskService.ts                       # Unified task repository (LocalStorage + Firestore)
│       ├── workspaceService.ts                  # Page hierarchy, cycle prevention, trash, and sync
│       ├── focusSessionService.ts               # Focus session state machine, history, and active sessions
│       ├── auth.ts                              # Firebase Auth, Guest Mode, and UserStats hydration
│       └── googleTasks.ts                       # Google Tasks OAuth integration and sync
│
└── services/
    ├── geminiClient.ts                          # Centralized @google/genai client initialization
    ├── geminiService.ts                         # AI operations (questions, behavior analysis, fallbacks)
    └── workspaceAiService.ts                    # Document summarization, task extraction, goal breakdown
```

---

## 3. Deep-Dive: Core Features & Implementations

### 3.1. Unified Application Shell (`NotionAppShell`, `NotionSidebar`, `NotionTopbar`)
- **Full Viewport Shell:** Replaces the former card-wrapped dashboard with an edge-to-edge workspace (`h-screen overflow-hidden`).
- **Collapsible Sidebar:** Fixed 256px neutral sidebar (`#F7F7F5`) with subtle border (`#E9E9E6`).
  - **Keyboard shortcut:** `Cmd/Ctrl + \` to collapse and expand smoothly.
  - **Quick navigation:** Global search (`Cmd/Ctrl + K`), Home, Ask AI.
  - **Primary destinations:** Tasks & Actions, Active Goals, Smart Focus Mode, Focus History.
  - **Favorites:** Pinned user documents with direct click access.
  - **Private Pages:** Recursive nested page tree supporting arbitrary hierarchy, inline subpage creation (`+`), and contextual options (`...`).
  - **Utilities:** Templates dialog, Trash recovery, Settings.
- **Compact Topbar:** Low-profile 44px topbar featuring dynamic breadcrumbs (`Workspace > [Parent Page] > [Page]`), favorite star toggle, full-width toggle, markdown exporter, save status indicator, and the **Ask AI** pill button.

---

### 3.2. Notion Home Canvas (`NotionHomeView`)
- **Time-Based Greeting:** Renders *"Good morning / afternoon / evening, [User]"*.
- **Recommended Next Micro-Step ($B = MAP$):** Rather than presenting an overwhelming list of 50 tasks, Home surfaces the single highest-priority pending action with its **Tiny First Action** (under 5 minutes) and a direct **"Start Focus Mode"** button.
- **Quick Capture:** Instant input to capture goals, topics, or notes with one keypress.
- **Continue Where You Left Off:** Recent document cards displaying custom emoji icons, timestamps, and body text previews.
- **Gamification & Progress Counters:** Real-time metrics for Focus Coins, Daily Streak days, and Completed Actions.

---

### 3.3. Multi-View Tasks Database (`NotionTasksView`, `NotionTaskPeekDrawer`)
- **Unified Task Model:** Every task in Fogg AI is stored in `taskService.ts` as a single record—whether created manually, from a document block, via Google Tasks sync, or extracted by AI.
- **Three Supported Views:**
  1. **Table View:** Database columns for Status, Action Item, Tiny First Step ($B=MAP$), Duration, Priority, and Focus launch button.
  2. **List View:** Minimalist checklist with circular check buttons and quick-action triggers.
  3. **Board (Kanban) View:** 3 columns (`To Do`, `In Progress`, `Completed`) with column counters, card drag/click interactions, and direct "Focus" buttons on cards.
- **Side-Peek Task Drawer:** Clicking any task opens a Notion-style side drawer from the right. Users can adjust properties (title, status, priority, estimated duration, due date, source page link) without losing their active database view.

---

### 3.4. Active Goals View (`NotionGoalsView`)
- Connects high-level strategic objectives (e.g. *"Master AI Automation"*, *"Ship Fogg AI"*) with their underlying micro-tasks.
- Visual progress bar showing the percentage of completed actions for each goal.
- **"Break Down with AI"** button calling Gemini backend services to generate progressive execution roadmaps.

---

### 3.5. Native Block Editor (`PageEditor`, `EditorBlockItem`, `SlashCommandMenu`, `FloatingFormatToolbar`)
- **Document Canvas:** Clean readable width (~760px) centered on screen with optional Full Width toggle.
- **Page Header:** Hover controls for "Add icon" and "Add cover", customizable emoji picker, and an auto-resizing document title.
- **Left-Gutter Handles:** Hovering any block displays:
  - `+` button: inserts a block below.
  - `⋮⋮` six-dot handle: allows block type conversion, duplication, deletion, moving, or turning into an action.
- **Markdown Shortcuts:** Automatic trigger conversion:
  - `# ` $\rightarrow$ Heading 1
  - `## ` $\rightarrow$ Heading 2
  - `### ` $\rightarrow$ Heading 3
  - `- ` or `* ` $\rightarrow$ Bulleted list
  - `1. ` $\rightarrow$ Numbered list
  - `[] ` $\rightarrow$ Checklist (To-do)
  - `> ` $\rightarrow$ Quote block
  - `---` $\rightarrow$ Divider
  - ` ``` ` $\rightarrow$ Code block
- **Slash Commands (`/`):** Searchable floating menu with arrow-key navigation and Enter selection.
- **Floating Formatting Toolbar:** Contextual bubble appearing on text selection for Bold, Italic, Strikethrough, Code, and converting text into a Focus Action.
- **Embedded Database Section:** Automatically embeds linked action items at the bottom of the document.

---

### 3.6. Contextual Gemini AI Assistant (`WorkspaceAiDrawer`, `TaskSuggestionReviewModal`)
- **Context-Scoped:** By default, Gemini is scoped strictly to the currently open document or selected text.
- **Core Operations:**
  - **Extract Action Items:** Parses unstructured notes into concrete tasks with tiny starting steps.
  - **Summarize Page:** Executive summary and bulleted key takeaways.
  - **Turn Goal into Plan:** Step-by-step breakdown.
  - **Document Q&A:** Answers questions based on the page content.
- **Review & Approval Gate:** AI-generated tasks are never injected silently. The user reviews, edits, and approves them in `TaskSuggestionReviewModal` before they are written to `taskService.ts`.

---

### 3.7. Starter Templates & Soft-Delete Trash Recovery
- **Starter Templates (`NotionTemplatesModal`):**
  - *Daily Focus & Execution Plan*
  - *Study & Learning Roadmap*
  - *Project Execution Blueprint*
  - *Meeting Notes & Action Items*
- **Trash Recovery (`NotionTrashModal`):**
  - Soft-deletes pages (`isDeleted: true`, `deletedAt: timestamp`).
  - Users can view deleted documents, **Restore** them back into the workspace hierarchy, or permanently delete them.

---

### 3.8. Settings with Sub-Navigation (`NotionSettingsView`)
- Clean Notion sub-navigation menu:
  - **My Account:** Profile avatar, Guest Mode status, Google sign-in/sign-out.
  - **Appearance:** Light theme (default Notion neutral palette) and Dark mode tokens.
  - **AI Preferences:** Backend Gemini model configuration (`gemini-2.5-flash`), key status, and manual fallbacks.
  - **Integrations:** Google Tasks connection and sync status.
  - **About Fogg AI:** Behavior model explanation ($B=MAP$) and version details.

---

## 4. Verification & Testing Results

| Test / Inspection | Scope | Result | Details |
| :--- | :--- | :---: | :--- |
| **TypeScript Compilation** | `npx tsc --noEmit` | **PASS (0 errors)** | Zero type errors across all components and services. |
| **Production Build** | `npm run build` | **PASS (exit 0)** | Vite frontend bundle + Node Express CJS build compiled cleanly. |
| **Workspace Test Suite** | `scripts/test-workspace-suite.ts` | **PASS (23/23)** | Hierarchy, cycle prevention, seed data, task linkage, Express API endpoints. |
| **Centralized Gemini Suite**| `scripts/test-centralized-gemini.ts` | **PASS (39/39)** | Question generation, readiness score, task breakdown, fallbacks. |
| **Visual Verification (Desktop)** | Browser Subagent (1440px) | **PASS** | 256px sidebar, 44px topbar, 760px document canvas, table/list/board views. |
| **Visual Verification (Tablet)** | Browser Subagent (900px) | **PASS** | `Ctrl+\` sidebar collapse, responsive layout expansion. |
| **Visual Verification (Mobile)** | Browser Subagent (390px) | **PASS** | Breadcrumb navigation, drawer access, responsive block controls. |

---

## 5. Summary of Key Files

- Implementation Report: [FOGG_AI_NOTION_REDESIGN_REPORT.md](file:///d:/Foog%20Ai/fogg-ai/FOGG_AI_NOTION_REDESIGN_REPORT.md)
- Main Application Router: [App.tsx](file:///d:/Foog%20Ai/fogg-ai/src/App.tsx)
- Notion Shell: [NotionAppShell.tsx](file:///d:/Foog%20Ai/fogg-ai/src/components/shell/NotionAppShell.tsx)
- Notion Sidebar: [NotionSidebar.tsx](file:///d:/Foog%20Ai/fogg-ai/src/components/shell/NotionSidebar.tsx)
- Notion Topbar: [NotionTopbar.tsx](file:///d:/Foog%20Ai/fogg-ai/src/components/shell/NotionTopbar.tsx)
- Notion Home View: [NotionHomeView.tsx](file:///d:/Foog%20Ai/fogg-ai/src/components/views/NotionHomeView.tsx)
- Tasks Database: [NotionTasksView.tsx](file:///d:/Foog%20Ai/fogg-ai/src/components/views/NotionTasksView.tsx)
- Goals View: [NotionGoalsView.tsx](file:///d:/Foog%20Ai/fogg-ai/src/components/views/NotionGoalsView.tsx)
- Block Editor: [PageEditor.tsx](file:///d:/Foog%20Ai/fogg-ai/src/components/workspace/editor/PageEditor.tsx)
- Unified Task Service: [taskService.ts](file:///d:/Foog%20Ai/fogg-ai/src/lib/taskService.ts)
- Workspace Persistence: [workspaceService.ts](file:///d:/Foog%20Ai/fogg-ai/src/lib/workspaceService.ts)
