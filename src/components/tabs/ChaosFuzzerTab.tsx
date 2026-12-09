"use client";

import React from "react";
import type { ChaosExploit, SeverityLevel } from "@/types/analysis";

interface ChaosFuzzerTabProps {
  exploits: ChaosExploit[];
  getSeverityBadgeClasses: (severity: SeverityLevel) => string;
}

/**
 * Tab 2: Adversarial chaos and edge-case exploit vectors.
 */
export function ChaosFuzzerTab({
  exploits,
  getSeverityBadgeClasses,
}: ChaosFuzzerTabProps): React.ReactElement {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold tracking-tight text-[#F8FAFC]">
          Edge-Case & Security Exploits ({exploits.length})
        </h3>
      </div>

      {exploits.length === 0 ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm font-medium text-[#10B981]">
          No exploitable edge-case inputs identified.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {exploits.map((exploit) => (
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
                  <pre
                    tabIndex={0}
                    aria-label={`Malicious test input for ${exploit.title}`}
                    className="mt-1.5 overflow-x-auto rounded-xl border border-[#1E2638] bg-[#111520] p-3 font-mono text-xs text-[#F59E0B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                  >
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
  );
}
