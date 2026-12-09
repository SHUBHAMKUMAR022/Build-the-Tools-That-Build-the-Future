"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FlaskConical,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { RiskGauge } from "@/components/RiskGauge";
import {
  COPY_FEEDBACK_DURATION_MS,
  GATE_BADGE_CLASSES,
} from "@/lib/constants";
import { generateCiGateYaml, generateMarkdownReport } from "@/lib/report";
import type {
  MergeGateStatus,
  SimulationResult,
  SupportedLanguage,
} from "@/types/analysis";

interface TelemetryHeaderProps {
  result: SimulationResult;
  language: SupportedLanguage;
  sourceLabel?: string;
}

function getGateBadgeStyle(status: MergeGateStatus): {
  classes: string;
  Icon: typeof ShieldAlert;
} {
  const classes = GATE_BADGE_CLASSES[status];
  switch (status) {
    case "SAFE TO MERGE":
      return { classes, Icon: CheckCircle2 };
    case "NEEDS REVIEW":
      return { classes, Icon: AlertTriangle };
    case "BLOCK DEPLOY":
      return { classes, Icon: ShieldAlert };
  }
}

/**
 * Executive telemetry card showing the risk gauge, merge gatekeeper badge,
 * analysis mode, key issue counters, CI gate copy, and Markdown PR export.
 */
export function TelemetryHeader({
  result,
  language,
  sourceLabel,
}: TelemetryHeaderProps): React.ReactElement {
  const [copiedCiGate, setCopiedCiGate] = useState(false);
  const { summary, breakingChanges, chaosExploits, checklist } = result;
  const { classes: gateClasses, Icon: GateIcon } = getGateBadgeStyle(
    summary.gateStatus
  );
  const passedCount = checklist.filter((item) => item.passed).length;

  const handleExportReport = (): void => {
    const markdown = generateMarkdownReport(result, {
      language,
      sourceLabel,
    });
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `blastradius-report-${Date.now()}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyCiGate = async (): Promise<void> => {
    try {
      const yaml = generateCiGateYaml(language);
      await navigator.clipboard.writeText(yaml);
      setCopiedCiGate(true);
      setTimeout(() => setCopiedCiGate(false), COPY_FEEDBACK_DURATION_MS);
    } catch {
      setCopiedCiGate(false);
    }
  };

  return (
    <section
      aria-label="Executive Deployment Telemetry"
      className="rounded-2xl border border-[#1E2638] bg-[#111520] p-6 shadow-xl shadow-black/30"
    >
      {/* Step 2 Header Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2638] pb-4">
        <span className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-xs font-semibold tracking-tight text-[#38BDF8]">
          2. Review AI Impact Report
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyCiGate()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-400/10 px-3 py-2 text-xs font-semibold text-[#A78BFA] transition-colors hover:border-violet-400/60 hover:bg-violet-400/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            {copiedCiGate ? (
              <>
                <Check
                  className="h-3.5 w-3.5 text-[#10B981]"
                  aria-hidden="true"
                />
                <span className="text-[#10B981]">Copied CI Gate</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy CI Gate (.yml)</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportReport}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1E2638] bg-[#0B0E17] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-[#38BDF8]/60 hover:text-[#38BDF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export PR Report (.md)
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <RiskGauge score={summary.riskScore} />
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold tracking-wide ${gateClasses}`}
              >
                <GateIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {summary.gateStatus}
              </span>

              {result.mode === "demo" ? (
                <span
                  className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-[#F59E0B]"
                  title="GEMINI_API_KEY is not configured; using deterministic scenario-aware simulation"
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Demo Mode
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/30 bg-violet-400/10 px-2.5 py-1 text-xs font-medium text-[#A78BFA]">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Live Gemini ({result.modelUsed})
                </span>
              )}
            </div>

            <h2 className="text-lg font-bold leading-snug tracking-tight text-[#F8FAFC]">
              {summary.headline}
            </h2>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              {summary.executiveSummary}
            </p>
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-3 gap-2.5 font-mono">
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3.5 py-2.5 text-center">
            <div className="text-base font-bold text-[#F43F5E]">
              {breakingChanges.length}
            </div>
            <div className="font-sans text-[11px] font-medium text-[#94A3B8]">
              Breaking
            </div>
          </div>
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-3.5 py-2.5 text-center">
            <div className="text-base font-bold text-[#F59E0B]">
              {chaosExploits.length}
            </div>
            <div className="font-sans text-[11px] font-medium text-[#94A3B8]">
              Exploits
            </div>
          </div>
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-2.5 text-center">
            <div className="inline-flex items-center gap-1 text-base font-bold text-[#10B981]">
              <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
              {passedCount}/{checklist.length}
            </div>
            <div className="font-sans text-[11px] font-medium text-[#94A3B8]">
              Checks
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
