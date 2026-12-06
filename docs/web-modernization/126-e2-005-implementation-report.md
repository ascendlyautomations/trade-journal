# E2-005 — Settings, Billing, Entitlements & Affiliate Backend Modernization

**Status:** Implemented (client). No BFF/DB/Stripe webhook/Apple verification changes. No commits.  
**Tree:** `web-modernization` working tree only.

---

## 1. Implementation changes

| Area | Change |
|------|--------|
| **Settings mutation reconcile** | `lib/settings/settingsMutationReconciliation.ts` — profile/privacy social invalidation + session profile patch; subscription entitlement refresh |
| **Profile save guard** | `lib/settings/settingsProfileSaveGuard.ts` — stale save response protection |
| **Settings logout caches** | `lib/backendV2/e2SettingsCacheInvalidation.ts` — billing client + affiliate session caches on sign-out |
| **Settings page** | Profile save guard + reconcile; privacy `is_private` reconcile; checkout/portal subscription reconcile; `isUserAdmin` (session-first); affiliate via `ensureAffiliateApplicationLoaded` |
| **Stripe sync helper** | `syncMembershipAfterStripeCheckout` calls `reconcileSubscriptionEntitlementMutation` on success |
| **UserProfileProvider** | Logout clears E2-005 settings/billing client caches |
| **Tests** | `npm run test:e2-005-settings` (18 tests) |
| **Staging verify** | `npm run staging:e2-005-verify` |

---

## 2. Native iOS functional parity

| Surface | Native | Web (E2-005) |
|---------|--------|----------------|
| **Session shell** | `session_profile` + entitlement in bootstrap | **Same** — `UserProfileProvider` + `sessionBootstrapCache` |
| **Extended settings row** | Full profile + billing columns | **Same** — `fetchSettingsProfileRow` / `settingsProfileCache` for fields outside bootstrap slice |
| **Profile identity saves** | Invalidate profile surfaces | **Aligned** — social + profile bootstrap invalidation on confirmed save |
| **Privacy toggle** | Server `profiles.is_private` | **Same** — reconcile patches session + social caches |
| **Billing** | StoreKit + entitlement service | **Same contracts** — `GET /api/billing/entitlement` + `useProGate`; no checkout without server Pro confirmation |
| **Affiliate** | Repository-style loads | **Aligned** — settings affiliate tab uses cached `affiliateDataRepository` |
| **Gaps (unchanged)** | Security settings route, nested notification IA, StoreKit restore UI | IMP-16A matrix |

---

## 3. Settings bootstrap and retrieval

- **Existing:** `useLayoutEffect` seeds form from `settingsProfileCache` ∪ `UserProfileSlice` before network.
- **Existing:** Profile `useEffect` skips fetch when cache warm (unless Stripe portal return).
- **Admin:** Settings uses `isUserAdmin` (session bootstrap when flag ON) instead of standalone admin REST on mount.
- **No second global store** — writes still go through `persistSettingsProfileEverywhere` + provider `setProfile`.

---

## 4. Profile preference persistence

- Username/bio/avatar/trading metadata rules **unchanged**.
- **Save guard** prevents older in-flight saves from showing success after a newer edit started.
- **Reconcile** after confirmed DB update: session profile patch + targeted social/explore/feed invalidation when identity or privacy surface changes.

---

## 5. Privacy settings reconciliation

- Immediate `persistProfileIsPrivate` path unchanged.
- Settings privacy `onProfilePatch` now calls `reconcileSettingsProfileMutation` for `is_private` (session slice + social caches).
- Profile tab save continues to prefer `profile.is_private` when boolean (IMP-16I).

---

## 6. Notification preference reconciliation

- **Authority:** `notification_preferences` via `notificationPreferencesCache` (optimistic per-toggle upsert).
- Delivery vs unread: unchanged — Activity/Batch 3 owns unread; E2-005 does not send push/email.
- Guest cannot read owner notification_preferences row (staging verified).

---

## 7. Subscription state ownership

- **Hydration:** `UserProfileProvider` + optional `BillingEntitlementProvider` (`loadBillingEntitlement` single-flight).
- **Extended billing fields:** `settingsProfileCache` / profiles SELECT.
- **Reconcile:** `reconcileSubscriptionEntitlementMutation` invalidates profile caches, forces entitlement GET, invalidates session bootstrap when V2 session flag ON.
- Checkout success URL alone does **not** grant Pro — still requires `syncMembershipAfterStripeCheckout` / server row / entitlement snapshot.

---

## 8. Stripe and Apple provider compatibility

