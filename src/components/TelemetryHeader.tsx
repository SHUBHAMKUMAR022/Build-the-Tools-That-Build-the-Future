"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FlaskConical,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { RiskGauge } from "@/components/RiskGauge";
import { generateMarkdownReport } from "@/lib/report";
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
  switch (status) {
    case "SAFE TO MERGE":
      return {
        classes:
          "border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]",
        Icon: CheckCircle2,
      };
    case "NEEDS REVIEW":
      return {
        classes:
          "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]",
        Icon: AlertTriangle,
      };
    case "BLOCK DEPLOY":
      return {
        classes:
          "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]",
        Icon: ShieldAlert,
      };
  }
}

export function TelemetryHeader({
  result,
  language,
  sourceLabel,
}: TelemetryHeaderProps) {
  const { summary, breakingChanges, chaosExploits, checklist } = result;
  const { classes: gateClasses, Icon: GateIcon } = getGateBadgeStyle(
    summary.gateStatus
  );
  const passedCount = checklist.filter((item) => item.passed).length;

  const handleExportReport = () => {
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

  return (
    <section
      aria-label="Executive Deployment Telemetry"
      className="rounded-xl border border-[#1E2028] bg-[#0C0D12] p-5 shadow-lg shadow-black/40"
    >
      <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-start gap-4 sm:items-center">
          <RiskGauge score={summary.riskScore} />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold tracking-wide ${gateClasses}`}
              >
                <GateIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {summary.gateStatus}
              </span>

              {result.mode === "demo" ? (
                <span
                  className="inline-flex items-center gap-1 rounded-full border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-2.5 py-1 font-mono text-[11px] font-medium text-[#F59E0B]"
                  title="GEMINI_API_KEY is not configured; using deterministic scenario-aware simulation"
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Demo Mode
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#22D3EE]/30 bg-[#22D3EE]/10 px-2.5 py-1 font-mono text-[11px] font-medium text-[#22D3EE]">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Live Gemini ({result.modelUsed})
                </span>
              )}
            </div>

            <h2 className="text-base font-semibold leading-snug text-[#F8FAFC] sm:text-lg">
              {summary.headline}
            </h2>
            <p className="text-xs leading-relaxed text-[#94A3B8] sm:text-sm">
              {summary.executiveSummary}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-stretch gap-3 sm:flex-row xl:flex-col xl:items-end">
          <button
            type="button"
            onClick={handleExportReport}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#1E2028] bg-[#12141C] px-3.5 py-2 font-mono text-xs font-medium text-[#F8FAFC] transition-colors hover:border-[#22D3EE]/60 hover:text-[#22D3EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export PR Report (.md)
          </button>

          <div className="grid grid-cols-3 gap-2 font-mono">
            <div className="rounded-lg border border-[#1E2028] bg-[#050507] px-3 py-2 text-center">
              <div className="text-sm font-bold text-[#EF4444]">
                {breakingChanges.length}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
                Breaking
              </div>
            </div>
            <div className="rounded-lg border border-[#1E2028] bg-[#050507] px-3 py-2 text-center">
              <div className="text-sm font-bold text-[#F59E0B]">
                {chaosExploits.length}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
                Exploits
              </div>
            </div>
            <div className="rounded-lg border border-[#1E2028] bg-[#050507] px-3 py-2 text-center">
              <div className="inline-flex items-center gap-1 text-sm font-bold text-[#22D3EE]">
                <FlaskConical className="h-3 w-3" aria-hidden="true" />
                {passedCount}/{checklist.length}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
                Checks
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
