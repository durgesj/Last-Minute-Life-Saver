/**
 * services/workspaceAiService.ts
 *
 * Centralized Workspace AI Service for Fogg AI Focus Workspace.
 * Powers Page Summarization, Task Extraction, Goal Breakdown, and Page Q&A.
 * Implements strict JSON schema enforcement, prompt injection defense, and offline fallback.
 */

import { generateStructuredContent, generateChatContent, processMultimodalDocument, sanitizeUserInput, wrapUserContext, GeminiServiceError } from "./geminiService";
import { isGeminiConfigured } from "./geminiClient";

export interface PageSummaryInput {
  pageTitle: string;
  pageContent: string;
  instruction?: string;
}

export interface PageSummaryOutput {
  summary: string;
  keyPoints: string[];
  suggestedActions: string[];
  isAIGenerated: boolean;
}

export interface TaskExtractionInput {
  pageTitle: string;
  pageContent: string;
  instruction?: string;
}

export interface ExtractedSuggestion {
  temporaryId: string;
  title: string;
  description: string;
  estimatedMinutes: number;
  tinyFirstAction: string;
  priority: "low" | "medium" | "high";
}

export interface TaskExtractionOutput {
  suggestions: ExtractedSuggestion[];
  sourceTitle: string;
  isAIGenerated: boolean;
}

export interface GoalBreakdownInput {
  goalText: string;
  pageContext?: string;
  constraints?: string;
}

export interface GoalBreakdownOutput {
  projectName: string;
  suggestions: ExtractedSuggestion[];
  strategicAdvice: string;
  isAIGenerated: boolean;
}

export interface PageQuestionInput {
  pageTitle: string;
  pageContent: string;
  question: string;
}

export interface PageQuestionOutput {
  answer: string;
  groundedInDocument: boolean;
  isAIGenerated: boolean;
}

const PAGE_SUMMARY_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING", description: "Concise 2-3 sentence summary of the page content." },
    keyPoints: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "3-5 high-yield key concepts or takeaways."
    },
    suggestedActions: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "2-4 practical next actions suggested by this material."
    }
  },
  required: ["summary", "keyPoints", "suggestedActions"]
};

const TASK_EXTRACTION_SCHEMA = {
  type: "OBJECT",
  properties: {
    suggestions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          temporaryId: { type: "STRING" },
          title: { type: "STRING", description: "Actionable task title starting with a verb (e.g. 'Watch n8n beginner tutorial')" },
          description: { type: "STRING", description: "Brief purpose of this action." },
          estimatedMinutes: { type: "INTEGER", description: "Estimated time in minutes (5 to 25 min)." },
          tinyFirstAction: { type: "STRING", description: "Zero-friction 2-minute starting step (BJ Fogg Ability priming)." },
          priority: { type: "STRING", description: "Must be 'low', 'medium', or 'high'" }
        },
        required: ["temporaryId", "title", "description", "estimatedMinutes", "tinyFirstAction", "priority"]
      }
    }
  },
  required: ["suggestions"]
};

const GOAL_BREAKDOWN_SCHEMA = {
  type: "OBJECT",
  properties: {
    projectName: { type: "STRING", description: "Suggested project group name" },
    strategicAdvice: { type: "STRING", description: "Empathetic advice on pacing and avoiding overwhelm" },
    suggestions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          temporaryId: { type: "STRING" },
          title: { type: "STRING" },
          description: { type: "STRING" },
          estimatedMinutes: { type: "INTEGER" },
          tinyFirstAction: { type: "STRING" },
          priority: { type: "STRING" }
        },
        required: ["temporaryId", "title", "description", "estimatedMinutes", "tinyFirstAction", "priority"]
      }
    }
  },
  required: ["projectName", "strategicAdvice", "suggestions"]
};

// ---------------------------------------------------------------------------
// 1. Page Summary
// ---------------------------------------------------------------------------

