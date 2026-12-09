# BlastRadius AI

> **Challenge 4 — Developer Tools & AI Engineering ("Build the Tools That Build the Future")**  
> An Obsidian-Themed Pre-Deployment Impact, Chaos Testing & Self-Healing Code Studio powered by **Google Antigravity** and the **Google Gemini API (`@google/genai`)**.

BlastRadius AI moves AI beyond simple code generation into the **full engineering verification lifecycle**: before a pull request merges, it maps downstream blast radius, synthesizes adversarial chaos exploits, generates a side-by-side self-healing security patch, writes targeted regression tests, and audits production readiness in a single structured server-side Gemini inference pass.

---

## Key Capabilities

1. **Dual-Mode Engineering Input**
   - **Mode A (Code Diff & Single File):** Compare `Before` vs. `After` code diffs or audit standalone files across **TypeScript, Python, JavaScript, Go, and Java**.
   - **Mode B (SSRF-Hardened GitHub Raw Import):** Fetch public files directly from GitHub with strict server-side allowlisting (`https://raw.githubusercontent.com/` only, redirects disabled, 50 KB cap).
   - **3 One-Click Production Scenarios:**
     - *Stripe Payment Webhook Refactor* — hidden TOCTOU race condition & missing HMAC signature check
     - *JWT Auth Middleware Change* — header-spoofed admin bypass, `jwt.decode()` fallback & role escalation
     - *E-Commerce Cart Pricing Engine* — IEEE-754 float drift, negative quantity credits & `>100%` discount inversion

2. **Executive Deployment Telemetry & Gatekeeper**
   - Animated **Risk Score Gauge (`0–100`)**, **Merge Gatekeeper Badge** (`SAFE TO MERGE`, `NEEDS REVIEW`, `BLOCK DEPLOY`), and live counters for Breaking Changes, Chaos Exploits, and Production Readiness checks.
   - One-click **Export PR Report (`.md`)** generating a clean GitHub-flavored Markdown engineering review.

3. **Five Interactive Engineering Lifecycle Tabs** (WAI-ARIA accessible with Left/Right/Home/End keyboard navigation):
   - **Blast Radius Map:** Interactive dark-themed **Mermaid.js** dependency & failure topology graph (with sanitized syntax/SVG + safe text fallback) and structured breaking-change breakdown.
   - **Adversarial Chaos Fuzzer:** Concrete edge-case & exploit vectors (TOCTOU races, `alg:none` tokens, negative quantities, NaN/null traps) with severity ratings.
   - **Self-Healing Patch:** Visual red/green line-by-line side-by-side diff comparing submitted code against the hardened AI patch, with one-click Copy Patch.
   - **Regression Test Suite:** Ready-to-run **Vitest** or **Pytest** regression tests targeting the discovered chaos vectors.
   - **Production Readiness:** Pass/Fail audit across **Security**, **Complexity**, **Error Handling**, and **Maintainability**.

4. **Resilient Demo Mode**
   - When `GEMINI_API_KEY` is omitted, `/api/simulate` serves deterministic, scenario-aware simulation data with a `Demo Mode` indicator so the studio works out of the box without crashing.

---

## Google Tools Used

- **Google Antigravity:** Agentic engineering environment used to architect, implement, test, and verify the full-stack Next.js application.
- **Google Gemini API (`@google/genai`):** Server-side structured JSON generation (`responseMimeType: "application/json"` + strict `responseSchema`) in `src/lib/gemini.ts` producing all 5 lifecycle views in one efficient inference call.

---

## Architecture Overview

```text
src/
├── app/
│   ├── api/
│   │   ├── fetch-github/route.ts   # SSRF-hardened raw.githubusercontent.com proxy
│   │   └── simulate/route.ts       # Validated server-side Gemini / Demo Mode endpoint
│   ├── globals.css                 # Pitch-black #050507 obsidian theme & ambient glow
│   ├── layout.tsx                  # Root metadata & dark shell
│   └── page.tsx                    # Server-rendered initial scenario hydration
├── components/
│   ├── BlastRadiusStudio.tsx       # Responsive split-pane command center + aria-live status
│   ├── InputCommandPane.tsx        # Scenarios, Diff/Single/GitHub input modes, language selector
│   ├── LifecycleTabs.tsx           # Full WAI-ARIA 5-tab engineering lifecycle inspector
│   ├── MermaidDiagram.tsx          # Sanitized Mermaid.js renderer + safe text fallback
│   ├── RiskGauge.tsx               # Animated SVG risk score gauge (0-100)
│   ├── SideBySideDiff.tsx          # Memoized red/green LCS side-by-side diff viewer
│   └── TelemetryHeader.tsx         # Merge gate badge, counters & .md PR report exporter
├── lib/
│   ├── demo-fallback.ts            # Scenario-aware resilient Demo Mode engine
│   ├── diff.ts                     # LCS line-by-line & side-by-side diff algorithm
│   ├── gemini.ts                   # Server-only @google/genai client & response parser
│   ├── mermaid.ts                  # Mermaid directive & SVG sanitizer + text fallback
│   ├── report.ts                   # Markdown PR review report generator
│   ├── scenarios.ts                # 3 realistic production failure scenarios
│   └── validation.ts               # Strict input bounds & SSRF URL allowlist validator
└── types/
    └── analysis.ts                 # Strict TypeScript contracts (zero `any`)
```

---

## Security & Accessibility Highlights

- **Zero Client Secret Exposure:** `GEMINI_API_KEY` is read exclusively in server-side Node routes (`src/lib/gemini.ts`).
- **SSRF Defense-in-Depth:** `/api/fetch-github` strictly enforces `https://`, exact hostname `raw.githubusercontent.com`, no credentials/custom ports, no `..` traversal, `redirect: "error"`, 8s timeout, and a 50 KB byte limit.
- **XSS & Injection Prevention:** No `dangerouslySetInnerHTML`; Mermaid diagrams run with `securityLevel: "strict"`, directive sanitization, and DOM-parsed SVG sanitization alongside security headers in `next.config.ts`.
- **WCAG AA/AAA & Keyboard First:** Semantic `<header>`, `<nav>`, `<main>`, `<section>` landmarks, `aria-live="polite"` announcements, visible `#22D3EE` focus rings, and full WAI-ARIA `tablist`/`tab`/`tabpanel` keyboard navigation.

---

## Local Setup & Commands

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment (Optional for Live Gemini Mode)

Copy `.env.example` to `.env.local` and add your Gemini API key (leave empty to run in Demo Mode):

```bash
cp .env.example .env.local
# GEMINI_API_KEY=your_google_gemini_api_key
```

### 3. Run Development Server

```bash
npm run dev
```

Open `http://localhost:3000`.

### 4. Run Tests, Typecheck & Production Build

```bash
npm test
npm run typecheck
npm run build
```

---

## Vercel Deployment

1. Push this repository to GitHub (`.gitignore` excludes `.env*`, `node_modules`, and `.next`).
2. Import the repository in [Vercel](https://vercel.com/new) (Framework Preset: **Next.js**).
3. Add `GEMINI_API_KEY` in **Project Settings → Environment Variables** (optional — the app gracefully falls back to Demo Mode if omitted).
4. Click **Deploy**.
