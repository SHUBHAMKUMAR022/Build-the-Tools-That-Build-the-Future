"use client";

import React, { useRef, useState } from "react";
import {
  Activity,
  Bug,
  ClipboardCheck,
  GitCompare,
  TestTube2,
} from "lucide-react";
import { SideBySideDiff } from "@/components/SideBySideDiff";
import { BlastMapTab } from "@/components/tabs/BlastMapTab";
import { ChaosFuzzerTab } from "@/components/tabs/ChaosFuzzerTab";
import { ReadinessTab } from "@/components/tabs/ReadinessTab";
import { UnitTestsTab } from "@/components/tabs/UnitTestsTab";
import type { SeverityLevel, SimulationResult } from "@/types/analysis";

interface LifecycleTabsProps {
  result: SimulationResult;
  submittedCode: string;
}

type TabKey = "blast" | "chaos" | "patch" | "tests" | "checklist";

interface TabDefinition {
  key: TabKey;
  label: string;
  Icon: typeof Activity;
}

const TABS: readonly TabDefinition[] = [
  { key: "blast", label: "Impact Map", Icon: Activity },
  { key: "chaos", label: "Bug & Exploit Tests", Icon: Bug },
  { key: "patch", label: "Auto-Fix Diff", Icon: GitCompare },
  { key: "tests", label: "Unit Tests", Icon: TestTube2 },
  { key: "checklist", label: "Readiness Check", Icon: ClipboardCheck },
] as const;

function getSeverityBadgeClasses(severity: SeverityLevel): string {
  switch (severity) {
    case "CRITICAL":
      return "border-rose-500/30 bg-rose-500/10 text-[#F43F5E]";
    case "HIGH":
      return "border-amber-500/30 bg-amber-500/10 text-[#F59E0B]";
    case "MEDIUM":
      return "border-sky-400/30 bg-sky-400/10 text-[#38BDF8]";
    case "LOW":
      return "border-emerald-500/30 bg-emerald-500/10 text-[#10B981]";
  }
}

/**
 * Accessible 5-tab engineering lifecycle studio implementing WAI-ARIA tablist
 * and Left/Right/Home/End keyboard navigation.
 */
export function LifecycleTabs({
  result,
  submittedCode,
}: LifecycleTabsProps): React.ReactElement {
  const [activeTab, setActiveTab] = useState<TabKey>("blast");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ): void => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].key);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const activeTabId = `tab-${activeTab}`;
  const activePanelId = `panel-${activeTab}`;

  return (
    <section
      aria-label="Engineering Lifecycle Inspection Studio"
      className="rounded-2xl border border-[#1E2638] bg-[#111520] shadow-xl shadow-black/30"
    >
      <div
        role="tablist"
        aria-label="Engineering Lifecycle Tabs"
        className="flex flex-wrap gap-1.5 border-b border-[#1E2638] bg-[#0B0E17]/70 p-2.5"
      >
        {TABS.map((tab, index) => {
          const isSelected = activeTab === tab.key;
          const TabIcon = tab.Icon;
          return (
            <button
              key={tab.key}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${tab.key}`}
              aria-selected={isSelected}
              aria-controls={`panel-${tab.key}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveTab(tab.key)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] sm:text-sm ${
                isSelected
                  ? "border border-sky-400/40 bg-sky-400/10 text-[#38BDF8] shadow-sm"
                  : "border border-transparent text-[#94A3B8] hover:bg-[#161C2B] hover:text-[#F8FAFC]"
              }`}
            >
              <TabIcon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={activePanelId}
        aria-labelledby={activeTabId}
        tabIndex={0}
        className="p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#38BDF8]"
      >
        {activeTab === "blast" && (
          <BlastMapTab
            result={result}
            getSeverityBadgeClasses={getSeverityBadgeClasses}
          />
        )}

        {activeTab === "chaos" && (
          <ChaosFuzzerTab
            exploits={result.chaosExploits}
            getSeverityBadgeClasses={getSeverityBadgeClasses}
          />
        )}

        {activeTab === "patch" && (
          <SideBySideDiff
            originalCode={submittedCode}
            healedCode={result.healedCode}
          />
        )}

        {activeTab === "tests" && (
          <UnitTestsTab
            regressionTests={result.regressionTests}
            testFramework={result.testFramework}
          />
        )}

        {activeTab === "checklist" && (
          <ReadinessTab checklist={result.checklist} />
        )}
      </div>
    </section>
  );
}
