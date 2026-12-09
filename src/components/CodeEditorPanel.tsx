"use client";

import React from "react";
import { Code2, Loader2, Play } from "lucide-react";
import type { InputMode } from "@/types/analysis";

interface CodeEditorPanelProps {
  inputMode: InputMode;
  beforeCode: string;
  onBeforeCodeChange: (value: string) => void;
  afterCode: string;
  onAfterCodeChange: (value: string) => void;
  onRunSimulation: () => void;
  isSimulating: boolean;
  simulationError: string | null;
}

/**
 * Renders the Before/After or Single-File code editors, validation error banner,
 * and primary impact simulation trigger button.
 */
export function CodeEditorPanel({
  inputMode,
  beforeCode,
  onBeforeCodeChange,
  afterCode,
  onAfterCodeChange,
  onRunSimulation,
  isSimulating,
  simulationError,
}: CodeEditorPanelProps): React.ReactElement {
  return (
    <div className="space-y-4">
      {inputMode === "diff" && (
        <div className="space-y-2">
          <label
            htmlFor="before-code-editor"
            className="flex items-center justify-between text-xs font-semibold text-[#94A3B8]"
          >
            <span>Before (Current Code)</span>
            <span className="font-normal text-[#64748B]">Optional</span>
          </label>
          <textarea
            id="before-code-editor"
            value={beforeCode}
            onChange={(e) => onBeforeCodeChange(e.target.value)}
            rows={7}
            spellCheck={false}
            placeholder="Paste original production code..."
            className="w-full resize-y rounded-xl border border-[#1E2638] bg-[#0B0E17] p-3.5 font-mono text-xs leading-relaxed text-[#CBD5E1] placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          />
        </div>
      )}

      <div className="space-y-2">
        <label
          htmlFor="after-code-editor"
          className="flex items-center justify-between text-xs font-semibold text-[#F8FAFC]"
        >
          <span className="inline-flex items-center gap-1.5">
            <Code2 className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
            {inputMode === "diff" ? "After (New Changes)" : "Code to Analyze"}
          </span>
          <span className="font-mono text-[11px] font-normal text-[#64748B]">
            Max 50 KB
          </span>
        </label>
        <textarea
          id="after-code-editor"
          value={afterCode}
          onChange={(e) => onAfterCodeChange(e.target.value)}
          rows={inputMode === "diff" ? 10 : 16}
          spellCheck={false}
          placeholder="Paste proposed code or import a file from GitHub..."
          className="w-full resize-y rounded-xl border border-[#1E2638] bg-[#0B0E17] p-3.5 font-mono text-xs leading-relaxed text-[#F8FAFC] placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        />
      </div>

      {simulationError && (
        <p
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-[#F43F5E]"
        >
          {simulationError}
        </p>
      )}

      <button
        type="button"
        onClick={onRunSimulation}
        disabled={isSimulating}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 px-5 py-3.5 text-sm font-bold tracking-tight text-white shadow-lg shadow-indigo-500/25 transition-all hover:brightness-110 hover:shadow-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111520]"
      >
        {isSimulating ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Analyzing Impact & Edge Cases...
          </>
        ) : (
          <>
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            Run Impact Simulation
          </>
        )}
      </button>
    </div>
  );
}
