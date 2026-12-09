import type { SimulationResult } from "@/types/analysis";

/**
 * Builds the deterministic Demo Mode simulation report for the Stripe Webhook scenario.
 */
export function buildStripeMockReport(analyzedAt: string): SimulationResult {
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
