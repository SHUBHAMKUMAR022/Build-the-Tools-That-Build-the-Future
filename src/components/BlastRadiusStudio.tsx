"use client";

import React from "react";
import { ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { InputCommandPane } from "@/components/InputCommandPane";
import { LifecycleTabs } from "@/components/LifecycleTabs";
import { TelemetryHeader } from "@/components/TelemetryHeader";
import { useBlastRadiusSimulation } from "@/hooks/useBlastRadiusSimulation";
import type { PresetScenario, SimulationResult } from "@/types/analysis";

interface BlastRadiusStudioProps {
  initialScenario: PresetScenario;
  initialResult: SimulationResult;
}

/**
 * Top-level split-pane command center orchestrating code input,
 * deployment telemetry, and the 5 engineering lifecycle inspection tabs.
 */
export function BlastRadiusStudio({
  initialScenario,
  initialResult,
}: BlastRadiusStudioProps): React.ReactElement {
  const sim = useBlastRadiusSimulation(initialScenario, initialResult);

  return (
    <div className="slate-ambient-glow min-h-screen bg-[#080A0F]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:border focus:border-sky-400 focus:bg-[#111520] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
      >
        Skip to main content
      </a>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {sim.liveAnnouncement}
      </div>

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

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-[1480px] px-4 py-7 focus:outline-none sm:px-6"
      >
        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <InputCommandPane
              inputMode={sim.inputMode}
              onInputModeChange={sim.setInputMode}
              language={sim.language}
              onLanguageChange={sim.setLanguage}
              beforeCode={sim.beforeCode}
              onBeforeCodeChange={sim.handleBeforeChange}
              afterCode={sim.afterCode}
              onAfterCodeChange={sim.handleAfterChange}
              activeScenarioId={sim.activeScenarioId}
              onSelectScenario={sim.handleSelectScenario}
              githubUrl={sim.githubUrl}
              onGithubUrlChange={sim.setGithubUrl}
              onFetchGithub={() => void sim.handleFetchGithub()}
              isFetchingGithub={sim.isFetchingGithub}
              githubStatusMessage={sim.githubStatusMessage}
              githubError={sim.githubError}
              onRunSimulation={sim.handleRunSimulation}
              isSimulating={sim.isSimulating}
              simulationError={sim.simulationError}
            />
          </div>

          <div className="space-y-6 lg:col-span-7">
            <TelemetryHeader
              result={sim.result}
              language={sim.language}
              sourceLabel={sim.sourceLabel}
            />
            <LifecycleTabs
              result={sim.result}
              submittedCode={sim.submittedCode}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
