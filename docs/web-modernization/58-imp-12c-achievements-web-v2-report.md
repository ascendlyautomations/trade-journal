# IMP-12C — Achievements Web V2 (Pass 1)

**Status:** Implemented — verification pending (PO visual + functional review)  
**Date:** 2025-12-01  
**Authority:** Native iOS V1.1 profile achievements + `CreateAchievementViewModel`, web `/achievements` + `AchievementUploadModal`

---

## 1. Functionality inventory (pre-implementation)

### 1.1 Data model (shared — not invented)

| Concept | Storage / contract | Notes |
|---------|-------------------|-------|
| User achievements | `achievements` table via RLS | `ACHIEVEMENT_SELECT` in `lib/achievementTypes.ts` |
| Types | `prop_firm_payout`, `live_trading_payout`, `passed_eval`, `milestone` (+ legacy `payout`) | `canonicalAchievementType` on save |
| Categories | Derived from type (`categoryFromType`) | Filters in `achievementMatchesPageFilter` |
| Manual records | User-created rows + image in `achievements` storage | `AchievementUploadModal` |
| System milestones | Streak/signal UI | `SystemMilestonesSection` + `useUserStreaks` — **not** the same table as manual milestones |
| Social / feed | `achievement_posts` (server) | Native `AchievementInteractionPostIDResolver`; web engagement via existing post helpers |
| Payout linkage | `achievementAccountLink`, `PayoutSetupModal`, prop firm expense sync | Optional workflows on payout/passed_eval types — **no new financial math in this IMP** |

### 1.2 Native iOS V1.1

| Capability | Location | Web Pass 1 |
|------------|----------|------------|
| Profile achievements tab | `AchievementsContainerView` / `ViewModel` | `/achievements` owner collection |
| Grid / list layout | `ProfileBrowseLayoutToggle` | Desktop responsive card grid |
| Create | `CreateAchievementView` | `AchievementUploadModal` (unchanged logic) |
| Detail | `AchievementDetailView` | `AchievementsPageDetailModal` |
| Delete | Owner confirm in container VM | `useDeleteAchievementConfirmation` |
| Share | `SharedContentShareSheet` | Detail modal / existing share (unchanged) |
| Vault | `vaultStore` on cards | Via feed/profile engagement paths (unchanged) |
| Engagement prefetch | `engagementStore?.prefetch` | Existing web engagement stores (unchanged) |

### 1.3 Web (preserved)

| Capability | Implementation |
|------------|----------------|
| Load own achievements | `useUserAchievements` → `userAchievementsCache` → `fetchOwnAchievements` |
| Filters | `ACHIEVEMENT_TYPE_FILTER_OPTIONS` (desktop), mobile combined **Payouts** chip |
| Featured section | `is_featured` rows (desktop only) |
| Milestones tab | `filter === "milestones"` → `SystemMilestonesSection` + manual milestone cards |
| Create / edit | `AchievementUploadModal` + `/create/achievement` route still valid |
| Media | `achievementImagePublicUrl` + `ContentMediaPreview` / `StorageImage` presets |
| Delete | Supabase delete + `patchUserAchievementsCache` |
| Demo | `isExploreWriteBlocked` / demo achievements |
| TraxPro | **Not** a TraxPro-gated page (creation limits in upload modal / server — unchanged) |

### 1.4 Confirmed parity gaps (Pass 2+)

| Gap | Severity |
|-----|----------|
| iOS grid/list toggle on dedicated achievements route | P2 |
| iOS overflow actions vs web Edit/Delete buttons on cards | P2 |
| iOS pagination cursor on profile | P3 for `/achievements` (web loads full owner list from cache) |
| Share sheet UX parity | P2 |
| Full `achievement_posts` thread history on achievements page | Out of scope (feed/detail) |

---

## 2. Payout achievement relationships (documented)

- **Independent records** in `achievements` with optional `account_id` and metadata.
- **Prop firm payout** create/edit may open `PayoutSetupModal` and `syncPropFirmAccountPurchaseExpense` (`AchievementUploadModal`) — intentional existing sync; this IMP did not alter those contracts.
- **Withdrawals / Prop Firm analytics** may *read* payout achievements (`PayoutHistorySupport`, native `WithdrawalAchievementLinkStore`) — achievements do not replace ledger rows.
- Deleting an achievement removes the row (+ existing server/RLS rules); does **not** delete unrelated withdrawal ledger entries unless already defined in upload/delete handlers (unchanged).

---

## 3. Layout (Pass 1)

| Layer | Decision |
|-------|----------|
| Scope | `[data-tt-achievements-v2]` + `achievementsV2Canvas.css` |
| Container | `AUTH_PAGE_CONTAINER_CLASS` |
| Header | Compact toolbar + **Create achievement** CTA; shell owns desktop title (`lg:sr-only` page H1) |
| Grid | 1 → 2 (640px) → 3 (1024px) → 4 (1440px); featured subset 1→2→3 |
| Mobile | `MobileWebProfileAchievementGrid` preserved |
| Appearance | Semantic Light/Dark; TradeTraxs OG retains gradient page background |

---

## 4. Files delivered

| Path | Role |
|------|------|
| `app/achievements/page.tsx` | Thin entry |
| `app/achievements/layout.tsx` | V2 canvas import |
| `app/components/achievements/AchievementsPageContent.tsx` | Page logic + V2 layout |
| `app/components/achievements/achievementsV2Canvas.css` | Semantic tokens, grid, gallery card overrides |

**Unchanged (protected):** `AchievementUploadModal`, `AchievementsPageDetailModal`, `AchievementCard` (shared), `lib/achievements.ts`, `lib/userAchievementsCache.ts`, Supabase RLS, storage policies, `AchievementUploadModal` payout workflows.

**Deprecated on this route only:** `achievementsDesktopDensity.css` import removed from page (grid now in V2 canvas). File retained for any legacy references.

---

## 5. State ownership

- **Source of truth:** `userAchievementsCache` + `ensureOwnAchievementsLoaded` (single-flight `inFlight` map).
- Mutations: upload modal save → `refresh()`; delete → `patchUserAchievementsCache` + confirm modal.
- No new global store. Filter state remains local `useState`.
- Streak milestones: `useUserStreaks` — separate from achievements list cache.

---

## 6. Verification

| Check | Result |
|-------|--------|
| `lib/achievements.test.ts` + `validateAchievementForm.test.ts` | **Pass** (23 tests) |
| ESLint touched files | **Pass** |
| `tsc` achievements paths | **Pass** |
| `npm run build` | **Fail** — unrelated `PsychologyCoachChat.tsx:274` (documented; not modified) |
| Browser / cross-platform RTV | **Not run** |

---

## 7. Pass 2 backlog

| ID | Item |
|----|------|
| P2-ACH-001 | Visual RTV: categories, empty/single/many, missing image, large certificate, modals |
| P2-ACH-002 | Owner overflow menu (Edit / Delete) aligned with Trades/Rooms |
| P2-ACH-003 | Portaled create modal token pass under `body:has([data-tt-achievements-v2])` |
| P2-ACH-004 | Mobile profile grid semantic token pass |

---

## 8. Protected-path confirmation

No changes to native iOS, migrations, RLS, RPCs, storage policies, achievement eligibility definitions, payout ledger contracts, or billing.

**Stop for product owner review.**