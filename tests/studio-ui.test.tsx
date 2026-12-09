import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LifecycleTabs } from "@/components/LifecycleTabs";
import { TelemetryHeader } from "@/components/TelemetryHeader";
import { buildDemoSimulation } from "@/lib/demo-fallback";
import { PRESET_SCENARIOS } from "@/lib/scenarios";

describe("LifecycleTabs accessibility and interaction", () => {
  const scenario = PRESET_SCENARIOS[0];
  const result = buildDemoSimulation({
    language: scenario.language,
    beforeCode: scenario.beforeCode,
    afterCode: scenario.afterCode,
    scenarioId: scenario.id,
    sourceLabel: scenario.title,
  });

  it("renders simplified WAI-ARIA tablist, 4-stage lifecycle bar, and keyboard navigation", () => {
    render(<LifecycleTabs result={result} submittedCode={scenario.afterCode} />);

    const lifecycleNav = screen.getByRole("navigation", {
      name: /Engineering Lifecycle Stages/i,
    });
    expect(lifecycleNav).toBeInTheDocument();
    expect(screen.getByText(/Develop:/i)).toBeInTheDocument();
    expect(screen.getByText(/Test:/i)).toBeInTheDocument();
    expect(screen.getByText(/Maintain:/i)).toBeInTheDocument();
    expect(screen.getByText(/Deploy:/i)).toBeInTheDocument();

    const tablist = screen.getByRole("tablist", {
      name: /Engineering Lifecycle Tabs/i,
    });
    expect(tablist).toBeInTheDocument();

    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(5);
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      "Impact Map",
      "Bug & Exploit Tests",
      "Auto-Fix Diff",
      "Unit Tests",
      "Readiness Check",
    ]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");

    // ArrowRight moves to Bug & Exploit Tests
    fireEvent.keyDown(tabs[0], { key: "ArrowRight" });
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getByText(/Edge-Case & Security Exploits/i)
    ).toBeInTheDocument();

    // End jumps to Readiness Check
    fireEvent.keyDown(tabs[1], { key: "End" });
    expect(tabs[4]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText(/Production Readiness Check/i)).toBeInTheDocument();

    // Home returns to Impact Map
    fireEvent.keyDown(tabs[4], { key: "Home" });
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
  });

  it("renders TelemetryHeader with RiskGauge, step badge, gate badge, and Demo Mode pill", () => {
    render(
      <TelemetryHeader
        result={result}
        language={scenario.language}
        sourceLabel={scenario.title}
      />
    );

    expect(
      screen.getByText("2. Review AI Impact Report")
    ).toBeInTheDocument();
    expect(screen.getByText("BLOCK DEPLOY")).toBeInTheDocument();
    expect(screen.getByText("Demo Mode")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Copy CI Gate/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Export PR Report/i })
    ).toBeInTheDocument();
  });
});