- `resolveBillingProvider` / `resolveClientProAccess` **unchanged** — Apple vs Stripe vs granted access distinct.
- Tests cover snapshot-over-profile and provider labels (`billingEntitlement.test.ts`, `entitlementResolutionMatrix.test.ts`).

---

## 9. Consolidated entitlement matrix (fixture-backed staging)

| Fixture role | `is_pro` | `subscription_status` | Expected access signal |
|--------------|----------|------------------------|-------------------------|
| primary_pro | true | active | Pro |
| trial_trader | false | trialing | Pro via `isProActive` |
| expired_trader | false | canceled | Free |
| free_trader | false | null | Free |
| private_trader | true | active | Pro (private profile) |

Client gates continue to use `useProGate` + server APIs; no new limits introduced.

---

## 10. Billing lifecycle behavior

- Checkout / portal / cancel flows **unchanged** (BFF routes not modified).
- **Added:** subscription reconcile hooks on portal return, `?checkout=success`, and successful Stripe membership poll.
- No real Stripe/Apple operations in verify scripts.

---

## 11. Affiliate retrieval and financial reconciliation

- Settings affiliate tab: `ensureAffiliateApplicationLoaded` + existing connect sync (60s repository TTL).
- Commissions remain server-authoritative; client does not compute balances from subscriptions.
- WP-000E primary has **no** affiliate row (expected).

---

## 12. Affiliate payout lifecycle

- Unchanged BFF payout paths; duplicate-submit guards on settings affiliate actions preserved.
- No real payouts executed in verification.

---

## 13. Account security findings

- Sign-out clears Phase 2 caches including new billing client state.
- Account deletion / password / email flows **not modified**.
- **Staging probe:** showcase guest may read some `profiles` billing columns for primary user — treat as **pre-existing RLS/projection review** (not fixed in E2-005; no DB changes permitted). Notification prefs remain owner-scoped.

---

## 14. Cache and mutation ownership

| Data | Owner |
|------|--------|
| Shell profile | Session bootstrap + `UserProfileProvider` |
| Extended profile | `settingsProfileCache` + `fetchSettingsProfileRow` single-flight |
| Entitlement snapshot | `billingEntitlementClient` |
| Notification prefs | `notificationPreferencesCache` |
| Affiliate application/connect | `affiliateDataRepository` |
| Post-mutation | `settingsMutationReconciliation` |

---

## 15. Authorization verification

- Guest: notification preferences for primary **denied** (verified).
- Guest: billing column visibility on public profile — **flagged** for PO/security (see §13).
- No service-role used in verify script.

---

## 16. Staging fixture verification

| Anchor | Expected | Observed |
|--------|----------|----------|
| Total P&L | 6769.73 | **6769.73** |
| Primary Pro | active | **active** |
| Session bootstrap | ok | **ok** (~56ms) |
| Entitlement roles | see matrix | **matches manifest roles** |

---

## 17. Performance measurements

| Measure | Source |
|---------|--------|
| Session bootstrap (staging RPC) | **~56–66ms** (verify) |
| Settings warm open | **0 extra profile fetch** when cache hit (existing) |
| Admin check on settings | **0 REST** when session bootstrap admin flag present |
| Browser RTV | **Not run** |

---

## 18. Feature flag readiness

- Reuses `backendV2.session` for bootstrap patch paths.
- Rollback: remove reconcile calls; behavior reverts to prior invalidation gaps.

---

## 19. Test and build results

| Command | Result |
|---------|--------|
| `npm run test:e2-005-settings` | **18 pass** |
| `npm run staging:e2-005-verify` | **Pass** |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |

---

## 20. Remaining database and fixture dependencies

1. **Affiliate commission/payout fixtures** — not seeded in WP-000E; RTV uses mocks/read-only probes.
2. **Billing column RLS** — if guest-readable `subscription_status` is unintended, requires DB/PO fix outside client package.
3. **AI credit rows** — unchanged; server enforcement only.

---

## 21. External integration verification requirements

- Staging `vasclfbyzwlhngbiwiaq` only; Stripe/Apple/email/push **disabled** for verify.
- Live checkout/portal/payout tests remain blocked until PO enables external window.

---

## 22. Product decisions requiring authorization

| Topic | Notes |
|-------|--------|
| Hide billing columns from public profile SELECT | Security/PO if guest probe is unacceptable |
| StoreKit restore / offer code web UI | IMP-16G |
| IMP-18B free-tier historical export | Unchanged |
| Batch 3 Activity notification delivery reconciliation | Coordinate separately |

---

## 23. Remaining Phase 3 visual work

- Settings Security route, notification subtree visuals, membership marketing polish — deferred.

---

**E2-005 complete — stop before E2-006.**