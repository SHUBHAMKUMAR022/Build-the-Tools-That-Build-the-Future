"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, GitCompare } from "lucide-react";
import { COPY_FEEDBACK_DURATION_MS } from "@/lib/constants";
import { computeSideBySideDiff } from "@/lib/diff";

interface SideBySideDiffProps {
  originalCode: string;
  healedCode: string;
  originalLabel?: string;
  healedLabel?: string;
}

/**
 * Displays a memoized side-by-side red/green diff between the submitted code
 * and the AI-hardened self-healing patch with keyboard-accessible horizontal scrolling.
 */
export function SideBySideDiff({
  originalCode,
  healedCode,
  originalLabel = "Your Code",
  healedLabel = "Recommended Fix",
}: SideBySideDiffProps): React.ReactElement {
  const [copied, setCopied] = useState(false);

  const { rows, stats } = useMemo(
    () => computeSideBySideDiff(originalCode, healedCode),
    [originalCode, healedCode]
  );

  const handleCopyPatch = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(healedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), COPY_FEEDBACK_DURATION_MS);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E2638] bg-[#0B0E17] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 text-sm font-bold tracking-tight text-[#F8FAFC]">
            <GitCompare className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
            Before vs. Recommended Fix
          </span>
          <span className="rounded-md bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#10B981]">
            +{stats.added} added
          </span>
          <span className="rounded-md bg-rose-500/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#F43F5E]">
            -{stats.removed} removed
          </span>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyPatch()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-400/10 px-3.5 py-1.5 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-sky-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
              <span className="text-[#10B981]">Copied Fix</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy Fix</span>
            </>
          )}
        </button>
      </div>

      <div
        role="region"
        tabIndex={0}
        aria-label="Side-by-side code diff comparison table"
        className="overflow-x-auto rounded-xl border border-[#1E2638] bg-[#0B0E17] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
      >
        <table className="w-max min-w-full border-collapse font-mono text-xs">
          <thead>
            <tr className="border-b border-[#1E2638] bg-[#111520] text-left font-sans text-xs font-semibold text-[#94A3B8]">
              <th className="w-10 border-r border-[#1E2638] px-2.5 py-2.5 text-right font-mono">
                #
              </th>
              <th className="min-w-[320px] border-r border-[#1E2638] px-3.5 py-2.5 text-[#F43F5E]">
                {originalLabel}
              </th>
              <th className="w-10 border-r border-[#1E2638] px-2.5 py-2.5 text-right font-mono">
                #
              </th>
              <th className="min-w-[320px] px-3.5 py-2.5 text-[#10B981]">
                {healedLabel}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => {
              const leftBg =
                row.left.kind === "removed"
                  ? "bg-rose-500/10 text-rose-200"
                  : row.left.kind === "empty"
                    ? "bg-[#080A0F] text-[#475569]"
                    : "text-[#CBD5E1]";

              const rightBg =
                row.right.kind === "added"
                  ? "bg-emerald-500/10 text-emerald-200"
                  : row.right.kind === "empty"
                    ? "bg-[#080A0F] text-[#475569]"
                    : "text-[#CBD5E1]";

              return (
                <tr
                  key={idx}
                  className="border-b border-[#1E2638]/50 last:border-b-0"
                >
                  <td className="select-none border-r border-[#1E2638] px-2.5 py-1 text-right text-[11px] text-[#64748B]">
                    {row.left.lineNumber ?? ""}
                  </td>
                  <td
                    className={`border-r border-[#1E2638] px-3.5 py-1 whitespace-pre ${leftBg}`}
                  >
                    {row.left.kind === "removed" ? "- " : "  "}
                    {row.left.content}
                  </td>
                  <td className="select-none border-r border-[#1E2638] px-2.5 py-1 text-right text-[11px] text-[#64748B]">
                    {row.right.lineNumber ?? ""}
                  </td>
                  <td className={`px-3.5 py-1 whitespace-pre ${rightBg}`}>
                    {row.right.kind === "added" ? "+ " : "  "}
                    {row.right.content}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
