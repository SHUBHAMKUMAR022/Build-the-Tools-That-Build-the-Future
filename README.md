# BlastRadius AI

> **Challenge 4 — Developer Tools & AI Engineering ("Build the Tools That Build the Future")**  
> An AI-powered Pre-Deployment Impact, Chaos Testing & Self-Healing Code Studio built with **Google Antigravity**, **Next.js (App Router)**, and the **Google Gemini API (`@google/genai`)**.

BlastRadius AI moves AI beyond simple code generation into the **entire software engineering lifecycle**—catching breaking changes, security exploits, concurrency races, and edge-case bugs **before code is merged or deployed**.

---

## Challenge 4 Alignment Matrix

| Problem Requirement | BlastRadius AI Capability | Exact Source File(s) |
| :--- | :--- | :--- |
| **Develop** | Dual-mode diff & single-file editor, SSRF-hardened GitHub raw file import, and interactive **Impact Map** (Mermaid.js dependency graph + breaking-change detection) across TypeScript, Python, JavaScript, Go, and Java. | [InputCommandPane.tsx](src/components/InputCommandPane.tsx), [CodeEditorPanel.tsx](src/components/CodeEditorPanel.tsx), [GithubImportBox.tsx](src/components/GithubImportBox.tsx), [BlastMapTab.tsx](src/components/tabs/BlastMapTab.tsx), [MermaidDiagram.tsx](src/components/MermaidDiagram.tsx) |
| **Test** | **Adversarial Chaos Fuzzer** synthesizing concrete exploit vectors (SQLi, path traversal, AB-BA deadlocks, `alg:none` JWT bypass, TOCTOU races) plus runnable **Vitest / Pytest / `go test` / JUnit 5** regression test suites. | [ChaosFuzzerTab.tsx](src/components/tabs/ChaosFuzzerTab.tsx), [UnitTestsTab.tsx](src/components/tabs/UnitTestsTab.tsx), [gemini-schema.ts](src/lib/gemini-schema.ts), [scenarios/](src/lib/scenarios/index.ts) |
| **Maintain** | **Auto-Fix Diff** producing hardened replacement code paired with an exact LCS **Side-by-Side Diff**, plus a 4-category **Readiness Check** (Security, Complexity, Error Handling, Maintainability). | [SideBySideDiff.tsx](src/components/SideBySideDiff.tsx), [diff-lcs.ts](src/lib/diff-lcs.ts), [diff.ts](src/lib/diff.ts), [ReadinessTab.tsx](src/components/tabs/ReadinessTab.tsx) |
| **Deploy** | Animated **Risk Score (0–100)**, **Merge Gatekeeper Verdict** (`SAFE TO MERGE`, `NEEDS REVIEW`, `BLOCK DEPLOY`), one-click **PR Report (`.md`)** & **CI Gate (`.yml`)** export, plus repository CI automation. | [TelemetryHeader.tsx](src/components/TelemetryHeader.tsx), [RiskGauge.tsx](src/components/RiskGauge.tsx), [report.ts](src/lib/report.ts), [.github/workflows/ci.yml](.github/workflows/ci.yml) |
| **AI Beyond Code Generation** | Single structured JSON Gemini pass (`@google/genai`) driving all 5 lifecycle views (`Develop → Test → Maintain → Deploy`), backed by deterministic scenario-aware Demo Mode fallback and per-IP rate limiting. | [gemini.ts](src/lib/gemini.ts), [gemini-parser.ts](src/lib/gemini-parser.ts), [simulate/route.ts](src/app/api/simulate/route.ts), [rate-limit.ts](src/lib/rate-limit.ts), [LifecycleBar.tsx](src/components/LifecycleBar.tsx) |

---

## Architecture Overview

```mermaid
flowchart LR
  UI["Split-Pane Studio UI\n(Plus Jakarta Sans + JetBrains Mono)"] --> Hook["useBlastRadiusSimulation Hook"]
  Hook -->|"POST /api/fetch-github\n(Rate-Limited + SSRF Allowlist)"| GH["raw.githubusercontent.com"]
  Hook -->|"POST /api/simulate\n(Rate-Limited + 50 KB Guard)"| API["Next.js Route Handler"]
  API -->|"GEMINI_API_KEY present"| Gemini["@google/genai\nSingle Structured JSON Call"]
  API -->|"No API key / Fallback"| Demo["Scenario-Aware Demo Engine\n(8 Multi-Language Scenarios)"]
  Gemini --> Tabs["4-Stage Lifecycle Studio + CI Gate Export"]
  Demo --> Tabs
```

