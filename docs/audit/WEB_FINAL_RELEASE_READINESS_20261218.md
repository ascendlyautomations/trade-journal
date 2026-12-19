# Web final release readiness — integrated candidate

**Updated:** 2026-12-19 (phase 2 staging verification complete)  
**Release candidate branch:** `release/web-candidate-20261218-local`  
**Validated app SHA (phase 1 baseline):** `5ba7d4e2`  
**RC HEAD after phase 2 artifacts:** see `git rev-parse HEAD` (staging scripts + column-grant migration; no app logic change required for phase 2 pass).

**Recovery modernization line:** `work/web-onboarding-ios-parity-20261217` @ `1150dd25`  
**Checkpoint tag:** `checkpoint/pre-rc-integration-20261218` @ `1150dd25`  
**Production git baseline:** `origin/main` @ `038e5cc7` (unchanged; no RC push).

---

## Environment isolation (phase 2)

| Check | Evidence |
|-------|----------|
| RC branch / clean tree | `release/web-candidate-20261218-local`; app validated at `5ba7d4e2` |
| Staging Supabase | `assertStagingSupabaseUrl()` → **`vasclfbyzwlhngbiwiaq`** |
| Production excluded | `load-staging-env.mjs` refuses `fobudrkniacatvilbofw`; all MCP DDL/SQL targeted `project_id: vasclfbyzwlhngbiwiaq` only |
| Localhost `:3000` preserved | Dev server PID unchanged; staging RC runtime used **`next start -p 3001`** (separate port; shared `.next` after staging-env build) |
| Stripe | Test-mode surfaces only; **`webPaywallEnabled: false`** on staging monetization config (checkout guard returns `503 WEB_CHECKOUT_DISABLED`) |

---

## Phase 1 integration (complete)

| ID | Status |
|----|--------|
| REL-P0-01 | Billing merged (`f00e146a`) |
| REL-P0-04 | Workspace `1150dd25`; Playwright artifact dropped on RC |
| REL-P0-05 | Local `tsc`, `build`, regression bundles |

---

## Phase 2 — staging database (appearance)

### Repo migration files (forward path to production)

| File | Purpose |
|------|---------|
| `20261218120000_profiles_web_appearance_preferences.sql` | Column + validation trigger |
| `20261218150000_profiles_web_appearance_saved_presets.sql` | Saved presets + trigger extension |
| `20261218121000_profiles_web_appearance_column_grants.sql` | **`GRANT SELECT (web_appearance_preferences)`** — required for cloud sync (column-level profiles ACL pattern) |

### Applied on staging (`vasclfbyzwlhngbiwiaq`) — ledger versions

| Staging `schema_migrations.version` | Name | Notes |
|--------------------------------------|------|--------|
| `20261218005200` | `profiles_web_appearance_preferences` | Pre-existing; equivalent to repo `20261218120000` body |
| `20261219025538` | `profiles_web_appearance_saved_presets` | Applied phase 2 (repo `20261218150000`) |
| `20261219025728` | `profiles_web_appearance_column_grants` | Applied phase 2 (repo `20261218121000`) |

**Not applied:** Any other pending repo migrations; no `db push`; **no production writes**.

### Staging SQL verification

- Trigger includes `savedCustomPresets` validation (`has_saved_presets_validation: true`).
- **Before column grant:** authenticated `UPDATE` succeeded; `SELECT` on `web_appearance_preferences` returned **`42501`** (cloud sync broken).
- **After grant:** `rc-phase2-appearance-staging-verify.mjs` — **all checks pass** (artifact `rc-phase2-appearance-1797649056209.json`).

Modes dark/light/og/custom save + read-back; preset create/rename; reject 4th preset; reject malformed hex; cross-user update blocked; re-auth persistence. Profile updates without touching appearance (bio patch) succeed.

**iOS:** Column is web-only; native app does not read `web_appearance_preferences`; no native change required.

---

## Phase 2 — appearance persistence (staging accounts)

Automated via `supabase/staging/scripts/rc-phase2-appearance-staging-verify.mjs` (fixture roles `primary_pro`, `free_trader`).  
**Manual gaps:** separate browser session UI walkthrough, Settings panel UX, refresh/sign-out flows in UI (DB layer verified).

---

## Phase 2 — Stripe test-mode (staging-backed `:3001`)

Artifact: `rc-phase2-stripe-1797649208909.json`

