"use client";

import React from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import type { ChecklistItem } from "@/types/analysis";

interface ReadinessTabProps {
  checklist: ChecklistItem[];
}

/**
 * Tab 5: Production readiness Pass/Fail audit across security, complexity,
 * error handling, and maintainability.
 */
export function ReadinessTab({
  checklist,
}: ReadinessTabProps): React.ReactElement {
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-bold tracking-tight text-[#F8FAFC]">
        Production Readiness Check
      </h3>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {checklist.map((item) => (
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
  );
}