---

## CI/CD Pipeline Invocation (`curl`)

Engineering teams can call `POST /api/simulate` directly from GitHub Actions or any CI/CD runner to enforce automated pre-deployment gates:

```bash
verdict=$(curl -sS -X POST "https://your-blastradius-app.vercel.app/api/simulate" \
  -H "Content-Type: application/json" \
  -d '{"language":"TypeScript","beforeCode":"","afterCode":"export const total = (p: number, q: number) => p * q;"}' \
  | jq -r 'if .summary.gateStatus == "BLOCK DEPLOY" then "BLOCK_DEPLOY" elif .summary.gateStatus == "NEEDS REVIEW" then "NEEDS_REVIEW" else "SAFE_TO_MERGE" end')

echo "BlastRadius verdict: $verdict"
if [ "$verdict" = "BLOCK_DEPLOY" ]; then
  exit 1
fi
```

You can also click **Copy CI Gate (.yml)** in the studio header to copy a complete `.github/workflows/blastradius-gate.yml` workflow ready for any repository.

---

## 8 Built-In Multi-Language Scenarios

1. **Stripe Payment Webhook Refactor** (`TS`) — TOCTOU idempotency race & missing HMAC signature check.
2. **JWT Auth Middleware Change** (`TS`) — Header-spoofed admin bypass, `jwt.decode()` fallback & role escalation.
3. **E-Commerce Cart Pricing Engine** (`PY`) — IEEE-754 float drift, negative quantity credit exploit & `>100%` discount inversion.
4. **SQL User Search API** (`PY`) — f-string SQL injection & missing `LIMIT`/`OFFSET` pagination (DoS).
5. **Redis Rate Limiter Middleware** (`JS`) — Unhandled Redis outage crash & non-atomic `GET`/`SET` counter race.
6. **Concurrent Bank Transfer Service** (`GO`) — AB-BA mutex lock-ordering deadlock & negative transfer amount theft.
7. **File Upload & Avatar Processor** (`TS`) — `../` path traversal overwrite & missing MIME/size validation.
8. **Order Inventory Reservation** (`JAVA`) — `NullPointerException` on unknown SKU & concurrent oversell race.

---

## Google Tools & AI Pipeline

- **Google Antigravity:** Used to architect, modularize, harden, and test the full-stack Next.js studio.
- **Google Gemini API (`@google/genai`):** Called strictly server-side in `src/lib/gemini.ts` using one structured JSON generation request (`responseMimeType: "application/json"` + `responseSchema`).
- **Resilient Demo Mode:** When `GEMINI_API_KEY` is omitted, `/api/simulate` automatically switches to deterministic scenario-aware Demo Mode (`mode: "demo"`).

---

## Security & Accessibility

- **Zero Client Secret Exposure:** `GEMINI_API_KEY` is read strictly inside Node.js server routes.
- **SSRF Protection & Rate Limiting:** `/api/fetch-github` allowlists only `https://raw.githubusercontent.com/`, disables redirects (`redirect: "error"`), enforces a 50 KB size cap, and applies per-IP rate limiting alongside `/api/simulate`.
- **XSS & Safe SVG Rendering:** Zero `dangerouslySetInnerHTML`; Mermaid runs with `securityLevel: "strict"`, directive filtering, DOM-parsed SVG sanitization, and security headers in `next.config.ts`.
- **WCAG AA & Keyboard Accessibility:** Semantic `<header>`, `<nav>`, `<main>`, `<section>` landmarks, `aria-live="polite"` status updates, full WAI-ARIA `tablist`/`tab`/`tabpanel` keyboard navigation, and focusable (`tabIndex={0}`) scrollable code/diff regions.

---

## Local Setup & Verification

```bash
# 1. Install dependencies
npm install

# 2. Optional: configure live Gemini API key (Demo Mode works without it)
cp .env.example .env.local

# 3. Run locally
npm run dev

# 4. Run full verification suite
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Vercel Deployment

1. Push the repository to GitHub (`.gitignore` excludes `.env*`, `node_modules`, and `.next`).
2. Import the project into [Vercel](https://vercel.com/new) (Next.js preset).
3. Optionally set `GEMINI_API_KEY` in **Project Settings → Environment Variables**.
4. Deploy.
