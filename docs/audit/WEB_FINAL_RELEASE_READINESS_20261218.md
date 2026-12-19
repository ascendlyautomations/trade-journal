# Web final release readiness — integrated candidate

**Updated:** 2026-12-18 (local integration phase 1)  
**Release candidate branch:** `release/web-candidate-20261218-local`  
**Release candidate SHA:** `d98eb87a` (integration + hygiene + mobile test align + this doc).

**Recovery modernization line:** `work/web-onboarding-ios-parity-20261217` @ `1150dd25`  
**Checkpoint tag:** `checkpoint/pre-rc-integration-20261218` @ `1150dd25`  
**Remote:** `git push origin main` reported *Everything up-to-date* — production `origin/main` remains `038e5cc7`; no remote RC push (per restrictions).

---

## Phase 1 integration status (REL-P0-01, P0-04, P0-05)

| ID | Status | Notes |
|----|--------|--------|
| REL-P0-01 | **Completed (local)** | Merged `work/web-billing-improvements-20261217` → RC (`f00e146a`) |
| REL-P0-04 | **Completed (local)** | Workspace committed as `1150dd25`; artifact cleanup on RC (`73f49737`) |
| REL-P0-05 | **Completed (local)** | `tsc`, `npm run build`, regression bundles pass (see below) |
| REL-P0-02 | **Pending** | Staging/prod Supabase appearance migrations — await approval |
| REL-P0-03 | **Pending** | Signed-in + iPhone QA — await approval |

---

## Repository reconciliation

| Ref | SHA | Role |
|-----|-----|------|
| `origin/main` / `main` | `038e5cc7` | Deploy worktree baseline; unchanged on push |
| `work/web-onboarding-ios-parity-20261217` | `1150dd25` | **Recovery** — full modernization + engagement commit |
| `work/web-billing-improvements-20261217` | `f8d6427e` | Merged into RC |
| `release/web-candidate-20261218-local` | `HEAD` after integration | **Unified RC** |

**Ahead of `origin/main`:** 113 commits on parity through `1150dd25`; RC adds merge + hygiene + test fix commits.

---

## Commit `1150dd25` review (unintended / deferred)

| Category | Paths | RC disposition |
|----------|--------|----------------|
| **Product (included)** | Feed/profile/achievement engagement, mobile dashboard metrics, `feedEngagementPresentation.ts`, `AchievementBadgeLucide.tsx`, semantic dashboard test | On RC via `1150dd25` |
| **Dev-only (included)** | `PresentationTestBridge.tsx` (Playwright/design-system) | On RC; not in production bundle |
| **Documentation (included)** | `docs/audit/*.md`, validation PNGs | On RC (large but intentional evidence) |
| **Generated (removed on RC)** | `test-results/.last-run.json` | Dropped in `73f49737`; added `/test-results/` to `.gitignore`. Still recoverable from `1150dd25` / tag `checkpoint/pre-rc-integration-20261218` |

---

## Recovery instructions

```bash
# Return to pre-merge modernization tip (includes test-results file)
git checkout work/web-onboarding-ios-parity-20261217   # 1150dd25

# Or exact tag
git checkout checkpoint/pre-rc-integration-20261218

# Return to integrated candidate
git checkout release/web-candidate-20261218-local
```

**Do not delete** `work/web-onboarding-ios-parity-20261217` — it is the recovery branch.

---

## Billing merge conflict resolutions

| File | Resolution |
|------|------------|
| `app/components/settings/SettingsMembershipWorkspace.tsx` | Kept **Settings V2** `article` shell, two-column layout, and tokenized chrome from modernization. Integrated billing **lifecycle** label, detail warning, and **payment_problem** portal CTA text. Discarded billing branch legacy gray card stack / `text-white` markup. |

All other billing files merged cleanly (checkout routes, webhook, guards, `membershipLifecycle.ts`, docs).

---

## Integrated scope verification

