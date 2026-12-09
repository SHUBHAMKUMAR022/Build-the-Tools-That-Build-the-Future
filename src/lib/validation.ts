import {
  MAX_CODE_BYTES,
  MAX_GITHUB_FETCH_BYTES,
  MAX_URL_LENGTH,
  SUPPORTED_LANGUAGES,
} from "@/lib/constants";
import type { SimulateRequestPayload, SupportedLanguage } from "@/types/analysis";

export {
  MAX_CODE_BYTES,
  MAX_GITHUB_FETCH_BYTES,
  MAX_URL_LENGTH,
  SUPPORTED_LANGUAGES,
};

export type ValidationResult<T> =
  | { valid: true; data: T }
  | { valid: false; error: string };

/**
 * Type guard checking whether a runtime value is one of the supported languages.
 */
export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return (
    typeof value === "string" &&
    (SUPPORTED_LANGUAGES as readonly string[]).includes(value)
  );
}

function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

/**
 * Strictly validates a GitHub raw file URL to prevent SSRF attacks.
 * Only https://raw.githubusercontent.com/<owner>/<repo>/<ref>/<path> is permitted.
 */
export function validateGitHubRawUrl(rawUrl: unknown): ValidationResult<string> {
  if (typeof rawUrl !== "string") {
    return { valid: false, error: "URL must be a string." };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: "Please provide a GitHub raw URL." };
  }

  if (trimmed.length > MAX_URL_LENGTH) {
    return {
      valid: false,
      error: `URL exceeds maximum length of ${MAX_URL_LENGTH} characters.`,
    };
  }

  if (/[\s\u0000-\u001F\u007F]/.test(trimmed)) {
    return { valid: false, error: "URL contains invalid whitespace or control characters." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: "Invalid URL format." };
  }

  if (parsed.protocol !== "https:") {
    return {
      valid: false,
      error: "Only HTTPS URLs are allowed.",
    };
  }

  if (parsed.username !== "" || parsed.password !== "") {
    return {
      valid: false,
      error: "Embedded credentials in URLs are not permitted.",
    };
  }

  if (parsed.port !== "") {
    return {
      valid: false,
      error: "Custom ports are not permitted.",
    };
  }

  if (parsed.hostname.toLowerCase() !== "raw.githubusercontent.com") {
    return {
      valid: false,
      error:
        "SSRF Protection: Only https://raw.githubusercontent.com/ URLs are allowlisted.",
    };
  }

  const segments = parsed.pathname.split("/").filter((seg) => seg.length > 0);
  if (segments.length < 4) {
    return {
      valid: false,
      error:
        "URL path must point to a specific file: /<owner>/<repo>/<branch>/<filepath>.",
    };
  }

  if (
    segments.some((seg) => {
      const decoded = decodeURIComponentSafe(seg);
      return (
        decoded === "." ||
        decoded === ".." ||
        decoded.includes("/") ||
        decoded.includes("\\")
      );
    })
  ) {
    return {
      valid: false,
      error: "Path traversal segments are not permitted in the URL.",
    };
  }

  return { valid: true, data: parsed.toString() };
}

function decodeURIComponentSafe(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Validates the incoming /api/simulate request body with strict types and size caps.
 */
export function validateSimulateRequest(
  payload: unknown
): ValidationResult<SimulateRequestPayload> {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return { valid: false, error: "Request body must be a JSON object." };
  }

  const record = payload as Record<string, unknown>;

  if (!isSupportedLanguage(record.language)) {
    return {
      valid: false,
      error: `Unsupported language. Allowed languages: ${SUPPORTED_LANGUAGES.join(", ")}.`,
    };
  }

  if (typeof record.afterCode !== "string") {
    return { valid: false, error: "Code input (afterCode) must be a string." };
  }

  const afterTrimmed = record.afterCode.trim();
  if (afterTrimmed.length === 0) {
    return { valid: false, error: "Target code cannot be empty." };
  }

  if (getUtf8ByteLength(record.afterCode) > MAX_CODE_BYTES) {
    return {
      valid: false,
      error: `Target code exceeds maximum size limit of ${MAX_CODE_BYTES} bytes.`,
    };
  }

  const beforeCode = record.beforeCode ?? "";
  if (typeof beforeCode !== "string") {
    return { valid: false, error: "Baseline code (beforeCode) must be a string." };
  }

  if (getUtf8ByteLength(beforeCode) > MAX_CODE_BYTES) {
    return {
      valid: false,
      error: `Baseline code exceeds maximum size limit of ${MAX_CODE_BYTES} bytes.`,
    };
  }

  const scenarioId =
    typeof record.scenarioId === "string"
      ? record.scenarioId.trim().slice(0, 100)
      : undefined;

  const sourceLabel =
    typeof record.sourceLabel === "string"
      ? record.sourceLabel.trim().slice(0, 160)
      : undefined;

  return {
    valid: true,
    data: {
      language: record.language,
      beforeCode,
      afterCode: record.afterCode,
      scenarioId,
      sourceLabel,
    },
  };
}
