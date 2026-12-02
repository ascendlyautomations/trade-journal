# HYGIENE-01 — Repository Reconciliation Report

**Date:** 2025-12-01  
**Authorization:** PO — post BUILD-01, pre IMP-03C/18A/18B  
**Git commands:** non-destructive only (no reset/stash/clean)

---

## 1. Git state

| Field | Value |
|-------|--------|
| Branch | `web-modernization` |
| HEAD | `1dd78f2411105ae68bda03baf93c9150dec08f27` |
| Remote | `origin` (tracking default branch; not pushed in this package) |
| Staged | **None** |
| Working tree | **Dirty** — 25 modified, 35+ untracked |
| HEAD message | `Checkpoint before class` |

### Diff statistics (uncommitted)

- **Modified:** 25 paths, **+291 / −306** lines (per `git diff --stat`)
- **Untracked:** Implementation reports 71–75, Feed/Activity libs, Feed/Activity UI, BUILD-01 docs, TEST-01 (pending)

### Changes since MASTER-AUDIT-01 (audit time)

| Category | New / updated |
|----------|----------------|
| BUILD-01 code | 6 app/lib files (import, psych, scorecard, settings, propFirm) |
| BUILD-01 docs | `75-*` |
| TEST-01 | `package.json` `test:lib-units` → `tsx --test` |
| WIP (unchanged scope) | Feed 15I, Activity 17D/E, settings test in `test:settings-nav` |
| Audit docs | 74-* register updates |

---

## 2. File inventory by package

### BUILD-01 (complete)

| File | Purpose | Checkpoint |
|------|---------|------------|
| `ImportPageContent.tsx` | CSV account type normalize | **Yes** |
| `PsychologyCoachChat.tsx` | Starter disabled semantics | **Yes** |
| `scorecardScopeAccountPickerProps.ts` | Empty accounts typing | **Yes** |
| `SettingsProfileEditor.tsx` | Avatar crop API | **Yes** |
| `SettingsMembershipWorkspace.tsx` | `billingLabel` null | **Yes** |
| `propFirmPortfolioAnalytics.ts` | Payout amount guard | **Yes** |

### IMP-15I / 15J / 15K — Feed discovery (uncommitted)

| File | Purpose | Report alignment | Complete? |
|------|---------|------------------|-----------|
| `FeedLiveNow.tsx` (new) | Live Now rail | 71-imp-15i | Source complete; **uncommitted** |
| `feedDiscoverySections.ts` (+ test) | Discovery helpers | 15I/15K | **Uncommitted** |
| `feedLiveNowPresentation.ts` (+ test) | Live card presentation | 15I | **Uncommitted** |
| `feedSuggestedTraders.ts` | Refactor selection | 15I | **Modified** — matches extraction intent |
| `feedSuggestedTradersSelection.ts` (new) | Selection logic | 15I | **Uncommitted** |
| `feedSuggestedTraders.test.ts` | Unit tests | 15K | **Modified** |
| `feedLifecycleReadiness.test.ts` (new) | Pass 3 readiness | 15J | **Uncommitted** |
| `FeedPopularRooms.tsx`, `FeedRightRail.tsx`, `FeedSuggestedTraders.tsx` | Rail wiring | 15I | Minor diffs |
| `feedV2Canvas.css` | Live Now styles | 15I | **Modified** |
| `MobileWebDashboardHeader.tsx` | Header trim | Shell/feed | Review — possible dead code removal |

**Overlap:** None with Activity except shared Explore live API contract (documented 15I).

**Closure impact:** IMP-15K **closure remains valid in source**; **git SHA does not yet include** 15I uncommitted files. Checkpoint must land these before treating HEAD as Pass 1 frozen.

### IMP-17D / 17E — Activity (uncommitted)

| File | Purpose | Report alignment | Complete? |
|------|---------|------------------|-----------|
| `useSocialNotificationUnreadCount.ts` (new) | Extracted social unread hook | 17D/17E | **Uncommitted** |
| `useAppNavBadges.ts` | Delegates to hook | 17E dedup | **Modified** — **substantive** vs HEAD |
| `activityReadState.ts` (+ test) (new) | Read-state helpers | 17D | **Uncommitted** |
| `ActivityV2ClearAllModal.tsx` (new) | Clear-all modal | 17D | **Uncommitted** |
| `notifications/page.tsx` | Activity workspace | 17B–E | **Modified** |
| `Navbar.tsx` | Badge wiring | 17D | **Modified** |
| `SettingsAccountDeletionDialogs.tsx` | Minor | 16 | 2-line |

**HEAD vs working tree:** Committed `useAppNavBadges.ts` still **inlines** notification fetch + realtime; working tree **extracts** `useSocialNotificationUnreadCount` per IMP-17E. **Not a functional regression** — **implementation completion pending commit**.

**Flags:** `session` bootstrap badge read unchanged; no flag activation.

**Realtime:** `subscribeNotificationChanges` ownership moves to dedicated hook — matches 17E source audit.

