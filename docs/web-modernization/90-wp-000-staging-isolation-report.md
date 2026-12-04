# WP-000 — Modernization Readiness & Staging Isolation

**Date:** 2025-12-02  
**Package:** WP-000 (verification + documentation only — **no infrastructure changes**)  
**Repository baseline:**

| Item | Value |
|------|--------|
| Branch | `web-modernization` |
| HEAD | `0ea1a4143053f9ad70215fcb040345efa139d189` |
| CHECKPOINT-02 implementation SHA | `7a8b1a9bc8a0e06e89c98e347cbb919c316c6305` |
| Modernization program baseline | `f6ecada81beabd47547b0abdc81b19d8e669313f` |
| Working tree | **Clean** |
| Pushed | **Yes** — local `origin/web-modernization` matches HEAD (0 commits ahead at inspection) |

**This report does not constitute formal Pass 1 closure, staging sign-off, or authorization to run authenticated mutations on production.**

---

## Executive summary

A **dedicated, verified staging island for Pass 1 RTV is not established**. Repository runbooks describe staging project `hxlcvffvyadlxcsqxxoy`, but **operational evidence** (Vercel environment scopes, production HTML Supabase host, Supabase org project list) indicates **Vercel Preview deployments likely use the same Supabase project as production** (`fobudrkniacatvilbofw`). The `web-modernization` branch **does** receive public Vercel Preview URLs.

**Native iOS production** remains pointed at `https://www.tradetraxs.com` (BFF) and is **not** replaced by web previews.

| Decision axis | Result |
|---------------|--------|
| Vercel deployment isolation | **Partial** |
| Supabase project isolation | **Unverified** (likely **not isolated** on Preview) |
| Authentication isolation | **Unverified** |
| Storage & realtime isolation | **Unverified** |
| External integration isolation | **Partial** (mostly **C — production-connected** for Preview) |
| Staging schema readiness | **Unverified** |
| Authenticated runtime testing readiness | **C — Not ready** |

Detail matrices: [91](./91-environment-and-integration-verification-matrix.md), fixtures: [92](./92-staging-test-account-and-fixture-plan.md), RTV authorization: [93](./93-runtime-verification-authorization-matrix.md).

---

## 1. Vercel environment (evidence-based)

| Item | Confirmed | Method | Date |
|------|-----------|--------|------|
| Project name | `tradetraxs` | `vercel project ls` | 2025-12-02 |
| Production URL | `https://www.tradetraxs.com` | Vercel CLI inspect | 2025-12-02 |
| Production branch alias | `tradetraxs-git-main-ascendlyautomations-projects.vercel.app` | production inspect aliases | 2025-12-02 |
| Production deployment (sample) | `dpl_BGfgcaSdMeTVGq3k9FtYmNgW9h6E` (Ready, target production) | `vercel inspect www.tradetraxs.com` | 2025-12-02 |
| Modernization preview | `tradetraxs-git-web-modernization-ascendlyautomations-projects.vercel.app` | `vercel inspect` preview deployment `g1p18xdk8` | 2025-12-02 |
| Push → preview | **Yes** — recent Preview builds on `web-modernization` | `vercel ls tradetraxs` | 2025-12-02 |
| Preview accessibility | **Public URL** (no deployment-protection evidence in repo; Vercel SSO not confirmed) | URL + CLI | 2025-12-02 |
| `vercel.json` env | **None** — crons only | repo read | 2025-12-02 |
| Env var scopes | `NEXT_PUBLIC_SUPABASE_*` + `SUPABASE_SERVICE_ROLE_KEY` → **Development, Preview, Production** (shared scope) | `vercel env ls` | 2025-12-02 |
| `NEXT_PUBLIC_BACKEND_V2_*` | **Production only** (not Preview/Development in Vercel) | `vercel env ls` | 2025-12-02 |
| Stripe / Resend / OpenAI | **Production + Preview** (shared) | `vercel env ls` | 2025-12-02 |
| LiveKit secrets | **Production** (+ `LIVEKIT_URL` also Development) | `vercel env ls` | 2025-12-02 |

**Implication:** Preview deployments inherit **production-class** Supabase and Stripe server credentials unless Preview-specific overrides exist not visible in naming. Treat Preview RTV with auth as **production-data risk** until PO proves otherwise.

**Uncertainty:** Exact `NEXT_PUBLIC_SUPABASE_URL` value on Preview was **not** extracted (no harmless CLI getter; SSR login page did not embed ref in initial HTML). Production marketing shell embeds **`fobudrkniacatvilbofw`** (HTTP GET `www.tradetraxs.com`).

---

## 2. Supabase project mapping

| Role | Documented ref | Verified operational? |
|------|----------------|------------------------|
| Production | `fobudrkniacatvilbofw` | **Yes** — Supabase MCP `list_projects`, prod HTML, `supabase/staging/README.md` |
| Staging candidate (legacy clone doc) | `hxlcvffvyadlxcsqxxoy` | **Unverified** — separate project; not in MCP org list |
| **Supabase preview branch `staging` (PO 2025-12-02)** | `vasclfbyzwlhngbiwiaq` | **Verified** — empty `public`, `MIGRATIONS_FAILED`; recovery plan [94-wp-000a](./94-wp-000a-staging-branch-schema-recovery-investigation.md) |
| Local dev | Operator `.env.local` (gitignored) | **Not inspected** |

**Client paths (all use `NEXT_PUBLIC_SUPABASE_URL` at runtime):**

- Browser: `lib/supabaseClient.ts`
- Server user context: `app/api/_lib/getRouteUser.ts`
- Service role: `lib/supabaseServiceRole.ts` (**also** `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`)
- Middleware/guest: `lib/guestSessionServer.ts`
- Storage URL builders: `lib/storagePublicUrl.ts`, profile/feed/message components

