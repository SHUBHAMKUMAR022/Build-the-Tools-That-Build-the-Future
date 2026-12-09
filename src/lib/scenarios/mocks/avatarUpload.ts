import type { SimulationResult } from "@/types/analysis";

/**
 * Builds the deterministic Demo Mode simulation report for the File Upload & Avatar scenario.
 */
export function buildAvatarUploadMockReport(
  analyzedAt: string
): SimulationResult {
  return {
    summary: {
      riskScore: 91,
      gateStatus: "BLOCK DEPLOY",
      headline:
        "Arbitrary file write via path traversal (../) & unvalidated upload payload",
      executiveSummary:
        "Passing an unsanitized client filename into path.join(UPLOAD_ROOT, originalFilename) allows attackers to traverse directories with ../../ segments and overwrite critical server files or .env secrets. Omitting MIME and byte-size checks also permits stored XSS via SVG uploads and memory exhaustion from oversized buffers.",
      impactedServices: [
        "User Profile Avatar Service",
        "Static Asset Storage Volume",
        "CDN Origin Server",
      ],
    },
    mermaidGraph: `flowchart TD
  Upload["Client File Upload"] -->|"originalFilename = ../../.env"| Join["path.join(UPLOAD_ROOT, name)"]
  Join -->|"Escapes /var/app/uploads"| Write["fs.writeFile(targetPath)"]
  Upload -->|"evil.svg (XSS script)"| Write
  Upload -->|"500 MB Buffer"| OOM["Node Heap Exhaustion"]
  Write --> Compromise["Server Config Overwrite / Stored XSS"]`,
    breakingChanges: [
      {
        id: "bc-1",
        title: "Second parameter changed from mimeType to originalFilename",
        component: "saveUserAvatar()",
        impact:
          "Existing callers passing MIME types like 'image/png' write files named 'image/png' or fail directory creation.",
        severity: "HIGH",
      },
      {
        id: "bc-2",
        title: "Return value changed from filename to absolute filesystem path",
        component: "saveUserAvatar() return value",
        impact:
          "Exposes internal server directory layout (/var/app/uploads/avatars/...) to API responses or DB records.",
        severity: "MEDIUM",
      },
      {
        id: "bc-3",
        title: "Path containment & media type guards removed",
        component: "fs.writeFile(targetPath, buffer)",
        impact:
          "Allows writing arbitrary file extensions outside UPLOAD_ROOT.",
        severity: "CRITICAL",
      },
    ],
    chaosExploits: [
      {
        id: "ce-1",
        title: "Directory Traversal Arbitrary File Overwrite",
        category: "Path Traversal",
        maliciousInput: `originalFilename = "../../../../app/.env"`,
        expectedBehavior:
          "path.join resolves outside UPLOAD_ROOT and overwrites production environment secrets.",
        severity: "CRITICAL",
      },
      {
        id: "ce-2",
        title: "Stored XSS via SVG Upload",
        category: "XSS / Content Injection",
        maliciousInput: `originalFilename = "avatar.svg", buffer = "<svg onload=alert(document.cookie)/>"`,
        expectedBehavior:
          "Saves active HTML/SVG script directly to CDN-served uploads directory.",
        severity: "HIGH",
      },
      {
        id: "ce-3",
        title: "Oversized File Exhaustion",
        category: "Resource Exhaustion",
        maliciousInput: `buffer = Buffer.alloc(500 * 1024 * 1024)`,
        expectedBehavior:
          "Writes 500 MB unvalidated payload to disk without size check.",
        severity: "HIGH",
      },
    ],
    healedCode: `import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const UPLOAD_ROOT = path.resolve("/var/app/uploads/avatars");
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

export async function saveUserAvatar(
  userId: string,
  originalFilename: string,
  buffer: Buffer
): Promise<string> {
  if (!buffer || buffer.byteLength === 0 || buffer.byteLength > MAX_AVATAR_BYTES) {
    throw new Error("Avatar file size out of bounds");
  }

  const ext = path.extname(originalFilename).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error("Unsupported avatar file extension");
  }

  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, "") || "user";
  const safeName = \`\${safeUser}-\${crypto.randomUUID()}\${ext}\`;
  const targetPath = path.resolve(UPLOAD_ROOT, safeName);

  if (!targetPath.startsWith(\`\${UPLOAD_ROOT}\${path.sep}\`)) {
    throw new Error("Path traversal blocked");
  }

  await fs.writeFile(targetPath, buffer);
  return safeName;
}`,
    regressionTests: `import { describe, it, expect } from "vitest";
import { saveUserAvatar } from "./avatar-upload";

describe("saveUserAvatar path & payload hardening", () => {
  it("blocks path traversal filenames containing ../", async () => {
    await expect(
      saveUserAvatar("user_1", "../../.env", Buffer.from("SECRET=bad"))
    ).rejects.toThrow(/extension|traversal/i);
  });

  it("blocks active SVG payloads", async () => {
    await expect(
      saveUserAvatar("user_1", "xss.svg", Buffer.from("<svg onload=alert(1)/>"))
    ).rejects.toThrow(/extension/i);
  });

  it("rejects empty or oversized buffers", async () => {
    await expect(
      saveUserAvatar("user_1", "pic.png", Buffer.alloc(0))
    ).rejects.toThrow(/size/i);
  });
});`,
    testFramework: "Vitest",
    checklist: [
      {
        id: "chk-1",
        category: "Security",
        check: "Path containment & UUID filename sanitization",
        passed: false,
        details: "Uses raw client filename directly in path.join().",
      },
      {
        id: "chk-2",
        category: "Security",
        check: "Strict image extension / MIME allowlist",
        passed: false,
        details: "Permits .svg, .html, or executable extensions.",
      },
      {
        id: "chk-3",
        category: "Error Handling",
        check: "Empty and oversized buffer bounds",
        passed: false,
        details: "Missing 0-byte and max-size validation guards.",
      },
      {
        id: "chk-4",
        category: "Complexity",
        check: "O(1) path validation & async I/O",
        passed: true,
        details: "Uses non-blocking fs.promises.writeFile.",
      },
      {
        id: "chk-5",
        category: "Maintainability",
        check: "Consistent parameter & return value contract",
        passed: false,
        details: "Replaced mimeType parameter and relative key return with raw filename/path.",
      },
    ],
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}