export async function summarizeWorkspacePage(input: PageSummaryInput): Promise<PageSummaryOutput> {
  const cleanTitle = sanitizeUserInput(input.pageTitle, 200);
  const cleanContent = sanitizeUserInput(input.pageContent, 6000);
  const cleanInstruction = sanitizeUserInput(input.instruction || "", 300);

  if (!isGeminiConfigured()) {
    return {
      summary: `Overview of "${cleanTitle}": Contains structured notes and roadmap material focused on actionable execution.`,
      keyPoints: [
        "Identified core subject requirements and materials",
        "Outlined preliminary topics and ideas",
        "Ready to extract concrete micro-steps"
      ],
      suggestedActions: [
        "Extract concrete tasks to begin immediate execution",
        "Refine notes with specific resource links"
      ],
      isAIGenerated: false
    };
  }

  const systemInstruction = `You are Fogg AI's Knowledge-to-Action Synthesizer.
Analyze the provided page content and produce an executive summary highlighting actionable takeaways.
Do not hallucinate facts outside the provided document. Return strictly valid JSON.`;

  const prompt = `Summarize this page:
${wrapUserContext({
  title: cleanTitle,
  content: cleanContent || "Empty page notes",
  instruction: cleanInstruction || "None"
})}`;

  try {
    const result = await generateStructuredContent<PageSummaryOutput>({
      prompt,
      systemInstruction,
      responseSchema: PAGE_SUMMARY_SCHEMA,
      temperature: 0.2
    });

    return {
      ...result,
      isAIGenerated: true
    };
  } catch (err: any) {
    console.warn("[WorkspaceAiService] Summary failed, using instant fallback:", err.message);
    return {
      summary: cleanContent
        ? `"${cleanTitle}" outlines key concepts and notes. Review the main sections to identify immediate next steps.`
        : `"${cleanTitle}" is currently empty. Add notes or start writing to generate automated summaries.`,
      keyPoints: [
        `Document: ${cleanTitle}`,
        "Notes ready for behavioral breakdown into bite-sized actions",
        "Overcome friction with one timed 10-minute focus session",
      ],
      suggestedActions: [
        `Review the core concepts in ${cleanTitle}`,
        "Extract 3 actionable focus questions",
      ],
      isAIGenerated: false,
    };
  }
}

// ---------------------------------------------------------------------------
// 2. Task Extraction
// ---------------------------------------------------------------------------

export async function extractTasksFromWorkspacePage(input: TaskExtractionInput): Promise<TaskExtractionOutput> {
  const cleanTitle = sanitizeUserInput(input.pageTitle, 200);
  const cleanContent = sanitizeUserInput(input.pageContent, 6000);
  const cleanInstruction = sanitizeUserInput(input.instruction || "", 300);

  if (!isGeminiConfigured()) {
    return {
      sourceTitle: cleanTitle,
      suggestions: [
        {
          temporaryId: "sugg-1",
          title: `Review introductory notes for ${cleanTitle}`,
          description: "Read the first section to establish mental orientation.",
          estimatedMinutes: 10,
          tinyFirstAction: "Open the primary link or textbook to page 1.",
          priority: "high"
        },
        {
          temporaryId: "sugg-2",
          title: `Outline 3 actionable questions from ${cleanTitle}`,
          description: "Formulate specific problems or concepts to master.",
          estimatedMinutes: 15,
          tinyFirstAction: "Jot down the very first question on a blank document.",
          priority: "medium"
        }
      ],
      isAIGenerated: false
    };
  }

  const systemInstruction = `You are Fogg AI's Task Extraction Engine.
Extract actionable, bite-sized tasks from the user's workspace notes.
CRITICAL RULES:
1. Each task MUST start with an active verb (e.g. Read, Build, Review, Draft).
2. Avoid vague goals like "Learn topic" or "Work on project".
3. Each task MUST include a 'tinyFirstAction' (an immediate 2-minute step requiring near-zero Ability to bypass procrastination).
4. Limit suggestions to 3-6 high-yield items. Return strictly valid JSON.`;

  const prompt = `Extract manageable execution tasks from this page:
${wrapUserContext({
  pageTitle: cleanTitle,
  notesContent: cleanContent || "None provided",
  customInstruction: cleanInstruction || "Extract immediate action items"
})}`;

  try {
    const result = await generateStructuredContent<{ suggestions: ExtractedSuggestion[] }>({
      prompt,
      systemInstruction,
      responseSchema: TASK_EXTRACTION_SCHEMA,
      temperature: 0.2
    });

    return {
      sourceTitle: cleanTitle,
      suggestions: (result.suggestions || []).map((s, idx) => ({
        ...s,
        temporaryId: s.temporaryId || `sugg-${Date.now()}-${idx}`
      })),
      isAIGenerated: true
    };
  } catch (err: any) {
    console.warn("[WorkspaceAiService] Task extraction failed, using instant fallback:", err.message);
    return {
      sourceTitle: cleanTitle,
      suggestions: [
        {
          temporaryId: `sugg-${Date.now()}-1`,
          title: `Review introductory notes for ${cleanTitle}`,
          description: "Read the first section to establish mental orientation.",
          estimatedMinutes: 10,
          tinyFirstAction: "Open the primary link or textbook to page 1.",
          priority: "high",
        },
        {
          temporaryId: `sugg-${Date.now()}-2`,
          title: `Outline 3 actionable questions from ${cleanTitle}`,
          description: "Formulate specific problems or concepts to master.",
          estimatedMinutes: 15,
          tinyFirstAction: "Jot down the very first question on a blank document.",
          priority: "medium",
        },
      ],
      isAIGenerated: false,
    };
  }
}

