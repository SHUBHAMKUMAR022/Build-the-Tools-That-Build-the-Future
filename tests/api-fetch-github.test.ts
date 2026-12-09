import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/fetch-github/route";
import { resetRateLimiterForTests } from "@/lib/rate-limit";
import { MAX_CODE_BYTES } from "@/lib/validation";

function makeFetchRequest(
  body: string,
  ip: string = "203.0.113.20"
): NextRequest {
  return new NextRequest("http://localhost:3000/api/fetch-github", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body,
  });
}

describe("POST /api/fetch-github", () => {
  beforeEach(() => {
    resetRateLimiterForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetches valid raw.githubusercontent.com files and infers language", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("export const hello = 'world';\n", {
        status: 200,
        headers: { "content-length": "29" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const req = makeFetchRequest(
      JSON.stringify({
        url: "https://raw.githubusercontent.com/vercel/next.js/canary/src/index.ts",
      })
    );

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const data = (await res.json()) as {
      code: string;
      sourceLabel: string;
      inferredLanguage: string | null;
    };
    expect(data.code).toContain("hello");
    expect(data.sourceLabel).toBe("vercel/next.js/canary/src/index.ts");
    expect(data.inferredLanguage).toBe("TypeScript");
  });

  it("blocks SSRF targets without issuing upstream fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const blockedUrls = [
      "http://127.0.0.1:8080/admin/secret",
      "https://localhost/owner/repo/main/app.ts",
      "https://169.254.169.254/latest/meta-data/",
      "https://github.com/owner/repo/blob/main/index.ts",
      "http://raw.githubusercontent.com/owner/repo/main/index.ts",
      "https://raw.githubusercontent.com.evil.com/owner/repo/main/index.ts",
    ];

    for (const url of blockedUrls) {
      const res = await POST(makeFetchRequest(JSON.stringify({ url })));
      expect(res.status).toBe(400);
    }

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects non-JSON Content-Type with HTTP 415", async () => {
    const req = new NextRequest("http://localhost:3000/api/fetch-github", {
      method: "POST",
      headers: {
        "Content-Type": "text/plain",
        "x-forwarded-for": "203.0.113.20",
      },
      body: "plain text",
    });
    const res = await POST(req);
    expect(res.status).toBe(415);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("rejects invalid URLs and malformed JSON with HTTP 400", async () => {
    const badJsonRes = await POST(makeFetchRequest("{broken"));
    expect(badJsonRes.status).toBe(400);

    const badUrlRes = await POST(
      makeFetchRequest(JSON.stringify({ url: "not-a-valid-url" }))
    );
    expect(badUrlRes.status).toBe(400);
  });

  it("rejects remote files exceeding MAX_CODE_BYTES with HTTP 413", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("x".repeat(MAX_CODE_BYTES + 10), {
        status: 200,
        headers: { "content-length": String(MAX_CODE_BYTES + 10) },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const req = makeFetchRequest(
      JSON.stringify({
        url: "https://raw.githubusercontent.com/owner/repo/main/huge.py",
      })
    );

    const res = await POST(req);
    expect(res.status).toBe(413);
  });

  it("enforces rate limiting with HTTP 429", async () => {
    const fetchMock = vi.fn().mockImplementation(
      () =>
        new Response("print('ok')\n", {
          status: 200,
          headers: { "content-length": "12" },
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const body = JSON.stringify({
      url: "https://raw.githubusercontent.com/owner/repo/main/app.py",
    });

    for (let i = 0; i < 20; i += 1) {
      const okRes = await POST(makeFetchRequest(body, "198.51.100.77"));
      expect(okRes.status).toBe(200);
    }

    const blockedRes = await POST(makeFetchRequest(body, "198.51.100.77"));
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get("Retry-After")).toBeTruthy();
  });
});
