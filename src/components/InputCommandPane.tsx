"use client";

import React from "react";
import {
  ArrowLeftRight,
  Code2,
  CreditCard,
  Database,
  FileCode2,
  Gauge,
  GitPullRequest,
  Github,
  ImageUp,
  KeyRound,
  Loader2,
  PackageCheck,
  Play,
  ShieldCheck,
  ShoppingCart,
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

function getScenarioBadgeVisual(scenarioId: string): {
  Icon: typeof CreditCard;
  iconBoxClasses: string;
} {
  switch (scenarioId) {
    case "stripe-webhook":
      return {
        Icon: CreditCard,
        iconBoxClasses: "border-rose-500/30 bg-rose-500/10 text-[#F43F5E]",
      };
    case "jwt-middleware":
      return {
        Icon: KeyRound,
        iconBoxClasses: "border-violet-400/30 bg-violet-400/10 text-[#A78BFA]",
      };
    case "cart-pricing":
      return {
        Icon: ShoppingCart,
        iconBoxClasses: "border-amber-500/30 bg-amber-500/10 text-[#F59E0B]",
      };
    case "sql-user-search":
      return {
        Icon: Database,
        iconBoxClasses: "border-rose-500/30 bg-rose-500/10 text-[#F43F5E]",
      };
    case "redis-rate-limiter":
      return {
        Icon: Gauge,
        iconBoxClasses: "border-amber-500/30 bg-amber-500/10 text-[#F59E0B]",
      };
    case "bank-transfer-go":
      return {
        Icon: ArrowLeftRight,
        iconBoxClasses: "border-sky-400/30 bg-sky-400/10 text-[#38BDF8]",
      };
    case "avatar-upload-ts":
      return {
        Icon: ImageUp,
        iconBoxClasses: "border-violet-400/30 bg-violet-400/10 text-[#A78BFA]",
      };
    default:
      return {
        Icon: PackageCheck,
        iconBoxClasses: "border-emerald-500/30 bg-emerald-500/10 text-[#10B981]",
      };
  }
}

function getShortLanguageBadge(language: SupportedLanguage): {
  code: string;
  badgeClasses: string;
} {
  switch (language) {
    case "TypeScript":
      return {
        code: "TS",
        badgeClasses: "border-sky-400/30 bg-sky-400/10 text-[#38BDF8]",
      };
    case "Python":
      return {
        code: "PY",
        badgeClasses: "border-emerald-500/30 bg-emerald-500/10 text-[#10B981]",
      };
    case "JavaScript":
      return {
        code: "JS",
        badgeClasses: "border-amber-500/30 bg-amber-500/10 text-[#F59E0B]",
      };
    case "Go":
      return {
        code: "GO",
        badgeClasses: "border-cyan-400/30 bg-cyan-400/10 text-cyan-300",
      };
    case "Java":
      return {
        code: "JAVA",
        badgeClasses: "border-rose-500/30 bg-rose-500/10 text-[#F43F5E]",
      };
  }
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
      className="flex flex-col gap-5 rounded-2xl border border-[#1E2638] bg-[#111520] p-6 shadow-xl shadow-black/30"
    >
      {/* Step 1 Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2638] pb-4">
        <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-400/10 px-3 py-1 text-xs font-semibold tracking-tight text-[#A78BFA]">
          1. Pick a Demo or Paste Code
        </span>
        <span className="text-xs font-medium text-[#94A3B8]">
          {PRESET_SCENARIOS.length} interactive demos
        </span>
      </div>

      {/* Scrollable Compact Colorful Scenario Selectors */}
      <div
        role="region"
        aria-label="Sample code scenarios"
        className="max-h-[244px] space-y-2 overflow-y-auto pr-1.5"
      >
        {PRESET_SCENARIOS.map((scenario) => {
          const isActive = activeScenarioId === scenario.id;
          const { Icon, iconBoxClasses } = getScenarioBadgeVisual(scenario.id);
          const { code: langCode, badgeClasses } = getShortLanguageBadge(
            scenario.language
          );
          return (
            <button
              key={scenario.id}
              type="button"
              onClick={() => onSelectScenario(scenario.id)}
              className={`group flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                isActive
                  ? "border-[#38BDF8]/60 bg-sky-400/10 shadow-sm shadow-sky-500/10"
                  : "border-[#1E2638] bg-[#0B0E17] hover:border-[#38BDF8]/40 hover:bg-[#161C2B]"
              }`}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${iconBoxClasses}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-[#F8FAFC]">
                    {scenario.title}
                  </span>
                  <span
                    className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold tracking-wide ${badgeClasses}`}
                  >
                    {langCode}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-[#94A3B8]">
                  {scenario.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Input Mode & Language Controls */}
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

      {/* Mode B: Secure GitHub Raw URL Import */}
      {inputMode === "github" && (
        <div className="space-y-2.5 rounded-xl border border-[#1E2638] bg-[#0B0E17] p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#10B981]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Allowed source: public{" "}
              <code className="font-mono">https://raw.githubusercontent.com/</code>{" "}
              files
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
              className="flex-1 rounded-xl border border-[#1E2638] bg-[#111520] px-3 py-2 font-mono text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            />
            <button
              type="button"
              onClick={onFetchGithub}
              disabled={isFetchingGithub}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-400/10 px-4 py-2 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-sky-400/20 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              {isFetchingGithub ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Importing...
                </>
              ) : (
                "Import File"
              )}
            </button>
          </div>

          {githubStatusMessage && (
            <p className="text-xs font-medium text-[#10B981]">
              {githubStatusMessage}
            </p>
          )}
          {githubError && (
            <p role="alert" className="text-xs font-medium text-[#F43F5E]">
              {githubError}
            </p>
          )}
        </div>
      )}

      {/* Code Editors */}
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
