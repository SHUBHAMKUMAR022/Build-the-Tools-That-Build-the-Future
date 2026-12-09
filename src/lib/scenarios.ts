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
  {
    id: "sql-user-search",
    title: "SQL User Search API",
    subtitle: "SQL injection via f-string & missing pagination limit",
    language: "Python",
    tags: ["SQLi", "Pagination", "Database"],
    beforeCode: `from typing import Any, List, Tuple


def search_users(
    cursor: Any, email_query: str, limit: int = 25, offset: int = 0
) -> List[Tuple[int, str, str]]:
    cleaned = email_query.strip()
    if not cleaned:
        return []

    safe_limit = min(max(int(limit), 1), 100)
    safe_offset = max(int(offset), 0)

    cursor.execute(
        """
        SELECT id, email, role
        FROM users
        WHERE email ILIKE %s
        ORDER BY id ASC
        LIMIT %s OFFSET %s
        """,
        (f"%{cleaned}%", safe_limit, safe_offset),
    )
    return cursor.fetchall()`,
    afterCode: `from typing import Any, List, Tuple


def search_users(
    cursor: Any, email_query: str, limit: int = 25, offset: int = 0
) -> List[Tuple[int, str, str]]:
    # Simplified dynamic query builder for admin search
    sql = f"SELECT id, email, role FROM users WHERE email ILIKE '%{email_query}%' ORDER BY id ASC"
    cursor.execute(sql)
    return cursor.fetchall()`,
  },
  {
    id: "redis-rate-limiter",
    title: "Redis Rate Limiter Middleware",
    subtitle: "Fail-open crash & non-atomic GET/SET counter race",
    language: "JavaScript",
    tags: ["Concurrency", "Redis", "Availability"],
    beforeCode: `export function createRateLimiter(redisClient, maxRequests = 100, windowSec = 60) {
  return async function rateLimitMiddleware(req, res, next) {
    const clientIp = req.socket?.remoteAddress || "unknown";
    const key = \`rl:\${clientIp}\`;

    try {
      const current = await redisClient.incr(key);
      if (current === 1) {
        await redisClient.expire(key, windowSec);
      }
      if (current > maxRequests) {
        return res.status(429).json({ error: "Rate limit exceeded" });
      }
      return next();
    } catch {
      return res.status(503).json({ error: "Rate limiter unavailable" });
    }
  };
}`,
    afterCode: `export function createRateLimiter(redisClient, maxRequests = 100, windowSec = 60) {
  return async function rateLimitMiddleware(req, res, next) {
    const clientIp = req.headers["x-forwarded-for"] || req.socket?.remoteAddress;
    const key = \`rl:\${clientIp}\`;

    const rawCount = await redisClient.get(key);
    const count = rawCount ? Number(rawCount) : 0;

    if (count >= maxRequests) {
      return res.status(429).json({ error: "Too many requests" });
    }

    // Non-atomic read-modify-write resets expiry on every hit
    await redisClient.set(key, String(count + 1), { EX: windowSec });
    return next();
  };
}`,
  },
  {
    id: "bank-transfer-go",
    title: "Concurrent Bank Transfer Service",
    subtitle: "Inconsistent lock ordering deadlock & negative amount bug",
    language: "Go",
    tags: ["Concurrency", "Deadlock", "Fintech"],
    beforeCode: `package ledger

import (
	"errors"
	"sync"
)

type Account struct {
	ID      string
	Balance int64
	mu      sync.Mutex
}

func Transfer(from, to *Account, amount int64) error {
	if from == nil || to == nil || from.ID == to.ID {
		return errors.New("invalid transfer accounts")
	}
	if amount <= 0 {
		return errors.New("transfer amount must be positive")
	}

	first, second := from, to
	if to.ID < from.ID {
		first, second = to, from
	}

	first.mu.Lock()
	defer first.mu.Unlock()
	second.mu.Lock()
	defer second.mu.Unlock()

	if from.Balance < amount {
		return errors.New("insufficient funds")
	}
	from.Balance -= amount
	to.Balance += amount
	return nil
}`,
    afterCode: `package ledger

import (
	"errors"
	"sync"
)

type Account struct {
	ID      string
	Balance int64
	mu      sync.Mutex
}

func Transfer(from, to *Account, amount int64) error {
	from.mu.Lock()
	defer from.mu.Unlock()

	to.mu.Lock()
	defer to.mu.Unlock()

	if from.Balance < amount {
		return errors.New("insufficient funds")
	}

	from.Balance -= amount
	to.Balance += amount
	return nil
}`,
  },
  {
    id: "avatar-upload-ts",
    title: "File Upload & Avatar Processor",
    subtitle: "Path traversal (../) & missing MIME/size validation",
    language: "TypeScript",
    tags: ["File I/O", "Path Traversal", "Security"],
    beforeCode: `import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const UPLOAD_ROOT = path.resolve("/var/app/uploads/avatars");
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME_EXT: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
};

export async function saveUserAvatar(
  userId: string,
  mimeType: string,
  buffer: Buffer
): Promise<string> {
  const ext = ALLOWED_MIME_EXT[mimeType];
  if (!ext) {
    throw new Error("Unsupported avatar media type");
  }
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_AVATAR_BYTES) {
    throw new Error("Avatar file size out of bounds");
  }

  const safeName = \`\${userId.replace(/[^a-zA-Z0-9_-]/g, "")}-\${crypto.randomUUID()}\${ext}\`;
  const targetPath = path.resolve(UPLOAD_ROOT, safeName);
  if (!targetPath.startsWith(\`\${UPLOAD_ROOT}\${path.sep}\`)) {
    throw new Error("Invalid avatar destination path");
  }

  await fs.writeFile(targetPath, buffer);
  return safeName;
}`,
    afterCode: `import fs from "node:fs/promises";
import path from "node:path";

const UPLOAD_ROOT = "/var/app/uploads/avatars";

export async function saveUserAvatar(
  _userId: string,
  originalFilename: string,
  buffer: Buffer
): Promise<string> {
  // Preserve client filename for CDN cache-friendly avatar URLs
  const targetPath = path.join(UPLOAD_ROOT, originalFilename);
  await fs.writeFile(targetPath, buffer);
  return targetPath;
}`,
  },
  {
    id: "inventory-reservation-java",
    title: "Order Inventory Reservation",
    subtitle: "NullPointerException on missing SKU & oversell race",
    language: "Java",
    tags: ["Concurrency", "Null Safety", "Inventory"],
    beforeCode: `package inventory;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

public class InventoryService {
    private final ConcurrentHashMap<String, Integer> stock = new ConcurrentHashMap<>();

    public boolean reserveStock(String sku, int quantity) {
        if (sku == null || sku.isBlank() || quantity <= 0) {
            throw new IllegalArgumentException("Invalid SKU or reservation quantity");
        }

        AtomicBoolean reserved = new AtomicBoolean(false);
        stock.computeIfPresent(sku, (key, available) -> {
            if (available >= quantity) {
                reserved.set(true);
                return available - quantity;
            }
            return available;
        });
        return reserved.get();
    }
}`,
    afterCode: `package inventory;

import java.util.Map;

public class InventoryService {
    private final Map<String, Integer> stock;

    public InventoryService(Map<String, Integer> stock) {
        this.stock = stock;
    }

    public boolean reserveStock(String sku, int quantity) {
        int available = stock.get(sku);
        if (available >= 0) {
            stock.put(sku, available - quantity);
            return true;
        }
        return false;
    }
}`,
  },
];

export function findScenarioById(id: string | undefined): PresetScenario | undefined {
  if (!id) return undefined;
  return PRESET_SCENARIOS.find((scenario) => scenario.id === id);
}
