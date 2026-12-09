"use client";

import React from "react";
import {
  Code2,
  FileCode2,
  GitPullRequest,
  Github,
  Loader2,
  Play,
} from "lucide-react";
import { GithubImportBox } from "@/components/GithubImportBox";
import { ScenarioPicker } from "@/components/ScenarioPicker";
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

/**
 * Left-hand input command center supporting preset scenarios,
 * Before/After code diffs, single-file audits, and GitHub raw URL imports.
 */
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
}: InputCommandPaneProps): React.ReactElement {
  return (
    <section
      aria-label="Engineering Input Command Center"
      className="flex flex-col gap-5 rounded-2xl border border-[#1E2638] bg-[#111520] p-6 shadow-xl shadow-black/30"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2638] pb-4">
        <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-400/10 px-3 py-1 text-xs font-semibold tracking-tight text-[#A78BFA]">
          1. Pick a Demo or Paste Code
        </span>
        <span className="text-xs font-medium text-[#94A3B8]">
          {PRESET_SCENARIOS.length} interactive demos
        </span>
      </div>

      <ScenarioPicker
        activeScenarioId={activeScenarioId}
        onSelectScenario={onSelectScenario}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#1E2638] py-3.5">
        <div
          className="inline-flex rounded-xl border border-[#1E2638] bg-[#0B0E17] p-1"
          role="group"
          aria-label="Input mode selector"
        >
          <button
            type="button"
            onClick={() => onInputModeChange("diff")}
            aria-pressed={inputMode === "diff"}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
              inputMode === "diff"
                ? "bg-[#1E2638] text-[#38BDF8]"
                : "text-[#94A3B8] hover:text-[#F8FAFC]"
            }`}
          >
            <GitPullRequest className="h-3.5 w-3.5" aria-hidden="true" />
            Compare Diff
          </button>

          <button
            type="button"
            onClick={() => onInputModeChange("single")}
            aria-pressed={inputMode === "single"}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
              inputMode === "single"
                ? "bg-[#1E2638] text-[#38BDF8]"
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
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
              inputMode === "github"
                ? "bg-[#1E2638] text-[#38BDF8]"
                : "text-[#94A3B8] hover:text-[#F8FAFC]"
            }`}
          >
            <Github className="h-3.5 w-3.5" aria-hidden="true" />
            GitHub URL
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="language-select"
            className="text-xs font-medium text-[#94A3B8]"
          >
            Language
          </label>
          <select
            id="language-select"
            value={language}
            onChange={(e) =>
              onLanguageChange(e.target.value as SupportedLanguage)
            }
            className="rounded-xl border border-[#1E2638] bg-[#0B0E17] px-3 py-1.5 font-mono text-xs font-medium text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>
      </div>

      {inputMode === "github" && (
        <GithubImportBox
          githubUrl={githubUrl}
          onGithubUrlChange={onGithubUrlChange}
          onFetchGithub={onFetchGithub}
          isFetchingGithub={isFetchingGithub}
          githubStatusMessage={githubStatusMessage}
          githubError={githubError}
        />
      )}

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
    </section>
  );
}