| Check | Result |
|-------|--------|
| `/pricing` | 200 |
| `/checkout/canceled` | 200 |
| `/checkout/success` (no session) | 200 |
| `GET /api/billing/config` (auth) | 200; **`webPaywallEnabled: false`** |
| `GET /api/billing/entitlement` free | `traxProActive: false` |
| `GET /api/billing/entitlement` pro | `traxProActive: true`, **`source: stripe`** |
| `POST /api/create-checkout-session` | **`503 WEB_CHECKOUT_DISABLED`** (guard intact) |

**Not executed (blocked by staging flag):** Full Stripe test checkout, webhook settlement, portal cancel/renew, past_due simulation, duplicate Apple subscription paths.  
**Ops prerequisite:** Enable **`web_paywall_enabled`** on **staging only** for narrowed checkout E2E before production; do not weaken production safeguards.

---

## Phase 2 — security regression (staging)

`TRADETRAXS_STAGING_APP_LOCAL_URL=http://127.0.0.1:3001` + `npm run test:release-a-regression`:

| Suite | Pass | Fail | Skip |
|-------|------|------|------|
| Entitlement phase 1 | 39 | 0 | 1 |
| Broker phase 3 | 6 | 0 | 3 |
| Messaging/social phase 4 | 14 | 0 | 1 |
| Storage phase 4b | 13 | 0 | 0 |

Release B private media / realtime flags **not** enabled.

`npm run test:backend-v2` (local, post-staging): **379/379**.  
`npm run test:entitlement-phase1-units`: **3/3** (contract migrations).

---

## Phase 2 — authenticated browser

| Surface | Method | Result |
|---------|--------|--------|
| `/login` on `:3001` | Browser MCP | OK (cookie banner; staging build) |
| Onboarding + tour (`onboarding-targeted-validation.mjs`) | Playwright @ `:3001` | **Failed** — timeout waiting for tour step “accounts & timeframe” (60s) |
| Full journal / feed / messages / billing UI matrix | — | **Not run** this pass |

**Still requires manual iPhone QA:** keyboard/safe-area, voice/rooms, physical checkout, tour full catalog replay (`MOBILE_WEB_FINAL_ACCEPTANCE_REPORT.md`).

---

## Consolidated checklist (updated)

### P0 — Must fix before release

| ID | Item | Status |
|----|------|--------|
| REL-P0-02 | Appearance DB on staging | **Done** (incl. discovered column grant) |
| REL-P0-02b | Appearance DB on **production** | **Open** — apply 3 repo migrations in order |
| REL-P0-03 | Signed-in + device QA | **Partial** — DB/API staging done; tour script failed; iPhone open |

### P1 — Important before release

| ID | Item | Status |
|----|------|--------|
| REL-P1-01 | Stripe checkout E2E | **Blocked** — staging `webPaywallEnabled: false` |
| REL-P1-02 | Paywall flag sign-off | **Open** |
| REL-P1-03 | Appearance cloud smoke | **Done** (staging automated) |
| REL-P1-04 | Tour replay QA | **Open** (script timeout) |
| REL-P1-05 | Security regressions | **Done** (staging) |
| REL-P1-06 | `supabase gen types` | **Open** (post-prod migration) |
| REL-P1-08 | Phase D route spot-check | **Open** |

### Confirmed release blockers (after phase 2)

1. **Production migrations** not applied (`fobudrkniacatvilbofw` untouched — correct).  
2. **Staging Stripe checkout E2E** not completed while paywall disabled.  
3. **Contextual tour** automated staging run failed; needs investigation or manual sign-off.  
4. **Physical iPhone** checklist outstanding.

**Not a blocker:** Missing column grant — fixed on staging; migration file added to RC for production.

---

## Production deployment prerequisites

1. Apply on production in order: `20261218120000` → `20261218121000` → `20261218150000` (or single forward manifest aligned with staging semantics).  
2. Verify `schema_migrations` and PostgREST schema cache.  
3. Deploy web RC from `release/web-candidate-20261218-local` after PR approval.  
4. Staging-only: enable web paywall → repeat Stripe test checkout + webhook logs.  
5. Production: confirm `web_paywall_enabled` before customer checkout.  
6. Manual iPhone + full signed-in web matrix.  
7. `supabase gen types` from production/staging canonical project after migrate.

---

## Phase 1 reference (unchanged)

Recovery, billing merge conflict resolution, local regression table, and `1150dd25` commit review remain valid; see git history before this document revision.