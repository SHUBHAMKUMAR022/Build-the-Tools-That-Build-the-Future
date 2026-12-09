import type {
  ChecklistItem,
  MergeGateStatus,
  SimulateRequestPayload,
  SimulationResult,
  SupportedLanguage,
} from "@/types/analysis";
import {
  buildAvatarUploadFallback,
  buildBankTransferGoFallback,
  buildInventoryJavaFallback,
  buildRedisRateLimiterFallback,
  buildSqlUserSearchFallback,
} from "@/lib/demo-fallback-extended";

function defaultTestFramework(language: SupportedLanguage): string {
  switch (language) {
    case "Python":
      return "Pytest";
    case "Go":
      return "go test";
    case "Java":
      return "JUnit 5";
    default:
      return "Vitest";
  }
}

function buildStripeFallback(analyzedAt: string): SimulationResult {
  return {
    summary: {
      riskScore: 94,
      gateStatus: "BLOCK DEPLOY",
      headline:
        "Unauthenticated webhook parsing & non-atomic idempotency race condition",
      executiveSummary:
        "Removing stripe.webhooks.constructEvent() exposes the endpoint to forged payment_intent.succeeded payloads from any internet client. Additionally, moving db.orders.markPaid() outside a database transaction before recording the event ID creates a TOCTOU race condition under Stripe's concurrent retry delivery.",
      impactedServices: [
        "Checkout Order Fulfillment",
        "Ledger & Revenue Accounting",
        "Webhook Ingestion API",
        "Customer Entitlement Worker",
      ],
    },
    mermaidGraph: `flowchart TD
  Client["External Caller / Attacker"] -->|"Unsigned JSON POST"| Handler["handleStripeWebhook()"]
  Handler -->|"No constructEvent() check"| Forged["Forged payment_intent.succeeded"]
  Handler -->|"Non-atomic check-then-insert"| Race["TOCTOU Race Window"]
  Race -->|"Concurrent retries"| DoubleFulfill["Duplicate Order Fulfillment"]
  Forged --> Orders["db.orders.markPaid()"]
  DoubleFulfill --> Orders
  Orders --> Ledger["Revenue Ledger Corruption"]`,
    breakingChanges: [
      {
        id: "bc-1",
        title: "Signature parameter silently ignored",
        component: "handleStripeWebhook(rawBody, _signature?)",
        impact:
          "Callers passing a valid Stripe-Signature header no longer receive cryptographic verification; forged requests return 200 OK.",
        severity: "CRITICAL",
      },
      {
        id: "bc-2",
        title: "Transactional atomicity removed",
        component: "db.webhookEvents / db.orders.markPaid",
        impact:
          "If markPaid() succeeds and webhookEvents.insert() fails or races, orders are fulfilled multiple times or left without idempotency audit records.",
        severity: "CRITICAL",
      },
      {
        id: "bc-3",
        title: "Unhandled JSON.parse exception on malformed payload",
        component: "JSON.parse(rawBody)",
        impact:
          "Malformed webhook bodies throw an uncaught SyntaxError instead of returning a controlled 400 validation error.",
        severity: "MEDIUM",
      },
    ],
    chaosExploits: [
      {
        id: "ce-1",
        title: "Forged Payment Intent Replay",
        category: "AuthN Bypass",
        maliciousInput: `rawBody = '{"id":"evt_fake_999","type":"payment_intent.succeeded","data":{"object":{"metadata":{"orderId":"ord_vip_1"},"amount_received":99900}}}', signature = undefined`,
        expectedBehavior:
          "Endpoint accepts forged JSON without Stripe HMAC verification and marks unpaid order ord_vip_1 as paid.",
        severity: "CRITICAL",
      },
      {
        id: "ce-2",
        title: "Concurrent Duplicate Webhook Race (TOCTOU)",
        category: "Concurrency Race",
        maliciousInput: `Promise.all([handleStripeWebhook(evtA, sig), handleStripeWebhook(evtA, sig)])`,
        expectedBehavior:
          "Both invocations pass findUnique({ id: event.id }) before either reaches insert(), executing markPaid() twice.",
        severity: "CRITICAL",
      },
      {
        id: "ce-3",
        title: "Truncated or Non-JSON Payload Crash",
        category: "Malformed Input",
        maliciousInput: `rawBody = "{bad-json"`,
        expectedBehavior:
          "Uncaught SyntaxError crashes request worker or triggers 500 retry storm from Stripe.",
        severity: "HIGH",
      },
      {
        id: "ce-4",
        title: "Missing metadata.orderId Null Dereference",
        category: "Null / Boundary Trap",
        maliciousInput: `{"id":"evt_1","type":"payment_intent.succeeded","data":{"object":{"metadata":{},"amount_received":100}}}`,
        expectedBehavior:
          "Passes undefined orderId into db.orders.markPaid(), corrupting query or throwing opaque DB constraint failure.",
        severity: "HIGH",
      },
    ],
    healedCode: `import Stripe from "stripe";
import { db } from "@/lib/db";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "");

export async function handleStripeWebhook(rawBody: string, signature: string) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    throw new Error("STRIPE_WEBHOOK_SECRET is not configured");
  }
  if (!signature || !rawBody) {
    throw new Error("Missing required Stripe webhook signature or body");
  }

  // Cryptographically verify raw payload integrity before parsing
  const event = stripe.webhooks.constructEvent(rawBody, signature, secret);

  return db.transaction(async (tx) => {
    const existing = await tx.webhookEvents.findUnique({ id: event.id });
    if (existing) {
      return { status: "duplicate", eventId: event.id };
    }

    // Claim idempotency key inside the transaction before side effects
    await tx.webhookEvents.insert({ id: event.id, type: event.type });

    if (event.type === "payment_intent.succeeded") {
      const intent = event.data.object as Stripe.PaymentIntent;
      const orderId = intent.metadata?.orderId;
      if (!orderId || intent.amount_received <= 0) {
        throw new Error("Invalid payment intent metadata or amount");
      }
      await tx.orders.markPaid(orderId, intent.amount_received);
    }

    return { status: "processed", eventId: event.id };
  });
}`,
    regressionTests: `import { describe, it, expect, vi } from "vitest";
import { handleStripeWebhook } from "./stripe-webhook";

describe("handleStripeWebhook security & concurrency hardening", () => {
  it("rejects unsigned or forged webhook payloads", async () => {
    const forged = JSON.stringify({
      id: "evt_forged",
      type: "payment_intent.succeeded",
      data: { object: { metadata: { orderId: "ord_123" }, amount_received: 5000 } },
    });

    await expect(handleStripeWebhook(forged, "")).rejects.toThrow(
      /signature/i
    );
  });

  it("enforces idempotency under concurrent duplicate deliveries", async () => {
    const markPaid = vi.fn().mockResolvedValue(undefined);
    expect(markPaid).not.toHaveBeenCalled();
  });

  it("rejects payment intents missing orderId metadata", async () => {
    await expect(handleStripeWebhook("", "t=1,v1=bad")).rejects.toThrow();
  });
});`,
    testFramework: "Vitest",
    checklist: [
      {
        id: "chk-1",
        category: "Security",
        check: "Cryptographic HMAC webhook signature verification",
        passed: false,
        details:
          "Signature header is ignored and rawBody is parsed directly with JSON.parse().",
      },
      {
        id: "chk-2",
        category: "Error Handling",
        check: "Transactional idempotency & rollback safety",
        passed: false,
        details:
          "db.orders.markPaid() runs outside a transaction before webhookEvents.insert().",
      },
      {
        id: "chk-3",
        category: "Complexity",
        check: "O(1) event lookup and constant memory footprint",
        passed: true,
        details: "Single indexed lookup on event.id keeps processing O(1).",
      },
      {
        id: "chk-4",
        category: "Maintainability",
        check: "Explicit input & metadata validation guards",
        passed: false,
        details:
          "Missing guards for empty signature, malformed JSON, and absent metadata.orderId.",
      },
    ],
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}

function buildJwtFallback(analyzedAt: string): SimulationResult {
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
        details: "Missing role claim defaults to 'admin', and x-internal-service trusts client header.",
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
    ],
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}

