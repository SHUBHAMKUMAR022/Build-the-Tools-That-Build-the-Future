import type {
  MergeGateStatus,
  SeverityLevel,
  SupportedLanguage,
} from "@/types/analysis";

/** Supported programming languages accepted by the simulation API and UI selector. */
export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = [
  "TypeScript",
  "Python",
  "JavaScript",
  "Go",
  "Java",
] as const;

/** Maximum UTF-8 payload byte size for Before/After code inputs and imported files. */
export const MAX_CODE_BYTES = 50_000;

/** Maximum raw HTTP JSON body sizes enforced before parsing API requests. */
export const MAX_SIMULATE_REQUEST_BYTES = 120_000;
export const MAX_GITHUB_REQUEST_BYTES = 4_096;

/** Maximum allowed URL length for GitHub raw imports. */
export const MAX_URL_LENGTH = 500;

/** Hard byte ceiling for upstream GitHub raw file responses. */
export const MAX_GITHUB_FETCH_BYTES = 100_000;

/** Timeout in milliseconds for upstream GitHub raw file fetches. */
export const GITHUB_FETCH_TIMEOUT_MS = 8_000;

/** Per-client rate limit threshold and window for POST /api/simulate. */
export const SIMULATE_RATE_LIMIT = 30;
export const SIMULATE_WINDOW_MS = 60_000;

/** Per-client rate limit threshold and window for POST /api/fetch-github. */
export const GITHUB_RATE_LIMIT = 20;
export const GITHUB_WINDOW_MS = 60_000;

/** Maximum number of in-memory rate limit buckets retained before pruning. */
export const RATE_LIMIT_MAX_BUCKETS = 2_000;

/** Maximum DP cell budget for exact LCS diffing before falling back to linear diff. */
export const MAX_DIFF_DP_CELLS = 400_000;

/** Duration in milliseconds before copy-confirmation UI indicators reset. */
export const COPY_FEEDBACK_DURATION_MS = 1_800;

/** Risk score thresholds separating Low, Moderate, and Critical risk tiers. */
export const RISK_THRESHOLD_CRITICAL = 70;
export const RISK_THRESHOLD_MODERATE = 35;

/** Tailwind badge classes mapped by issue severity level. */
export const SEVERITY_BADGE_CLASSES: Record<SeverityLevel, string> = {
  CRITICAL: "border-rose-500/30 bg-rose-500/10 text-[#F43F5E]",
  HIGH: "border-amber-500/30 bg-amber-500/10 text-[#F59E0B]",
  MEDIUM: "border-sky-400/30 bg-sky-400/10 text-[#38BDF8]",
  LOW: "border-emerald-500/30 bg-emerald-500/10 text-[#10B981]",
};

/** Tailwind badge classes mapped by merge gatekeeper verdict. */
export const GATE_BADGE_CLASSES: Record<MergeGateStatus, string> = {
  "SAFE TO MERGE": "border-emerald-500/30 bg-emerald-500/10 text-[#10B981]",
  "NEEDS REVIEW": "border-amber-500/30 bg-amber-500/10 text-[#F59E0B]",
  "BLOCK DEPLOY": "border-rose-500/30 bg-rose-500/10 text-[#F43F5E]",
};

/** Compact language codes and badge styles for ScenarioPicker rows. */
export const SHORT_LANGUAGE_BADGES: Record<
  SupportedLanguage,
  { code: string; badgeClasses: string }
> = {
  TypeScript: {
    code: "TS",
    badgeClasses: "border-sky-400/30 bg-sky-400/10 text-[#38BDF8]",
  },
  Python: {
    code: "PY",
    badgeClasses: "border-emerald-500/30 bg-emerald-500/10 text-[#10B981]",
  },
  JavaScript: {
    code: "JS",
    badgeClasses: "border-amber-500/30 bg-amber-500/10 text-[#F59E0B]",
  },
  Go: {
    code: "GO",
    badgeClasses: "border-cyan-400/30 bg-cyan-400/10 text-cyan-300",
  },
  Java: {
    code: "JAVA",
    badgeClasses: "border-rose-500/30 bg-rose-500/10 text-[#F43F5E]",
  },
};
