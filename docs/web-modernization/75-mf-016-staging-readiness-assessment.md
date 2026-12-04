# MF-016 / WP-000 — Staging Readiness Assessment

**Date:** 2025-12-01 (initial) · **Superseded for operational conclusions by** [90-wp-000-staging-isolation-report](./90-wp-000-staging-isolation-report.md) (2025-12-02)  
**Historical audit-only** — no infra changes in either pass

## Current documented state

| Item | Evidence | Verified in BUILD-01? |
|------|----------|------------------------|
| Staging Supabase ref | `hxlcvffvyadlxcsqxxoy` | Doc only (`supabase/staging/README.md`) |
| Production Supabase ref | `fobudrkniacatvilbofw` (write forbidden on staging ops) | Doc only |
| Full-clone staging strategy | `supabase/staging/full-clone/README.md` | Not executed |
| Project guards | `supabase/staging/scripts/lib/project-guard.sh` | Not executed |
| Loadtest allowlist | `loadtest/.env.example` requires staging ref | Not executed |

**Gap (SEC-ENV-001):** No written sign-off that **Vercel preview/production** environment variables point to staging Supabase for non-prod deploys. `vercel.json` has no env; deployment mapping is **outside repo**.

---

## Preview / staging web

| Question | Status |
|----------|--------|
| Dedicated staging URL | **Unknown** — `LOADTEST_WEB_URL` placeholder `staging.example.com` in example env |
| Vercel preview branches | **Assumed** GitHub integration; **not documented** in `docs/web-modernization` |
| Local dev | `.env.local` present (gitignored) — **not inspected** (secrets) |

---

## Isolation checklist (proposed verification — PO/Ops)

| Domain | Safe testing requires | Current |
|--------|----------------------|---------|
| **Supabase DB** | Staging project ref in app env | **Unverified** for deployed previews |
| **Auth** | Staging users only | Loadtest users documented; prod accounts **unsafe** if misconfigured |
| **Feature flags** | `NEXT_PUBLIC_*` per environment | No prod flag changes on branch; **effective preview values unknown** |
| **Billing** | Stripe test mode / no live charges | **Not documented** — treat financial flows as **blocked** on unknown env |
| **Broker OAuth** | Staging redirect URIs | Tradovate/Rithmic routes exist — **do not connect prod brokers** without isolation proof |
| **LiveKit / OBS** | Staging LiveKit project | BFF under `app/api/livekit/*` — **assume prod-capable** until env proven |
| **iOS regression** | TestFlight / staging build against staging API | Marketing test scheme added on branch — separate from web env |

---

## Safe without production mutation (when env = staging)

- Read-only navigation, sign-in with **dedicated** test users  
- Dashboard/trades/calendar **reads**  
- Feed/profile **reads**  
- Messages **reads**  

**Avoid until gated:** broker connect, Stripe checkout, payout create, broadcast go-live, bulk import to prod-linked project, admin destructive actions.

---

## Proposed staging readiness plan (separate PO approval)

| Step | Owner | Output |
|------|-------|--------|
| 1 | Ops | Matrix: Vercel envs (Preview, Staging, Production) → Supabase URL, Stripe mode, LiveKit URL |
| 2 | Ops | Confirm preview uses `hxlcvffvyadlxcsqxxoy` or dedicated non-prod |
| 3 | Product | Register 2–3 **TraxPro** + **Free** staging accounts (emails in secure doc, not git) |
| 4 | Eng | Run `LOADTEST_ENV=staging` smoke (existing k6) after step 1 |
| 5 | Eng | RTV-01: document effective `NEXT_PUBLIC_BACKEND_V2_*` per env |
| 6 | PO | Sign **WP-000** in `09-implementation-progress.md` |

**MF-016 status (2025-12-02):** **WP-000B/000C** — staging schema baseline + platform alignment on `vasclfbyzwlhngbiwiaq`; `run-verify.sh baseline` pass; zero prod users/objects. Vercel Preview + app env matrix **still unverified**. Formal sign-off **partial** — DB baseline ready; hosting/env gates open. See [96](./96-staging-schema-parity-verification.md).