### IMP-16 — Settings (partial uncommitted)

| File | Purpose |
|------|---------|
| `settings/page.tsx` | Integration edits |
| `settingsProfilePrivacyReconciliation.test.ts` (new) | In `test:settings-nav` via prior WIP |
| BUILD-01 touched child components only |

### Documentation (checkpoint)

| Paths | Include |
|-------|---------|
| `docs/web-modernization/71–73` IMP reports | **Yes** (untracked) |
| `docs/web-modernization/74–76` audit/hygiene | **Yes** |
| Playbook, progress, findings, backlog | **Yes** |

### TEST-01

| File | Purpose |
|------|---------|
| `package.json` | `test:lib-units` → `tsx --test`; `test:settings-nav` adds privacy test |

---

## 3. Feed & Activity closure reconciliation

### IMP-15K

| Criterion | Status |
|-----------|--------|
| Discovery / Live Now in source | **Yes** (uncommitted components/libs) |
| No ranking flag activation | **Yes** |
| Integrated regression report claims | **Consistent** with WIP; **commit gap only** |
| Invalidates closure? | **No** — no contradictory revert |

### IMP-17E

| Criterion | Status |
|-----------|--------|
| Badge hook deduplication | **Present in WIP**, not on HEAD |
| Activity page V2 | **Modified** uncommitted |
| Build passes with WIP | **Yes** (BUILD-01 + TEST-01 verified) |
| Invalidates closure? | **No** — advances documented 17E-001 optional fix |

### Substantive discrepancies

**None identified.** If PO prefers HEAD behavior (monolithic `useAppNavBadges`), **would** conflict with 17E report — **current WIP matches 17E intent**.

---

## 4. Duplicate / conflicting / unexplained

| Item | Assessment |
|------|------------|
| Duplicate unread logic | **Being removed** via hook extraction (good) |
| `feedSuggestedTraders` refactor + new selection module | **Intentional** split per 15I |
| `MobileWebDashboardHeader` large deletion | **Unexplained** — PO review at checkpoint (likely feed header dedup) |
| `package.json` settings test addition | **Incomplete 16** test — include in checkpoint |

---

## 5. Native iOS merge-scope (read-only)

**Committed on branch** (`f6ecada..HEAD`), **not modified in HYGIENE-01:**

| File | Purpose |
|------|---------|
| `MarketingDemoUITests.swift` | Empty shell for marketing screen recording |
| `TradeTraxsMarketing.xcscheme` | Scheme runs main app + UITests; **archive enabled** on scheme but marketing is test-only target |
| `TradeTraxsMarketing.xctestplan` | Selects `MarketingDemoUITests` only |

| Question | Answer |
|----------|--------|
| Affects app runtime? | **No** — test target only |
| Affects production web? | **No** |
| App Store archive default? | **No** — primary schemes unchanged; marketing scheme is additive |
| Related to web modernization? | **No** — marketing walkthrough |
| Recommended merge | **Separate commit** or **exclude from web-modernization merge** until PO approves iOS marketing program |

**Do not** include in web checkpoint without explicit PO sign-off (per MASTER-AUDIT-01 MA-AUDIT-008).

---

## 6. Protected dependencies

| Area | Touched in HYGIENE/TEST-01? |
|------|-----------------------------|
| native-ios | **No** |
| supabase/* | **No** |
| RPC / API / flags / env | **No** |

---

## 7. Proposed repository checkpoint (do not execute)

**Working tree will remain dirty until PO commits.**

### Suggested commit groups

1. **`build: stabilize TypeScript and production build (BUILD-01)`**  
   — 6 BUILD-01 source files  

2. **`test: run lib-units with tsx for path aliases (TEST-01)`**  
   — `package.json`  

3. **`feat(feed): IMP-15I discovery, Live Now, suggested traders extraction`**  
   — Feed components, libs, tests, canvas  

4. **`feat(activity): IMP-17D/E unread hook and activity polish`**  
   — `useSocialNotificationUnreadCount`, `useAppNavBadges`, notifications, Navbar, activity libs/modal  

5. **`test(settings): profile privacy reconciliation`**  
   — settings test + any settings page diff  

6. **`docs: Pass 1 audit, BUILD-01, HYGIENE-01, TEST-01, IMP scopes`**  
   — all `docs/web-modernization/71–76`  

7. **EXCLUDE or separate PR:** `native-ios` marketing scheme (PO approval)

### Suggested umbrella message (if squashed — not recommended)

```
chore(web-modernization): Pass 1 hygiene checkpoint — BUILD-01, TEST-01, Feed 15I, Activity 17E WIP, docs
```

---

## 8. Remaining blockers (post-hygiene)

| ID | Blocker |
|----|---------|
| HYGIENE-01 | **Checkpoint not committed** |
| WP-000 | Staging env map unverified |
| IMP-03C / 18A / 18B | Await implementation auth |
| MF-001 | Unresolved (no change in hygiene) |

---

## 9. Stop condition

HYGIENE-01 documentation complete. **No commit. No feature work.**