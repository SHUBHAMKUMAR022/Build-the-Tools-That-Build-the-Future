import type { SimulationResult } from "@/types/analysis";

/**
 * Builds the deterministic Demo Mode simulation report for the Redis Rate Limiter scenario.
 */
export function buildRedisLimiterMockReport(
  analyzedAt: string
): SimulationResult {
  return {
    summary: {
      riskScore: 86,
      gateStatus: "BLOCK DEPLOY",
      headline:
        "Unhandled Redis outage crash, spoofable IP header & GET/SET race condition",
      executiveSummary:
        "Splitting rate-limit tracking into separate redisClient.get() and redisClient.set() calls creates a classic check-then-act race condition under concurrent traffic and resets the TTL window on every request. Worse, removing try/catch causes any transient Redis timeout to crash the entire API middleware, while trusting x-forwarded-for lets attackers spoof unlimited IPs.",
      impactedServices: [
        "Public API Gateway",
        "Redis Rate-Limit Cluster",
        "Login & Brute-Force Protection",
      ],
    },
    mermaidGraph: `flowchart TD
  Client["Burst Client / Spoofed Header"] -->|"x-forwarded-for spoof"| MW["rateLimitMiddleware()"]
  MW -->|"redisClient.get()"| Race["Non-Atomic GET/SET Race"]
  MW -->|"Redis Down (no try/catch)"| Crash["Unhandled Rejection Crash (500)"]
  Race -->|"Concurrent burst passes"| Bypass["Rate Limit Bypassed"]
  MW -->|"SET resets EX=60"| StickyLock["Perpetual TTL Reset"]`,
    breakingChanges: [
      {
        id: "bc-1",
        title: "Unhandled promise rejection when Redis is unreachable",
        component: "rateLimitMiddleware()",
        impact:
          "Transient Redis network errors no longer return controlled 503 responses and instead crash Express/Node request pipelines.",
        severity: "CRITICAL",
      },
      {
        id: "bc-2",
        title: "Fixed-window TTL resets on every accepted request",
        component: "redisClient.set(key, ..., { EX: windowSec })",
        impact:
          "Steady low-rate traffic continuously extends expiry, causing unexpected lockouts for normal users.",
        severity: "HIGH",
      },
      {
        id: "bc-3",
        title: "Client-controlled x-forwarded-for trusted unconditionally",
        component: "clientIp resolution",
        impact:
          "Callers can rotate fake x-forwarded-for header values on each request to evade rate limits.",
        severity: "HIGH",
      },
    ],
    chaosExploits: [
      {
        id: "ce-1",
        title: "Concurrent Burst Race (TOCTOU)",
        category: "Concurrency Race",
        maliciousInput: `50 parallel requests fired simultaneously when count === maxRequests - 1`,
        expectedBehavior:
          "All 50 requests read count=99 from redis.get() before any calls redis.set(), bypassing the 100-request cap.",
        severity: "CRITICAL",
      },
      {
        id: "ce-2",
        title: "Redis Connection Outage Crash",
        category: "Availability / DoS",
        maliciousInput: `redisClient.get() rejects with ECONNREFUSED`,
        expectedBehavior:
          "Middleware throws an unhandled async error instead of returning a controlled fallback or 503.",
        severity: "CRITICAL",
      },
      {
        id: "ce-3",
        title: "X-Forwarded-For IP Spoofing",
        category: "Rate-Limit Bypass",
        maliciousInput: `Header: "x-forwarded-for: 10.0.0." + Math.random()`,
        expectedBehavior:
          "Each request generates a fresh Redis key, granting infinite brute-force attempts.",
        severity: "HIGH",
      },
    ],
    healedCode: `export function createRateLimiter(redisClient, maxRequests = 100, windowSec = 60) {
  return async function rateLimitMiddleware(req, res, next) {
    const clientIp = req.socket?.remoteAddress || "unknown";
    const key = \`rl:\${clientIp}\`;

    try {
      const current = await redisClient.incr(key);
      if (current === 1) {
        await redisClient.expire(key, windowSec);
      }

      if (current > maxRequests) {
        return res.status(429).json({ error: "Rate limit exceeded" });
      }
      return next();
    } catch {
      // Fail safely with 503 instead of crashing the request worker
      return res.status(503).json({ error: "Rate limiter temporarily unavailable" });
    }
  };
}`,
    regressionTests: `import { describe, it, expect, vi } from "vitest";
import { createRateLimiter } from "./rate-limiter";

describe("createRateLimiter resilience & atomicity", () => {
  it("returns 503 gracefully when Redis is unreachable", async () => {
    const redis = { incr: vi.fn().mockRejectedValue(new Error("ECONNREFUSED")) };
    const mw = createRateLimiter(redis, 5, 60);
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();

    await mw({ headers: {}, socket: { remoteAddress: "1.2.3.4" } }, res, next);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(next).not.toHaveBeenCalled();
  });

  it("ignores spoofed x-forwarded-for headers and uses socket IP", async () => {
    const redis = { incr: vi.fn().mockResolvedValue(1), expire: vi.fn() };
    const mw = createRateLimiter(redis, 5, 60);
    const next = vi.fn();

    await mw(
      { headers: { "x-forwarded-for": "9.9.9.9" }, socket: { remoteAddress: "1.2.3.4" } },
      { status: vi.fn().mockReturnThis(), json: vi.fn() },
      next
    );

    expect(redis.incr).toHaveBeenCalledWith("rl:1.2.3.4");
    expect(next).toHaveBeenCalled();
  });
});`,
    testFramework: "Vitest",
    checklist: [
      {
        id: "chk-1",
        category: "Security",
        check: "Atomic Redis counter increment & trusted IP key",
        passed: false,
        details: "Uses non-atomic GET/SET and trusts raw x-forwarded-for.",
      },
      {
        id: "chk-2",
        category: "Error Handling",
        check: "Graceful degradation when Redis is down",
        passed: false,
        details: "Missing try/catch crashes API requests on Redis errors.",
      },
      {
        id: "chk-3",
        category: "Complexity",
        check: "O(1) per-request key operations",
        passed: true,
        details: "Constant-time key lookup and counter update.",
      },
      {
        id: "chk-4",
        category: "Maintainability",
        check: "Fixed-window TTL stability",
        passed: false,
        details: "Window expiry resets on every request instead of first hit.",
      },
    ],
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}