| Capability | Present on RC |
|------------|----------------|
| Web modernization (112+ commits) | Yes (via `1150dd25` ancestry) |
| Appearance Phases A–D + surface hierarchy | Yes |
| Custom appearance + named presets (client + migrations in repo) | Yes |
| Mobile web Phases 0–6 | Yes |
| Onboarding walkthrough + Getting Started | Yes (`e92f98ac` ancestry) |
| Feed / profile / achievement / engagement (`1150dd25`) | Yes |
| Stripe checkout guard | Yes |
| `/checkout/success`, `/checkout/canceled` | Yes (build output) |
| Webhook retry improvements | Yes |
| Membership lifecycle presentation | Yes (merged workspace) |

---

## Regression results (RC `HEAD`, sequential)

| Command | Result |
|---------|--------|
| `npx tsc --noEmit` | Pass |
| `npm run test:web-appearance` | 38/38 |
| `npm run test:presentation:e2e` | 11/11 |
| `npm run test:backend-v2` | 379/379 |
| `npm run test:settings-nav` | 44/44 |
| `npm run test:e2-006-progression` | 42/42 |
| `npm run test:e2-005-settings` | Pass |
| Billing bundle (`webStripeCheckoutGuard`, `membershipLifecycle`, `traxProEntitlement`, `billingEntitlement`, `membershipBillingPresentation`) | 33/33 |
| Mobile subset (`tsx --test` mobile + contextual tour) | 9/9 (after `--tt-page` test align) |
| `npm run build` | **Pass** (~46s); routes include `/checkout/success`, `/checkout/canceled` |

**Not run:** `npm run test:release-a-regression` (staging HTTP), live Stripe checkout, authenticated browser QA.

---

## iOS / shared backend (static)

| Area | Assessment |
|------|------------|
| Native iOS code | **Unchanged** |
| `profiles.web_appearance_preferences` | Web-only column; no native reads |
| `GET /api/billing/entitlement` | Route unchanged; billing merge improves **accuracy** of `source: stripe` in server snapshot — same JSON fields |
| RPC / bootstrap contracts | No regressions in `test:backend-v2` |
| New DB migrations on RC vs `origin/main` | `20261218120000`, `20261218150000` appearance only — billing merge added **no** SQL |

---

## Remaining staging / production prerequisites

1. Apply appearance migrations on staging → verify cloud preset save → production.
2. Staging Stripe test checkout + webhook observation.
3. `web_paywall_enabled` ops sign-off before customer checkout.
4. Signed-in QA matrix + iPhone checklist (`MOBILE_WEB_FINAL_ACCEPTANCE_REPORT.md`).
5. Optional: `npm run test:release-a-regression` on staging.
6. PR from RC to `main` + deploy (after approval) — **not done**.

---

## Consolidated checklist (post–phase-1)

### P0 — Must fix before release

| ID | Item | Status |
|----|------|--------|
| REL-P0-01 | Integrate billing branch | **Done (local RC)** |
| REL-P0-04 | Workspace hygiene | **Done** (`1150dd25` + RC artifact drop) |
| REL-P0-05 | Integrated build + regressions | **Done** |
| REL-P0-02 | Appearance DB migrations live | **Open** |
| REL-P0-03 | Signed-in / device QA gate | **Open** |

### P1 — Important before release

| ID | Item | Status |
|----|------|--------|
| REL-P1-01 | Stripe checkout verification (staging) | Open |
| REL-P1-02 | `webPaywallEnabled` sign-off | Open |
| REL-P1-03 | Appearance cloud smoke (post-migration) | Open |
| REL-P1-04 | Tour replay QA | Open |
| REL-P1-05 | Staging security regression scripts | Open |
| REL-P1-06 | `supabase gen types` after migrations | Open |
| REL-P1-08 | Authenticated Phase D spot-check | Open |

### P2 — Defer post-release

Unchanged from prior review (Phase E, Help glass refactor, webhook idempotency migration, past_due policy decision, etc.).

### Completed

Phase 1 local integration, automated regression on RC, production build, billing merge, modernization preservation on recovery branch.

---

## Confirmed release blockers (after phase 1)

**None in automated local verification.** Release remains blocked on **REL-P0-02**, **REL-P0-03**, and staging Stripe/ops prerequisites until explicitly approved.