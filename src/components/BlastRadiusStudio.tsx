"use client";

import React, { useState } from "react";
import { ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { InputCommandPane } from "@/components/InputCommandPane";
import { LifecycleTabs } from "@/components/LifecycleTabs";
import { TelemetryHeader } from "@/components/TelemetryHeader";
import { findScenarioById } from "@/lib/scenarios";
import type {
  InputMode,
  PresetScenario,
  SimulationResult,
  SupportedLanguage,
} from "@/types/analysis";

interface BlastRadiusStudioProps {
  initialScenario: PresetScenario;
  initialResult: SimulationResult;
}

export function BlastRadiusStudio({
  initialScenario,
  initialResult,
}: BlastRadiusStudioProps) {
  const [inputMode, setInputMode] = useState<InputMode>("diff");
  const [language, setLanguage] = useState<SupportedLanguage>(
    initialScenario.language
  );
  const [beforeCode, setBeforeCode] = useState<string>(
    initialScenario.beforeCode
  );
  const [afterCode, setAfterCode] = useState<string>(initialScenario.afterCode);
  const [activeScenarioId, setActiveScenarioId] = useState<string | undefined>(
    initialScenario.id
  );
  const [sourceLabel, setSourceLabel] = useState<string>(initialScenario.title);

  const [githubUrl, setGithubUrl] = useState<string>("");
  const [isFetchingGithub, setIsFetchingGithub] = useState<boolean>(false);
  const [githubStatusMessage, setGithubStatusMessage] = useState<string | null>(
    null
  );
  const [githubError, setGithubError] = useState<string | null>(null);

  const [result, setResult] = useState<SimulationResult>(initialResult);
  const [submittedCode, setSubmittedCode] = useState<string>(
    initialScenario.afterCode
  );
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simulationError, setSimulationError] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>(
    `Loaded scenario ${initialScenario.title}. Risk score ${initialResult.summary.riskScore} out of 100.`
  );

  const runSimulationRequest = async (params: {
    lang: SupportedLanguage;
    before: string;
    after: string;
    scenarioId?: string;
    label?: string;
  }) => {
    setIsSimulating(true);
    setSimulationError(null);
    setLiveAnnouncement("Running BlastRadius simulation...");

    try {
      const response = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: params.lang,
          beforeCode: params.before,
          afterCode: params.after,
          scenarioId: params.scenarioId,
          sourceLabel: params.label,
        }),
      });

      const data: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof (data as { error: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Simulation request failed.";
        setSimulationError(message);
        setLiveAnnouncement(`Simulation error: ${message}`);
        return;
      }

      const simResult = data as SimulationResult;
      setResult(simResult);
      setSubmittedCode(params.after);
      setLiveAnnouncement(
        `Simulation complete. Risk score ${simResult.summary.riskScore} out of 100. Gate status: ${simResult.summary.gateStatus}.`
      );
    } catch {
      const message = "Network error while running simulation.";
      setSimulationError(message);
      setLiveAnnouncement(message);
    } finally {
      setIsSimulating(false);
    }
  };

  const handleSelectScenario = (scenarioId: string) => {
    const scenario = findScenarioById(scenarioId);
    if (!scenario) return;

    setInputMode("diff");
    setLanguage(scenario.language);
    setBeforeCode(scenario.beforeCode);
    setAfterCode(scenario.afterCode);
    setActiveScenarioId(scenario.id);
    setSourceLabel(scenario.title);
    setGithubError(null);
    setGithubStatusMessage(null);

    void runSimulationRequest({
      lang: scenario.language,
      before: scenario.beforeCode,
      after: scenario.afterCode,
      scenarioId: scenario.id,
      label: scenario.title,
    });
  };

  const handleFetchGithub = async () => {
    setIsFetchingGithub(true);
    setGithubError(null);
    setGithubStatusMessage(null);
    setLiveAnnouncement("Importing file from GitHub...");

    try {
      const response = await fetch("/api/fetch-github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: githubUrl }),
      });

      const data: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof (data as { error: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Failed to fetch GitHub raw file.";
        setGithubError(message);
        setLiveAnnouncement(`GitHub import failed: ${message}`);
        return;
      }

      const payload = data as {
        code: string;
        sourceLabel: string;
        inferredLanguage: SupportedLanguage | null;
      };

      setBeforeCode("");
      setAfterCode(payload.code);
      setActiveScenarioId(undefined);
      setSourceLabel(payload.sourceLabel);
      if (payload.inferredLanguage) {
        setLanguage(payload.inferredLanguage);
      }
      setGithubStatusMessage(`Imported ${payload.sourceLabel}`);
      setLiveAnnouncement(`Imported ${payload.sourceLabel} from GitHub.`);
    } catch {
      const message = "Network error while fetching GitHub raw file.";
      setGithubError(message);
      setLiveAnnouncement(message);
    } finally {
      setIsFetchingGithub(false);
    }
  };

  const handleRunSimulation = () => {
    void runSimulationRequest({
      lang: language,
      before: inputMode === "diff" ? beforeCode : "",
      after: afterCode,
      scenarioId: activeScenarioId,
      label: sourceLabel,
    });
  };

  const handleBeforeChange = (value: string) => {
    setBeforeCode(value);
    setActiveScenarioId(undefined);
    setSourceLabel("Custom Code Diff");
  };

  const handleAfterChange = (value: string) => {
    setAfterCode(value);
    setActiveScenarioId(undefined);
    if (inputMode !== "github") {
      setSourceLabel(
        inputMode === "diff" ? "Custom Code Diff" : "Single-File Audit"
      );
    }
  };

  return (
    <div className="slate-ambient-glow min-h-screen bg-[#080A0F]">
      {/* Accessible Live Status Announcements */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Top Navigation & Brand Header */}
      <header className="border-b border-[#1E2638] bg-[#080A0F]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/20 via-violet-500/20 to-cyan-500/20 text-[#38BDF8] ring-1 ring-inset ring-sky-400/30">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg font-extrabold tracking-tight text-[#F8FAFC] sm:text-xl">
                  BlastRadius AI
                </h1>
                <span className="rounded-full border border-sky-400/30 bg-sky-400/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#38BDF8]">
                  Pre-Deploy Studio
                </span>
              </div>
              <p className="mt-0.5 text-sm text-[#94A3B8]">
                Catch breaking changes, security flaws, and edge-case bugs before you deploy.
              </p>
            </div>
          </div>

          <nav
            aria-label="Studio status badges"
            className="flex flex-wrap items-center gap-2 text-xs font-medium"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1E2638] bg-[#111520] px-3 py-1.5 text-[#94A3B8]">
              <Sparkles className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
              Gemini Impact Analysis
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-[#10B981]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Security Hardened
            </span>
          </nav>
        </div>
      </header>

      {/* Split-Pane Command Center */}
      <main className="mx-auto max-w-[1480px] px-4 py-7 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <InputCommandPane
              inputMode={inputMode}
              onInputModeChange={setInputMode}
              language={language}
              onLanguageChange={setLanguage}
              beforeCode={beforeCode}
              onBeforeCodeChange={handleBeforeChange}
              afterCode={afterCode}
              onAfterCodeChange={handleAfterChange}
              activeScenarioId={activeScenarioId}
              onSelectScenario={handleSelectScenario}
              githubUrl={githubUrl}
              onGithubUrlChange={setGithubUrl}
              onFetchGithub={handleFetchGithub}
              isFetchingGithub={isFetchingGithub}
              githubStatusMessage={githubStatusMessage}
              githubError={githubError}
              onRunSimulation={handleRunSimulation}
              isSimulating={isSimulating}
              simulationError={simulationError}
            />
          </div>

          <div className="space-y-6 lg:col-span-7">
            <TelemetryHeader
              result={result}
              language={language}
              sourceLabel={sourceLabel}
            />
            <LifecycleTabs result={result} submittedCode={submittedCode} />
          </div>
        </div>
      </main>
    </div>
  );
}
