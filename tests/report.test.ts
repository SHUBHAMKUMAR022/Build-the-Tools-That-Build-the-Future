import { describe, expect, it } from "vitest";
import { buildDemoSimulation } from "@/lib/demo-fallback";
import { generateCiGateYaml, generateMarkdownReport } from "@/lib/report";
import { PRESET_SCENARIOS } from "@/lib/scenarios";

describe("generateCiGateYaml", () => {
  it("generates a GitHub Actions workflow calling /api/simulate and blocking on BLOCK_DEPLOY", () => {
    const yaml = generateCiGateYaml("Python");

    expect(yaml).toContain("name: BlastRadius Pre-Deploy Gate");
    expect(yaml).toContain("/api/simulate");
    expect(yaml).toContain('\\"language\\":\\"Python\\"');
    expect(yaml).toContain('if [ "$verdict" = "BLOCK_DEPLOY" ]; then');
    expect(yaml).toContain("exit 1");
  });
});

describe("generateMarkdownReport", () => {
  it("produces a complete Markdown PR review report with escaped table cells", () => {
    const scenario = PRESET_SCENARIOS[2]; // Cart Pricing (Python)
    const result = buildDemoSimulation({
      language: scenario.language,
      beforeCode: scenario.beforeCode,
      afterCode: scenario.afterCode,
      scenarioId: scenario.id,
      sourceLabel: scenario.title,
    });

    result.checklist.push({
      id: "chk-pipe",
      category: "Security",
      check: "Reject a | b pipe chars",
      passed: true,
      details: "Handles | safely",
    });

    const md = generateMarkdownReport(result, {
      language: scenario.language,
      sourceLabel: scenario.title,
    });

    expect(md).toContain("# BlastRadius AI — Pre-Deployment Risk & Chaos Audit");
    expect(md).toContain("**Merge Gate:** `BLOCK DEPLOY`");
    expect(md).toContain("```mermaid");
    expect(md).toContain("```python");
    expect(md).toContain("Pytest");
    expect(md).toContain("Reject a \\| b pipe chars");
    expect(md).toContain("Handles \\| safely");
    expect(md).toContain("CI/CD Gatekeeper Integration");
    expect(md).toContain("BlastRadius Pre-Deploy Gate");
    expect(md).toContain("BLOCK_DEPLOY");
  });
});
