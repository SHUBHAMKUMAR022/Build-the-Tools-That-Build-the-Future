import { Type } from "@google/genai";
import type { SimulateRequestPayload, SupportedLanguage } from "@/types/analysis";

/**
 * Returns the default unit test framework name for a given programming language.
 */
export function defaultFrameworkFor(language: SupportedLanguage): string {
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
 * Builds the structured analysis prompt sent to Gemini for pre-deployment inspection.
 */
export function buildSimulationPrompt(payload: SimulateRequestPayload): string {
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

/**
 * Strict JSON schema passed to Gemini's structured output configuration.
 */
export const SIMULATION_RESPONSE_SCHEMA = {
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
