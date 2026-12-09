import { afterEach, describe, expect, it } from "vitest";
import {
  parseGeminiSimulationResponse,
  runBlastRadiusSimulation,
} from "@/lib/gemini";
import { sanitizeMermaidSyntax } from "@/lib/mermaid";
import { PRESET_SCENARIOS } from "@/lib/scenarios";

describe("parseGeminiSimulationResponse", () => {
  it("parses fenced JSON, clamps riskScore, and sanitizes Mermaid directives", () => {
    const raw = `\`\`\`json
    {
      "summary": {
        "riskScore": 145,
        "gateStatus": "BLOCK DEPLOY",
        "headline": "Critical SQL injection vector",
        "executiveSummary": "User input concatenated into raw query.",
        "impactedServices": ["Orders API", "Postgres"]
      },
      "mermaidGraph": "flowchart TD\\n  A[API] --> B[DB]\\n  click A javascript:alert(1)\\n  <script>alert(1)</script>",
      "breakingChanges": [
        {
          "id": "bc-1",
          "title": "Query signature changed",
          "component": "getOrder",
          "impact": "Breaks callers",
          "severity": "high"
        }
      ],
      "chaosExploits": [
        {
          "id": "ce-1",
          "title": "SQLi payload",
          "category": "Injection",
          "maliciousInput": "' OR 1=1 --",
          "expectedBehavior": "Dumps all rows",
          "severity": "CRITICAL"
        }
      ],
      "healedCode": "const safe = true;",
      "regressionTests": "it('blocks sqli', () => {});",
      "testFramework": "Vitest",
      "checklist": [
        {
          "id": "chk-1",
          "category": "Security",
          "check": "Parameterized queries",
          "passed": false,
          "details": "Use bound parameters."
        }
      ]
    }
    \`\`\``;

    const parsed = parseGeminiSimulationResponse(
      raw,
      "TypeScript",
      "gemini-2.5-flash"
    );

    expect(parsed.mode).toBe("live");
    expect(parsed.summary.riskScore).toBe(100);
    expect(parsed.summary.gateStatus).toBe("BLOCK DEPLOY");
    expect(parsed.breakingChanges[0].severity).toBe("HIGH");
    expect(parsed.mermaidGraph).not.toContain("click ");
    expect(parsed.mermaidGraph).not.toContain("<script>");
    expect(parsed.mermaidGraph).not.toContain("javascript:");
  });

  it("throws on malformed JSON", () => {
    expect(() =>
      parseGeminiSimulationResponse("{not-valid-json", "Python", "gemini-2.5-flash")
    ).toThrow();
  });
});

describe("sanitizeMermaidSyntax", () => {
  it("prepends flowchart TD when header is omitted and strips unsafe directives", () => {
    const clean = sanitizeMermaidSyntax(
      "A[Start] --> B[End]\nclick A https://evil.example\n%%{init: {}}%%"
    );
    expect(clean.startsWith("flowchart TD")).toBe(true);
    expect(clean).not.toContain("click A");
    expect(clean).not.toContain("%%{");
  });
});

describe("runBlastRadiusSimulation Demo Mode fallback", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  it("returns scenario-aware demo results for all 8 preset scenarios when GEMINI_API_KEY is unset", async () => {
    delete process.env.GEMINI_API_KEY;

    expect(PRESET_SCENARIOS).toHaveLength(8);

    for (const scenario of PRESET_SCENARIOS) {
      const result = await runBlastRadiusSimulation({
        language: scenario.language,
        beforeCode: scenario.beforeCode,
        afterCode: scenario.afterCode,
        scenarioId: scenario.id,
        sourceLabel: scenario.title,
      });

      expect(result.mode).toBe("demo");
      expect(result.summary.gateStatus).toBe("BLOCK DEPLOY");
      expect(result.summary.riskScore).toBeGreaterThanOrEqual(80);
      expect(result.chaosExploits.length).toBeGreaterThan(0);
      expect(result.breakingChanges.length).toBeGreaterThan(0);
      expect(result.healedCode.length).toBeGreaterThan(20);
      expect(result.regressionTests.length).toBeGreaterThan(20);
    }
  });
});
