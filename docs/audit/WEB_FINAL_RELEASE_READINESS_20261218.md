# Web final release readiness — integrated candidate

**Updated:** 2026-12-20 (Phase 2B staging verification complete)  
**Branch:** `release/web-candidate-20261218-local`  
**Validated SHA:** `c0bda170` (Phase 2B; includes tour automation, appearance RPC client, staging scripts).  
**Prior baselines:** Phase 1 `5ba7d4e2`; Phase 2 start `37427828`.  
**Production git:** `origin/main` @ `038e5cc7` (unchanged).  
**Staging Supabase only:** `vasclfbyzwlhngbiwiaq`.

---

## Phase 2B summary

| Workstream | Outcome |
|------------|---------|
| Onboarding / tour | **Root cause:** stale 9-step automation vs **21-step** catalog. **Fixed** shared expectations + indices. **Passed** targeted + full walkthrough (desktop + mobile). |
| Appearance privacy | **Defect:** column `SELECT` leaked prefs across public profile rows. **Fixed** owner RPC + client fetch; **revoked** column `SELECT`. |
| Stripe (test mode) | Paywall **enabled temporarily** on staging; checkout session URL **created**; flag **restored** to `false`. Webhook/settlement **untested**. |
| App smoke | **Passed** desktop 1440, mobile 390, breakpoint 1023 (routes incl. psychology coach/analytics). |
| Security regressions | **Unchanged from Phase 2** (72 pass / 0 fail / 5 skip). |

**localhost:3000** — dev `.env.local`, not staging. **`:3001`** — staging Supabase + RC build for Phase 2B HTTP.

---

## Onboarding failure — root cause & resolution

**Symptom:** `onboarding-targeted-validation.mjs` timed out waiting for tour title `/accounts & timeframe/i` as **step 0**.

**Cause:** **Outdated automation** after walkthrough modernization (`lib/contextualTour/catalog.ts` — **21 steps**). Step 0 is **“Home tab — Your Dashboard”**; **“Accounts & Timeframe”** is index **2**; **“Getting Started”** spotlight is index **1** (was incorrectly index 4 in old 9-step script).

**Fix (not weakened criteria):**

- `scripts/lib/contextualTourWalkthroughExpectations.mjs` — canonical 21 title patterns aligned with catalog.
- Updated `scripts/onboarding-targeted-validation.mjs` and `scripts/onboarding-walkthrough-validation.mjs`.
- Final-step actions: **Maybe Later** on `tradingRulesPrompt`.

**Verification (staging `:3001`, `onboarding_empty` + `primary_pro`):**

| Check | Status |
|-------|--------|
| Targeted validation (`report.json` in `docs/validation-screenshots/onboarding-20261217-targeted/`) | **Passed** |
| Full walkthrough desktop + mobile (`onboarding-20261217/report.json`) | **Passed** |
| GS spotlight, scrim, skip, replay, toasts, mobile 390 dark/light | **Passed** (targeted suite) |
| Back button on every step | **Untested** (automation) |
| Physical iPhone | **Untested** |

---

## Appearance migrations & staging ledger

### Production execution order (repo filenames)