// ---------------------------------------------------------------------------
// 3. Goal Breakdown
// ---------------------------------------------------------------------------

export async function breakdownGoalWorkspace(input: GoalBreakdownInput): Promise<GoalBreakdownOutput> {
  const cleanGoal = sanitizeUserInput(input.goalText, 300);
  const cleanContext = sanitizeUserInput(input.pageContext || "", 3000);
  const cleanConstraints = sanitizeUserInput(input.constraints || "", 300);

  if (!isGeminiConfigured()) {
    return {
      projectName: `${cleanGoal} Plan`,
      strategicAdvice: "Start with the smallest friction-free step to trigger initial dopamine momentum.",
      suggestions: [
        {
          temporaryId: "goal-step-1",
          title: `Identify core resources for ${cleanGoal}`,
          description: "Find the single best tutorial or reference guide.",
          estimatedMinutes: 10,
          tinyFirstAction: "Open a browser tab and search for the recommended roadmap.",
          priority: "high"
        },
        {
          temporaryId: "goal-step-2",
          title: `Create a dedicated study workspace or repository`,
          description: "Prepare the environment for hands-on practice.",
          estimatedMinutes: 15,
          tinyFirstAction: "Create a blank folder on your computer.",
          priority: "medium"
        }
      ],
      isAIGenerated: false
    };
  }

  const systemInstruction = `You are Fogg AI's Goal Deconstruction Strategist based on BJ Fogg's Behavior Model (B=MAP).
Transform broad, intimidating ambitions into small, executable sequential steps that eliminate starting paralysis.
Return strictly valid JSON matching the schema.`;

  const prompt = `Break down this goal into a practical starting plan:
${wrapUserContext({
  goal: cleanGoal,
  pageContext: cleanContext || "None",
  constraints: cleanConstraints || "Standard 15-minute daily focus"
})}`;

  try {
    const result = await generateStructuredContent<GoalBreakdownOutput>({
      prompt,
      systemInstruction,
      responseSchema: GOAL_BREAKDOWN_SCHEMA,
      temperature: 0.25
    });

    return {
      ...result,
      isAIGenerated: true
    };
  } catch (err: any) {
    console.warn("[WorkspaceAiService] Goal breakdown failed, using instant fallback:", err.message);
    return {
      projectName: `${cleanGoal} Plan`,
      strategicAdvice: "Start with the smallest friction-free step to trigger initial dopamine momentum.",
      suggestions: [
        {
          temporaryId: `goal-step-${Date.now()}-1`,
          title: `Identify core resources for ${cleanGoal}`,
          description: "Find the single best tutorial or reference guide.",
          estimatedMinutes: 10,
          tinyFirstAction: "Open a browser tab and search for the recommended roadmap.",
          priority: "high",
        },
        {
          temporaryId: `goal-step-${Date.now()}-2`,
          title: `Define definition of done for ${cleanGoal}`,
          description: "Write down the clear outcome that marks completion.",
          estimatedMinutes: 15,
          tinyFirstAction: "Write 2 bullet points describing the final outcome.",
          priority: "medium",
        },
      ],
      isAIGenerated: false,
    };
  }
}

// ---------------------------------------------------------------------------
// 4. Ask Question about Page
// ---------------------------------------------------------------------------

