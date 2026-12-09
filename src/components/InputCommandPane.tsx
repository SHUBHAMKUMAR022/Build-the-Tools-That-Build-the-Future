"use client";

import React from "react";
import {
  Code2,
  FileCode2,
  GitPullRequest,
  Github,
  Loader2,
  Play,
  ShieldCheck,
} from "lucide-react";
import { PRESET_SCENARIOS } from "@/lib/scenarios";
import { SUPPORTED_LANGUAGES } from "@/lib/validation";
import type { InputMode, SupportedLanguage } from "@/types/analysis";

interface InputCommandPaneProps {
  inputMode: InputMode;
  onInputModeChange: (mode: InputMode) => void;
  language: SupportedLanguage;
  onLanguageChange: (language: SupportedLanguage) => void;
  beforeCode: string;
  onBeforeCodeChange: (value: string) => void;
  afterCode: string;
  onAfterCodeChange: (value: string) => void;
  activeScenarioId?: string;
  onSelectScenario: (scenarioId: string) => void;
  githubUrl: string;
  onGithubUrlChange: (url: string) => void;
  onFetchGithub: () => void;
  isFetchingGithub: boolean;
  githubStatusMessage: string | null;
  githubError: string | null;
  onRunSimulation: () => void;
  isSimulating: boolean;
  simulationError: string | null;
}

