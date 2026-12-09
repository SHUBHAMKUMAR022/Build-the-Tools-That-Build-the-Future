import type {
  SimulateRequestPayload,
  SimulationResult,
  SupportedLanguage,
} from "@/types/analysis";

export interface GithubImportResponse {
  code: string;
  sourceLabel: string;
  inferredLanguage: SupportedLanguage | null;
}

/**
 * Typed error representing a non-OK response or network failure from studio API endpoints.
 */
export class StudioApiError extends Error {
  public readonly statusCode: number;

  public constructor(message: string, statusCode: number) {
    super(message);
    this.name = "StudioApiError";
    this.statusCode = statusCode;
  }
}

function extractApiErrorMessage(data: unknown, fallback: string): string {
  if (
    typeof data === "object" &&
    data !== null &&
    "error" in data &&
    typeof (data as { error: unknown }).error === "string"
  ) {
    return (data as { error: string }).error;
  }
  return fallback;
}

/**
 * Sends a code/diff payload to POST /api/simulate and returns the parsed SimulationResult.
 */
export async function postSimulation(
  payload: SimulateRequestPayload
): Promise<SimulationResult> {
  const response = await fetch("/api/simulate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data: unknown = await response.json();
  if (!response.ok) {
    throw new StudioApiError(
      extractApiErrorMessage(data, "Simulation request failed."),
      response.status
    );
  }

  return data as SimulationResult;
}

/**
 * Requests a public raw.githubusercontent.com file via POST /api/fetch-github.
 */
export async function postGithubImport(
  url: string
): Promise<GithubImportResponse> {
  const response = await fetch("/api/fetch-github", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });

  const data: unknown = await response.json();
  if (!response.ok) {
    throw new StudioApiError(
      extractApiErrorMessage(data, "Failed to fetch GitHub raw file."),
      response.status
    );
  }

  return data as GithubImportResponse;
}