export async function askQuestionAboutPage(input: PageQuestionInput): Promise<PageQuestionOutput> {
  const cleanTitle = sanitizeUserInput(input.pageTitle, 200);
  const cleanContent = sanitizeUserInput(input.pageContent, 6000);
  const cleanQuestion = sanitizeUserInput(input.question, 500);

  if (!isGeminiConfigured()) {
    return {
      answer: `This page ("${cleanTitle}") focuses on structuring your notes and goals. You asked: "${cleanQuestion}". Once Gemini is configured, I can provide direct contextual answers synthesized from your notes.`,
      groundedInDocument: true,
      isAIGenerated: false
    };
  }

  const systemInstruction = `You are Fogg AI's Workspace Research Assistant.
Answer the user's question strictly using the provided page context.
If the document does not contain sufficient details to answer, state so honestly.
Never invent external facts. Be concise, direct, and helpful.`;

  const prompt = `Question: "${cleanQuestion}"

${wrapUserContext({
  pageTitle: cleanTitle,
  pageContent: cleanContent || "Empty document"
})}`;

  try {
    const reply = await generateChatContent({
      message: prompt,
      systemInstruction,
      temperature: 0.2
    });

    return {
      answer: reply,
      groundedInDocument: true,
      isAIGenerated: true
    };
  } catch (err: any) {
    return {
      answer: `Could not answer question based on document: ${err.message}`,
      groundedInDocument: false,
      isAIGenerated: false
    };
  }
}

// ---------------------------------------------------------------------------
// 5. Multimodal Document & Written Notes File Upload Processing
// ---------------------------------------------------------------------------

export interface UploadNotesInput {
  fileName: string;
  fileType?: string;
  base64Data: string;
}

export interface UploadNotesOutput {
  pageTitle: string;
  markdownContent: string;
  blocks: Array<{
    id: string;
    type: string;
    content: string;
  }>;
  suggestions: Array<{
    temporaryId: string;
    title: string;
    description: string;
    estimatedMinutes: number;
    tinyFirstAction: string;
  }>;
}

export function markdownToEditorBlocks(markdown: string): Array<{ id: string; type: string; content: string }> {
  const lines = markdown.split(/\r?\n/);
  const blocks: Array<{ id: string; type: string; content: string }> = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) continue;

    let type = "paragraph";
    let content = trimmed;

    if (trimmed.startsWith("### ")) {
      type = "heading_3";
      content = trimmed.slice(4).trim();
    } else if (trimmed.startsWith("## ")) {
      type = "heading_2";
      content = trimmed.slice(3).trim();
    } else if (trimmed.startsWith("# ")) {
      type = "heading_1";
      content = trimmed.slice(2).trim();
    } else if (trimmed.startsWith("- [ ] ") || trimmed.startsWith("- [x] ")) {
      type = "todo";
      content = trimmed.slice(6).trim();
    } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ") || trimmed.startsWith("• ")) {
      type = "bullet_list";
      content = trimmed.slice(2).trim();
    } else if (/^\d+\.\s/.test(trimmed)) {
      type = "numbered_list";
      content = trimmed.replace(/^\d+\.\s*/, "").trim();
    } else if (trimmed.startsWith("> ")) {
      type = "quote";
      content = trimmed.slice(2).trim();
    } else if (trimmed === "---" || trimmed === "***") {
      type = "divider";
      content = "";
    }

    blocks.push({
      id: `block-${Date.now()}-${i}`,
      type,
      content,
    });
  }

  if (blocks.length === 0) {
    blocks.push({
      id: `block-${Date.now()}-0`,
      type: "paragraph",
      content: markdown.trim() || "No text content found.",
    });
  }

  return blocks;
}

