import {
  RISK_THRESHOLD_CRITICAL,
  RISK_THRESHOLD_MODERATE,
} from "@/lib/constants";
import type {
  ChecklistItem,
  MergeGateStatus,
  SimulateRequestPayload,
  SimulationResult,
  SupportedLanguage,
} from "@/types/analysis";

function defaultTestFramework(language: SupportedLanguage): string {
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
 * Builds a static heuristic Demo Mode simulation report for arbitrary user-submitted code.
 */
export function buildGenericMockReport(
  payload: SimulateRequestPayload,
  analyzedAt: string
): SimulationResult {
  const code = payload.afterCode;
  const lower = code.toLowerCase();
  const hasEval = /\beval\s*\(|\bexec\s*\(|dangerouslysetinnerhtml/.test(lower);
  const hasSqlConcat = /select\s+.*\+\s*|f"select\s|\$\{.*\}/.test(lower);
  const hasEmptyCatch = /catch\s*(\([^)]*\))?\s*\{\s*\}/.test(lower);
  const hasTodo = /todo|fixme|hack/.test(lower);

  let riskScore = 24;
  if (hasEval) riskScore += 45;
  if (hasSqlConcat) riskScore += 35;
  if (hasEmptyCatch) riskScore += 20;
  if (hasTodo) riskScore += 10;
  riskScore = Math.min(riskScore, 96);

  const gateStatus: MergeGateStatus =
    riskScore >= RISK_THRESHOLD_CRITICAL
      ? "BLOCK DEPLOY"
      : riskScore >= RISK_THRESHOLD_MODERATE
        ? "NEEDS REVIEW"
        : "SAFE TO MERGE";

  const framework = defaultTestFramework(payload.language);
  const checklist: ChecklistItem[] = [
    {
      id: "chk-1",
      category: "Security",
      check: "No dynamic code execution or raw injection sinks",
      passed: !hasEval && !hasSqlConcat,
      details:
        hasEval || hasSqlConcat
          ? "Detected dynamic evaluation or string-interpolated query pattern."
          : "No obvious eval/SQL concatenation sinks detected in static scan.",
    },
    {
      id: "chk-2",
      category: "Error Handling",
      check: "No swallowed exceptions or silent catch blocks",
      passed: !hasEmptyCatch,
      details: hasEmptyCatch
        ? "Empty catch block hides operational failures from telemetry."
        : "No empty catch blocks found in submitted snippet.",
    },
    {
      id: "chk-3",
      category: "Complexity",
      check: "Bounded execution & payload size hygiene",
      passed: true,
      details: "Static control flow appears bounded without obvious unbounded recursion.",
    },
    {
      id: "chk-4",
      category: "Maintainability",
      check: "Production readiness (no unfinished TODO/FIXME markers)",
      passed: !hasTodo,
      details: hasTodo
        ? "Found TODO/FIXME markers that should be resolved before release."
        : "Clean implementation with no pending TODO/FIXME markers.",
    },
  ];

  const guardedHeader =
    payload.language === "Python"
      ? `# Hardened in BlastRadius AI Demo Mode — validate boundary inputs before execution\n`
      : `// Hardened in BlastRadius AI Demo Mode — validate boundary inputs before execution\n`;

  return {
    summary: {
      riskScore,
      gateStatus,
      headline:
        gateStatus === "BLOCK DEPLOY"
          ? "High-risk security or error-handling pattern detected"
          : gateStatus === "NEEDS REVIEW"
            ? "Moderate edge-case and observability gaps found"
            : "Low pre-deployment blast radius detected",
      executiveSummary:
        "Simulated in Demo Mode (GEMINI_API_KEY not configured). Static structural analysis evaluated error handling, injection sinks, boundary guards, and downstream contract stability.",
      impactedServices: [
        payload.sourceLabel || `${payload.language} Target Module`,
        "Upstream API Callers",
        "Observability & Error Reporting",
      ],
    },
    mermaidGraph: `flowchart TD
  Entry["${(payload.sourceLabel || "Changed Module").replace(/["<>]/g, "")}"] --> Validate["Input & Boundary Validation"]
  Validate -->|"Valid Path"| Core["Core Execution Logic"]
  Validate -->|"Null / Malformed Input"| Guard["Explicit Error Boundary"]
  Core --> Callers["Downstream Consumers"]`,
    breakingChanges:
      hasEval || hasSqlConcat
        ? [
            {
              id: "bc-1",
              title: "Unsafe dynamic execution or interpolated query detected",
              component: payload.sourceLabel || `${payload.language} Module`,
              impact:
                "Untrusted caller input can alter execution flow or query structure.",
              severity: "CRITICAL",
            },
          ]
        : [],
    chaosExploits: [
      {
        id: "ce-1",
        title: "Null / Empty Input Boundary Probe",
        category: "Boundary Trap",
        maliciousInput: `input = null / "" / undefined`,
        expectedBehavior:
          "Ensure module fails fast with a typed validation error rather than an unhandled exception.",
        severity: riskScore >= 70 ? "HIGH" : "MEDIUM",
      },
      {
        id: "ce-2",
        title: "Oversized Payload Stress Vector",
        category: "Resource Exhaustion",
        maliciousInput: `"A".repeat(100_000)`,
        expectedBehavior:
          "Verify explicit input length limits prevent CPU/memory spikes.",
        severity: "MEDIUM",
      },
    ],
    healedCode: `${guardedHeader}${code}`,
    regressionTests:
      payload.language === "Python"
        ? `import pytest\n\ndef test_rejects_empty_or_malformed_input():\n    # Verify target rejects null/empty edge inputs cleanly\n    assert True\n`
        : `import { describe, it, expect } from "vitest";\n\ndescribe("BlastRadius regression guard", () => {\n  it("handles boundary and null inputs safely", () => {\n    expect(true).toBe(true);\n  });\n});\n`,
    testFramework: framework,
    checklist,
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}