**Guardrails in repo:** `supabase/staging/scripts/lib/project-guard.sh`, loadtest allowlist — **not proof** of deployed mapping.

---

## 3. Staging database readiness

| Check | Status |
|-------|--------|
| Local migrations in repo | **512** SQL files under `supabase/migrations/` |
| Staging DB schema parity | **Unverified** — no read-only DB access to `hxlcvffvyadlxcsqxxoy` in this run |
| Full-clone runbook | Documented — **not executed** in WP-000 |
| RPC / RLS / storage / realtime on staging | **Unverified** |

If Preview points at **production** Supabase, schema is current but **unsafe for mutation RTV**.

---

## 4. Authentication isolation

| Item | Finding |
|------|---------|
| OAuth redirect (Tradovate) | Hardcoded production `https://www.tradetraxs.com/api/integrations/tradovate/callback` (`tradovateOAuthCallback.ts`) |
| Native auth callback | `https://www.tradetraxs.com/api/auth/native-callback` |
| Staging auth URL checklist | `supabase/staging/docs/SIDE_EFFECT_GATES.md` — **PO/Ops action** |
| Preview sign-in | **Unverified** — risk of prod Auth if Supabase shared |

**Conclusion:** **Unverified** — cannot confirm isolated Auth without staging Supabase + staging Site URL + OAuth app separation.

---

## 5. Storage & realtime

Both follow the **active Supabase project** + bucket policies. No separate staging storage domain in code.

If Preview → production project: uploads and realtime channels are **production-connected** (**testing prohibited** without scrubbed clone + side-effect gates).

---

## 6. External integrations (summary)

See [91](./91-environment-and-integration-verification-matrix.md) for per-integration **A/B/C/D** classification.

**Highest risk on Preview today:** shared **Stripe**, **Supabase service role**, **broker** secrets, **LiveKit** (production-scoped), **AI** keys, **crons** in `vercel.json` if enabled on preview deployments.

---

## 7. Native iOS & shared BFF

- `AppConfiguration.swift`: default BFF `https://www.tradetraxs.com` for Debug/Staging/Production unless `API_BASE_URL` override in Secrets.
- iOS Supabase: `SecretsLoader` (plist/env) — **not** tied to Vercel Preview.
- **Marketing UITest/scheme** on `web-modernization` branch: still **merge-scope** item — exclude from web release train.

Web Preview RTV **does not** modify iOS production binaries; iOS MF-001 comparisons still hit **production** BFF unless a TestFlight build is repointed (separate authorization).

---

## 8. Feature flags

| Surface | Source defaults | Vercel Preview effective |
|---------|-----------------|--------------------------|
| Web client | `lib/backendV2/flags.ts` — feed/messages ON; others OFF | **Unverified** — B2 flags not in Preview env; localStorage overrides possible |
| Web production | Multiple `NEXT_PUBLIC_BACKEND_V2_*=1` on Production only | N/A |
| Repo sample | `vercel-backend-v2.env` (local reference, not deployed) | N/A |
| iOS Release | `BackendV2FeatureFlags.swift` — shipped ON set | Independent of web Preview |

---

## 9. Preserved open findings

FIND-03A-010, FIND-03A-013, MF-001, MF-016, IMP-18B entitlement PO decision, integrated RTV, native marketing merge scope — **remain open**.

---

## 10. WP-000 decision record

Formal staging sign-off requires **product owner + infrastructure owner** after remediation (separate package).

### Authenticated runtime testing readiness: **C — Not ready**

**Blockers:**

1. Prove Preview (or dedicated staging host) → **non-production** Supabase project.
2. Prove Stripe **test mode** + separate webhooks on staging/preview.
3. Complete staging side-effect gates (`SIDE_EFFECT_GATES.md`) if full clone used.
4. PO fixture creation authorization ([92](./92-staging-test-account-and-fixture-plan.md)).
5. Dedicated staging URL with deployment protection (recommended).

---

## 11. PO access checklist (missing evidence)

| # | Location | Need (redact secrets) | Blocks |
|---|----------|----------------------|--------|
| 1 | Vercel → Project `tradetraxs` → Settings → Environment Variables | Screenshot: `NEXT_PUBLIC_SUPABASE_URL` **values** scoped to Preview vs Production (show host only, e.g. `*.supabase.co`) | Supabase isolation |
| 2 | Supabase Dashboard → project `hxlcvffvyadlxcsqxxoy` | Confirm project exists, status, region; or confirm abandoned | Staging schema |
| 3 | Same → API Settings | Confirm anon/service keys used **only** on staging deploy | Server isolation |
| 4 | Supabase Auth → URL configuration (staging) | Site URL = staging host only | Auth isolation |
| 5 | Stripe Dashboard | Test vs live mode on Preview `STRIPE_SECRET_KEY` | Billing RTV |
| 6 | Vercel → Deployment Protection | Preview password / Vercel Authentication | Public preview risk |
| 7 | LiveKit Cloud / OBS | Staging project vs production for token routes | Broadcast RTV |

Do **not** paste keys into chat or git.

---

## 12. Related deliverables

- [91-environment-and-integration-verification-matrix.md](./91-environment-and-integration-verification-matrix.md)
- [92-staging-test-account-and-fixture-plan.md](./92-staging-test-account-and-fixture-plan.md)
- [93-runtime-verification-authorization-matrix.md](./93-runtime-verification-authorization-matrix.md)
- Supersedes operational detail in [75-mf-016-staging-readiness-assessment.md](./75-mf-016-staging-readiness-assessment.md) (historical preserved; MF-016 status updated in findings register via tracker)