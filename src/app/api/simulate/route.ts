import { NextRequest, NextResponse } from "next/server";
import { parseBoundedJsonRequest } from "@/lib/api-security";
import {
  MAX_SIMULATE_REQUEST_BYTES,
  SIMULATE_RATE_LIMIT,
  SIMULATE_WINDOW_MS,
} from "@/lib/constants";
import { runBlastRadiusSimulation } from "@/lib/gemini";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { validateSimulateRequest } from "@/lib/validation";

export const runtime = "nodejs";

/**
 * POST /api/simulate
 * Validates Content-Type, enforces per-client rate limiting and body size caps,
 * and runs a server-side Gemini impact & chaos simulation (with Demo Mode fallback).
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const clientId = getClientIdentifier(req);
  const rate = checkRateLimit(
    "simulate",
    clientId,
    SIMULATE_RATE_LIMIT,
    SIMULATE_WINDOW_MS
  );

  if (!rate.allowed) {
    return NextResponse.json(
      {
        error:
          "Rate limit exceeded. Please wait before running another simulation.",
      },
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
    MAX_SIMULATE_REQUEST_BYTES
  );
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validation = validateSimulateRequest(parsedBody.data);
  if (!validation.valid) {
    return NextResponse.json(
      { error: validation.error },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const result = await runBlastRadiusSimulation(validation.data);
    return NextResponse.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-RateLimit-Limit": String(rate.limit),
        "X-RateLimit-Remaining": String(rate.remaining),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to execute blast radius simulation." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
