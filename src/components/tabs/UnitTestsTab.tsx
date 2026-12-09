"use client";

import React, { useState } from "react";
import { Check, Copy, TestTube2 } from "lucide-react";
import { COPY_FEEDBACK_DURATION_MS } from "@/lib/constants";

interface UnitTestsTabProps {
  regressionTests: string;
  testFramework: string;
}

/**
 * Tab 4: Generated unit & security regression test suite with copy action.
 */
export function UnitTestsTab({
  regressionTests,
  testFramework,
}: UnitTestsTabProps): React.ReactElement {
  const [copiedTests, setCopiedTests] = useState(false);

  const handleCopyTests = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(regressionTests);
      setCopiedTests(true);
      setTimeout(() => setCopiedTests(false), COPY_FEEDBACK_DURATION_MS);
    } catch {
      setCopiedTests(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E2638] bg-[#0B0E17] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <TestTube2 className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
          <span className="text-sm font-bold tracking-tight text-[#F8FAFC]">
            Generated Unit Tests
          </span>
          <span className="rounded-md border border-sky-400/30 bg-sky-400/10 px-2.5 py-0.5 font-mono text-xs font-medium text-[#38BDF8]">
            {testFramework}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyTests()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-400/10 px-3.5 py-1.5 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-sky-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        >
          {copiedTests ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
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

      <pre
        tabIndex={0}
        aria-label={`Generated ${testFramework} regression test suite`}
        className="overflow-x-auto rounded-xl border border-[#1E2638] bg-[#0B0E17] p-5 font-mono text-xs leading-relaxed text-[#E2E8F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
      >
        <code>{regressionTests}</code>
      </pre>
    </div>
  );
}
