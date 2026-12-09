import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  getClientIdentifier,
  resetRateLimiterForTests,
} from "@/lib/rate-limit";

describe("rate-limit utility", () => {
  beforeEach(() => {
    resetRateLimiterForTests();
  });

  it("allows requests within quota and blocks when threshold is reached", () => {
    const now = 1_700_000_000_000;

    const first = checkRateLimit("simulate", "1.2.3.4", 2, 60_000, now);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);

    const second = checkRateLimit("simulate", "1.2.3.4", 2, 60_000, now + 100);
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);

    const third = checkRateLimit("simulate", "1.2.3.4", 2, 60_000, now + 200);
    expect(third.allowed).toBe(false);
    expect(third.remaining).toBe(0);
    expect(third.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it("resets quota automatically once the time window expires", () => {
    const start = 1_700_000_000_000;

    checkRateLimit("fetch-github", "5.6.7.8", 1, 10_000, start);
    const blocked = checkRateLimit(
      "fetch-github",
      "5.6.7.8",
      1,
      10_000,
      start + 5_000
    );
    expect(blocked.allowed).toBe(false);

    const reset = checkRateLimit(
      "fetch-github",
      "5.6.7.8",
      1,
      10_000,
      start + 10_001
    );
    expect(reset.allowed).toBe(true);
    expect(reset.remaining).toBe(0);
  });

  it("extracts client identifier from proxy headers with safe fallback", () => {
    const forwardedReq = new NextRequest("http://localhost/api/simulate", {
      headers: { "x-forwarded-for": "198.51.100.1, 10.0.0.1" },
    });
    expect(getClientIdentifier(forwardedReq)).toBe("198.51.100.1");

    const realIpReq = new NextRequest("http://localhost/api/simulate", {
      headers: { "x-real-ip": "203.0.113.5" },
    });
    expect(getClientIdentifier(realIpReq)).toBe("203.0.113.5");

    const anonReq = new NextRequest("http://localhost/api/simulate");
    expect(getClientIdentifier(anonReq)).toBe("local-client");
  });
});
