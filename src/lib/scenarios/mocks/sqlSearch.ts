import type { SimulationResult } from "@/types/analysis";

/**
 * Builds the deterministic Demo Mode simulation report for the SQL User Search scenario.
 */
export function buildSqlSearchMockReport(analyzedAt: string): SimulationResult {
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
