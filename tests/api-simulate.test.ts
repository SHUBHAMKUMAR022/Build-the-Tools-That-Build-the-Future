import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/simulate/route";
import { MAX_SIMULATE_REQUEST_BYTES } from "@/lib/constants";
import { resetRateLimiterForTests } from "@/lib/rate-limit";
import { MAX_CODE_BYTES } from "@/lib/validation";

function makeSimulateRequest(
  body: string,
  ip: string = "203.0.113.10"
): NextRequest {
  return new NextRequest("http://localhost:3000/api/simulate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body,
  });
}

describe("POST /api/simulate", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    resetRateLimiterForTests();
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  it("returns 200 with Demo Mode simulation data for a valid request", async () => {
    const req = makeSimulateRequest(
      JSON.stringify({
        language: "TypeScript",
        beforeCode: "export const ok = true;",
        afterCode: "export const ok = false;",
        scenarioId: "stripe-webhook",
        sourceLabel: "Stripe Payment Webhook Refactor",
      })
    );

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(res.headers.get("X-RateLimit-Limit")).toBe("30");

    const data = (await res.json()) as {
      mode: string;
      summary: { gateStatus: string; riskScore: number };
      chaosExploits: unknown[];
    };
    expect(data.mode).toBe("demo");
    expect(data.summary.gateStatus).toBe("BLOCK DEPLOY");
    expect(data.chaosExploits.length).toBeGreaterThan(0);
  });

  it("rejects non-JSON Content-Type with HTTP 415", async () => {
    const req = new NextRequest("http://localhost:3000/api/simulate", {
      method: "POST",
      headers: {
        "Content-Type": "text/plain",
        "x-forwarded-for": "203.0.113.10",
      },
      body: "plain text",
    });
    const res = await POST(req);
    expect(res.status).toBe(415);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("rejects malformed JSON with HTTP 400", async () => {
    const req = makeSimulateRequest("{bad-json");
    const res = await POST(req);
    expect(res.status).toBe(400);
    const data = (await res.json()) as { error: string };
    expect(data.error).toMatch(/Invalid JSON/i);
  });

  it("rejects missing required fields with HTTP 400", async () => {
    const req = makeSimulateRequest(
      JSON.stringify({
        language: "TypeScript",
        beforeCode: "",
      })
    );
    const res = await POST(req);
    expect(res.status).toBe(400);
    const data = (await res.json()) as { error: string };
    expect(data.error).toMatch(/afterCode/i);
  });

  it("rejects oversized code payloads (>50 KB) with HTTP 400", async () => {
    const oversized = "a".repeat(MAX_CODE_BYTES + 1);
    const req = makeSimulateRequest(
      JSON.stringify({
        language: "Python",
        beforeCode: "",
        afterCode: oversized,
      })
    );
    const res = await POST(req);
    expect(res.status).toBe(400);
    const data = (await res.json()) as { error: string };
    expect(data.error).toMatch(/exceeds maximum size limit/i);
  });

  it("rejects raw HTTP bodies exceeding MAX_SIMULATE_REQUEST_BYTES with HTTP 413", async () => {
    const hugeBody = "x".repeat(MAX_SIMULATE_REQUEST_BYTES + 10);
    const req = makeSimulateRequest(hugeBody);
    const res = await POST(req);
    expect(res.status).toBe(413);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("enforces per-client rate limiting with HTTP 429", async () => {
    const payload = JSON.stringify({
      language: "TypeScript",
      beforeCode: "",
      afterCode: "export const ping = () => 'pong';",
    });

    for (let i = 0; i < 30; i += 1) {
      const okRes = await POST(makeSimulateRequest(payload, "198.51.100.42"));
      expect(okRes.status).toBe(200);
    }

    const blockedRes = await POST(
      makeSimulateRequest(payload, "198.51.100.42")
    );
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get("Retry-After")).toBeTruthy();
  });
});
