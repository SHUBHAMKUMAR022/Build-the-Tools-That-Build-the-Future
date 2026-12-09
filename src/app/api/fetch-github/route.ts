import { NextRequest, NextResponse } from "next/server";
import { parseBoundedJsonRequest } from "@/lib/api-security";
import {
  GITHUB_FETCH_TIMEOUT_MS,
  GITHUB_RATE_LIMIT,
  GITHUB_WINDOW_MS,
  MAX_CODE_BYTES,
  MAX_GITHUB_REQUEST_BYTES,
} from "@/lib/constants";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { validateGitHubRawUrl } from "@/lib/validation";
import type { SupportedLanguage } from "@/types/analysis";

export const runtime = "nodejs";

function inferLanguageFromUrl(url: string): SupportedLanguage | null {
  const lower = url.toLowerCase();
  if (lower.endsWith(".ts") || lower.endsWith(".tsx")) return "TypeScript";
  if (lower.endsWith(".py")) return "Python";
  if (
    lower.endsWith(".js") ||
    lower.endsWith(".jsx") ||
    lower.endsWith(".mjs")
  ) {
    return "JavaScript";
  }
  if (lower.endsWith(".go")) return "Go";
  if (lower.endsWith(".java")) return "Java";
  return null;
}

/**
 * POST /api/fetch-github
 * SSRF-hardened endpoint that fetches a public source file exclusively from
 * https://raw.githubusercontent.com/ with Content-Type, rate limiting, and size caps.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const clientId = getClientIdentifier(req);
  const rate = checkRateLimit(
    "fetch-github",
    clientId,
    GITHUB_RATE_LIMIT,
    GITHUB_WINDOW_MS
  );

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded for GitHub file imports." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(rate.retryAfterSeconds),
          "X-RateLimit-Limit": String(rate.limit),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  const parsedBody = await parseBoundedJsonRequest(
    req,
    MAX_GITHUB_REQUEST_BYTES
  );
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const body = parsedBody.data;
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Request body must be a JSON object." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const rawUrl = (body as Record<string, unknown>).url;
  const validation = validateGitHubRawUrl(rawUrl);
  if (!validation.valid) {
    return NextResponse.json(
      { error: validation.error },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const safeUrl = validation.data;

  try {
    const upstream = await fetch(safeUrl, {
      method: "GET",
      redirect: "error",
      headers: {
        Accept: "text/plain",
      },
      signal: AbortSignal.timeout(GITHUB_FETCH_TIMEOUT_MS),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        {
          error: `GitHub returned HTTP ${upstream.status} when fetching the raw file.`,
        },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    const contentLengthHeader = upstream.headers.get("content-length");
    if (contentLengthHeader) {
      const declaredLength = Number(contentLengthHeader);
      if (Number.isFinite(declaredLength) && declaredLength > MAX_CODE_BYTES) {
        return NextResponse.json(
          {
            error: `Remote file exceeds the ${MAX_CODE_BYTES}-byte safety limit.`,
          },
          { status: 413, headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    const text = await upstream.text();
    const byteLength = new TextEncoder().encode(text).length;
    if (byteLength > MAX_CODE_BYTES) {
      return NextResponse.json(
        {
          error: `Remote file exceeds the ${MAX_CODE_BYTES}-byte safety limit.`,
        },
        { status: 413, headers: { "Cache-Control": "no-store" } }
      );
    }

    const parsed = new URL(safeUrl);
    const sourceLabel = parsed.pathname.slice(1);

    return NextResponse.json(
      {
        code: text,
        sourceLabel,
        inferredLanguage: inferLanguageFromUrl(safeUrl),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          "X-RateLimit-Limit": String(rate.limit),
          "X-RateLimit-Remaining": String(rate.remaining),
        },
      }
    );
  } catch {
    return NextResponse.json(
      {
        error:
          "Unable to fetch raw file from GitHub. Verify the file is public and redirects are not required.",
      },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
