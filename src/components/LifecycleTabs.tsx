"use client";

import React, { useRef, useState } from "react";
import {
  Activity,
  Bug,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileWarning,
  GitCompare,
  TestTube2,
  XCircle,
} from "lucide-react";
import { MermaidDiagram } from "@/components/MermaidDiagram";
import { SideBySideDiff } from "@/components/SideBySideDiff";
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

export function LifecycleTabs({ result, submittedCode }: LifecycleTabsProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("blast");
  const [copiedTests, setCopiedTests] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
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

  const handleCopyTests = async () => {
    try {
      await navigator.clipboard.writeText(result.regressionTests);
      setCopiedTests(true);
      setTimeout(() => setCopiedTests(false), 1800);
    } catch {
      setCopiedTests(false);
    }
  };

  const activeTabId = `tab-${activeTab}`;
  const activePanelId = `panel-${activeTab}`;

  return (
    <section
      aria-label="Engineering Lifecycle Inspection Studio"
      className="rounded-2xl border border-[#1E2638] bg-[#111520] shadow-xl shadow-black/30"
    >
      {/* WAI-ARIA Tablist */}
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

      {/* Active Tab Panel */}
      <div
        role="tabpanel"
        id={activePanelId}
        aria-labelledby={activeTabId}
        tabIndex={0}
        className="p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#38BDF8]"
      >
        {activeTab === "blast" && (
          <div className="space-y-6">
            <MermaidDiagram chart={result.mermaidGraph} />

            {/* Impacted Services */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold tracking-tight text-[#F8FAFC]">
                Affected Systems & Services
              </h3>
              <div className="flex flex-wrap gap-2">
                {result.summary.impactedServices.map((svc) => (
                  <span
                    key={svc}
                    className="rounded-lg border border-[#1E2638] bg-[#0B0E17] px-3 py-1.5 text-xs font-medium text-[#F8FAFC]"
                  >
                    {svc}
                  </span>
                ))}
              </div>
            </div>

            {/* Breaking Changes */}
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-bold tracking-tight text-[#F8FAFC]">
                <FileWarning
                  className="h-4 w-4 text-[#F43F5E]"
                  aria-hidden="true"
                />
                Breaking Changes ({result.breakingChanges.length})
              </h3>

              {result.breakingChanges.length === 0 ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm font-medium text-[#10B981]">
                  No breaking changes or contract regressions detected.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3.5">
                  {result.breakingChanges.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-xl border border-[#1E2638] bg-[#0B0E17] p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-base font-bold tracking-tight text-[#F8FAFC]">
                          {item.title}
                        </h4>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${getSeverityBadgeClasses(
                            item.severity
                          )}`}
                        >
                          {item.severity}
                        </span>
                      </div>
                      <p className="mt-1.5 font-mono text-xs text-[#38BDF8]">
                        {item.component}
                      </p>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8]">
                        {item.impact}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "chaos" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold tracking-tight text-[#F8FAFC]">
                Edge-Case & Security Exploits ({result.chaosExploits.length})
              </h3>
            </div>

            {result.chaosExploits.length === 0 ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm font-medium text-[#10B981]">
                No exploitable edge-case inputs identified.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {result.chaosExploits.map((exploit) => (
                  <article
                    key={exploit.id}
                    className="rounded-xl border border-[#1E2638] bg-[#0B0E17] p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h4 className="text-base font-bold tracking-tight text-[#F8FAFC]">
                          {exploit.title}
                        </h4>
                        <span className="rounded-md border border-violet-400/25 bg-violet-400/10 px-2.5 py-0.5 text-xs font-medium text-[#A78BFA]">
                          {exploit.category}
                        </span>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${getSeverityBadgeClasses(
                          exploit.severity
                        )}`}
                      >
                        {exploit.severity}
                      </span>
                    </div>

                    <div className="mt-4 space-y-3">
                      <div>
                        <span className="text-xs font-semibold text-[#94A3B8]">
                          Test Input
                        </span>
                        <pre className="mt-1.5 overflow-x-auto rounded-xl border border-[#1E2638] bg-[#111520] p-3 font-mono text-xs text-[#F59E0B]">
                          <code>{exploit.maliciousInput}</code>
                        </pre>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-[#94A3B8]">
                          What Goes Wrong
                        </span>
                        <p className="mt-1 text-sm leading-relaxed text-[#CBD5E1]">
                          {exploit.expectedBehavior}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "patch" && (
          <SideBySideDiff
            originalCode={submittedCode}
            healedCode={result.healedCode}
          />
        )}

        {activeTab === "tests" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E2638] bg-[#0B0E17] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <TestTube2
                  className="h-4 w-4 text-[#38BDF8]"
                  aria-hidden="true"
                />
                <span className="text-sm font-bold tracking-tight text-[#F8FAFC]">
                  Generated Unit Tests
                </span>
                <span className="rounded-md border border-sky-400/30 bg-sky-400/10 px-2.5 py-0.5 font-mono text-xs font-medium text-[#38BDF8]">
                  {result.testFramework}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCopyTests}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-400/10 px-3.5 py-1.5 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-sky-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                {copiedTests ? (
                  <>
                    <Check
                      className="h-3.5 w-3.5 text-[#10B981]"
                      aria-hidden="true"
                    />
                    <span className="text-[#10B981]">Copied Tests</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Tests</span>
                  </>
                )}
              </button>
            </div>

            <pre className="overflow-x-auto rounded-xl border border-[#1E2638] bg-[#0B0E17] p-5 font-mono text-xs leading-relaxed text-[#E2E8F0]">
              <code>{result.regressionTests}</code>
            </pre>
          </div>
        )}

        {activeTab === "checklist" && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold tracking-tight text-[#F8FAFC]">
              Production Readiness Check
            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {result.checklist.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-[#1E2638] bg-[#0B0E17] p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-md border border-[#1E2638] bg-[#111520] px-2.5 py-1 text-xs font-semibold text-[#94A3B8]">
                      {item.category}
                    </span>
                    {item.passed ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#10B981]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        PASS
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#F43F5E]">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        FAIL
                      </span>
                    )}
                  </div>
                  <h4 className="mt-3 text-base font-bold tracking-tight text-[#F8FAFC]">
                    {item.check}
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                    {item.details}
                  </p>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