| Order | File | Purpose |
|-------|------|---------|
| 1 | `20261218120000_profiles_web_appearance_preferences.sql` | Column + trigger |
| 2 | `20261218121000_profiles_web_appearance_column_grants.sql` | Historical grant (superseded by #4 on new envs) |
| 3 | `20261218150000_profiles_web_appearance_saved_presets.sql` | Saved presets validation |
| 4 | `20261218122000_profiles_web_appearance_owner_read.sql` | **Revoke column SELECT**; **owner RPC** `profile_web_appearance_preferences_for_owner()` |

**Equivalence:** Staging already had `20261218005200` ≡ repo `20261218120000` body.

### Staging `schema_migrations` (verified)

| Version | Name |
|---------|------|
| `20261218005200` | `profiles_web_appearance_preferences` |
| `20261219025538` | `profiles_web_appearance_saved_presets` |
| `20261219025728` | `profiles_web_appearance_column_grants` |
| `20261220195042` | `profiles_web_appearance_owner_read` |

### Persistence testing

| Layer | Method | Status |
|-------|--------|--------|
| API (modes, presets, limits, RLS update) | `rc-phase2-appearance-staging-verify.mjs` | **Passed** (post-RPC) |
| Settings UI (modes, custom save, reload) | `rc-phase2b-appearance-ui.mjs` | **Passed** |
| Cross-user column SELECT | Peer querying owner row | **Blocked** (null) post-RPC |
| Owner RPC | `profile_web_appearance_preferences_for_owner` | **Passed** |
| Preset delete in UI | — | **Untested** |
| Second browser session UI | — | **Untested** |
| Diagnostic V2 in Settings | — | **Untested** |

**App change:** `lib/webAppearance/supabaseSync.ts` uses owner RPC for fetch (UPDATE unchanged).

---

## Stripe test-mode lifecycle (staging)

**Isolation confirmed:** `STRIPE_SECRET_KEY` is **`sk_test_`** (root + staging env merge); staging DB project `vasclfbyzwlhngbiwiaq` only; production `fobudrkniacatvilbofw` not written.

**Original paywall:** `web_paywall_enabled = false` (recorded). **Restored after test:** verified `false`.

**Artifact:** `supabase/staging/artifacts/rc-phase2b-stripe-*.json`

| Check | Status |
|-------|--------|
| Temporarily enable staging paywall | **Passed** |
| `GET /api/billing/config` → `webPaywallEnabled: true` | **Passed** (during test) |
| `POST /api/create-checkout-session` → Stripe Checkout URL | **Passed** |
| `/pricing`, `/checkout/canceled`, `/checkout/success` | **Passed** (Phase 2 + 2B) |
| Entitlement free / pro (`source: stripe`) | **Passed** |
| Portal session endpoint | **Exercised** (200 or expected 400 without customer) |
| Hosted checkout completion + entitlement settle | **Untested** |
| Webhook delivery / retry | **Untested** |
| Cancel / renew / past_due / duplicate Apple | **Untested** |
| Membership lifecycle UI under live Stripe states | **Untested** |
| Settings Plan & Billing visual under checkout | **Smoke only** (`settings#subscription`) |

---

## Staging security regression (Phase 2 — preserved)

`npm run test:release-a-regression` @ `:3001`: **72 passed**, **0 failed**, **5 skipped**.

| Skip | Release risk |
|------|----------------|
| Apple sync HTTP (no JWS fixture) | **Low** for web-only RC; iOS uses StoreKit path |
| Broker import allowlist / rate limit / disconnect | **Low**; covered by units / BFF when URL set |
| DM guest showcase session | **Low**; niche guest fixture |

Post–2B units: `test:web-appearance` **38/38**, `test:settings-nav` **44/44**, `npx tsc --noEmit` **pass**.

---

## Native iOS compatibility

| Item | Status |
|------|--------|
| Native code changes | **None** |
| `web_appearance_preferences` / RPC | **Web-only**; iOS does not call |
| Entitlement API shape | **Unchanged** |
| `test:entitlement-phase1-units` | **3/3** (Phase 2) |
| Physical App Store binary vs staging | **Untested** |
| App update required | **No** |

---

## Authenticated browser (Phase 2B)

| Area | Desktop / mobile | Status |
|------|------------------|--------|
| Tour / Getting Started | Targeted + full walkthrough scripts | **Passed** |
| Dashboard, trades, calendar, scorecard, feed, profile, messages, explore, analyst, vault, settings | Smoke @ 1440 / 390 / 1023 | **Passed** |
| Psychology coach & analytics | Smoke | **Passed** |
| Trade detail, calendar deep, trade rooms live | — | **Untested** |
| Light / Diagnostic V2 surfaces in smoke | Dark only in script | **Untested** (appearance modes) |
| Physical iPhone | — | **Untested** |

**Artifact:** `rc-phase2b-smoke-1797796623761.json`

---

## Updated release-readiness checklist

### Completed

- REL-P0-01 … P0-05 (Phase 1)
- REL-P0-02 **staging** migrations (incl. owner-read RPC)
- REL-P1-03 staging API + partial Settings UI appearance
- REL-P1-04 tour automation **passed** (staging scripts)
- REL-P1-05 security regressions
- Phase 2B: tour root cause fixed; Stripe session path with paywall toggle; cross-user appearance leak fixed; route smoke

### Open / partial

| ID | Item | Status |
|----|------|--------|
| REL-P0-02 prod | Production appearance migrations (4-file order above) | **Open** |
| REL-P0-03 | Manual iPhone + spot human QA | **Open** |
| REL-P1-01 | Stripe webhook + completed checkout + lifecycle UI | **Partial** |
| REL-P1-02 | Production paywall sign-off | **Open** |
| REL-P1-06 | `supabase gen types` (incl. new RPC) | **Open** |
| REL-P1-08 | Phase D visual spot-check (Light/Diagnostic V2) | **Open** |

### Confirmed blockers before production

1. **Production SQL** not applied (`fobudrkniacatvilbofw`).
2. **Stripe E2E settlement** (checkout complete + webhook) not demonstrated.
3. **Physical iPhone** checklist outstanding.

### Not classified as passed

Preset delete UI, second-browser appearance UX, Back-button tour walk, trade detail/rooms manual paths, Light/Diagnostic V2 smoke, Apple/Stripe duplicate-subscription scenarios.

---

## Recovery / env notes

- Re-run onboarding: `ONBOARDING_VALIDATION_BASE_URL=http://127.0.0.1:3001 node scripts/onboarding-targeted-validation.mjs`
- Staging stack: staging `.env.local` + root `.env.local` (Stripe test keys) → `npm run build` → `next start -p 3001`
- Do not use `:3001` build against production Supabase without rebuilding with prod env.