export function extractSuggestionsFromMarkdown(
  cleanTitle: string,
  markdown: string
): Array<{
  temporaryId: string;
  title: string;
  description: string;
  estimatedMinutes: number;
  tinyFirstAction: string;
}> {
  const suggestions: Array<{
    temporaryId: string;
    title: string;
    description: string;
    estimatedMinutes: number;
    tinyFirstAction: string;
  }> = [];

  const lines = markdown.split(/\r?\n/);
  let inActionSection = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/action|micro-step|to-do|todo/i.test(trimmed) && trimmed.startsWith("#")) {
      inActionSection = true;
      continue;
    }
    if (inActionSection && trimmed.startsWith("#")) {
      inActionSection = false;
    }

    if (inActionSection && (trimmed.startsWith("-") || trimmed.startsWith("*") || /^\d+\./.test(trimmed))) {
      const cleanText = trimmed.replace(/^[-*•\d.]+\s*(\[[ x]\])?\s*/i, "").trim();
      if (cleanText.length > 3 && suggestions.length < 5) {
        suggestions.push({
          temporaryId: `upload-sugg-${Date.now()}-${suggestions.length}`,
          title: cleanText,
          description: `Action extracted from ${cleanTitle}`,
          estimatedMinutes: 10,
          tinyFirstAction: `Start first 2 minutes of "${cleanText.slice(0, 30)}"`,
        });
      }
    }
  }

  if (suggestions.length === 0) {
    suggestions.push(
      {
        temporaryId: `upload-sugg-${Date.now()}-1`,
        title: `Read through and organize notes in "${cleanTitle}"`,
        description: "Review key sections and highlight priority concepts.",
        estimatedMinutes: 10,
        tinyFirstAction: "Open the page and read the first 2 sections",
      },
      {
        temporaryId: `upload-sugg-${Date.now()}-2`,
        title: `Highlight 3 critical takeaways from "${cleanTitle}"`,
        description: "Synthesize the core message or next steps.",
        estimatedMinutes: 10,
        tinyFirstAction: "Write down the #1 main takeaway",
      }
    );
  }

  return suggestions;
}

export async function processUploadedNotesFile(
  input: UploadNotesInput
): Promise<UploadNotesOutput> {
  const fileName = sanitizeUserInput(input.fileName || "Uploaded Notes", 120);
  const cleanTitle = fileName.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ").trim() || "Uploaded Notes";
  const capitalizedTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);

  let base64 = input.base64Data || "";
  let detectedMime = input.fileType || "";
  if (base64.includes(";base64,")) {
    const split = base64.split(";base64,");
    if (!detectedMime && split[0].startsWith("data:")) {
      detectedMime = split[0].replace("data:", "");
    }
    base64 = split[1];
  }

  const isPdf = detectedMime.includes("pdf") || fileName.toLowerCase().endsWith(".pdf");
  const isImage = detectedMime.startsWith("image/") || /\.(png|jpg|jpeg|webp)$/i.test(fileName);
  const isText = detectedMime.startsWith("text/") || /\.(txt|md|markdown)$/i.test(fileName);

  let markdownContent = "";

  if (isText) {
    try {
      markdownContent = Buffer.from(base64, "base64").toString("utf-8");
    } catch {
      markdownContent = `# ${capitalizedTitle}\n\nCould not decode plain text content.`;
    }
  } else if ((isPdf || isImage) && isGeminiConfigured()) {
    const mimeType = isPdf
      ? "application/pdf"
      : detectedMime.startsWith("image/")
      ? detectedMime
      : "image/jpeg";

    const prompt = `Transcribe, structure, and convert this uploaded file ("${fileName}") into high-quality, professional Markdown notes.
- Accurately transcribe all handwritten or printed notes, lecture notes, textbook passages, equations, and diagrams.
- Use structured headings (#, ##, ###), bullet points, and clean formatting.
- At the end, include a section:
## 🎯 Key Action Items & Micro-Steps
List 3-5 immediate bite-sized actions to take, each starting with an active verb and estimated duration (e.g., 5-10m).`;

    try {
      markdownContent = await processMultimodalDocument({
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64,
            },
          },
        ],
        prompt,
      });
    } catch (err: any) {
      console.warn("[WorkspaceAiService] Multimodal document transcription failed:", err.message);
      markdownContent = `# ${capitalizedTitle}\n\n> 📄 File: ${fileName}\n\nAutomated AI transcription encountered an error: ${err.message}. You can manually edit or expand these notes below.\n\n## Notes\n- [Type notes here...]`;
    }
  } else {
    markdownContent = `# ${capitalizedTitle}

> 📄 File attached: ${fileName} (${new Date().toLocaleDateString()})

${
  !isGeminiConfigured()
    ? "⚠️ *Gemini API is not configured. Add your GEMINI_API_KEY in .env to enable instant handwriting OCR and PDF transcription.*"
    : "Document received and attached to workspace."
}

## 📝 Document Notes
- [Click to start writing or reviewing notes...]

## 🎯 Key Action Items & Micro-Steps
- Review ${capitalizedTitle} notes and highlight key concepts
- Write 3 focus questions based on this document`;
  }

  const blocks = markdownToEditorBlocks(markdownContent);
  const suggestions = extractSuggestionsFromMarkdown(capitalizedTitle, markdownContent);

  return {
    pageTitle: capitalizedTitle,
    markdownContent,
    blocks,
    suggestions,
  };
}
