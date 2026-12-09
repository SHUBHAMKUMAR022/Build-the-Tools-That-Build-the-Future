"use client";

import React from "react";
import {
  RISK_THRESHOLD_CRITICAL,
  RISK_THRESHOLD_MODERATE,
} from "@/lib/constants";

interface RiskGaugeProps {
  score: number;
}

/**
 * Animated radial SVG risk gauge (0–100) color-coded by severity tier.
 */
export function RiskGauge({ score }: RiskGaugeProps): React.ReactElement {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const progressOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= RISK_THRESHOLD_CRITICAL
      ? "#F43F5E"
      : clamped >= RISK_THRESHOLD_MODERATE
        ? "#F59E0B"
        : "#10B981";

  const labelText =
    clamped >= RISK_THRESHOLD_CRITICAL
      ? "CRITICAL"
      : clamped >= RISK_THRESHOLD_MODERATE
        ? "MODERATE"
        : "LOW";

  return (
    <div
      className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-[#1E2638] bg-[#0B0E17]"
      role="img"
      aria-label={`Deployment risk score ${clamped} out of 100, ${labelText} risk`}
    >
      <svg
        className="h-[88px] w-[88px] -rotate-90 transform"
        viewBox="0 0 88 88"
        aria-hidden="true"
      >
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke="#1E2638"
          strokeWidth="6.5"
        />
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={progressOffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-xl font-bold tracking-tight text-[#F8FAFC]">
          {clamped}
        </span>
        <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-[#94A3B8]">
          RISK
        </span>
      </div>
    </div>
  );
}
