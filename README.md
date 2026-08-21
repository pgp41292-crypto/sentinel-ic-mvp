# Sentinel-IC — Insider Control-Circumvention Sentinel

An MVP prototype fraud-control tool for a bank's Fraud Risk / Financial Crime Unit. It watches
the *exceptions*, not the happy path: maker-checker bypasses, authorization overrides, and
instructions that don't match what actually executed on institutional deposit accounts.

Built from the PRD: modeled on the Chandigarh reference incident (Feb 2026), where a government
customer's funds — mandated for a fixed deposit — were diverted by an insider who bypassed
maker-checker, and the bank only found out when the customer complained.

**This is a synthetic-data prototype.** Every account, transaction, and person in it is fictional.
It has no connection to any production banking system.

## The design boundary (read this first)

This is the load-bearing decision in the whole system, and it's enforced in code, not just in
prompting:

- **Deterministic rules + traditional ML/graph analytics detect and hold.** Maker-checker
  override capture, mandate-to-execution matching, behavioral anomaly scoring (z-score
  heuristic), and beneficiary graph linkage are all plain TypeScript — no model calls, fully
  reproducible, every weight traceable to a line of code. See `lib/rulesEngine.ts`,
  `lib/anomalyScoring.ts`, `lib/graphEngine.ts`.
- **GenAI only narrates, explains, and drafts.** There is exactly one LLM call in the whole app
  (`lib/narrator.ts`), made *after* a case is fully assembled by the deterministic core. It
  receives a read-only evidence bundle and returns text. It has no database handle, no
  tool/function-calling definitions, and no code path can let it change a risk score, a case
  status, or a disposition. Every factual claim it makes must cite an evidence-record id
  ("cite-or-omit") — and the app does not just trust that; `generateNarrative` mechanically
  strips any claim citing an id that isn't actually in the case's evidence bundle before it's
  ever shown.
- **The app works completely without an API key.** Detection, the ranked case queue, the
  evidence bundle, dispositions, segregation-of-duties enforcement, and the audit trail are all
  deterministic and unaffected. Only the "Generate narrative" button is disabled, with a clear
  "narrative unavailable" message.
