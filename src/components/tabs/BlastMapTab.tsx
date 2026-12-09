"use client";

import React from "react";
import { FileWarning } from "lucide-react";
import { MermaidDiagram } from "@/components/MermaidDiagram";
import type { SeverityLevel, SimulationResult } from "@/types/analysis";

interface BlastMapTabProps {
  result: SimulationResult;
  getSeverityBadgeClasses: (severity: SeverityLevel) => string;
}

/**
 * Tab 1: Interactive Blast Radius dependency graph, impacted services, and breaking changes.
 */
export function BlastMapTab({
  result,
  getSeverityBadgeClasses,
}: BlastMapTabProps): React.ReactElement {
  return (
    <div className="space-y-6">
      <MermaidDiagram chart={result.mermaidGraph} />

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

      <div className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold tracking-tight text-[#F8FAFC]">
          <FileWarning className="h-4 w-4 text-[#F43F5E]" aria-hidden="true" />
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
  );
}
