/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

/**
 * Validates whether the Gemini API key is configured with a real value.
 * Never prints or leaks the key.
 */
export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return false;
  const trimmed = key.trim();
  const placeholders = [
    "your-gemini-api-key-here",
    "your_api_key_here",
    "MY_GEMINI_API_KEY",
    "MOCK_KEY",
    ""
  ];
  return !placeholders.includes(trimmed) && trimmed.length > 10;
}

/**
 * Returns the configured primary Gemini model or a supported default.
 */
export function getConfiguredModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
}

/**
 * Returns fallback models in priority order for high availability.
 */
export function getFallbackModels(): string[] {
  const primary = getConfiguredModel();
  const candidates = [primary, "gemini-2.0-flash", "gemini-1.5-flash"];
  // Deduplicate preserving order
  return Array.from(new Set(candidates));
}

let geminiClientInstance: GoogleGenAI | null = null;

/**
 * Centralized Gemini Client Singleton.
 * Initializes the client with telemetry and secure credentials.
 */
export function getGeminiClient(): GoogleGenAI {
  if (!geminiClientInstance) {
    const apiKey = isGeminiConfigured() ? process.env.GEMINI_API_KEY! : "MOCK_KEY";
    geminiClientInstance = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "fogg-ai-companion",
        },
      },
    });
  }
  return geminiClientInstance;
}

/**
 * Resets the Gemini client instance so any configuration or key change takes immediate effect.
 */
export function resetGeminiClient(): void {
  geminiClientInstance = null;
}

/**
 * Updates the active Gemini API key in process.env and resets the client singleton.
 */
export function updateGeminiApiKey(newKey: string): void {
  process.env.GEMINI_API_KEY = newKey.trim();
  geminiClientInstance = null;
}

/**
 * Validates backend Gemini configuration at startup.
 * Logs status safely without displaying the key.
 */
export function validateGeminiStartupConfig(): {
  configured: boolean;
  model: string;
  message: string;
} {
  const configured = isGeminiConfigured();
  const model = getConfiguredModel();

  if (configured) {
    console.log(`[Gemini Client] Initialized successfully. Primary Model: "${model}".`);
    return {
      configured: true,
      model,
      message: `Gemini API configured with model: ${model}`,
    };
  } else {
    console.warn(
      `[Gemini Client] NOTICE: GEMINI_API_KEY is not configured or is a placeholder in .env. ` +
      `Features will activate secure manual fallbacks without fabricating fake AI responses.`
    );
    return {
      configured: false,
      model,
      message: "GEMINI_API_KEY is unconfigured. Manual fallbacks active.",
    };
  }
}