export function InputCommandPane({
  inputMode,
  onInputModeChange,
  language,
  onLanguageChange,
  beforeCode,
  onBeforeCodeChange,
  afterCode,
  onAfterCodeChange,
  activeScenarioId,
  onSelectScenario,
  githubUrl,
  onGithubUrlChange,
  onFetchGithub,
  isFetchingGithub,
  githubStatusMessage,
  githubError,
  onRunSimulation,
  isSimulating,
  simulationError,
}: InputCommandPaneProps) {
  return (
    <section
      aria-label="Engineering Input Command Center"
      className="flex flex-col gap-4 rounded-xl border border-[#1E2028] bg-[#0C0D12] p-5 shadow-lg shadow-black/40"
    >
      {/* One-Click Scenarios */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            Instant Production Scenarios
          </span>
          <span className="font-mono text-[11px] text-[#22D3EE]">
            3 Live Demos
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {PRESET_SCENARIOS.map((scenario) => {
            const isActive = activeScenarioId === scenario.id;
            return (
              <button
                key={scenario.id}
                type="button"
                onClick={() => onSelectScenario(scenario.id)}
                className={`group flex flex-col items-start rounded-lg border px-3 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] ${
                  isActive
                    ? "border-[#22D3EE]/70 bg-[#22D3EE]/10"
                    : "border-[#1E2028] bg-[#050507] hover:border-[#22D3EE]/40 hover:bg-[#12141C]"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F8FAFC]">
                    {scenario.title}
                  </span>
                  <span className="rounded border border-[#1E2028] bg-[#0C0D12] px-1.5 py-0.5 font-mono text-[10px] text-[#22D3EE]">
                    {scenario.language}
                  </span>
                </div>
                <span className="mt-0.5 text-[11px] text-[#94A3B8]">
                  {scenario.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode & Language Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#1E2028] py-3">
        <div
          className="inline-flex rounded-lg border border-[#1E2028] bg-[#050507] p-1"
          role="group"
          aria-label="Input mode selector"
        >
          <button
            type="button"
            onClick={() => onInputModeChange("diff")}
            aria-pressed={inputMode === "diff"}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] ${
              inputMode === "diff"
                ? "bg-[#12141C] text-[#22D3EE]"
                : "text-[#94A3B8] hover:text-[#F8FAFC]"
            }`}
          >
            <GitPullRequest className="h-3.5 w-3.5" aria-hidden="true" />
            Before / After
          </button>

          <button
            type="button"
            onClick={() => onInputModeChange("single")}
            aria-pressed={inputMode === "single"}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] ${
              inputMode === "single"
                ? "bg-[#12141C] text-[#22D3EE]"
                : "text-[#94A3B8] hover:text-[#F8FAFC]"
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
            Single File
          </button>

          <button
            type="button"
            onClick={() => onInputModeChange("github")}
            aria-pressed={inputMode === "github"}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] ${
              inputMode === "github"
                ? "bg-[#12141C] text-[#22D3EE]"
                : "text-[#94A3B8] hover:text-[#F8FAFC]"
            }`}
          >
            <Github className="h-3.5 w-3.5" aria-hidden="true" />
            GitHub Raw
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="language-select"
            className="font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]"
          >
            Lang
          </label>
          <select
            id="language-select"
            value={language}
            onChange={(e) =>
              onLanguageChange(e.target.value as SupportedLanguage)
            }
            className="rounded-lg border border-[#1E2028] bg-[#050507] px-2.5 py-1.5 font-mono text-xs text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mode B: Secure GitHub Raw URL Import */}
      {inputMode === "github" && (
        <div className="space-y-2 rounded-lg border border-[#1E2028] bg-[#050507] p-3">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#10B981]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              SSRF-Hardened Allowlist: https://raw.githubusercontent.com/ only
            </span>
          </div>

          <label htmlFor="github-raw-url" className="sr-only">
            Public GitHub Raw File URL
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="github-raw-url"
              type="url"
              value={githubUrl}
              onChange={(e) => onGithubUrlChange(e.target.value)}
              placeholder="https://raw.githubusercontent.com/owner/repo/main/src/auth.ts"
              className="flex-1 rounded-lg border border-[#1E2028] bg-[#0C0D12] px-3 py-2 font-mono text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            />
            <button
              type="button"
              onClick={onFetchGithub}
              disabled={isFetchingGithub}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#22D3EE]/50 bg-[#22D3EE]/15 px-3 py-2 font-mono text-xs font-semibold text-[#22D3EE] transition-colors hover:bg-[#22D3EE]/25 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
            >
              {isFetchingGithub ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Fetching...
                </>
              ) : (
                "Import File"
              )}
            </button>
          </div>

          {githubStatusMessage && (
            <p className="font-mono text-[11px] text-[#10B981]">
              {githubStatusMessage}
            </p>
          )}
          {githubError && (
            <p role="alert" className="font-mono text-[11px] text-[#EF4444]">
              {githubError}
            </p>
          )}
        </div>
      )}

      {/* Code Editors */}
      {inputMode === "diff" && (
        <div className="space-y-1.5">
          <label
            htmlFor="before-code-editor"
            className="flex items-center justify-between font-mono text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]"
          >
            <span>Before (Baseline Production Code)</span>
            <span className="text-[#64748B]">Optional diff anchor</span>
          </label>
          <textarea
            id="before-code-editor"
            value={beforeCode}
            onChange={(e) => onBeforeCodeChange(e.target.value)}
            rows={7}
            spellCheck={false}
            placeholder="Paste original production code..."
            className="w-full resize-y rounded-lg border border-[#1E2028] bg-[#050507] p-3 font-mono text-xs leading-relaxed text-[#CBD5E1] placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          />
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor="after-code-editor"
          className="flex items-center justify-between font-mono text-[11px] font-medium uppercase tracking-wider text-[#F8FAFC]"
        >
          <span className="inline-flex items-center gap-1.5">
            <Code2 className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
            {inputMode === "diff"
              ? "After (Proposed PR / Refactor)"
              : "Target Code to Audit"}
          </span>
          <span className="text-[#64748B]">Max 50 KB</span>
        </label>
        <textarea
          id="after-code-editor"
          value={afterCode}
          onChange={(e) => onAfterCodeChange(e.target.value)}
          rows={inputMode === "diff" ? 10 : 16}
          spellCheck={false}
          placeholder="Paste proposed code or import a file from GitHub..."
          className="w-full resize-y rounded-lg border border-[#1E2028] bg-[#050507] p-3 font-mono text-xs leading-relaxed text-[#F8FAFC] placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
        />
      </div>

      {simulationError && (
        <p
          role="alert"
          className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 font-mono text-xs text-[#EF4444]"
        >
          {simulationError}
        </p>
      )}

      <button
        type="button"
        onClick={onRunSimulation}
        disabled={isSimulating}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#22D3EE] px-4 py-3 font-mono text-xs font-bold uppercase tracking-wider text-[#050507] shadow-md shadow-[#22D3EE]/15 transition-all hover:bg-[#38BDF8] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C0D12]"
      >
        {isSimulating ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Simulating Blast Radius & Chaos Vectors...
          </>
        ) : (
          <>
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            Run BlastRadius Simulation
          </>
        )}
      </button>
    </section>
  );
}
