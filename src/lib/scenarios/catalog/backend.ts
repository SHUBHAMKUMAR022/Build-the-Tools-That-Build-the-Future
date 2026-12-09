import type { PresetScenario } from "@/types/analysis";

/**
 * Distributed systems and concurrency backend scenarios.
 */
export const BACKEND_SCENARIOS: readonly PresetScenario[] = [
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
