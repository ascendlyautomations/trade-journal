# Unified Release Compatibility Audit

**Date:** 2026-12-16  
**Mode:** Read-only (no merge, push, hosted SQL, env/flag changes)  
**Auditor scope:** Merge-readiness of `origin/main` + App Store iOS 1.1 vs `release/finalization-rc1` web modernization

---

## Executive summary

| Question | Classification | Summary |
|----------|------------------|---------|
| Does RC1 contain all of production `main`? | **PASS** | Merge-base = `main` HEAD; **0** commits on `main` not in RC1 |
| Can source unify as one branch? | **CONDITIONAL** | Fast-forward `main` → RC1 is structurally trivial; **61** forward commits need staged validation |
| Same backend for modern web + store iOS 1.1? | **CONDITIONAL** | Release A posture on prod **compatible** with store binary; **Release B** schema/flags on RC1 **not** on prod |
| Production web deploy of full RC1? | **BLOCKER** | Modernization + unreleased migrations + flag/ops matrix |
| App Store app without update? | **CONDITIONAL** | **Yes** after Release A-only backend; **No** if B1/B2/private uploads enabled without dual-stack iOS |

**Recommended integration:** **Option A** — promote validated RC1 onto `main` after staging gates (see [UNIFIED_MERGE_READINESS_PLAN.md](./UNIFIED_MERGE_READINESS_PLAN.md)). **Option C** — split Release B database deployment from web Vercel deploy until P4-17/B1 RTV complete.

---

## 1. Repository state (exact)

### Remote fetch

`git fetch origin` completed (read-only). No remote branches modified.

### Branch tips

| Ref | SHA | Subject (abbrev) |
|-----|-----|------------------|
| `origin/main` | `8a6808539b422e21bfd7b87cc5ec38127308a683` | Release A production preflight on readiness report |
| `release/finalization-rc1` (local) | `4f872cecb32fffd27f51f48f22ee44bfff1156af` | Phase 2C tracker update |
| `origin/backup/dec-14-2026` | `2c5730654e64aee4aa221c9598365a31f7378532` | Production build/TS blockers fix |
| `work/phase3-data-parity` (worktree) | `e4fff0a9e9012c770cb702be7e845589fcc3a52f` | Phase 3A parity docs + PAR-002 (not on RC1) |

### Merge topology

| Comparison | Merge-base | Ahead (left) | Behind (right) |
|------------|------------|--------------|----------------|
| `origin/main` … `release/finalization-rc1` | `8a680853` (=`main` tip) | main **0** | rc1 **61** |
| `origin/backup/dec-14-2026` … `rc1` | `2c573065` | backup **0** | rc1 **15** |
| `release/finalization-rc1` … `work/phase3-data-parity` | `2e5d9593` | phase3 **4** | rc1 **7** |

**Conclusion:** Current RC1 is **`main` + 61 commits**. Every production `main` change is already in RC1 (`39b034e1` merge). Changes **only on local branches:** `work/phase3-data-parity` (4 commits: PAR-012 fixtures, PAR-002 dashboard guard, finalization docs not yet merged to RC1).

### App Store lineage

| Signal | Value | Evidence |
|--------|-------|----------|
| Marketing version | **1.1** | `native-ios/.../project.pbxproj` `MARKETING_VERSION = 1.1` |
| Production Git line | **`8a680853`** | `origin/main` = Release A packaging |
| Historical store SHA (docs) | `f6ecada8` era | [`RELEASE_A_READINESS_REPORT.md`](../security/RELEASE_A_READINESS_REPORT.md) §12 |
| RC1 iOS runtime delta vs `main` | **Minimal** | `git diff --stat main..rc1 -- native-ios/.../Data native-ios/.../Domain` → **3 files**, +23/−4 lines |
| `BackendV2Versioning.swift` / `BackendV2FeatureFlags.swift` | **No diff** | RPC registry + `productionShippedFlags` unchanged vs `main` |

Treat **`main` @ `8a680853`** as the compatibility contract for the **distributed App Store 1.1** binary unless a newer build was submitted from `release/finalization-rc1` (no tag evidence in repo).

### Working trees (sample)

