"use client";

import React from "react";

interface RiskGaugeProps {
  score: number;
}

export function RiskGauge({ score }: RiskGaugeProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const progressOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 70 ? "#EF4444" : clamped >= 35 ? "#F59E0B" : "#10B981";

  const labelText =
    clamped >= 70 ? "CRITICAL" : clamped >= 35 ? "MODERATE" : "LOW";

  return (
    <div
      className="relative flex h-24 w-24 shrink-0 items-center justify-center"
      role="img"
      aria-label={`Deployment risk score ${clamped} out of 100, ${labelText} risk`}
    >
      <svg
        className="h-24 w-24 -rotate-90 transform"
        viewBox="0 0 88 88"
        aria-hidden="true"
      >
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke="#1E2028"
          strokeWidth="7"
        />
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="7"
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
        <span className="font-mono text-[10px] uppercase tracking-widest text-[#94A3B8]">
          RISK
        </span>
      </div>
    </div>
  );
}
