"use client";

import React from "react";
import { FileCode2, GitPullRequest, Github } from "lucide-react";
import { CodeEditorPanel } from "@/components/CodeEditorPanel";
import { GithubImportBox } from "@/components/GithubImportBox";
import { ScenarioPicker } from "@/components/ScenarioPicker";
import { SUPPORTED_LANGUAGES } from "@/lib/constants";
import { PRESET_SCENARIOS } from "@/lib/scenarios";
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

      <CodeEditorPanel
        inputMode={inputMode}
        beforeCode={beforeCode}
        onBeforeCodeChange={onBeforeCodeChange}
        afterCode={afterCode}
        onAfterCodeChange={onAfterCodeChange}
        onRunSimulation={onRunSimulation}
        isSimulating={isSimulating}
        simulationError={simulationError}
      />
    </section>
  );
}
