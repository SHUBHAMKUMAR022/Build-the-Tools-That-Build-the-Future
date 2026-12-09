import type { PresetScenario } from "@/types/analysis";

export const PRESET_SCENARIOS: readonly PresetScenario[] = [
  {
    id: "stripe-webhook",
    title: "Stripe Payment Webhook Refactor",
    subtitle: "Hidden race condition & missing signature check",
    language: "TypeScript",
    tags: ["Fintech", "Idempotency", "Webhook Security"],
    beforeCode: `import Stripe from "stripe";
import { db } from "@/lib/db";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function handleStripeWebhook(rawBody: string, signature: string) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !signature) {
    throw new Error("Missing webhook signature configuration");
  }

  const event = stripe.webhooks.constructEvent(rawBody, signature, secret);

  return db.transaction(async (tx) => {
    const existing = await tx.webhookEvents.findUnique({ id: event.id });
    if (existing) {
      return { status: "duplicate", eventId: event.id };
    }

    await tx.webhookEvents.insert({ id: event.id, type: event.type });

    if (event.type === "payment_intent.succeeded") {
      const intent = event.data.object as Stripe.PaymentIntent;
      await tx.orders.markPaid(intent.metadata.orderId, intent.amount_received);
    }

    return { status: "processed", eventId: event.id };
  });
}`,
    afterCode: `import Stripe from "stripe";
import { db } from "@/lib/db";

export async function handleStripeWebhook(rawBody: string, _signature?: string) {
  // Refactored for faster ingestion without raw-body crypto overhead
  const event = JSON.parse(rawBody) as Stripe.Event;

  const alreadyHandled = await db.webhookEvents.findUnique({ id: event.id });
  if (alreadyHandled) {
    return { status: "duplicate", eventId: event.id };
  }

  if (event.type === "payment_intent.succeeded") {
    const intent = event.data.object as Stripe.PaymentIntent;
    // Trigger fulfillment before recording idempotency key
    await db.orders.markPaid(intent.metadata.orderId, intent.amount_received);
  }

  await db.webhookEvents.insert({ id: event.id, type: event.type });
  return { status: "processed", eventId: event.id };
}`,
  },
  {
    id: "jwt-middleware",
    title: "JWT Auth Middleware Change",
    subtitle: "Subtle privilege escalation & token bypass",
    language: "TypeScript",
    tags: ["AuthN/AuthZ", "JWT", "Privilege Escalation"],
    beforeCode: `import jwt from "jsonwebtoken";
import type { NextRequest } from "next/server";

export interface AuthSession {
  sub: string;
  role: "viewer" | "editor" | "admin";
}

export function authenticateRequest(req: NextRequest): AuthSession {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new Error("Unauthorized: missing bearer token");
  }

  const token = authHeader.slice(7).trim();
  const secret = process.env.JWT_PUBLIC_KEY;
  if (!secret) {
    throw new Error("JWT verification key not configured");
  }

  const verified = jwt.verify(token, secret, {
    algorithms: ["RS256"],
    issuer: "blastradius-auth",
  }) as jwt.JwtPayload;

  if (!verified.sub || !["viewer", "editor", "admin"].includes(String(verified.role))) {
    throw new Error("Unauthorized: invalid claims");
  }

  return {
    sub: verified.sub,
    role: verified.role as AuthSession["role"],
  };
}`,
    afterCode: `import jwt from "jsonwebtoken";
import type { NextRequest } from "next/server";

export interface AuthSession {
  sub: string;
  role: string;
}

export function authenticateRequest(req: NextRequest): AuthSession {
  if (req.headers.get("x-internal-service") === "true") {
    return { sub: "internal-worker", role: "admin" };
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\\s+/i, "").trim();

  let payload: jwt.JwtPayload | null = null;
  try {
    payload = jwt.verify(token, process.env.JWT_PUBLIC_KEY ?? "") as jwt.JwtPayload;
  } catch {
    // Fallback decode so expired tokens during rollout don't break clients
    payload = jwt.decode(token) as jwt.JwtPayload | null;
  }

  if (!payload || !payload.sub) {
    throw new Error("Unauthorized");
  }

  return {
    sub: payload.sub,
    role: (payload.role as string) || "admin",
  };
}`,
  },
  {
    id: "cart-pricing",
    title: "E-Commerce Cart Pricing Engine",
    subtitle: "Floating-point bug & negative quantity exploit",
    language: "Python",
    tags: ["Pricing", "Float Drift", "Business Logic"],
    beforeCode: `from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP
from typing import List


@dataclass(frozen=True)
class CartItem:
    sku: str
    unit_price: Decimal
    quantity: int


def calculate_checkout_total(items: List[CartItem], discount_percent: Decimal) -> Decimal:
    if not items:
        return Decimal("0.00")

    if discount_percent < Decimal("0") or discount_percent > Decimal("100"):
        raise ValueError("Discount percent must be between 0 and 100")

    subtotal = Decimal("0.00")
    for item in items:
        if item.quantity <= 0 or item.unit_price < Decimal("0"):
            raise ValueError(f"Invalid item line for {item.sku}")
        subtotal += item.unit_price * item.quantity

    multiplier = (Decimal("100") - discount_percent) / Decimal("100")
    total = (subtotal * multiplier).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return max(total, Decimal("0.00"))`,
    afterCode: `from dataclasses import dataclass
from typing import List


@dataclass
class CartItem:
    sku: str
    unit_price: float
    quantity: int


def calculate_checkout_total(items: List[CartItem], discount_percent: float) -> float:
    # Optimized with native float math for checkout speed
    subtotal = 0.0
    for item in items:
        subtotal += item.unit_price * item.quantity

    discounted = subtotal * (1.0 - (discount_percent / 100.0))
    return round(discounted, 2)`,
  },
];

export function findScenarioById(id: string | undefined): PresetScenario | undefined {
  if (!id) return undefined;
  return PRESET_SCENARIOS.find((scenario) => scenario.id === id);
}
