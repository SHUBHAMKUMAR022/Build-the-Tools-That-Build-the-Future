import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BlastRadiusStudio } from "@/components/BlastRadiusStudio";
import { LifecycleTabs } from "@/components/LifecycleTabs";
import { TelemetryHeader } from "@/components/TelemetryHeader";
import { buildDemoSimulation, PRESET_SCENARIOS } from "@/lib/scenarios";

describe("LifecycleTabs & BlastRadiusStudio accessibility and interaction", () => {
  const scenario = PRESET_SCENARIOS[0];
  const result = buildDemoSimulation({
    language: scenario.language,
    beforeCode: scenario.beforeCode,
    afterCode: scenario.afterCode,
    scenarioId: scenario.id,
    sourceLabel: scenario.title,
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders simplified WAI-ARIA tablist, 4-stage lifecycle bar, and Left/Right/End/Home keyboard navigation", () => {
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

    // ArrowRight moves forward to Bug & Exploit Tests
    fireEvent.keyDown(tabs[0], { key: "ArrowRight" });
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getByText(/Edge-Case & Security Exploits/i)
    ).toBeInTheDocument();

    // ArrowLeft moves back to Impact Map
    fireEvent.keyDown(tabs[1], { key: "ArrowLeft" });
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");

    // End jumps to Readiness Check
    fireEvent.keyDown(tabs[0], { key: "End" });
    expect(tabs[4]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText(/Production Readiness Check/i)).toBeInTheDocument();

    // Home returns to Impact Map
    fireEvent.keyDown(tabs[4], { key: "Home" });
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
  });

  it("supports Copy CI Gate (.yml) and Export PR Report (.md) in TelemetryHeader", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    const createObjectUrlMock = vi.fn().mockReturnValue("blob:mock-report");
    const revokeObjectUrlMock = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: createObjectUrlMock,
      revokeObjectURL: revokeObjectUrlMock,
    });
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    render(
      <TelemetryHeader
        result={result}
        language={scenario.language}
        sourceLabel={scenario.title}
      />
    );

    expect(screen.getByText("2. Review AI Impact Report")).toBeInTheDocument();
    expect(screen.getByText("BLOCK DEPLOY")).toBeInTheDocument();
    expect(screen.getByText("Demo Mode")).toBeInTheDocument();

    const copyButton = screen.getByRole("button", { name: /Copy CI Gate/i });
    await act(async () => {
      fireEvent.click(copyButton);
    });
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock.mock.calls[0]?.[0]).toContain("BLOCK_DEPLOY");
    expect(screen.getByText("Copied CI Gate")).toBeInTheDocument();

    const exportButton = screen.getByRole("button", {
      name: /Export PR Report/i,
    });
    fireEvent.click(exportButton);
    expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlMock).toHaveBeenCalledWith("blob:mock-report");
  });

  it("renders Skip to main content link and switches scenarios via /api/simulate", async () => {
    const secondScenario = PRESET_SCENARIOS[1];
    const secondResult = buildDemoSimulation({
      language: secondScenario.language,
      beforeCode: secondScenario.beforeCode,
      afterCode: secondScenario.afterCode,
      scenarioId: secondScenario.id,
      sourceLabel: secondScenario.title,
    });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(secondResult), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <BlastRadiusStudio initialScenario={scenario} initialResult={result} />
    );

    const skipLink = screen.getByRole("link", {
      name: /Skip to main content/i,
    });
    expect(skipLink).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");

    const jwtScenarioBtn = screen.getByRole("button", {
      name: /JWT Auth Middleware Change/i,
    });
    fireEvent.click(jwtScenarioBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(
        screen.getByText(secondResult.summary.headline)
      ).toBeInTheDocument();
    });
  });
});
