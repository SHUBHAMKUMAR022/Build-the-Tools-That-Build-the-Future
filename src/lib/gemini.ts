import { GoogleGenAI, Type } from "@google/genai";
import { buildDemoSimulation } from "@/lib/demo-fallback";
import { sanitizeMermaidSyntax } from "@/lib/mermaid";
import type {
  BreakingChange,
  ChaosExploit,
  ChecklistCategory,
  ChecklistItem,
  MergeGateStatus,
  SeverityLevel,
  SimulateRequestPayload,
  SimulationResult,
  SupportedLanguage,
} from "@/types/analysis";

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

const SEVERITIES: readonly SeverityLevel[] = [
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
] as const;

const GATE_STATUSES: readonly MergeGateStatus[] = [
  "SAFE TO MERGE",
  "NEEDS REVIEW",
  "BLOCK DEPLOY",
] as const;

const CHECKLIST_CATEGORIES: readonly ChecklistCategory[] = [
  "Security",
  "Complexity",
  "Error Handling",
  "Maintainability",
] as const;

function clampRiskScore(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 50;
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

function normalizeGateStatus(
  value: unknown,
  riskScore: number
): MergeGateStatus {
  if (
    typeof value === "string" &&
    (GATE_STATUSES as readonly string[]).includes(value)
  ) {
    return value as MergeGateStatus;
  }
  if (riskScore >= 70) return "BLOCK DEPLOY";
  if (riskScore >= 35) return "NEEDS REVIEW";
  return "SAFE TO MERGE";
}

function normalizeSeverity(value: unknown): SeverityLevel {
  if (
    typeof value === "string" &&
    (SEVERITIES as readonly string[]).includes(value.toUpperCase())
  ) {
    return value.toUpperCase() as SeverityLevel;
  }
  return "MEDIUM";
}

function normalizeCategory(value: unknown): ChecklistCategory {
  if (
    typeof value === "string" &&
    (CHECKLIST_CATEGORIES as readonly string[]).includes(value)
  ) {
    return value as ChecklistCategory;
  }
  return "Security";
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0
    ? value
    : fallback;
}

function defaultFrameworkFor(language: SupportedLanguage): string {
  switch (language) {
    case "Python":
      return "Pytest";
    case "Go":
      return "go test";
    case "Java":
      return "JUnit 5";
    default:
      return "Vitest";
  }
}

/**
 * Parses and normalizes a raw JSON response string from Gemini into a strictly typed SimulationResult.
 * Throws if the payload is not valid JSON or lacks core structural fields.
 */
export function parseGeminiSimulationResponse(
  rawText: string,
  language: SupportedLanguage,
  modelUsed: string
): SimulationResult {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  const parsed: unknown = JSON.parse(cleaned);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Gemini response JSON root must be an object.");
  }

  const root = parsed as Record<string, unknown>;
  const rawSummary =
    typeof root.summary === "object" &&
    root.summary !== null &&
    !Array.isArray(root.summary)
      ? (root.summary as Record<string, unknown>)
      : {};

  const riskScore = clampRiskScore(rawSummary.riskScore);
  const gateStatus = normalizeGateStatus(rawSummary.gateStatus, riskScore);

  const impactedServices = Array.isArray(rawSummary.impactedServices)
    ? rawSummary.impactedServices
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        .slice(0, 12)
    : ["Target Module"];

  const breakingChanges: BreakingChange[] = Array.isArray(root.breakingChanges)
    ? root.breakingChanges
        .filter(
          (item): item is Record<string, unknown> =>
            typeof item === "object" && item !== null && !Array.isArray(item)
        )
        .map((item, idx) => ({
          id: asString(item.id, `bc-${idx + 1}`),
          title: asString(item.title, "Potential breaking change"),
          component: asString(item.component, "Target module"),
          impact: asString(item.impact, "Downstream caller contract may break."),
          severity: normalizeSeverity(item.severity),
        }))
    : [];

  const chaosExploits: ChaosExploit[] = Array.isArray(root.chaosExploits)
    ? root.chaosExploits
        .filter(
          (item): item is Record<string, unknown> =>
            typeof item === "object" && item !== null && !Array.isArray(item)
        )
        .map((item, idx) => ({
          id: asString(item.id, `ce-${idx + 1}`),
          title: asString(item.title, "Adversarial edge-case vector"),
          category: asString(item.category, "Edge Case"),
          maliciousInput: asString(item.maliciousInput, "null / boundary payload"),
          expectedBehavior: asString(
            item.expectedBehavior,
            "Unhandled failure or unexpected state transition."
          ),
          severity: normalizeSeverity(item.severity),
        }))
    : [];

  const checklist: ChecklistItem[] = Array.isArray(root.checklist)
    ? root.checklist
        .filter(
          (item): item is Record<string, unknown> =>
            typeof item === "object" && item !== null && !Array.isArray(item)
        )
        .map((item, idx) => ({
          id: asString(item.id, `chk-${idx + 1}`),
          category: normalizeCategory(item.category),
          check: asString(item.check, "Engineering readiness audit"),
          passed: Boolean(item.passed),
          details: asString(item.details, "Verified by static & chaos inspection."),
        }))
    : [];

  const healedCode = asString(
    root.healedCode,
    "// No automated patch required."
  );
  const regressionTests = asString(
    root.regressionTests,
    "// No regression tests generated."
  );

  return {
    summary: {
      riskScore,
      gateStatus,
      headline: asString(
        rawSummary.headline,
        "Pre-deployment impact & chaos analysis complete"
      ),
      executiveSummary: asString(
        rawSummary.executiveSummary,
        "BlastRadius AI analyzed the submitted code for breaking changes, adversarial inputs, and production readiness."
      ),
      impactedServices:
        impactedServices.length > 0 ? impactedServices : ["Target Module"],
    },
    mermaidGraph: sanitizeMermaidSyntax(
      asString(
        root.mermaidGraph,
        "flowchart TD\n  Entry[Target Module] --> Callers[Downstream Callers]"
      )
    ),
    breakingChanges,
    chaosExploits,
    healedCode,
    regressionTests,
    testFramework: asString(
      root.testFramework,
      defaultFrameworkFor(language)
    ),
    checklist,
    mode: "live",
    modelUsed,
    analyzedAt: new Date().toISOString(),
  };
}

