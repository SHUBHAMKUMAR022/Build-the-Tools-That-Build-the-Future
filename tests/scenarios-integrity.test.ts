import { describe, expect, it } from "vitest";
import { buildDemoSimulation, PRESET_SCENARIOS } from "@/lib/scenarios";

describe("Preset scenarios & mock report integrity", () => {
  it("exposes 8 unique multi-language scenarios with distinct Before and After code", () => {
    expect(PRESET_SCENARIOS).toHaveLength(8);

    const ids = new Set<string>();
    const languages = new Set<string>();

    for (const scenario of PRESET_SCENARIOS) {
      expect(ids.has(scenario.id)).toBe(false);
      ids.add(scenario.id);
      languages.add(scenario.language);

      expect(scenario.title.trim().length).toBeGreaterThan(3);
      expect(scenario.subtitle.trim().length).toBeGreaterThan(5);
      expect(scenario.tags.length).toBeGreaterThan(0);
      expect(scenario.beforeCode.trim().length).toBeGreaterThan(30);
      expect(scenario.afterCode.trim().length).toBeGreaterThan(30);
      expect(scenario.beforeCode).not.toBe(scenario.afterCode);
    }

    expect(languages).toEqual(
      new Set(["TypeScript", "Python", "JavaScript", "Go", "Java"])
    );
  });

  it("produces complete Mermaid graphs, exploits, patches, unit tests, and checklists for all 8 scenarios", () => {
    for (const scenario of PRESET_SCENARIOS) {
      const report = buildDemoSimulation({
        language: scenario.language,
        beforeCode: scenario.beforeCode,
        afterCode: scenario.afterCode,
        scenarioId: scenario.id,
        sourceLabel: scenario.title,
      });

      expect(report.mode).toBe("demo");
      expect(report.mermaidGraph.startsWith("flowchart ")).toBe(true);
      expect(report.mermaidGraph).toContain("-->");
      expect(report.breakingChanges.length).toBeGreaterThanOrEqual(1);
      expect(report.chaosExploits.length).toBeGreaterThanOrEqual(2);
      expect(report.healedCode.trim().length).toBeGreaterThan(40);
      expect(report.healedCode).not.toBe(scenario.afterCode);
      expect(report.regressionTests.trim().length).toBeGreaterThan(40);
      expect(report.checklist.length).toBeGreaterThanOrEqual(4);

      const categories = new Set(report.checklist.map((item) => item.category));
      expect(categories.has("Security")).toBe(true);
      expect(categories.has("Complexity")).toBe(true);
      expect(categories.has("Error Handling")).toBe(true);
      expect(categories.has("Maintainability")).toBe(true);
    }
  });
});
