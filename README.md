# BlastRadius AI

> **Challenge 4 — Developer Tools & AI Engineering ("Build the Tools That Build the Future")**  
> An AI-powered Pre-Deployment Impact, Chaos Testing & Self-Healing Code Studio built with **Google Antigravity**, **Next.js (App Router)**, and the **Google Gemini API (`@google/genai`)**.

BlastRadius AI puts AI to work across the **entire software engineering lifecycle**—helping teams catch breaking changes, security exploits, concurrency races, and edge-case bugs **before code reaches production**.

---

## Alignment with Challenge 4 Lifecycle Phases

| Lifecycle Phase | How BlastRadius AI Transforms It |
| :--- | :--- |
| **1. Develop** | Inspects `Before` vs. `After` code diffs, single files, or SSRF-validated GitHub raw URLs across **TypeScript, Python, JavaScript, Go, and Java**; synthesizes a **Self-Healing Patch** with a side-by-side red/green diff. |
| **2. Test** | Runs an **Adversarial Chaos Fuzzer** generating concrete exploit payloads (SQLi, path traversal, AB-BA deadlocks, `alg:none` JWT bypasses, TOCTOU races) and outputs runnable **Vitest / Pytest / `go test` / JUnit 5** regression suites. |
| **3. Maintain** | Builds an interactive **Mermaid.js Blast Radius Map** highlighting affected callers and breaking contract changes alongside a **Production Readiness Check** across Security, Complexity, Error Handling, and Maintainability. |
| **4. Deploy** | Computes an animated **Risk Score (0–100)** and **Merge Gatekeeper Verdict** (`SAFE TO MERGE`, `NEEDS REVIEW`, `BLOCK DEPLOY`), exporting a complete **PR Review Report (`.md`)** with a ready-to-paste **GitHub Actions CI/CD Gate** workflow. |

---

## Architecture Overview

```mermaid
flowchart LR
  UI["Split-Pane Studio UI\n(Plus Jakarta Sans + JetBrains Mono)"] --> Hook["useBlastRadiusSimulation Hook"]
  Hook -->|"POST /api/fetch-github\n(Rate-Limited + SSRF Allowlist)"| GH["raw.githubusercontent.com"]
  Hook -->|"POST /api/simulate\n(Rate-Limited + 50 KB Guard)"| API["Next.js Route Handler"]
  API -->|"GEMINI_API_KEY present"| Gemini["@google/genai\nSingle Structured JSON Call"]
  API -->|"No API key / Fallback"| Demo["Scenario-Aware Demo Engine\n(8 Multi-Language Scenarios)"]
  Gemini --> Tabs["5 Lifecycle Views + Markdown CI Gate Export"]
  Demo --> Tabs
```

### Module Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── fetch-github/route.ts    # SSRF-hardened, rate-limited GitHub raw proxy
│   │   └── simulate/route.ts        # Rate-limited Gemini / Demo Mode endpoint
│   ├── globals.css                  # Deep Midnight Slate (#080A0F) theme & Mermaid SVG CSS
│   ├── layout.tsx                   # Plus Jakarta Sans + JetBrains Mono via next/font/google
│   └── page.tsx                     # Server-hydrated initial scenario studio
├── hooks/
│   └── useBlastRadiusSimulation.ts  # Extracted client simulation, scenario & GitHub state hook
├── components/
│   ├── BlastRadiusStudio.tsx        # Responsive split-pane layout & aria-live announcements
│   ├── GithubImportBox.tsx          # SSRF-allowlisted raw GitHub URL importer
│   ├── InputCommandPane.tsx         # Dual-mode input controls & language selector
│   ├── LifecycleTabs.tsx            # WAI-ARIA 5-tab controller (Left/Right/Home/End nav)
│   ├── MermaidDiagram.tsx           # Sanitized Mermaid.js renderer + text fallback
│   ├── RiskGauge.tsx                # Animated radial SVG risk gauge (0-100)
│   ├── ScenarioPicker.tsx           # Scrollable 8-scenario selector with language badges
│   ├── SideBySideDiff.tsx           # Memoized LCS side-by-side diff viewer
│   ├── TelemetryHeader.tsx          # Merge gatekeeper, counters & PR report export
│   └── tabs/                        # Focused tab panels (BlastMap, ChaosFuzzer, UnitTests, Readiness)
├── lib/
│   ├── gemini-schema.ts             # Prompt builder & strict JSON response schema
│   ├── gemini-parser.ts             # Normalized Gemini JSON parser & bounds clamping
│   ├── gemini.ts                    # Server-only @google/genai client with Demo fallback
│   ├── diff.ts                      # LCS line-by-line & side-by-side diff algorithm
│   ├── mermaid.ts                   # Mermaid directive/SVG sanitizer & text fallback
│   ├── rate-limit.ts                # In-memory per-IP rate limiter for API routes
│   ├── report.ts                    # Markdown PR report + GitHub Actions gate exporter
│   ├── validation.ts                # Request size caps, language checks & SSRF validator
│   └── scenarios/                   # Modular 8-scenario catalog & mock report builders
└── types/
    └── analysis.ts                  # Strict TypeScript domain contracts (zero `any`)
```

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

- **Google Antigravity:** Used to design, modularize, harden, and test the full-stack studio.
- **Google Gemini API (`@google/genai`):** Called strictly server-side in `src/lib/gemini.ts` using a single structured JSON generation request (`responseMimeType: "application/json"` + `responseSchema`).
- **Resilient Demo Mode:** When `GEMINI_API_KEY` is omitted, `/api/simulate` automatically switches to deterministic scenario-aware Demo Mode (`mode: "demo"`) so every workflow works out of the box.

---

## Security & Accessibility

- **Zero Client Secret Exposure:** `GEMINI_API_KEY` is accessed strictly inside Node.js server routes.
- **SSRF Protection & Rate Limiting:** `/api/fetch-github` allowlists only `https://raw.githubusercontent.com/`, disables redirects (`redirect: "error"`), enforces a 50 KB size cap, and applies per-IP rate limiting alongside `/api/simulate`.
- **XSS & Safe SVG Rendering:** Zero `dangerouslySetInnerHTML`; Mermaid runs with `securityLevel: "strict"`, directive filtering, DOM-parsed SVG sanitization, and security headers in `next.config.ts`.
- **WCAG AA & Keyboard Accessibility:** Semantic `<header>`, `<nav>`, `<main>`, `<section>` landmarks, `aria-live="polite"` status updates, full WAI-ARIA `tablist`/`tab`/`tabpanel` keyboard navigation, and focusable (`tabIndex={0}`) scrollable code/diff regions.

---

## Local Setup & Verification

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment (Optional for Live Gemini)

```bash
cp .env.example .env.local
# Optional: set GEMINI_API_KEY=your_key (leave empty for Demo Mode)
```

### 3. Run Locally

```bash
npm run dev
```

Open `http://localhost:3000`.

### 4. Verify Typecheck, Lint, Tests & Production Build

```bash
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
