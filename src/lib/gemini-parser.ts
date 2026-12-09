import {
  RISK_THRESHOLD_CRITICAL,
  RISK_THRESHOLD_MODERATE,
} from "@/lib/constants";
import { defaultFrameworkFor } from "@/lib/gemini-schema";
import { sanitizeMermaidSyntax } from "@/lib/mermaid";
import type {
  BreakingChange,
  ChaosExploit,
  ChecklistCategory,
  ChecklistItem,
  MergeGateStatus,
  SeverityLevel,
  SimulationResult,
  SupportedLanguage,
} from "@/types/analysis";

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
  if (riskScore >= RISK_THRESHOLD_CRITICAL) return "BLOCK DEPLOY";
  if (riskScore >= RISK_THRESHOLD_MODERATE) return "NEEDS REVIEW";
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

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Parses and normalizes a raw JSON response string from Gemini into a strictly typed SimulationResult.
 * Throws if the payload is not valid JSON or lacks an object root.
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
  if (!isPlainRecord(parsed)) {
    throw new Error("Gemini response JSON root must be an object.");
  }

  const rawSummary = isPlainRecord(parsed.summary) ? parsed.summary : {};
  const riskScore = clampRiskScore(rawSummary.riskScore);
  const gateStatus = normalizeGateStatus(rawSummary.gateStatus, riskScore);

  const impactedServices = Array.isArray(rawSummary.impactedServices)
    ? rawSummary.impactedServices
        .filter(
          (item): item is string =>
            typeof item === "string" && item.trim().length > 0
        )
        .slice(0, 12)
    : ["Target Module"];

  const breakingChanges: BreakingChange[] = Array.isArray(parsed.breakingChanges)
    ? parsed.breakingChanges.filter(isPlainRecord).map((item, idx) => ({
        id: asString(item.id, `bc-${idx + 1}`),
        title: asString(item.title, "Potential breaking change"),
        component: asString(item.component, "Target module"),
        impact: asString(item.impact, "Downstream caller contract may break."),
        severity: normalizeSeverity(item.severity),
      }))
    : [];

  const chaosExploits: ChaosExploit[] = Array.isArray(parsed.chaosExploits)
    ? parsed.chaosExploits.filter(isPlainRecord).map((item, idx) => ({
        id: asString(item.id, `ce-${idx + 1}`),
        title: asString(item.title, "Adversarial edge-case vector"),
        category: asString(item.category, "Edge Case"),
        maliciousInput: asString(
          item.maliciousInput,
          "null / boundary payload"
        ),
        expectedBehavior: asString(
          item.expectedBehavior,
          "Unhandled failure or unexpected state transition."
        ),
        severity: normalizeSeverity(item.severity),
      }))
    : [];

  const checklist: ChecklistItem[] = Array.isArray(parsed.checklist)
    ? parsed.checklist.filter(isPlainRecord).map((item, idx) => ({
        id: asString(item.id, `chk-${idx + 1}`),
        category: normalizeCategory(item.category),
        check: asString(item.check, "Engineering readiness audit"),
        passed: Boolean(item.passed),
        details: asString(
          item.details,
          "Verified by static & chaos inspection."
        ),
      }))
    : [];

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
        parsed.mermaidGraph,
        "flowchart TD\n  Entry[Target Module] --> Callers[Downstream Callers]"
      )
    ),
    breakingChanges,
    chaosExploits,
    healedCode: asString(parsed.healedCode, "// No automated patch required."),
    regressionTests: asString(
      parsed.regressionTests,
      "// No regression tests generated."
    ),
    testFramework: asString(
      parsed.testFramework,
      defaultFrameworkFor(language)
    ),
    checklist,
    mode: "live",
    modelUsed,
    analyzedAt: new Date().toISOString(),
  };
}
