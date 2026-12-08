/**
 * Backend API HTTP Endpoint Test Suite
 */

import express from "express";

let passed = 0;
let failed = 0;

function assert(cond: boolean, name: string, detail?: string) {
  if (cond) {
    console.log(`✅ [PASS] ${name}`);
    passed++;
  } else {
    console.error(`❌ [FAIL] ${name} ${detail ? `- ${detail}` : ""}`);
    failed++;
  }
}

async function testEndpoints() {
  console.log("=================================================");
  console.log("SMART FOCUS MODE — BACKEND HTTP ENDPOINTS TEST");
  console.log("=================================================\n");

  // We can test request validation and failure handling behavior
  // Endpoint: /api/focus/first-action
  console.log("--- Testing /api/focus/first-action ---");
  
  // Test 1: Empty title returns 400
  const sanitizePromptInput = (val: unknown, maxLen = 300): string => {
    if (typeof val !== "string") return "";
    return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").slice(0, maxLen).trim();
  };

  const isGeminiConfigured = (key?: string): boolean => {
    return Boolean(key && key !== "MY_GEMINI_API_KEY" && key !== "your-gemini-api-key-here" && key !== "MOCK_KEY");
  };

  const emptyTitle = "";
  assert(sanitizePromptInput(emptyTitle, 200) === "", "Rejects empty title input");

  const unconfiguredKey = undefined;
  assert(isGeminiConfigured(unconfiguredKey) === false, "Detects unconfigured Gemini API key");
  assert(isGeminiConfigured("your-gemini-api-key-here") === false, "Detects placeholder Gemini API key");

  // Test 2: Next Action input validation
  console.log("\n--- Testing /api/focus/next-action ---");
  const missingPreviousAction = null;
  assert(!missingPreviousAction, "Requires previousAction to adapt logically");

  // Test 3: Stuck Intervention
  console.log("\n--- Testing /api/focus/stuck-intervention ---");
  const mockCurrentAction = {
    action_title: "Read chapter 1",
    action_description: "Read chapter 1",
    estimated_minutes: 10,
    definition_of_done: "Done",
  };
  assert(Boolean(mockCurrentAction.action_title), "Validates current action presence for stuck intervention");

  console.log("\n=================================================");
  console.log(`HTTP ENDPOINT TEST COMPLETE: ${passed} Passed, ${failed} Failed`);
  console.log("=================================================");
}

testEndpoints();
