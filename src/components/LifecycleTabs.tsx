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
  { key: "blast", label: "Blast Radius Map", Icon: Activity },
  { key: "chaos", label: "Adversarial Chaos Fuzzer", Icon: Bug },
  { key: "patch", label: "Self-Healing Patch", Icon: GitCompare },
  { key: "tests", label: "Regression Test Suite", Icon: TestTube2 },
  { key: "checklist", label: "Production Readiness", Icon: ClipboardCheck },
] as const;

function getSeverityBadgeClasses(severity: SeverityLevel): string {
  switch (severity) {
    case "CRITICAL":
      return "border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]";
    case "HIGH":
      return "border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]";
    case "MEDIUM":
      return "border-[#22D3EE]/40 bg-[#22D3EE]/15 text-[#22D3EE]";
    case "LOW":
      return "border-[#10B981]/40 bg-[#10B981]/15 text-[#10B981]";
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
      className="rounded-xl border border-[#1E2028] bg-[#0C0D12] shadow-lg shadow-black/40"
    >
      {/* WAI-ARIA Tablist */}
      <div
        role="tablist"
        aria-label="Engineering Lifecycle Tabs"
        className="flex flex-wrap gap-1 border-b border-[#1E2028] bg-[#050507]/60 p-2"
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
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 font-mono text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] ${
                isSelected
                  ? "border border-[#22D3EE]/50 bg-[#12141C] text-[#22D3EE] shadow-sm"
                  : "border border-transparent text-[#94A3B8] hover:bg-[#0C0D12] hover:text-[#F8FAFC]"
              }`}
            >
              <TabIcon className="h-3.5 w-3.5" aria-hidden="true" />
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
        className="p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#22D3EE]"
      >
        {activeTab === "blast" && (
          <div className="space-y-5">
            <MermaidDiagram chart={result.mermaidGraph} />

            {/* Impacted Services */}
            <div className="space-y-2">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Impacted Downstream Services
              </h3>
              <div className="flex flex-wrap gap-2">
                {result.summary.impactedServices.map((svc) => (
                  <span
                    key={svc}
                    className="rounded-md border border-[#1E2028] bg-[#050507] px-2.5 py-1 font-mono text-xs text-[#F8FAFC]"
                  >
                    {svc}
                  </span>
                ))}
              </div>
            </div>

            {/* Breaking Changes */}
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                <FileWarning className="h-4 w-4 text-[#EF4444]" aria-hidden="true" />
                Detected Breaking Changes ({result.breakingChanges.length})
              </h3>

              {result.breakingChanges.length === 0 ? (
                <div className="rounded-lg border border-[#10B981]/30 bg-[#10B981]/5 p-4 font-mono text-xs text-[#10B981]">
                  No breaking contract or behavioral regressions detected.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {result.breakingChanges.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-xl border border-[#1E2028] bg-[#050507] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold text-[#F8FAFC]">
                          {item.title}
                        </h4>
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${getSeverityBadgeClasses(
                            item.severity
                          )}`}
                        >
                          {item.severity}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-xs text-[#22D3EE]">
                        {item.component}
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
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
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Adversarial Chaos & Edge-Case Payloads (
                {result.chaosExploits.length})
              </h3>
            </div>

            {result.chaosExploits.length === 0 ? (
              <div className="rounded-lg border border-[#10B981]/30 bg-[#10B981]/5 p-4 font-mono text-xs text-[#10B981]">
                No exploitable chaos inputs identified.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {result.chaosExploits.map((exploit) => (
                  <article
                    key={exploit.id}
                    className="rounded-xl border border-[#1E2028] bg-[#050507] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold text-[#F8FAFC]">
                          {exploit.title}
                        </h4>
                        <span className="rounded border border-[#1E2028] bg-[#0C0D12] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                          {exploit.category}
                        </span>
                      </div>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${getSeverityBadgeClasses(
                          exploit.severity
                        )}`}
                      >
                        {exploit.severity}
                      </span>
                    </div>

                    <div className="mt-3 space-y-2">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                          Malicious / Edge Input
                        </span>
                        <pre className="mt-1 overflow-x-auto rounded-lg border border-[#1E2028] bg-[#0C0D12] p-2.5 font-mono text-xs text-[#F59E0B]">
                          <code>{exploit.maliciousInput}</code>
                        </pre>
                      </div>
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                          Expected Failure Behavior
                        </span>
                        <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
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
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1E2028] bg-[#050507] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <TestTube2
                  className="h-4 w-4 text-[#22D3EE]"
                  aria-hidden="true"
                />
                <span className="font-mono text-xs font-semibold text-[#F8FAFC]">
                  Generated Regression & Chaos Suite
                </span>
                <span className="rounded border border-[#22D3EE]/30 bg-[#22D3EE]/10 px-2 py-0.5 font-mono text-[10px] text-[#22D3EE]">
                  {result.testFramework}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCopyTests}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#22D3EE]/40 bg-[#22D3EE]/10 px-3 py-1.5 font-mono text-xs font-medium text-[#22D3EE] transition-colors hover:bg-[#22D3EE]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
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
                    <span>Copy Test Suite</span>
                  </>
                )}
              </button>
            </div>

            <pre className="overflow-x-auto rounded-xl border border-[#1E2028] bg-[#050507] p-4 font-mono text-xs leading-relaxed text-[#E2E8F0]">
              <code>{result.regressionTests}</code>
            </pre>
          </div>
        )}

        {activeTab === "checklist" && (
          <div className="space-y-3">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
              Production Readiness Audit
            </h3>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {result.checklist.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-[#1E2028] bg-[#050507] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded border border-[#1E2028] bg-[#0C0D12] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                      {item.category}
                    </span>
                    {item.passed ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#10B981]">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        PASS
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#EF4444]">
                        <XCircle className="h-3 w-3" aria-hidden="true" />
                        FAIL
                      </span>
                    )}
                  </div>
                  <h4 className="mt-2.5 text-sm font-semibold text-[#F8FAFC]">
                    {item.check}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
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
