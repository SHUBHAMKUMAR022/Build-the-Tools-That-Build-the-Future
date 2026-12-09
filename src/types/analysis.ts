export type SupportedLanguage =
  | "TypeScript"
  | "Python"
  | "JavaScript"
  | "Go"
  | "Java";

export type InputMode = "diff" | "single" | "github";

export type MergeGateStatus = "SAFE TO MERGE" | "NEEDS REVIEW" | "BLOCK DEPLOY";

export type SeverityLevel = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

export type ChecklistCategory =
  | "Security"
  | "Complexity"
  | "Error Handling"
  | "Maintainability";

export interface BreakingChange {
  id: string;
  title: string;
  component: string;
  impact: string;
  severity: SeverityLevel;
}

export interface ChaosExploit {
  id: string;
  title: string;
  category: string;
  maliciousInput: string;
  expectedBehavior: string;
  severity: SeverityLevel;
}

export interface ChecklistItem {
  id: string;
  category: ChecklistCategory;
  check: string;
  passed: boolean;
  details: string;
}

export interface SimulationSummary {
  riskScore: number;
  gateStatus: MergeGateStatus;
  headline: string;
  executiveSummary: string;
  impactedServices: string[];
}

export interface SimulationResult {
  summary: SimulationSummary;
  mermaidGraph: string;
  breakingChanges: BreakingChange[];
  chaosExploits: ChaosExploit[];
  healedCode: string;
  regressionTests: string;
  testFramework: string;
  checklist: ChecklistItem[];
  mode: "live" | "demo";
  modelUsed: string;
  analyzedAt: string;
}

export interface SimulateRequestPayload {
  language: SupportedLanguage;
  beforeCode: string;
  afterCode: string;
  scenarioId?: string;
  sourceLabel?: string;
}

export interface PresetScenario {
  id: string;
  title: string;
  subtitle: string;
  language: SupportedLanguage;
  beforeCode: string;
  afterCode: string;
  tags: string[];
}
