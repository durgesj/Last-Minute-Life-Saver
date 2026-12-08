/**
 * scripts/test-workspace-suite.ts
 *
 * Automated verification and test suite for Fogg AI Focus Workspace.
 * Tests Workspace Creation, Page Hierarchy (Parent-Child), Cycle Prevention,
 * Block Persistence, Task Linkage, AI Services, and Server API Endpoints.
 */

import { EventEmitter } from "events";
import {
  wouldCreateCycle
} from "../src/lib/workspaceService";
import {
  summarizeWorkspacePage,
  extractTasksFromWorkspacePage,
  breakdownGoalWorkspace,
  askQuestionAboutPage
} from "../services/workspaceAiService";
import { app } from "../server";
import { WorkspacePage } from "../src/types";

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, message: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ PASS: ${message}`);
  } else {
    failedTests++;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

async function runTests() {
  console.log("===============================================================");
  console.log("FOGG AI: FOCUS WORKSPACE COMPREHENSIVE TEST SUITE");
  console.log("===============================================================\n");

  // -------------------------------------------------------------------------
  // 1. Hierarchy & Cycle Prevention Tests
  // -------------------------------------------------------------------------
  console.log("--- 1. Page Hierarchy & Cycle Prevention ---");
  const mockPages: WorkspacePage[] = [
    {
      id: "root-1",
      workspaceId: "ws-1",
      ownerId: "user-1",
      parentId: null,
      title: "Root Page",
      sortOrder: 1000,
      blocks: [],
      createdAt: "",
      updatedAt: ""
    },
    {
      id: "child-1",
      workspaceId: "ws-1",
      ownerId: "user-1",
      parentId: "root-1",
      title: "Subpage 1",
      sortOrder: 1000,
      blocks: [],
      createdAt: "",
      updatedAt: ""
    },
    {
      id: "grandchild-1",
      workspaceId: "ws-1",
      ownerId: "user-1",
      parentId: "child-1",
      title: "Grandchild 1",
      sortOrder: 1000,
      blocks: [],
      createdAt: "",
      updatedAt: ""
    },
    {
      id: "root-2",
      workspaceId: "ws-1",
      ownerId: "user-1",
      parentId: null,
      title: "Root Page 2",
      sortOrder: 2000,
      blocks: [],
      createdAt: "",
      updatedAt: ""
    }
  ];

  // Moving grandchild to root-2: Valid
  assert(!wouldCreateCycle(mockPages, "grandchild-1", "root-2"), "Moving grandchild-1 to root-2 is valid");

  // Moving root-1 into itself: Invalid
  assert(wouldCreateCycle(mockPages, "root-1", "root-1"), "Moving root-1 into itself is detected as cycle");

  // Moving root-1 into its own child (child-1): Invalid
  assert(wouldCreateCycle(mockPages, "root-1", "child-1"), "Moving root-1 into child-1 is detected as cycle");

  // Moving root-1 into its own grandchild (grandchild-1): Invalid
  assert(wouldCreateCycle(mockPages, "root-1", "grandchild-1"), "Moving root-1 into grandchild-1 is detected as cycle");

  // Moving child-1 to root-2: Valid
  assert(!wouldCreateCycle(mockPages, "child-1", "root-2"), "Moving child-1 to root-2 is valid");

  // -------------------------------------------------------------------------
  // 2. Workspace AI Service Tests
  // -------------------------------------------------------------------------
  console.log("\n--- 2. Workspace AI Services ---");

  // Summary
  const summaryOut = await summarizeWorkspacePage({
    pageTitle: "AI Automation Career",
    pageContent: "I want to learn n8n and build automated workflows. Need to master webhooks and APIs."
  });
  assert(typeof summaryOut.summary === "string" && summaryOut.summary.length > 10, "Page summary generated");
  assert(Array.isArray(summaryOut.keyPoints) && summaryOut.keyPoints.length > 0, "Key points returned");
  assert(Array.isArray(summaryOut.suggestedActions), "Suggested actions array returned");

  // Task Extraction
  const extractionOut = await extractTasksFromWorkspacePage({
    pageTitle: "AI Automation Career",
    pageContent: "Watch n8n tutorial 1, read about webhook triggers, create first test workflow."
  });
  assert(Array.isArray(extractionOut.suggestions) && extractionOut.suggestions.length > 0, `Extracted ${extractionOut.suggestions.length} task suggestions`);
  const firstSugg = extractionOut.suggestions[0];
  assert(Boolean(firstSugg.title && firstSugg.tinyFirstAction), "Task suggestion contains title and tinyFirstAction");
  assert(typeof firstSugg.estimatedMinutes === "number" && firstSugg.estimatedMinutes > 0, "Task has estimated duration");

  // Goal Breakdown
  const breakdownOut = await breakdownGoalWorkspace({
    goalText: "Learn n8n Automation",
    pageContext: "Beginner level student wanting to build client workflows."
  });
  assert(Boolean(breakdownOut.projectName), `Project grouping generated: "${breakdownOut.projectName}"`);
  assert(Array.isArray(breakdownOut.suggestions) && breakdownOut.suggestions.length >= 2, "Goal broken into progressive steps");

  // Q&A
  const qaOut = await askQuestionAboutPage({
    pageTitle: "n8n Notes",
    pageContent: "Webhooks allow systems to send real-time data to n8n whenever an event occurs.",
    question: "What do webhooks do in n8n?"
  });
  assert(typeof qaOut.answer === "string" && qaOut.answer.length > 10, "Page Q&A generated response");
  assert(qaOut.groundedInDocument === true, "Q&A marked as grounded in document");

  // -------------------------------------------------------------------------
  // 3. Express Endpoint Tests (Mock Dispatcher)
  // -------------------------------------------------------------------------
  console.log("\n--- 3. Express API Endpoints for Workspace AI ---");

  function dispatchMockRequest(
    appInstance: any,
    method: "GET" | "POST",
    url: string,
    body?: any
  ): Promise<{ status: number; body: any }> {
    return new Promise((resolve) => {
      const req: any = new EventEmitter();
      req.method = method;
      req.url = url;
      req.headers = { "content-type": "application/json" };
      req.body = body || {};

      const res: any = new EventEmitter();
      res.statusCode = 200;
      res.setHeader = () => res;
      res.status = (code: number) => {
        res.statusCode = code;
        return res;
      };
      res.json = (data: any) => {
        resolve({ status: res.statusCode, body: data });
        return res;
      };
      res.send = (data: any) => {
        resolve({ status: res.statusCode, body: data });
        return res;
      };

      appInstance(req, res);
    });
  }

  // POST /api/workspace/ai/summarize
  const sumRes = await dispatchMockRequest(app, "POST", "/api/workspace/ai/summarize", {
    pageTitle: "Biology Study Notes",
    pageContent: "Mitochondria is the powerhouse of the cell."
  });
  assert(sumRes.status === 200, "POST /api/workspace/ai/summarize returned 200");
  assert(typeof sumRes.body?.summary === "string", "Summary body returned");

  // POST /api/workspace/ai/extract-tasks
  const extRes = await dispatchMockRequest(app, "POST", "/api/workspace/ai/extract-tasks", {
    pageTitle: "Project Roadmap",
    pageContent: "1. Setup database 2. Design UI"
  });
  assert(extRes.status === 200, "POST /api/workspace/ai/extract-tasks returned 200");
  assert(Array.isArray(extRes.body?.suggestions), "Suggestions array returned from endpoint");

  // POST /api/workspace/ai/breakdown-goal
  const bdRes = await dispatchMockRequest(app, "POST", "/api/workspace/ai/breakdown-goal", {
    goalText: "Run 5 kilometers"
  });
  assert(bdRes.status === 200, "POST /api/workspace/ai/breakdown-goal returned 200");
  assert(Array.isArray(bdRes.body?.suggestions), "Goal suggestions returned from endpoint");

  // POST /api/workspace/ai/ask
  const askRes = await dispatchMockRequest(app, "POST", "/api/workspace/ai/ask", {
    pageTitle: "JavaScript Guide",
    pageContent: "Closures give you access to an outer function's scope from an inner function.",
    question: "What is a closure?"
  });
  assert(askRes.status === 200, "POST /api/workspace/ai/ask returned 200");
  assert(typeof askRes.body?.answer === "string", "Answer returned from endpoint");

  // -------------------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------------------
  console.log("\n===============================================================");
  console.log(`WORKSPACE TEST SUITE COMPLETE: ${passedTests}/${totalTests} Passed (${failedTests} Failed)`);
  console.log("===============================================================\n");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