| Worktree | Branch | Status |
|----------|--------|--------|
| `/Users/TradeTraxs/Developer/trade-journal` | `release/finalization-rc1` | **Clean** |
| `trade-journal-phase3-data-parity` | `work/phase3-data-parity` | Clean (4 commits ahead of old RC baseline) |
| `trade-journal-main-deploy` | `main` @ `8a680853` | (not inspected for dirty) |

---

## 2. `main` vs RC1 — categorized comparison

| Area | Delta magnitude | Intent | Regression risk |
|------|-----------------|--------|-----------------|
| **Native iOS** | ~100 paths (mostly screenshots, tests, scripts) | Phase 3 visual QA assets; **not** a rewrite of `Data/` / `Domain/` | **LOW** for store RPC paths |
| **Web `app/` + `lib/`** | ~899 files, large insertions | Web modernization, Backend V2 loaders, private media BFF, analytics V3 | **MEDIUM** — flag-gated; defaults mostly OFF |
| **Supabase migrations** | **+6** files on RC1 not on `main` | Release B: B1 (×3), `17120000`, `17120002`, B2 | **HIGH** if applied to prod without plan |
| **Shared TS logic** | Analytics, messaging, entitlement clients | Parity with iOS RPC contracts | **CONDITIONAL** — unit contracts pass |
| **BFF / API routes** | Broker, creator redeem, private-media sign, billing | Release A merged from `main`; RC1 adds Release B surfaces | **RTV** for new routes |
| **Feature flags (web)** | `flags.ts` expanded (V3, calendar V2, trades list) | Defaults **OFF** except `feed` + `messages` | **PASS** if prod env unchanged |
| **Feature flags (iOS)** | Unchanged vs `main` | `productionShippedFlags` identical | **PASS** |
| **Environment** | Staging guards, resource-management docs | Dev/staging safety | No prod change in audit |

### Intentional modernization (not accidental)

RC history includes labeled integration checkpoints: RC-001 web/iOS preservation, RC-003 iOS integration, Phase 2 Batches, merge `origin/main` @ Release A.

### iOS functionality at risk from **promoting RC1** (source only)

| Risk | Verdict |
|------|---------|
| RPC name removal | **PASS** — versioning file unchanged |
| Shipped flags turned OFF | **PASS** — same set on `main` |
| Native behavior change in repositories | **LOW** — only `DefaultExploreRepository`, `DefaultMessageRepository`, `ExploreModels` touched in core paths |
| Requires new App Store build for **source** integration | **DEFER** — not required for Git merge; required only for Release B **client** features |

---

## 3. iOS backward compatibility (summary)

Full matrix: [IOS_BACKWARD_COMPATIBILITY_MATRIX.md](./IOS_BACKWARD_COMPATIBILITY_MATRIX.md).

Store **1.1** depends on Backend V2 RPCs (V3, calendar V2, messaging, rooms, etc.) with **`productionShippedFlags` ON**. Release A migrations on production **must not** revoke EXECUTE on those RPCs without staging smoke on physical device.

**Release B** (B1 private media, B2 refs, P4-17 typing): store 1.1 uses **public** `screenshots` / `message-audio` URLs — **compatible** while private-media **upload flags stay OFF** and B3/B4 not applied. Enabling private-only buckets without dual-stack iOS → **BLOCKER** for legacy message media.

---

## 4. Database permissions (summary)

Full matrix: [DATABASE_PERMISSION_COMPATIBILITY_MATRIX.md](./DATABASE_PERMISSION_COMPATIBILITY_MATRIX.md).

Highest-risk deltas are **already on production** as Release A (Phase 1–4A, B0, P4-11 via `17120001`). RC1 adds **Release B** DDL/RPCs **not** documented as production-applied.

---

## 5. Production / staging schema reconciliation (repository evidence only)

| Migration / topic | Production (documented) | Staging (documented) | RC1 repo |
|-------------------|---------------------------|------------------------|----------|
| Release A through P4-11 (`17120001`) | **Applied** | Applied (split ledger names) | Present on `main` + RC1 |
| `20261217120000` combined file | **Not in ledger** | **Not** under filename; overlap with `17120001` | On RC1; no-op design proposed |
| `20261217120002` helpers | **Missing** | Applied via `psql`; ledger may show `p4_17_*` | Committed on RC1 (`3be21444`) |
| P4-17 `realtime.messages` RLS | **Missing** | **Missing** (owner DDL blocked) | Manual SQL only |
| B1 (`16130000`–`16150000`) | **Missing** | **Applied** | On RC1 only vs `main` |
| B2 (`17130000`) | **Missing** | **Applied** | On RC1 only vs `main` |
| `database.types.ts` | Partial hand-adds | Staging symbols synced in `52c13288` | **CONDITIONAL** drift vs staging |