function buildSimulationPrompt(payload: SimulateRequestPayload): string {
  const hasBefore = payload.beforeCode.trim().length > 0;
  return [
    `You are BlastRadius AI, a principal staff security & reliability engineer performing a pre-deployment blast-radius, adversarial chaos, and self-healing audit.`,
    `Language: ${payload.language}`,
    payload.sourceLabel ? `Source: ${payload.sourceLabel}` : "",
    ``,
    hasBefore
      ? `Analyze the BEFORE vs AFTER code diff below:`
      : `Analyze the target ${payload.language} code below:`,
    ``,
    hasBefore ? `=== BEFORE CODE ===\n${payload.beforeCode}\n` : "",
    `=== TARGET / AFTER CODE ===\n${payload.afterCode}`,
    ``,
    `Return ONE strict JSON object covering:`,
    `1. summary: riskScore (0-100 integer), gateStatus ("SAFE TO MERGE" | "NEEDS REVIEW" | "BLOCK DEPLOY"), headline, executiveSummary, impactedServices (array of strings).`,
    `2. mermaidGraph: valid Mermaid flowchart TD syntax (no HTML tags, no click directives, no script/javascript URIs) showing callers, mutated state, and failure blast radius.`,
    `3. breakingChanges: concrete breaking contract/behavioral changes.`,
    `4. chaosExploits: concrete adversarial/edge inputs (null/NaN, injection, concurrency races, overflows) with maliciousInput, expectedBehavior, category, severity.`,
    `5. healedCode: full drop-in hardened replacement for the TARGET/AFTER code fixing every discovered flaw.`,
    `6. regressionTests: ready-to-run ${defaultFrameworkFor(payload.language)} tests targeting the chaos exploits.`,
    `7. testFramework: "${defaultFrameworkFor(payload.language)}".`,
    `8. checklist: audit items across Security, Complexity, Error Handling, and Maintainability.`,
  ]
    .filter(Boolean)
    .join("\n");
}

const SIMULATION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.OBJECT,
      properties: {
        riskScore: { type: Type.INTEGER },
        gateStatus: { type: Type.STRING },
        headline: { type: Type.STRING },
        executiveSummary: { type: Type.STRING },
        impactedServices: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        "riskScore",
        "gateStatus",
        "headline",
        "executiveSummary",
        "impactedServices",
      ],
    },
    mermaidGraph: { type: Type.STRING },
    breakingChanges: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          component: { type: Type.STRING },
          impact: { type: Type.STRING },
          severity: { type: Type.STRING },
        },
        required: ["id", "title", "component", "impact", "severity"],
      },
    },
    chaosExploits: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          category: { type: Type.STRING },
          maliciousInput: { type: Type.STRING },
          expectedBehavior: { type: Type.STRING },
          severity: { type: Type.STRING },
        },
        required: [
          "id",
          "title",
          "category",
          "maliciousInput",
          "expectedBehavior",
          "severity",
        ],
      },
    },
    healedCode: { type: Type.STRING },
    regressionTests: { type: Type.STRING },
    testFramework: { type: Type.STRING },
    checklist: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          category: { type: Type.STRING },
          check: { type: Type.STRING },
          passed: { type: Type.BOOLEAN },
          details: { type: Type.STRING },
        },
        required: ["id", "category", "check", "passed", "details"],
      },
    },
  },
  required: [
    "summary",
    "mermaidGraph",
    "breakingChanges",
    "chaosExploits",
    "healedCode",
    "regressionTests",
    "testFramework",
    "checklist",
  ],
};

/**
 * Executes a single structured JSON simulation via Google Gemini (@google/genai)
 * strictly on the server. Automatically falls back to Demo Mode if GEMINI_API_KEY
 * is not configured or if the upstream request fails.
 */
export async function runBlastRadiusSimulation(
  payload: SimulateRequestPayload
): Promise<SimulationResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return buildDemoSimulation(payload);
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: buildSimulationPrompt(payload),
      config: {
        responseMimeType: "application/json",
        responseSchema: SIMULATION_RESPONSE_SCHEMA,
        temperature: 0.2,
      },
    });

    const rawText = response.text;
    if (!rawText) {
      return buildDemoSimulation(payload);
    }

    return parseGeminiSimulationResponse(rawText, payload.language, model);
  } catch {
    return buildDemoSimulation(payload);
  }
}
