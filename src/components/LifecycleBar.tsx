"use client";

import React from "react";

export type LifecycleTabKey = "blast" | "chaos" | "patch" | "tests" | "checklist";

interface LifecyclePhaseItem {
  stage: string;
  detail: string;
  targetTab: LifecycleTabKey;
  matchesTabs: readonly LifecycleTabKey[];
}

const LIFECYCLE_PHASES: readonly LifecyclePhaseItem[] = [
  {
    stage: "Develop",
    detail: "Impact Map",
    targetTab: "blast",
    matchesTabs: ["blast"],
  },
  {
    stage: "Test",
    detail: "Chaos & Unit Tests",
    targetTab: "chaos",
    matchesTabs: ["chaos", "tests"],
  },
  {
    stage: "Maintain",
    detail: "Auto-Fix Diff",
    targetTab: "patch",
    matchesTabs: ["patch"],
  },
  {
    stage: "Deploy",
    detail: "Readiness & CI Gate",
    targetTab: "checklist",
    matchesTabs: ["checklist"],
  },
] as const;

interface LifecycleBarProps {
  activeTab: LifecycleTabKey;
  onSelectTab: (tab: LifecycleTabKey) => void;
}

/**
 * Compact 4-pill engineering lifecycle bar mapping Challenge 4 stages
 * (Develop -> Test -> Maintain -> Deploy) directly to studio views.
 */
export function LifecycleBar({
  activeTab,
  onSelectTab,
}: LifecycleBarProps): React.ReactElement {
  return (
    <nav
      aria-label="Engineering Lifecycle Stages"
      className="grid grid-cols-2 gap-2 border-b border-[#1E2638] bg-[#080A0F]/60 px-3 py-2.5 sm:grid-cols-4"
    >
      {LIFECYCLE_PHASES.map((phase, index) => {
        const isCurrent = phase.matchesTabs.includes(activeTab);
        return (
          <button
            key={phase.stage}
            type="button"
            onClick={() => onSelectTab(phase.targetTab)}
            className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
              isCurrent
                ? "border-sky-400/40 bg-sky-400/10 text-[#F8FAFC]"
                : "border-[#1E2638] bg-[#0B0E17]/80 text-[#94A3B8] hover:border-[#38BDF8]/30 hover:text-[#F8FAFC]"
            }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                isCurrent
                  ? "bg-[#38BDF8] text-[#080A0F]"
                  : "bg-[#1E2638] text-[#CBD5E1]"
              }`}
            >
              {index + 1}
            </span>
            <span className="min-w-0 flex-1 truncate text-xs">
              <strong className="font-semibold text-[#F8FAFC]">
                {phase.stage}:
              </strong>{" "}
              <span className="text-[#94A3B8]">{phase.detail}</span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}