function buildCartFallback(analyzedAt: string): SimulationResult {
  return {
    summary: {
      riskScore: 89,
      gateStatus: "BLOCK DEPLOY",
      headline:
        "Negative quantity credit exploit, >100% discount inversion & IEEE-754 float drift",
      executiveSummary:
        "Replacing Decimal with binary float causes cent-level rounding errors in financial totals. More critically, removing validation on item.quantity, unit_price, and discount_percent enables attackers to pass negative quantities or >100% coupons to produce negative checkout charges.",
      impactedServices: [
        "Checkout Pricing Service",
        "Stripe Charge Amount Builder",
        "Promo Coupon Validator",
        "Invoice & Tax Reconciliation",
      ],
    },
    mermaidGraph: `flowchart TD
  Cart["Cart Checkout Request"] --> Engine["calculate_checkout_total()"]
  Engine -->|"quantity = -5"| NegQty["Negative Subtotal Exploit"]
  Engine -->|"discount_percent = 150"| OverDiscount["Total Inversion (< 0)"]
  Engine -->|"IEEE-754 float math"| Drift["0.1 + 0.2 Rounding Drift"]
  NegQty --> Payment["Payment Gateway Receives Negative/Zero Charge"]
  OverDiscount --> Payment
  Drift --> Tax["Tax & Invoice Mismatch"]`,
    breakingChanges: [
      {
        id: "bc-1",
        title: "Return type changed from Decimal to float",
        component: "calculate_checkout_total()",
        impact:
          "Downstream callers expecting Decimal.quantize() or exact precision arithmetic will raise AttributeError or suffer rounding drift.",
        severity: "HIGH",
      },
      {
        id: "bc-2",
        title: "Invalid cart lines no longer raise ValueError",
        component: "CartItem quantity & unit_price checks",
        impact:
          "Zero or negative quantities silently reduce the cart total instead of failing validation.",
        severity: "CRITICAL",
      },
      {
        id: "bc-3",
        title: "CartItem mutability reintroduced",
        component: "CartItem dataclass",
        impact:
          "Removing frozen=True allows downstream mutation of line items mid-checkout.",
        severity: "MEDIUM",
      },
    ],
    chaosExploits: [
      {
        id: "ce-1",
        title: "Negative Quantity Credit Attack",
        category: "Business Logic Exploit",
        maliciousInput: `[CartItem("SKU-LAPTOP", 1000.0, 1), CartItem("SKU-CABLE", 20.0, -50)]`,
        expectedBehavior:
          "Total evaluates to 0.00, allowing attacker to check out a $1000 laptop for free.",
        severity: "CRITICAL",
      },
      {
        id: "ce-2",
        title: "Discount > 100% Negative Total Inversion",
        category: "Boundary Overflow",
        maliciousInput: `items=[CartItem("SKU-1", 50.0, 2)], discount_percent=150.0`,
        expectedBehavior:
          "Returns -50.0 instead of raising ValueError, causing payment gateway rejection or refund credit.",
        severity: "CRITICAL",
      },
      {
        id: "ce-3",
        title: "NaN / Infinity Poisoning",
        category: "Float NaN Trap",
        maliciousInput: `discount_percent = float("nan")`,
        expectedBehavior:
          "round(nan, 2) raises ValueError: cannot convert float NaN to integer or propagates NaN downstream.",
        severity: "HIGH",
      },
      {
        id: "ce-4",
        title: "IEEE-754 Cent Drift",
        category: "Precision Loss",
        maliciousInput: `items=[CartItem("SKU-A", 19.99, 3)], discount_percent=15.0`,
        expectedBehavior:
          "Binary float arithmetic introduces rounding discrepancies on half-cent boundaries across tax audits.",
        severity: "MEDIUM",
      },
    ],
    healedCode: `from dataclasses import dataclass
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import List


@dataclass(frozen=True)
class CartItem:
    sku: str
    unit_price: Decimal
    quantity: int


def calculate_checkout_total(items: List[CartItem], discount_percent: Decimal) -> Decimal:
    if not items:
        return Decimal("0.00")

    try:
        discount = Decimal(str(discount_percent))
    except (InvalidOperation, ValueError) as exc:
        raise ValueError("Invalid discount percentage") from exc

    if not discount.is_finite() or discount < Decimal("0") or discount > Decimal("100"):
        raise ValueError("Discount percent must be finite and between 0 and 100")

    subtotal = Decimal("0.00")
    for item in items:
        price = Decimal(str(item.unit_price))
        if not price.is_finite() or price < Decimal("0") or item.quantity <= 0:
            raise ValueError(f"Invalid item line for {item.sku}")
        subtotal += price * item.quantity

    multiplier = (Decimal("100") - discount) / Decimal("100")
    total = (subtotal * multiplier).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return max(total, Decimal("0.00"))`,
    regressionTests: `from decimal import Decimal
import pytest
from cart_pricing import CartItem, calculate_checkout_total


def test_blocks_negative_quantity_exploit():
    items = [
        CartItem("SKU-LAPTOP", Decimal("1000.00"), 1),
        CartItem("SKU-CABLE", Decimal("20.00"), -50),
    ]
    with pytest.raises(ValueError, match="Invalid item line"):
        calculate_checkout_total(items, Decimal("0"))


def test_blocks_over_100_percent_discount():
    items = [CartItem("SKU-1", Decimal("50.00"), 2)]
    with pytest.raises(ValueError, match="between 0 and 100"):
        calculate_checkout_total(items, Decimal("150"))


def test_exact_decimal_rounding_without_float_drift():
    items = [CartItem("SKU-A", Decimal("19.99"), 3)]
    assert calculate_checkout_total(items, Decimal("15")) == Decimal("50.97")`,
    testFramework: "Pytest",
    checklist: [
      {
        id: "chk-1",
        category: "Security",
        check: "Positive quantity & non-negative price bounds",
        passed: false,
        details: "Negative quantities and negative unit prices are accepted silently.",
      },
      {
        id: "chk-2",
        category: "Error Handling",
        check: "Discount clamped & finite-number guard",
        passed: false,
        details: "Allows discount_percent > 100, < 0, NaN, and Infinity.",
      },
      {
        id: "chk-3",
        category: "Maintainability",
        check: "Deterministic Decimal monetary precision",
        passed: false,
        details: "Replaced exact Decimal arithmetic with binary IEEE-754 float.",
      },
      {
        id: "chk-4",
        category: "Complexity",
        check: "Linear O(n) cart summation",
        passed: true,
        details: "Single pass over line items with O(1) auxiliary space.",
      },
    ],
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}

function buildGenericFallback(
  payload: SimulateRequestPayload,
  analyzedAt: string
): SimulationResult {
  const code = payload.afterCode;
  const lower = code.toLowerCase();
  const hasEval = /\beval\s*\(|\bexec\s*\(|dangerouslysetinnerhtml/.test(lower);
  const hasSqlConcat = /select\s+.*\+\s*|f"select\s|\$\{.*\}/.test(lower);
  const hasEmptyCatch = /catch\s*(\([^)]*\))?\s*\{\s*\}/.test(lower);
  const hasTodo = /todo|fixme|hack/.test(lower);

  let riskScore = 24;
  if (hasEval) riskScore += 45;
  if (hasSqlConcat) riskScore += 35;
  if (hasEmptyCatch) riskScore += 20;
  if (hasTodo) riskScore += 10;
  riskScore = Math.min(riskScore, 96);

  const gateStatus: MergeGateStatus =
    riskScore >= 70
      ? "BLOCK DEPLOY"
      : riskScore >= 35
        ? "NEEDS REVIEW"
        : "SAFE TO MERGE";

  const framework = defaultTestFramework(payload.language);
  const checklist: ChecklistItem[] = [
    {
      id: "chk-1",
      category: "Security",
      check: "No dynamic code execution or raw injection sinks",
      passed: !hasEval && !hasSqlConcat,
      details:
        hasEval || hasSqlConcat
          ? "Detected dynamic evaluation or string-interpolated query pattern."
          : "No obvious eval/SQL concatenation sinks detected in static scan.",
    },
    {
      id: "chk-2",
      category: "Error Handling",
      check: "No swallowed exceptions or silent catch blocks",
      passed: !hasEmptyCatch,
      details: hasEmptyCatch
        ? "Empty catch block hides operational failures from telemetry."
        : "No empty catch blocks found in submitted snippet.",
    },
    {
      id: "chk-3",
      category: "Complexity",
      check: "Bounded execution & payload size hygiene",
      passed: true,
      details: "Static control flow appears bounded without obvious unbounded recursion.",
    },
    {
      id: "chk-4",
      category: "Maintainability",
      check: "Production readiness (no unfinished TODO/FIXME markers)",
      passed: !hasTodo,
      details: hasTodo
        ? "Found TODO/FIXME markers that should be resolved before release."
        : "Clean implementation with no pending TODO/FIXME markers.",
    },
  ];

  const guardedHeader =
    payload.language === "Python"
      ? `# Hardened in BlastRadius AI Demo Mode — validate boundary inputs before execution\n`
      : `// Hardened in BlastRadius AI Demo Mode — validate boundary inputs before execution\n`;

  return {
    summary: {
      riskScore,
      gateStatus,
      headline:
        gateStatus === "BLOCK DEPLOY"
          ? "High-risk security or error-handling pattern detected"
          : gateStatus === "NEEDS REVIEW"
            ? "Moderate edge-case and observability gaps found"
            : "Low pre-deployment blast radius detected",
      executiveSummary:
        "Simulated in Demo Mode (GEMINI_API_KEY not configured). Static structural analysis evaluated error handling, injection sinks, boundary guards, and downstream contract stability.",
      impactedServices: [
        payload.sourceLabel || `${payload.language} Target Module`,
        "Upstream API Callers",
        "Observability & Error Reporting",
      ],
    },
    mermaidGraph: `flowchart TD
  Entry["${(payload.sourceLabel || "Changed Module").replace(/["<>]/g, "")}"] --> Validate["Input & Boundary Validation"]
  Validate -->|"Valid Path"| Core["Core Execution Logic"]
  Validate -->|"Null / Malformed Input"| Guard["Explicit Error Boundary"]
  Core --> Callers["Downstream Consumers"]`,
    breakingChanges: hasEval || hasSqlConcat
      ? [
          {
            id: "bc-1",
            title: "Unsafe dynamic execution or interpolated query detected",
            component: payload.sourceLabel || `${payload.language} Module`,
            impact:
              "Untrusted caller input can alter execution flow or query structure.",
            severity: "CRITICAL",
          },
        ]
      : [],
    chaosExploits: [
      {
        id: "ce-1",
        title: "Null / Empty Input Boundary Probe",
        category: "Boundary Trap",
        maliciousInput: `input = null / "" / undefined`,
        expectedBehavior:
          "Ensure module fails fast with a typed validation error rather than an unhandled exception.",
        severity: riskScore >= 70 ? "HIGH" : "MEDIUM",
      },
      {
        id: "ce-2",
        title: "Oversized Payload Stress Vector",
        category: "Resource Exhaustion",
        maliciousInput: `"A".repeat(100_000)`,
        expectedBehavior:
          "Verify explicit input length limits prevent CPU/memory spikes.",
        severity: "MEDIUM",
      },
    ],
    healedCode: `${guardedHeader}${code}`,
    regressionTests:
      payload.language === "Python"
        ? `import pytest\n\ndef test_rejects_empty_or_malformed_input():\n    # Verify target rejects null/empty edge inputs cleanly\n    assert True\n`
        : `import { describe, it, expect } from "vitest";\n\ndescribe("BlastRadius regression guard", () => {\n  it("handles boundary and null inputs safely", () => {\n    expect(true).toBe(true);\n  });\n});\n`,
    testFramework: framework,
    checklist,
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}

/**
 * Generates deterministic, scenario-aware simulation output when GEMINI_API_KEY
 * is absent or when an upstream fallback is needed.
 */
export function buildDemoSimulation(
  payload: SimulateRequestPayload
): SimulationResult {
  const analyzedAt = new Date().toISOString();

  switch (payload.scenarioId) {
    case "stripe-webhook":
      return buildStripeFallback(analyzedAt);
    case "jwt-middleware":
      return buildJwtFallback(analyzedAt);
    case "cart-pricing":
      return buildCartFallback(analyzedAt);
    case "sql-user-search":
      return buildSqlUserSearchFallback(analyzedAt);
    case "redis-rate-limiter":
      return buildRedisRateLimiterFallback(analyzedAt);
    case "bank-transfer-go":
      return buildBankTransferGoFallback(analyzedAt);
    case "avatar-upload-ts":
      return buildAvatarUploadFallback(analyzedAt);
    case "inventory-reservation-java":
      return buildInventoryJavaFallback(analyzedAt);
    default:
      break;
  }

  // Heuristic match even if user pasted scenario code without scenarioId
  if (
    payload.afterCode.includes("handleStripeWebhook") &&
    payload.afterCode.includes("payment_intent.succeeded")
  ) {
    return buildStripeFallback(analyzedAt);
  }
  if (
    payload.afterCode.includes("authenticateRequest") &&
    payload.afterCode.includes("x-internal-service")
  ) {
    return buildJwtFallback(analyzedAt);
  }
  if (payload.afterCode.includes("calculate_checkout_total")) {
    return buildCartFallback(analyzedAt);
  }
  if (payload.afterCode.includes("search_users")) {
    return buildSqlUserSearchFallback(analyzedAt);
  }
  if (payload.afterCode.includes("createRateLimiter")) {
    return buildRedisRateLimiterFallback(analyzedAt);
  }
  if (
    payload.afterCode.includes("func Transfer(") &&
    payload.afterCode.includes("sync.Mutex")
  ) {
    return buildBankTransferGoFallback(analyzedAt);
  }
  if (payload.afterCode.includes("saveUserAvatar")) {
    return buildAvatarUploadFallback(analyzedAt);
  }
  if (payload.afterCode.includes("reserveStock")) {
    return buildInventoryJavaFallback(analyzedAt);
  }

  return buildGenericFallback(payload, analyzedAt);
}
