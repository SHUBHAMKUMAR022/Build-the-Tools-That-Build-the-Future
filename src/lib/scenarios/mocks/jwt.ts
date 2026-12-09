import type { SimulationResult } from "@/types/analysis";

/**
 * Builds the deterministic Demo Mode simulation report for the JWT Middleware scenario.
 */
export function buildJwtMockReport(analyzedAt: string): SimulationResult {
  return {
    summary: {
      riskScore: 98,
      gateStatus: "BLOCK DEPLOY",
      headline:
        "Critical JWT verification bypass, header-spoofed admin access & role escalation",
      executiveSummary:
        "Three critical authentication flaws were introduced: (1) trusting a user-controlled x-internal-service header grants instant admin privileges, (2) falling back to jwt.decode() on verification failure accepts unsigned/expired/forged tokens, and (3) defaulting missing payload.role to 'admin' escalates any basic token to superuser.",
      impactedServices: [
        "API Gateway Auth Middleware",
        "Admin Control Plane",
        "Tenant Billing & RBAC",
        "Audit Trail Pipeline",
      ],
    },
    mermaidGraph: `flowchart TD
  Req["Incoming HTTP Request"] --> HeaderCheck{"x-internal-service == true?"}
  HeaderCheck -->|"Spoofed Client Header"| AdminSession["Immediate Admin Session"]
  HeaderCheck -->|"No"| Verify["jwt.verify(token)"]
  Verify -->|"Forged / Expired / Wrong Alg"| CatchBlock["Fallback: jwt.decode(token)"]
  CatchBlock -->|"Unverified Claims"| RoleDefault{"payload.role missing?"}
  RoleDefault -->|"Defaults to admin"| AdminSession
  AdminSession --> ProtectedRoutes["All Privileged Endpoints Compromised"]`,
    breakingChanges: [
      {
        id: "bc-1",
        title: "AuthSession.role widened from strict union to arbitrary string",
        component: "AuthSession interface",
        impact:
          "Downstream RBAC checks relying on exhaustive 'viewer' | 'editor' | 'admin' types lose compile-time guarantees.",
        severity: "HIGH",
      },
      {
        id: "bc-2",
        title: "Verification failure silently downgraded to jwt.decode()",
        component: "authenticateRequest()",
        impact:
          "Invalid signatures, tampered payloads, and alg:none tokens succeed instead of throwing 401 Unauthorized.",
        severity: "CRITICAL",
      },
      {
        id: "bc-3",
        title: "Issuer & RS256 algorithm pinning removed",
        component: "jwt.verify() options",
        impact:
          "Without algorithms: ['RS256'] and issuer checks, symmetric key confusion attacks become possible.",
        severity: "CRITICAL",
      },
    ],
    chaosExploits: [
      {
        id: "ce-1",
        title: "Header-Spoofed Instant Admin",
        category: "Authentication Bypass",
        maliciousInput: `Headers: { "x-internal-service": "true" } (no Authorization token)`,
        expectedBehavior:
          "Middleware immediately returns { sub: 'internal-worker', role: 'admin' } to any external attacker.",
        severity: "CRITICAL",
      },
      {
        id: "ce-2",
        title: "Unsigned alg:none Forged Token",
        category: "JWT Signature Bypass",
        maliciousInput: `Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJhdHRhY2tlciIsInJvbGUiOiJhZG1pbiJ9.`,
        expectedBehavior:
          "jwt.verify throws, catch block invokes jwt.decode(), and attacker is authenticated as admin.",
        severity: "CRITICAL",
      },
      {
        id: "ce-3",
        title: "Role Claim Omission Escalation",
        category: "Privilege Escalation",
        maliciousInput: `Valid token with payload { "sub": "user_42" } and no role claim`,
        expectedBehavior:
          "Expression (payload.role as string) || 'admin' elevates user_42 to full administrator.",
        severity: "CRITICAL",
      },
      {
        id: "ce-4",
        title: "Expired Token Replay",
        category: "Session Replay",
        maliciousInput: `JWT with exp: 1600000000 (expired years ago)`,
        expectedBehavior:
          "TokenExpiredError is caught and bypassed via jwt.decode(), allowing indefinite replay.",
        severity: "HIGH",
      },
    ],
    healedCode: `import jwt from "jsonwebtoken";
import type { NextRequest } from "next/server";

export interface AuthSession {
  sub: string;
  role: "viewer" | "editor" | "admin";
}

const ALLOWED_ROLES = new Set<AuthSession["role"]>(["viewer", "editor", "admin"]);

export function authenticateRequest(req: NextRequest): AuthSession {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new Error("Unauthorized: missing bearer token");
  }

  const token = authHeader.slice(7).trim();
  const publicKey = process.env.JWT_PUBLIC_KEY;
  if (!token || !publicKey) {
    throw new Error("Unauthorized: JWT verification unavailable");
  }

  const verified = jwt.verify(token, publicKey, {
    algorithms: ["RS256"],
    issuer: "blastradius-auth",
  }) as jwt.JwtPayload;

  const role = verified.role;
  if (
    typeof verified.sub !== "string" ||
    verified.sub.length === 0 ||
    typeof role !== "string" ||
    !ALLOWED_ROLES.has(role as AuthSession["role"])
  ) {
    throw new Error("Unauthorized: invalid subject or role claim");
  }

  return {
    sub: verified.sub,
    role: role as AuthSession["role"],
  };
}`,
    regressionTests: `import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { authenticateRequest } from "./jwt-middleware";

describe("authenticateRequest zero-trust hardening", () => {
  it("never grants admin access via spoofed x-internal-service header", () => {
    const req = new NextRequest("https://api.example.com/admin", {
      headers: { "x-internal-service": "true" },
    });

    expect(() => authenticateRequest(req)).toThrow(/Unauthorized/i);
  });

  it("rejects unsigned alg:none JWT payloads instead of decoding", () => {
    const unsignedToken =
      "eyJhbGciOiJub25lIn0.eyJzdWIiOiJhdHRhY2tlciIsInJvbGUiOiJhZG1pbiJ9.";
    const req = new NextRequest("https://api.example.com/admin", {
      headers: { authorization: \`Bearer \${unsignedToken}\` },
    });

    expect(() => authenticateRequest(req)).toThrow(/Unauthorized/i);
  });
});`,
    testFramework: "Vitest",
    checklist: [
      {
        id: "chk-1",
        category: "Security",
        check: "Fail-closed JWT signature & algorithm pinning",
        passed: false,
        details:
          "Catch block falls back to jwt.decode() and omits RS256 algorithm pinning.",
      },
      {
        id: "chk-2",
        category: "Security",
        check: "Least-privilege default role enforcement",
        passed: false,
        details:
          "Missing role claim defaults to 'admin', and x-internal-service trusts client header.",
      },
      {
        id: "chk-3",
        category: "Complexity",
        check: "Constant-time header & token parsing",
        passed: true,
        details: "Token extraction and claim validation execute in O(n) token length.",
      },
      {
        id: "chk-4",
        category: "Error Handling",
        check: "Explicit 401 failure when JWT_PUBLIC_KEY is unset",
        passed: false,
        details: "Passes empty string ?? '' to jwt.verify instead of failing early.",
      },
      {
        id: "chk-5",
        category: "Maintainability",
        check: "Strict AuthSession role union contract",
        passed: false,
        details: "Widened AuthSession.role from strict union to arbitrary string.",
      },
    ],
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}
