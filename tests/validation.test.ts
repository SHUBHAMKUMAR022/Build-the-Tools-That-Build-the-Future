import { describe, expect, it } from "vitest";
import {
  MAX_CODE_BYTES,
  validateGitHubRawUrl,
  validateSimulateRequest,
} from "@/lib/validation";

describe("validateGitHubRawUrl (SSRF protection)", () => {
  it("accepts a valid https://raw.githubusercontent.com file URL", () => {
    const res = validateGitHubRawUrl(
      "https://raw.githubusercontent.com/vercel/next.js/canary/package.json"
    );
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.data).toBe(
        "https://raw.githubusercontent.com/vercel/next.js/canary/package.json"
      );
    }
  });

  it("blocks non-HTTPS schemes", () => {
    const res = validateGitHubRawUrl(
      "http://raw.githubusercontent.com/owner/repo/main/index.ts"
    );
    expect(res.valid).toBe(false);
  });

  it("blocks internal metadata & localhost SSRF targets", () => {
    const targets = [
      "https://127.0.0.1/owner/repo/main/app.ts",
      "https://169.254.169.254/latest/meta-data/iam/security-credentials/",
      "https://localhost/owner/repo/main/app.ts",
      "https://github.com/owner/repo/blob/main/app.ts",
      "https://raw.githubusercontent.com.attacker.io/owner/repo/main/app.ts",
    ];

    for (const target of targets) {
      const res = validateGitHubRawUrl(target);
      expect(res.valid).toBe(false);
    }
  });

  it("blocks embedded credentials and custom ports", () => {
    expect(
      validateGitHubRawUrl(
        "https://token:x@raw.githubusercontent.com/owner/repo/main/file.ts"
      ).valid
    ).toBe(false);

    expect(
      validateGitHubRawUrl(
        "https://raw.githubusercontent.com:8443/owner/repo/main/file.ts"
      ).valid
    ).toBe(false);
  });

  it("blocks path traversal and incomplete repo paths", () => {
    expect(
      validateGitHubRawUrl(
        "https://raw.githubusercontent.com/owner/repo/main/../secret.env"
      ).valid
    ).toBe(false);

    expect(
      validateGitHubRawUrl("https://raw.githubusercontent.com/owner/repo").valid
    ).toBe(false);
  });
});

describe("validateSimulateRequest", () => {
  it("accepts valid single-file input with empty beforeCode", () => {
    const res = validateSimulateRequest({
      language: "TypeScript",
      beforeCode: "",
      afterCode: "export const add = (a: number, b: number) => a + b;",
    });
    expect(res.valid).toBe(true);
  });

  it("rejects unsupported languages", () => {
    const res = validateSimulateRequest({
      language: "Ruby",
      beforeCode: "",
      afterCode: "puts 'hello'",
    });
    expect(res.valid).toBe(false);
  });

  it("rejects empty target code", () => {
    const res = validateSimulateRequest({
      language: "Python",
      beforeCode: "def f(): pass",
      afterCode: "   \n  ",
    });
    expect(res.valid).toBe(false);
  });

  it("rejects payloads exceeding MAX_CODE_BYTES", () => {
    const oversized = "x".repeat(MAX_CODE_BYTES + 10);
    const res = validateSimulateRequest({
      language: "JavaScript",
      beforeCode: "",
      afterCode: oversized,
    });
    expect(res.valid).toBe(false);
  });

  it("rejects non-object bodies", () => {
    expect(validateSimulateRequest(null).valid).toBe(false);
    expect(validateSimulateRequest([]).valid).toBe(false);
    expect(validateSimulateRequest("raw").valid).toBe(false);
  });
});
