"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, GitCompare } from "lucide-react";
import { computeSideBySideDiff } from "@/lib/diff";

interface SideBySideDiffProps {
  originalCode: string;
  healedCode: string;
  originalLabel?: string;
  healedLabel?: string;
}

export function SideBySideDiff({
  originalCode,
  healedCode,
  originalLabel = "Submitted Code",
  healedLabel = "AI Self-Healing Patch",
}: SideBySideDiffProps) {
  const [copied, setCopied] = useState(false);

  const { rows, stats } = useMemo(
    () => computeSideBySideDiff(originalCode, healedCode),
    [originalCode, healedCode]
  );

  const handleCopyPatch = async () => {
    try {
      await navigator.clipboard.writeText(healedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E2028] bg-[#050507] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#F8FAFC]">
            <GitCompare className="h-4 w-4 text-[#22D3EE]" aria-hidden="true" />
            Side-by-Side Hardening Diff
          </span>
          <span className="rounded bg-[#10B981]/15 px-2 py-0.5 font-mono text-[11px] font-medium text-[#10B981]">
            +{stats.added} added
          </span>
          <span className="rounded bg-[#EF4444]/15 px-2 py-0.5 font-mono text-[11px] font-medium text-[#EF4444]">
            -{stats.removed} removed
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopyPatch}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#22D3EE]/40 bg-[#22D3EE]/10 px-3 py-1.5 font-mono text-xs font-medium text-[#22D3EE] transition-colors hover:bg-[#22D3EE]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
              <span className="text-[#10B981]">Copied Patch</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy Patch</span>
            </>
          )}
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#1E2028] bg-[#050507]">
        <table className="w-full min-w-[720px] border-collapse font-mono text-xs">
          <thead>
            <tr className="border-b border-[#1E2028] bg-[#0C0D12] text-left text-[11px] uppercase tracking-wider text-[#94A3B8]">
              <th className="w-10 border-r border-[#1E2028] px-2 py-2 text-right">
                #
              </th>
              <th className="w-1/2 border-r border-[#1E2028] px-3 py-2 text-[#EF4444]">
                {originalLabel}
              </th>
              <th className="w-10 border-r border-[#1E2028] px-2 py-2 text-right">
                #
              </th>
              <th className="w-1/2 px-3 py-2 text-[#10B981]">
                {healedLabel}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => {
              const leftBg =
                row.left.kind === "removed"
                  ? "bg-[#EF4444]/10 text-[#FCA5A5]"
                  : row.left.kind === "empty"
                    ? "bg-[#08090C] text-[#475569]"
                    : "text-[#CBD5E1]";

              const rightBg =
                row.right.kind === "added"
                  ? "bg-[#10B981]/10 text-[#6EE7B7]"
                  : row.right.kind === "empty"
                    ? "bg-[#08090C] text-[#475569]"
                    : "text-[#CBD5E1]";

              return (
                <tr
                  key={idx}
                  className="border-b border-[#1E2028]/50 last:border-b-0"
                >
                  <td className="select-none border-r border-[#1E2028] px-2 py-0.5 text-right text-[11px] text-[#64748B]">
                    {row.left.lineNumber ?? ""}
                  </td>
                  <td
                    className={`border-r border-[#1E2028] px-3 py-0.5 whitespace-pre ${leftBg}`}
                  >
                    {row.left.kind === "removed" ? "- " : "  "}
                    {row.left.content}
                  </td>
                  <td className="select-none border-r border-[#1E2028] px-2 py-0.5 text-right text-[11px] text-[#64748B]">
                    {row.right.lineNumber ?? ""}
                  </td>
                  <td className={`px-3 py-0.5 whitespace-pre ${rightBg}`}>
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
