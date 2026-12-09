"use client";

import React from "react";
import {
  ArrowLeftRight,
  CreditCard,
  Database,
  Gauge,
  ImageUp,
  KeyRound,
  PackageCheck,
  ShoppingCart,
} from "lucide-react";
import { PRESET_SCENARIOS } from "@/lib/scenarios";
import type { SupportedLanguage } from "@/types/analysis";

interface ScenarioPickerProps {
  activeScenarioId?: string;
  onSelectScenario: (scenarioId: string) => void;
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
        iconBoxClasses:
          "border-emerald-500/30 bg-emerald-500/10 text-[#10B981]",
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

/**
 * Scrollable selector listing all 8 multi-language preset scenarios.
 */
export function ScenarioPicker({
  activeScenarioId,
  onSelectScenario,
}: ScenarioPickerProps): React.ReactElement {
  return (
    <div
      role="region"
      tabIndex={0}
      aria-label="Sample code scenarios"
      className="max-h-[244px] space-y-2 overflow-y-auto pr-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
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
  );
}
