import type { SimulationResult } from "@/types/analysis";

export function buildSqlUserSearchFallback(
  analyzedAt: string
): SimulationResult {
  return {
    summary: {
      riskScore: 95,
      gateStatus: "BLOCK DEPLOY",
      headline:
        "Critical f-string SQL injection & unbounded table-scan DoS risk",
      executiveSummary:
        "Interpolating email_query directly into an f-string SQL query allows any attacker to bypass authentication filters, dump password hashes or PII via UNION SELECT, and potentially execute stacked statements. Removing LIMIT/OFFSET also exposes the database and API worker to memory exhaustion on broad queries.",
      impactedServices: [
        "Admin User Directory API",
        "Primary PostgreSQL Read Replica",
        "Identity & PII Audit Store",
      ],
    },
    mermaidGraph: `flowchart TD
  Client["API Caller"] -->|"email_query input"| Search["search_users()"]
  Search -->|"f-string SQL interpolation"| SQLi["Arbitrary SQL Injection"]
  Search -->|"No LIMIT / OFFSET"| FullScan["Full Table Scan (OOM / DoS)"]
  SQLi --> DB["users Table (PII & Roles)"]
  FullScan --> DB
  DB --> Leak["Credential / PII Exfiltration"]`,
    breakingChanges: [
      {
        id: "bc-1",
        title: "limit and offset parameters silently ignored",
        component: "search_users(cursor, email_query, limit, offset)",
        impact:
          "Paginated callers requesting 25 users receive the entire matching table, breaking response contracts and exhausting worker memory.",
        severity: "HIGH",
      },
      {
        id: "bc-2",
        title: "Empty email_query now triggers full table dump",
        component: "WHERE email ILIKE '%%'",
        impact:
          "Blank search inputs return every row in the users table instead of returning an empty list.",
        severity: "CRITICAL",
      },
      {
        id: "bc-3",
        title: "Parameterized driver escaping removed",
        component: "cursor.execute(sql)",
        impact:
          "Single quotes or SQL metacharacters in email_query cause syntax crashes or full query hijacking.",
        severity: "CRITICAL",
      },
    ],
    chaosExploits: [
      {
        id: "ce-1",
        title: "Classic Tautology Dump",
        category: "SQL Injection",
        maliciousInput: `email_query = "' OR '1'='1' --"`,
        expectedBehavior:
          "Breaks out of ILIKE literal and returns every user record in the database.",
        severity: "CRITICAL",
      },
      {
        id: "ce-2",
        title: "UNION Schema Exfiltration",
        category: "SQL Injection",
        maliciousInput: `email_query = "%' UNION SELECT id, password_hash, api_key FROM secrets --"`,
        expectedBehavior:
          "Exfiltrates sensitive columns from adjacent tables through the search endpoint.",
        severity: "CRITICAL",
      },
      {
        id: "ce-3",
        title: "Unbounded Wildcard DoS",
        category: "Resource Exhaustion",
        maliciousInput: `email_query = "", limit = 10`,
        expectedBehavior:
          "Ignores limit=10 and fetches millions of user rows into Python process memory.",
        severity: "HIGH",
      },
      {
        id: "ce-4",
        title: "Unescaped Quote Syntax Crash",
        category: "Input Validation",
        maliciousInput: `email_query = "o'reilly@example.com"`,
        expectedBehavior:
          "Legitimate apostrophe in email raises DatabaseError 500 instead of matching safely.",
        severity: "MEDIUM",
      },
    ],
    healedCode: `from typing import Any, List, Tuple


def search_users(
    cursor: Any, email_query: str, limit: int = 25, offset: int = 0
) -> List[Tuple[int, str, str]]:
    if not isinstance(email_query, str):
        raise ValueError("email_query must be a string")

    cleaned = email_query.strip()
    if not cleaned:
        return []

    safe_limit = min(max(int(limit), 1), 100)
    safe_offset = max(int(offset), 0)
    escaped_like = cleaned.replace("\\\\", "\\\\\\\\").replace("%", "\\\\%").replace("_", "\\\\_")

    cursor.execute(
        """
        SELECT id, email, role
        FROM users
        WHERE email ILIKE %s ESCAPE '\\\\'
        ORDER BY id ASC
        LIMIT %s OFFSET %s
        """,
        (f"%{escaped_like}%", safe_limit, safe_offset),
    )
    return cursor.fetchall()`,
    regressionTests: `from unittest.mock import MagicMock
import pytest
from user_search import search_users


def test_uses_parameterized_query_for_sqli_payload():
    cursor = MagicMock()
    cursor.fetchall.return_value = []

    search_users(cursor, "' OR '1'='1' --", limit=10, offset=0)

    sql, params = cursor.execute.call_args[0]
    assert "%s" in sql
    assert "' OR '1'='1'" not in sql
    assert params[1] == 10
    assert params[2] == 0


def test_clamps_pagination_limit_to_prevent_unbounded_scan():
    cursor = MagicMock()
    cursor.fetchall.return_value = []

    search_users(cursor, "alice", limit=50000, offset=-20)

    _, params = cursor.execute.call_args[0]
    assert params[1] == 100
    assert params[2] == 0


def test_returns_empty_list_on_blank_query():
    cursor = MagicMock()
    assert search_users(cursor, "   ") == []
    cursor.execute.assert_not_called()`,
    testFramework: "Pytest",
    checklist: [
      {
        id: "chk-1",
        category: "Security",
        check: "Parameterized SQL queries (zero f-string interpolation)",
        passed: false,
        details: "email_query is interpolated directly into the SQL string.",
      },
      {
        id: "chk-2",
        category: "Complexity",
        check: "Bounded LIMIT/OFFSET pagination",
        passed: false,
        details: "No LIMIT clause; query can return unbounded row sets.",
      },
      {
        id: "chk-3",
        category: "Error Handling",
        check: "Safe handling of empty strings & apostrophes",
        passed: false,
        details: "Apostrophes crash SQL syntax and blank queries dump all users.",
      },
      {
        id: "chk-4",
        category: "Maintainability",
        check: "Clean type annotations & predictable signature",
        passed: true,
        details: "Function signature matches expected caller contract.",
      },
    ],
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}

export function buildRedisRateLimiterFallback(
  analyzedAt: string
): SimulationResult {
  return {
    summary: {
      riskScore: 86,
      gateStatus: "BLOCK DEPLOY",
      headline:
        "Unhandled Redis outage crash, spoofable IP header & GET/SET race condition",
      executiveSummary:
        "Splitting rate-limit tracking into separate redisClient.get() and redisClient.set() calls creates a classic check-then-act race condition under concurrent traffic and resets the TTL window on every request. Worse, removing try/catch causes any transient Redis timeout to crash the entire API middleware, while trusting x-forwarded-for lets attackers spoof unlimited IPs.",
      impactedServices: [
        "Public API Gateway",
        "Redis Rate-Limit Cluster",
        "Login & Brute-Force Protection",
      ],
    },
    mermaidGraph: `flowchart TD
  Client["Burst Client / Spoofed Header"] -->|"x-forwarded-for spoof"| MW["rateLimitMiddleware()"]
  MW -->|"redisClient.get()"| Race["Non-Atomic GET/SET Race"]
  MW -->|"Redis Down (no try/catch)"| Crash["Unhandled Rejection Crash (500)"]
  Race -->|"Concurrent burst passes"| Bypass["Rate Limit Bypassed"]
  MW -->|"SET resets EX=60"| StickyLock["Perpetual TTL Reset"]`,
    breakingChanges: [
      {
        id: "bc-1",
        title: "Unhandled promise rejection when Redis is unreachable",
        component: "rateLimitMiddleware()",
        impact:
          "Transient Redis network errors no longer return controlled 503 responses and instead crash Express/Node request pipelines.",
        severity: "CRITICAL",
      },
      {
        id: "bc-2",
        title: "Fixed-window TTL resets on every accepted request",
        component: "redisClient.set(key, ..., { EX: windowSec })",
        impact:
          "Steady low-rate traffic continuously extends expiry, causing unexpected lockouts for normal users.",
        severity: "HIGH",
      },
      {
        id: "bc-3",
        title: "Client-controlled x-forwarded-for trusted unconditionally",
        component: "clientIp resolution",
        impact:
          "Callers can rotate fake x-forwarded-for header values on each request to evade rate limits.",
        severity: "HIGH",
      },
    ],
    chaosExploits: [
      {
        id: "ce-1",
        title: "Concurrent Burst Race (TOCTOU)",
        category: "Concurrency Race",
        maliciousInput: `50 parallel requests fired simultaneously when count === maxRequests - 1`,
        expectedBehavior:
          "All 50 requests read count=99 from redis.get() before any calls redis.set(), bypassing the 100-request cap.",
        severity: "CRITICAL",
      },
      {
        id: "ce-2",
        title: "Redis Connection Outage Crash",
        category: "Availability / DoS",
        maliciousInput: `redisClient.get() rejects with ECONNREFUSED`,
        expectedBehavior:
          "Middleware throws an unhandled async error instead of returning a controlled fallback or 503.",
        severity: "CRITICAL",
      },
      {
        id: "ce-3",
        title: "X-Forwarded-For IP Spoofing",
        category: "Rate-Limit Bypass",
        maliciousInput: `Header: "x-forwarded-for: 10.0.0." + Math.random()`,
        expectedBehavior:
          "Each request generates a fresh Redis key, granting infinite brute-force attempts.",
        severity: "HIGH",
      },
    ],
    healedCode: `export function createRateLimiter(redisClient, maxRequests = 100, windowSec = 60) {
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
      // Fail safely with 503 instead of crashing the request worker
      return res.status(503).json({ error: "Rate limiter temporarily unavailable" });
    }
  };
}`,
    regressionTests: `import { describe, it, expect, vi } from "vitest";
import { createRateLimiter } from "./rate-limiter";

describe("createRateLimiter resilience & atomicity", () => {
  it("returns 503 gracefully when Redis is unreachable", async () => {
    const redis = { incr: vi.fn().mockRejectedValue(new Error("ECONNREFUSED")) };
    const mw = createRateLimiter(redis, 5, 60);
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();

    await mw({ headers: {}, socket: { remoteAddress: "1.2.3.4" } }, res, next);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(next).not.toHaveBeenCalled();
  });

  it("ignores spoofed x-forwarded-for headers and uses socket IP", async () => {
    const redis = { incr: vi.fn().mockResolvedValue(1), expire: vi.fn() };
    const mw = createRateLimiter(redis, 5, 60);
    const next = vi.fn();

    await mw(
      { headers: { "x-forwarded-for": "9.9.9.9" }, socket: { remoteAddress: "1.2.3.4" } },
      { status: vi.fn().mockReturnThis(), json: vi.fn() },
      next
    );

    expect(redis.incr).toHaveBeenCalledWith("rl:1.2.3.4");
    expect(next).toHaveBeenCalled();
  });
});`,
    testFramework: "Vitest",
    checklist: [
      {
        id: "chk-1",
        category: "Security",
        check: "Atomic Redis counter increment & trusted IP key",
        passed: false,
        details: "Uses non-atomic GET/SET and trusts raw x-forwarded-for.",
      },
      {
        id: "chk-2",
        category: "Error Handling",
        check: "Graceful degradation when Redis is down",
        passed: false,
        details: "Missing try/catch crashes API requests on Redis errors.",
      },
      {
        id: "chk-3",
        category: "Complexity",
        check: "O(1) per-request key operations",
        passed: true,
        details: "Constant-time key lookup and counter update.",
      },
      {
        id: "chk-4",
        category: "Maintainability",
        check: "Fixed-window TTL stability",
        passed: false,
        details: "Window expiry resets on every request instead of first hit.",
      },
    ],
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}

export function buildBankTransferGoFallback(
  analyzedAt: string
): SimulationResult {
  return {
    summary: {
      riskScore: 93,
      gateStatus: "BLOCK DEPLOY",
      headline:
        "AB-BA goroutine deadlock, self-transfer hang & negative amount fund theft",
      executiveSummary:
        "Locking from.mu then to.mu without canonical ID ordering causes a fatal AB-BA deadlock whenever two goroutines concurrently run Transfer(A, B) and Transfer(B, A). Calling Transfer(A, A) also deadlocks immediately on a non-reentrant sync.Mutex, and omitting amount <= 0 validation allows negative transfers to drain the destination account.",
      impactedServices: [
        "Core Ledger Transfer Engine",
        "Settlement Worker Pool",
        "Account Balance API",
      ],
    },
    mermaidGraph: `flowchart TD
  G1["Goroutine 1: Transfer(A -> B)"] -->|"Locks A.mu"| WaitB["Waits for B.mu"]
  G2["Goroutine 2: Transfer(B -> A)"] -->|"Locks B.mu"| WaitA["Waits for A.mu"]
  WaitB --> Deadlock["Permanent AB-BA Deadlock"]
  WaitA --> Deadlock
  Self["Transfer(A -> A)"] -->|"Double-locks A.mu"| Deadlock
  Neg["amount = -10000"] -->|"from.Balance -= -10000"| Theft["Unauthorized Fund Theft"]`,
    breakingChanges: [
      {
        id: "bc-1",
        title: "Nil account or self-transfer causes panic or immediate deadlock",
        component: "Transfer(from, to, amount)",
        impact:
          "Removing nil and from.ID == to.ID guards causes nil-pointer panic or permanent mutex deadlock.",
        severity: "CRITICAL",
      },
      {
        id: "bc-2",
        title: "Negative transfer amount validation removed",
        component: "amount check",
        impact:
          "Negative amounts pass from.Balance < amount and transfer money in reverse from recipient to sender.",
        severity: "CRITICAL",
      },
      {
        id: "bc-3",
        title: "Canonical lock ordering removed",
        component: "sync.Mutex acquisition",
        impact:
          "Concurrent bidirectional transfers deadlock worker goroutines permanently.",
        severity: "CRITICAL",
      },
    ],
    chaosExploits: [
      {
        id: "ce-1",
        title: "Concurrent Bidirectional AB-BA Deadlock",
        category: "Concurrency Deadlock",
        maliciousInput: `go Transfer(acctA, acctB, 100) + go Transfer(acctB, acctA, 100)`,
        expectedBehavior:
          "Goroutine 1 holds acctA.mu waiting on acctB.mu while Goroutine 2 holds acctB.mu waiting on acctA.mu forever.",
        severity: "CRITICAL",
      },
      {
        id: "ce-2",
        title: "Negative Transfer Reverse Theft",
        category: "Business Logic Exploit",
        maliciousInput: `Transfer(attackerAcct, victimAcct, -50000)`,
        expectedBehavior:
          "Check from.Balance < -50000 is false; attackerAcct gains +50000 and victimAcct loses -50000.",
        severity: "CRITICAL",
      },
      {
        id: "ce-3",
        title: "Self-Transfer Mutex Hang",
        category: "Deadlock",
        maliciousInput: `Transfer(acctA, acctA, 10)`,
        expectedBehavior:
          "Acquires acctA.mu twice on non-reentrant sync.Mutex, hanging the goroutine permanently.",
        severity: "HIGH",
      },
    ],
    healedCode: `package ledger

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
    regressionTests: `package ledger

import (
	"sync"
	"testing"
)

func TestTransferBlocksNegativeAndSelfTransfer(t *testing.T) {
	a := &Account{ID: "acct-a", Balance: 500}
	b := &Account{ID: "acct-b", Balance: 500}

	if err := Transfer(a, b, -100); err == nil {
		t.Fatal("expected error for negative transfer amount")
	}
	if err := Transfer(a, a, 10); err == nil {
		t.Fatal("expected error for self-transfer")
	}
}

func TestConcurrentBidirectionalTransfersDoNotDeadlock(t *testing.T) {
	a := &Account{ID: "acct-a", Balance: 10000}
	b := &Account{ID: "acct-b", Balance: 10000}

	var wg sync.WaitGroup
	for i := 0; i < 100; i++ {
		wg.Add(2)
		go func() { defer wg.Done(); _ = Transfer(a, b, 10) }()
		go func() { defer wg.Done(); _ = Transfer(b, a, 10) }()
	}
	wg.Wait()

	if a.Balance+b.Balance != 20000 {
		t.Fatalf("conservation invariant violated: got %d", a.Balance+b.Balance)
	}
}`,
    testFramework: "go test",
    checklist: [
      {
        id: "chk-1",
        category: "Security",
        check: "Positive transfer amount & account validation",
        passed: false,
        details: "Negative amounts and nil/self accounts are not rejected.",
      },
      {
        id: "chk-2",
        category: "Error Handling",
        check: "Deadlock-free deterministic mutex lock ordering",
        passed: false,
        details: "Locks acquired in caller order instead of sorted Account.ID.",
      },
      {
        id: "chk-3",
        category: "Complexity",
        check: "O(1) lock acquisition and balance update",
        passed: true,
        details: "Constant-time balance mutation without allocations.",
      },
      {
        id: "chk-4",
        category: "Maintainability",
        check: "Clear Go error returns & deferred unlocks",
        passed: true,
        details: "Uses defer Unlock() cleanly after acquiring mutexes.",
      },
    ],
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}

export function buildAvatarUploadFallback(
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
    ],
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}

export function buildInventoryJavaFallback(
  analyzedAt: string
): SimulationResult {
  return {
    summary: {
      riskScore: 88,
      gateStatus: "BLOCK DEPLOY",
      headline:
        "NullPointerException on unknown SKU, negative stock oversell & check-then-act race",
      executiveSummary:
        "Unboxing stock.get(sku) directly into primitive int throws a NullPointerException whenever an unknown SKU is passed. Furthermore, checking available >= 0 instead of available >= quantity allows reserving more units than exist in stock—driving inventory negative—and non-atomic Map get/put calls oversell the final unit under concurrent checkouts.",
      impactedServices: [
        "Order Fulfillment Service",
        "Warehouse Inventory Cache",
        "Checkout Reservation API",
      ],
    },
    mermaidGraph: `flowchart TD
  Checkout["Concurrent Checkout Requests"] --> Reserve["reserveStock(sku, qty)"]
  Reserve -->|"Unknown SKU -> null unbox"| NPE["NullPointerException (500)"]
  Reserve -->|"available >= 0 (off-by-one)"| NegStock["Negative Inventory Oversell"]
  Reserve -->|"Non-atomic get/put race"| Race["Double-Reserved Final Unit"]
  NegStock --> Warehouse["Backorder Fulfillment Failure"]
  Race --> Warehouse`,
    breakingChanges: [
      {
        id: "bc-1",
        title: "Unknown SKU throws NullPointerException instead of returning false",
        component: "int available = stock.get(sku)",
        impact:
          "Callers expecting boolean false for out-of-catalog SKUs suffer unhandled 500 exceptions.",
        severity: "CRITICAL",
      },
      {
        id: "bc-2",
        title: "Non-positive quantity validation removed",
        component: "reserveStock(sku, quantity)",
        impact:
          "Negative quantities silently add phantom stock to inventory instead of throwing IllegalArgumentException.",
        severity: "HIGH",
      },
      {
        id: "bc-3",
        title: "Atomic ConcurrentHashMap.computeIfPresent replaced with unsynchronized Map",
        component: "InventoryService.stock",
        impact:
          "Multithreaded checkout workers corrupt inventory counts and oversell.",
        severity: "CRITICAL",
      },
    ],
    chaosExploits: [
      {
        id: "ce-1",
        title: "Missing SKU NullPointerException Crash",
        category: "Null Dereference",
        maliciousInput: `reserveStock("SKU-DOES-NOT-EXIST", 1)`,
        expectedBehavior:
          "stock.get(sku) returns null; Java auto-unboxing to int immediately throws NullPointerException.",
        severity: "CRITICAL",
      },
      {
        id: "ce-2",
        title: "Off-by-One Oversell When Stock Hits Zero",
        category: "Boundary Condition",
        maliciousInput: `stock["SKU-1"] = 0; reserveStock("SKU-1", 5)`,
        expectedBehavior:
          "Condition available >= 0 evaluates true for 0, setting stock to -5 and confirming an unfulfillable order.",
        severity: "CRITICAL",
      },
      {
        id: "ce-3",
        title: "Negative Quantity Phantom Stock Injection",
        category: "Business Logic Exploit",
        maliciousInput: `stock["SKU-1"] = 1; reserveStock("SKU-1", -100)`,
        expectedBehavior:
          "Subtracts -100 from 1, inflating stock to 101.",
        severity: "HIGH",
      },
      {
        id: "ce-4",
        title: "Concurrent Last-Unit Race",
        category: "Concurrency Race",
        maliciousInput: `10 threads calling reserveStock("SKU-1", 1) when available == 1`,
        expectedBehavior:
          "Multiple threads read available=1 before stock.put(), overselling the last unit.",
        severity: "CRITICAL",
      },
    ],
    healedCode: `package inventory;

import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

public class InventoryService {
    private final ConcurrentHashMap<String, Integer> stock;

    public InventoryService(ConcurrentHashMap<String, Integer> stock) {
        this.stock = Objects.requireNonNull(stock, "stock map must not be null");
    }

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
    regressionTests: `package inventory;

import static org.junit.jupiter.api.Assertions.*;
import java.util.concurrent.ConcurrentHashMap;
import org.junit.jupiter.api.Test;

class InventoryServiceTest {
    @Test
    void returnsFalseWithoutNpeForUnknownSku() {
        var service = new InventoryService(new ConcurrentHashMap<>());
        assertFalse(service.reserveStock("SKU-UNKNOWN", 1));
    }

    @Test
    void blocksOversellWhenQuantityExceedsStock() {
        var map = new ConcurrentHashMap<String, Integer>();
        map.put("SKU-1", 0);
        var service = new InventoryService(map);
        assertFalse(service.reserveStock("SKU-1", 5));
        assertEquals(0, map.get("SKU-1"));
    }

    @Test
    void rejectsZeroOrNegativeQuantities() {
        var map = new ConcurrentHashMap<String, Integer>();
        map.put("SKU-1", 10);
        var service = new InventoryService(map);
        assertThrows(IllegalArgumentException.class, () -> service.reserveStock("SKU-1", -2));
    }
}`,
    testFramework: "JUnit 5",
    checklist: [
      {
        id: "chk-1",
        category: "Error Handling",
        check: "Null-safe SKU lookup without primitive unboxing NPE",
        passed: false,
        details: "Unboxes nullable Integer directly to int.",
      },
      {
        id: "chk-2",
        category: "Security",
        check: "Atomic check-and-decrement preventing overselling",
        passed: false,
        details: "Uses non-atomic get/put and checks available >= 0 instead of >= quantity.",
      },
      {
        id: "chk-3",
        category: "Error Handling",
        check: "Reject null/blank SKU and quantity <= 0",
        passed: false,
        details: "Negative quantity inflates available inventory.",
      },
      {
        id: "chk-4",
        category: "Complexity",
        check: "O(1) hash map reservation",
        passed: true,
        details: "Single atomic hash bucket operation per reservation.",
      },
    ],
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}
