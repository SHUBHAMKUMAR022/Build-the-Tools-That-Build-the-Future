import { afterEach, describe, expect, it, vi } from "vitest";
import { buildDemoSimulation } from "@/lib/scenarios";
import {
  postGithubImport,
  postSimulation,
  StudioApiError,
} from "@/lib/studio-api";

describe("studio-api client wrapper", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns SimulationResult on successful postSimulation", async () => {
    const mockResult = buildDemoSimulation({
      language: "TypeScript",
      beforeCode: "",
      afterCode: "export const a = 1;",
      scenarioId: "stripe-webhook",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(mockResult), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    const res = await postSimulation({
      language: "TypeScript",
      beforeCode: "",
      afterCode: "export const a = 1;",
      scenarioId: "stripe-webhook",
    });

    expect(res.summary.gateStatus).toBe(mockResult.summary.gateStatus);
  });

  it("throws StudioApiError with server message on HTTP error response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
          status: 429,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    await expect(
      postGithubImport(
        "https://raw.githubusercontent.com/owner/repo/main/index.ts"
      )
    ).rejects.toMatchObject({
      name: "StudioApiError",
      message: "Rate limit exceeded",
      statusCode: 429,
    });
  });

  it("returns GithubImportResponse on successful postGithubImport", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            code: "print('hi')",
            sourceLabel: "owner/repo/main/app.py",
            inferredLanguage: "Python",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    const data = await postGithubImport(
      "https://raw.githubusercontent.com/owner/repo/main/app.py"
    );
    expect(data.inferredLanguage).toBe("Python");
    expect(data.sourceLabel).toBe("owner/repo/main/app.py");
  });

  it("propagates network failures cleanly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("Failed to fetch"))
    );

    await expect(
      postSimulation({
        language: "TypeScript",
        beforeCode: "",
        afterCode: "export const x = 1;",
      })
    ).rejects.toThrow("Failed to fetch");

    expect(new StudioApiError("test", 500)).toBeInstanceOf(Error);
  });
});