**Ledger filename skew (DEC-02):** Staging used names like `p4_11_*` / `p4_17_realtime_topic_helpers` instead of repo filenames `17120000`/`17120001` — schema intent aligned; **greenfield** `supabase migration up` order risk remains until `17120000` no-op approved.

**Live production verification:** **RTV** — recommend read-only `schema_migrations` + spot `has_table_privilege` / `pg_policies` query pack (operator approval only).

---

## 6. Web readiness vs iOS infrastructure

| Feature | iOS (store) | Web RC1 | Blocker |
|---------|-------------|---------|---------|
| Session bootstrap | ON | Implemented; flag OFF default | **RTV** staging ON |
| Dashboard V3 | ON | Implemented; flag OFF | Same RPCs as iOS — **PASS** static |
| Calendar V2 | ON | Implemented; flag OFF | Civil day parity — **CONDITIONAL** (PAR-003) |
| Trades list V2 | ON | Implemented; flag OFF | **PASS** static |
| Messaging / threads | ON | Messages ON; threads OFF default | **RTV** |
| Activity | ON | Wired; flag OFF | **PASS** source |
| Private DM media | Public URLs only on 1.1 | BFF + B1 schema on staging | **BLOCKER** if prod B1 + flags without iOS update |
| Prop firm | ON | Implemented; flag OFF | **RTV** |

---

## 7. Billing compatibility

| Topic | Verdict | Notes |
|-------|---------|-------|
| Apple subscribers | **CONDITIONAL** | iOS: `/api/apple/subscription/sync`; web: same entitlement snapshot pattern |
| Stripe | **RTV** | Web checkout on RC1; cross-check webhook routes unchanged vs `main` |
| Creator redeem | **PASS** | iOS uses BFF only; Phase 1 revokes direct RPC — aligned |
| Entitlement GET | **PASS** | Shared `/api/billing/entitlement` contract |
| Trading account limits | **CONDITIONAL** | Phase 1 enforcement on prod; Free-tier field restrictions |

No StoreKit redesign required for merge; **do not** enable new web monetization flags without entitlement RTV.

---

## 8. Integration recommendation

See [UNIFIED_MERGE_READINESS_PLAN.md](./UNIFIED_MERGE_READINESS_PLAN.md).

**Primary:** **A** — RC1 already contains `main`; integrate `work/phase3-data-parity` after review, then fast-forward or merge `main` to RC1 tip when gates pass.

**Deploy split:** **C** — Release B database + manual P4-17 as a **backend track**; RC1 web to production with Release B flags **OFF** and modern analytics flags **OFF** until staging RTV.

---

## 9. Evidence run this audit

| Command | Result |
|---------|--------|
| `git fetch origin` | OK |
| `npm run test:release-a-units` on RC1 @ `4f872cec` | **Pass** (entitlement, admin, broker, messaging 4A, storage 4B contracts) |

---

## 10. Explicit decisions

| # | Question | Answer |
|---|----------|--------|
| 1 | Is **local source-code integration** safe? | **CONDITIONAL** — Git-shaped **yes** (main ⊆ RC1); quality gate = review 61 commits + merge phase3 branch |
| 2 | Is **staging deployment** safe? | **CONDITIONAL** — schema largely ready; **BLOCKER:** P4-17 Realtime RLS manual step incomplete |
| 3 | Is **production backend deployment** safe (full Release B)? | **BLOCKER** — B1/B2/`17120002`/P4-17 RLS not on prod; Release A subset already deployed |
| 4 | Is **production web deployment** safe (full RC1 UI)? | **BLOCKER** — requires ops matrix, analytics flag ladder, and regression RTV; not approved in finalization tracker |
| 5 | Can **App Store 1.1** work without update? | **CONDITIONAL** — **yes** if production changes stay within Release A + no private-media flags; **no** if B1 upload path forced or public `message-audio` made private (B3) |

**Stop:** integration approval gate — no merge/push executed in this audit.