- **Prevention is never AI-driven.** Nothing in this MVP auto-blocks or auto-approves a
  transaction (FR-8's deterministic hold is out of scope for this build). A named human always
  disposes of a case.

## What's implemented

| PRD requirement | Where |
|---|---|
| FR-1 Circumvention event capture + mandatory justification | `lib/rulesEngine.ts` (`evaluateOverrideEvent`) |
| FR-2 Mandate-to-execution matching | `lib/rulesEngine.ts` (`matchMandateToExecution`) |
| FR-3 Behavioral anomaly scoring, with top-feature attribution | `lib/anomalyScoring.ts` |
| FR-4 Graph / beneficiary network detection | `lib/graphEngine.ts` |
| FR-5 Case assembly & ranking | `lib/caseAssembler.ts` |
| FR-6 GenAI case narrative, cite-or-omit, advisory only | `lib/narrator.ts`, `app/api/cases/[id]/narrate` |
| FR-7 Analyst workbench: queue, drill-down, disposition, SoD | `app/queue`, `app/cases/[id]`, `lib/sod.ts` |
| FR-9 Immutable, hash-chained audit trail + replay | `lib/audit.ts`, `app/audit`, `app/api/audit/*` |

FR-8 (deterministic hold + human release) is documented in the PRD as a "could have" and is not
built in this MVP; the human-authority boundary it would enforce (hold ≠ block, release always
human) is already reflected in how dispositions work.

## The seeded demo scenario

`lib/seedData.ts` is the single source of truth — hardcoded, reproducible, never generated at
runtime:

1. **ACC-9001 (Haryana State Treasury)** — ₹58,00,00,000 arrives mandated as a 366-day FD.
   Ravi Menon (ops staff) bypasses maker-checker and transfers the full amount to "Metro Infra
   Holdings Pvt Ltd" instead. No FD is ever booked. The mandate-match rule fires a *diversion*
   exception, the override rule fires on the bypass (with a weak, unverifiable justification),
   the anomaly scorer flags Ravi Menon's activity, and the graph engine finds he's linked to the
   beneficiary and a second shell-like entity. **Risk score ≈ 97/100 — ranks #1.**
2. **ACC-9004 (Coastal Logistics)** — mandate is honored correctly, but Ravi Menon accessed the
   account after-hours without a real business justification. No mandate violation, but still a
   monitored override event, and it feeds his cross-account anomaly score. **Risk score ≈ 60.**
3. **ACC-9003 (XYZ Renewable Infra)** — an authorization-limit override occurred, but it was
   well-justified and already independently reviewed by Internal Audit. Mandate still matches.
   **Risk score ≈ 24 — present, but clearly deprioritized.**
4. **ACC-9002 (Punjab Municipal Corp)** — completely clean: mandate captured, FD placed
   correctly, no override. **No case is created at all** — the system stays quiet on the happy
   path.

Open **`/demo`** for a guided, step-by-step walkthrough of scenario 1 using the system's actual
live output.

### Segregation of duties (SoD), demonstrated

The top-nav "Viewing as" picker lets you switch persona (no real auth in this prototype). Switch
to **Ravi Menon** and try to clear or escalate `CASE-ACC-9001` from the case page — the request
is rejected by the server (`lib/sod.ts`, enforced in the `/api/cases/[id]/disposition` route),
because he's the subject of that case. Switch to **Priya Sharma** (Fraud Analyst) or **Anjali
Rao** (Investigations Lead) to record a real disposition. The blocked attempt is itself logged to
the audit trail as `sod-violation-blocked`.

## Running locally

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The app works immediately with zero configuration — the demo dataset
seeds itself on first request.

### Environment variables

Copy `.env.local.example` to `.env.local` if you want the AI narrative panel to work:

```bash
cp .env.local.example .env.local
```

| Variable | Required? | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | No | Enables the GenAI case-narrative panel (FR-6). Without it, the app runs fully — detection, the case queue, dispositions, SoD, and the audit trail are all unaffected — and the narrative panel shows "narrative unavailable." |
| `ANTHROPIC_MODEL` | No | Overrides the model used for narration (defaults to `claude-sonnet-5`). |

## How the data store works (and its limits)

There's no database. `lib/store.ts` holds everything in memory, seeded deterministically from
`lib/seedData.ts` on first access and kept on `globalThis` so it survives repeated requests
within the same warm server process — the same pattern commonly used in Next.js dev to avoid
reconnecting on every request.

**This is a demo-appropriate store, not a production one.** On Vercel specifically:
serverless functions are stateless, so a cold start or a redeploy resets the store back to the
seed. Within one warm instance, dispositions and generated narratives persist for the length of
that instance's lifetime; different requests can in principle land on different instances. This
matches the PRD's own prototype constraint ("runs on synthetic/replayed data, no production
connections") — a real deployment would back this with a proper database and an append-only,
tamper-evident audit store (e.g. WORM storage or an external anchoring service), not
`globalThis`.

Use the **"Reset demo data"** button on the case queue page to restore the seeded scenario at any
time.

## Deploying to GitHub + Vercel

### 1. Push to GitHub

If you have the `gh` CLI installed and authenticated:

```bash
cd sentinel-ic
gh repo create sentinel-ic --private --source=. --remote=origin --push
```

Otherwise, create an empty repo on GitHub first (github.com/new, don't initialize it with a
README), then:

```bash
cd sentinel-ic
git remote add origin https://github.com/<your-username>/sentinel-ic.git
git branch -M main
git push -u origin main
```

### 2. Deploy to Vercel

1. Go to https://vercel.com/new and import the GitHub repo you just pushed.
2. Framework preset: Vercel will auto-detect **Next.js** — no build settings to change.
3. Before the first deploy (or any time after, under **Project → Settings → Environment
   Variables**), add:
   - `ANTHROPIC_API_KEY` — your Anthropic API key, scoped to Production (and Preview if you want
     narration in preview deployments too).
   - Optionally `ANTHROPIC_MODEL` if you want a non-default model.
4. Deploy. No database, no other external services, and no build configuration are required.
5. If you skip step 3, the app still deploys and works fully — only the narrative panel will show
   "narrative unavailable."

No secrets are committed to this repo: `.env.local` is gitignored, and `.env.local.example`
contains only a blank placeholder.

## Project structure

```
lib/
  types.ts            shared data model
  seedData.ts          the synthetic scenario + noise accounts (hardcoded, reproducible)
  users.ts              synthetic actor directory (for the persona switcher / SoD demo)
  rulesEngine.ts        FR-1 override capture, FR-2 mandate-to-execution matching (deterministic)
  anomalyScoring.ts      FR-3 z-score behavioral anomaly heuristic
  graphEngine.ts         FR-4 beneficiary/entity graph linkage
  caseAssembler.ts        FR-5 combines the above into ranked cases with evidence bundles
  audit.ts                FR-9 hash-chained append-only audit log
  sod.ts                   segregation-of-duties enforcement (server-side, not just UI)
  narrator.ts               FR-6 the one GenAI call — read-only, cite-or-omit, advisory only
  store.ts                   in-memory data store (see "How the data store works" above)
app/
  page.tsx                    landing page
  demo/page.tsx                 guided walkthrough of the seeded fraud scenario
  queue/page.tsx                 analyst workbench: ranked case queue
  cases/[id]/page.tsx             case drill-down: evidence, narrative, disposition, SoD
  audit/page.tsx                   audit trail + replay, with chain-integrity verification
  api/                              serverless routes backing all of the above
components/                          shared UI (evidence bundle, narrative panel, disposition
                                      form, risk pill, inline "what does this mean" explainers)
```

## Regenerating / extending the scenario

Everything downstream of `lib/seedData.ts` is a pure function of its contents — add an account,
mandate, transaction, override, or graph edge there and the rules engine, anomaly scorer, graph
engine, and case assembler will pick it up automatically on the next store reset. There's no
separate "training" step because nothing in the deterministic core is learned; the anomaly
baselines are fixed constants in `lib/anomalyScoring.ts`, documented there as such.
