# IMP-14E — Profile Web V2 Achievements and Content Pinning

**Status:** Implemented — **awaiting product owner visual and functional review** before IMP-14F  
**Date:** 2025-12-01  
**Depends on:** [IMP-14C](./63-imp-14c-profile-trades-clips-posts-report.md), [IMP-12C](./58-imp-12c-achievements-web-v2-report.md), [IMP-14A](./61-imp-14a-profile-web-v2-preflight-report.md)

---

## 1. Executive summary

| Area | Outcome |
|------|---------|
| **Achievements gallery** | Single responsive `tt-profile-v2-achievements-gallery`; removed desktop **Featured** strip; `AchievementCard` `profileV2` + compact no-image row |
| **Pinning UX (PO)** | **No** strip above tabs; pinned-first **within** each tab |
| **Trades** | Client sort `sortProfileTradesPinnedFirst` (fixes missing pin ordering on paginated list) |
| **Posts** | Existing `sortProfileWallPosts` + `is_pinned` column mutations unchanged |
| **Clips** | **Not supported** — no `is_pinned` / profile pin type for reels on web |
| **Achievements showcase** | Owner **Pin/Unpin** via existing `rpc_v1_profile_pin_content` / `unpin` (**max 3 cross-type**); order from `profile_pinned_content` when Achievements tab loads |
| **Dual persistence (documented)** | Trades/posts still use column `is_pinned` UPDATE; achievements use showcase RPC + table — **not unified** (Pass 3 / PO) |

---

## 2. Pinning capability matrix

| Content | Native | Web (14E) | State source | Pin mutation | Unpin | Limit | Reorder |
|---------|--------|-----------|--------------|--------------|-------|-------|---------|
| Trade | Yes | Yes | `trades.is_pinned` | `trades` UPDATE | Same | Per-row (web) | **No web** |
| Profile post | Yes | Yes | `profile_posts.is_pinned` | `profile_posts` UPDATE | Same | Per-row (web) | **No web** |
| Achievement | Yes | **Partial** | `profile_pinned_content` | `rpc_v1_profile_pin_content` | `rpc_v1_profile_unpin_content` | **3 global** across types | **No web** (`rpc_v1_profile_reorder` unused) |
| Clip / reel | RTV | **No** | — | — | — | — | — |

**Native reorder:** `rpc_v1_profile_reorder_pinned_content` — **not wired on web** (requires PO-approved UI; no drag-and-drop without persistence).

---

## 3. Achievement native/web parity (presentation)

| Feature | Native | Web 14E |
|---------|--------|---------|
| Responsive achievement grid | Yes | Yes (1→3 cols) |
| Classification types | Authoritative | Unchanged (`achievement_type`) |
| Media / certificates | `achievementImagePublicUrl` | Same + bounded `tt-profile-v2-achievement-media` |
| No image | Compact metadata | `tt-profile-v2-achievement-no-media` (no square slab) |
| Detail modal | Yes | `LazyAchievementDetailModal` unchanged |
| Create/edit on profile | Entry elsewhere | Unchanged (`/achievements`, upload modal) |
| Engagement + Vault | Yes | `ProfileAchievementSocialCard` unchanged contracts |
| Featured strip above list | iOS varies | **Removed** per PO |

---

## 4. Pin presentation

- Shared `tt-profile-v2-pin-badge` (trades V2, posts `galleryV2`, achievements showcase / `is_featured` badge for visitors).
- Owner achievement **Pin/Unpin** compact button on card (not portaled overflow yet).
- Pin limit feedback via existing popup when RPC returns `pin_limit_reached`.

---

## 5. Files

| File | Role |
|------|------|
| `lib/profilePinnedContent.ts` | Sort helpers, showcase fetch, RPC wrappers |
| `lib/profilePinnedContent.test.ts` | Unit tests (node:test) |
| `profileV2Achievements.css` | Gallery tokens |
| `ProfileAchievementsTab.tsx` | V2 gallery |
| `AchievementCard.tsx` | `profileV2`, `showPinBadge`, no-image compact |
| `ProfileAchievementSocialCard.tsx` | V2 shell |
| `ProfilePostCard.tsx` | V2 pin badge on posts |
| `app/profile/[id]/page.tsx` | Sort trades, showcase pins, achievement handler |

---

## 6. Verification

| Check | Result |
|-------|--------|
| `node --test lib/profilePinnedContent.test.ts` | **Passed** |
| `node --test lib/profileBootstrap.profile.test.ts` | **Passed** (regression) |
| Turbopack compile | **Passed** |
| Full `tsc` | **Failed** — unrelated Import page |
| ESLint (touched) | **Passed** after fixes |
| Browser RTV (pin limit, cross-type pins, appearances) | **Not performed** |

---

## 7. Pass 3 / PO decisions

- Unify trades/posts column pins with `profile_pinned_content` (or migrate web to RPC only).
- Wire native pin **reorder** on web.
- Clips pinning if product adds contract.
- Merge showcase pin indicator with trade/post column pins in one authoritative model.
- IMP-14D follow-ups retained in refinement backlog (calendar mobile redirect, stats eager RPC, etc.).

---

## 8. Protected paths

No schema/RLS/RPC definition changes, no Feed card overwrites, no new stores, `backendV2.profile` still OFF.

---

**No commit, push, or deploy.** Stop for PO review before **IMP-14F**.

*End of IMP-14E*