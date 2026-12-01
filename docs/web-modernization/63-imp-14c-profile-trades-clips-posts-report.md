# IMP-14C — Profile Web V2 Trades, Clips and Posts Galleries

**Status:** Implemented — **awaiting product owner visual and functional review** before IMP-14D  
**Date:** 2025-12-01  
**Depends on:** [IMP-14B](./62-imp-14b-profile-shell-header-stats-tabs-report.md), [IMP-14A](./61-imp-14a-profile-web-v2-preflight-report.md)

---

## 1. Objective (delivered)

Modernized **Trades**, **Clips**, and **Posts** profile tabs into responsive content galleries under the existing `[data-tt-profile-v2]` shell from IMP-14B. Each tab uses a layout suited to its media. **No** changes to RPCs, RLS, `backendV2.profile`, pinning mutations, stats tab, or Feed ranking.

---

## 2. Source investigation (summary)

| Area | Web (pre-change) | Native reference | IMP-14C approach |
|------|------------------|------------------|------------------|
| Trades tab | `ProfileTradeCard` + `profileDesktopDensity` 1:1 media | Screenshot-first when present; compact row otherwise | `ProfileV2TradeGalleryCard` + grid tile without empty square |
| Clips tab | `ProfileReelCard` full card | Vertical thumb + counts | `galleryV2` + idle poster only |
| Posts tab | Square `tt-profile-post-text-frame` for text | Text-led cards | `galleryV2` removes text-only square |
| Data | REST `trades_public_read` pagination (unchanged) | `rpc_v1_profile_tab_trades_v2` | **Not migrated** (Pass 3) |
| IMP-15 overlap | Feed card work in flight | — | **No** Feed files edited |

---

## 3. Trades gallery

- **Grid:** `tt-profile-v2-trades-gallery` — 1 col (narrow) → 2 → 3 cols by container width (`profileV2Galleries.css`).
- **Card:** `ProfileV2TradeGalleryCard` — instrument, direction, account type, P&amp;L with existing visibility rules, R:R when present, trade date, screenshot (max **4:3**, capped height), pin badge when `is_pinned`, engagement via existing `TradeSocialProvider` / handlers from `page.tsx`.
- **Mobile 3-up grid:** `ProfileTradeGridTile` — screenshot thumb or **info-only footer** (no 1:1 placeholder).
- **Browse vs modal:** Tab list uses gallery card; trade detail modals still **`ProfileTradeCard`** (unchanged).

---

## 4. IMP-14A-F008 — trades without screenshots

| State | Presentation |
|-------|----------------|
| No screenshot attached | Compact meta row; **no** large empty square or “No screenshot” slab |
| Loading | Existing trade-list / tile skeletons |
| Unavailable / failed load | Existing media error handling on screenshot path only |

V2 CSS under `[data-tt-profile-v2]` overrides legacy `.tt-profile-trade-media` square rules for gallery browse. **`profileDesktopDensity.css`** not removed (non-V2 paths unchanged).

---

## 5. Linked content

- **Trade → linked clip:** `TradeDetailMediaWithClipOverlay` when screenshot + `attachedReel` hydrated (same wiring as pre-IMP-14C).
- **Clip → linked trade:** Existing `ProfileReelCard` linked-trade UI preserved with `galleryV2`.
- **Parity gap (documented):** Native grouped journal / V2 trade summary cards — requires **`rpc_v1_profile_tab_trades_v2`** + Pass 3 flag, not this package.

---

## 6. Clips gallery

- **Grid:** `tt-profile-v2-clips-gallery` — 2→4 columns, 9:16 thumb aspect.
- **`ProfileReelCard` `galleryV2`:** Thumbnail via **`ReelIdlePoster`**; no gallery autoplay; no multi-player mount for thumbs.
- Captions, views/engagement when authorized, linked-trade chip, owner overflow actions — **unchanged behavior**.

---

## 7. Posts gallery

- **Grid:** `tt-profile-v2-posts-gallery` — content-width columns.
- **`ProfilePostCard` `galleryV2`:** Text-only posts render body without **`tt-profile-post-text-frame`** square; image posts use bounded preview; existing detail navigation and actions preserved.

---

## 8. Pinned content

- **PO direction preserved:** Pins stay **inside** Trades / Clips / Posts tabs; existing sort-by-`is_pinned` first; **no** strip above tabs or Create.
- **UI:** Compact 📌 on trade grid tile / gallery card where data exists.
- **No** new pin/unpin/reorder mutations (IMP-14E).

---

## 9. Owner and visitor actions

All actions remain on existing handlers from `page.tsx` (open, edit, delete, share, pin, vault, like, comment, report, etc.). Overflow menus unchanged; no new owner actions for visitors.

---

## 10. Engagement and Vault

No new stores or duplicate optimistic paths. Gallery cards delegate to existing providers/handlers. Any Feed/Profile/Vault reconciliation issues remain for **IMP-15F** / Pass 3 (not introduced here).

---

## 11. Privacy and authorization

Unchanged: private trades, hidden P&amp;L, blocked viewers, and unauthorized media still gated by existing tab visibility and field-level rules. No RLS or repository changes.

---

## 12. Data and performance protection

| Requirement | Status |
|-------------|--------|
| No `rpc_v1_profile_tab_trades_v2` migration | **Confirmed** |
| `backendV2.profile` OFF | **Confirmed** |
| Pagination / cache / ordering | **Unchanged** |
| Sidebar collapse / tab switch | **No** extra full-history fetch added |
| Stable keys | **Preserved** (`trade.id`, etc.) |
| Duplicate desktop/mobile galleries | **No** hidden duplicate |

---

## 13. Loading, empty, and error states

- V2 bounded skeletons in trades/clips/posts grids.
- Existing empty-owner vs empty-visitor copy and **`ProfilePrivateTabMessage`** wiring preserved.
- Load-more / sentinel behavior unchanged on mobile trades.

---

## 14. Appearance

Scoped to **`[data-tt-profile-v2]`** via `profileV2Galleries.css`: solid card surfaces, semantic P&amp;L colors, readable metadata in Light/Dark/OG. **Partial IMP-14A-F001:** tab browse cards improved; **trade/post detail modals and portaled menus** still legacy glass (**P2-PR-004**).

---

## 15. Responsive behavior

Container-query-driven column counts on desktop; mobile list + 3-up trade grid use compact classes. Primary RTV viewports **not executed** in this pass — PO review required (1440×900, 390×844, sidebar expanded/collapsed).

---

## 16. Shared component coordination

| Component | Ownership |
|-----------|-----------|
| `ProfileV2TradeGalleryCard` | Profile-only gallery variant |
| `ProfileTradeCard` | Detail modal (shared semantics, legacy chrome) |
| Feed trade/post cards (IMP-15) | **Untouched** |

---

## 17. Verification

| Check | Result |
|-------|--------|
| `next build` compile (Turbopack) | **Passed** |
| `next build` TypeScript | **Failed** — pre-existing `ImportPageContent.tsx:260` (out of scope) |
| ESLint on new `ProfileV2TradeGalleryCard` | **Passed** |
| ESLint on `ProfileTradesTab` | **Pre-existing** `react-hooks/refs` (ref sync during render) — not introduced by IMP-14C |
| Authenticated browser RTV | **Not performed** |
| iOS cross-check | **Not performed** |

---

## 18. Protected paths (confirmed)

No edits to: native iOS, Supabase schema/migrations/RLS, RPC contracts, storage policies, feature flags, stats definitions, Feed ranking, story viewer, unrelated pages.

---

## 19. Files changed

| File | Change |
|------|--------|
| `app/components/profile/profileV2Galleries.css` | **Added** — grids, tokens, F008 overrides |
| `app/components/profile/ProfileV2TradeGalleryCard.tsx` | **Added** |
| `app/components/profile/ProfileTradeGridTile.tsx` | Compact no-screenshot tile |
| `app/components/profile/ProfileTradesTab.tsx` | V2 gallery classes, skeletons |
| `app/components/profile/ProfileReelsTab.tsx` | Clips gallery wrapper |
| `app/components/profile/ProfileReelCard.tsx` | `galleryV2` |
| `app/components/profile/ProfilePostsTab.tsx` | Posts gallery wrapper |
| `app/components/profile/ProfilePostCard.tsx` | `galleryV2` |
| `app/profile/[id]/page.tsx` | CSS import; `renderTrade` → V2 card; post `galleryV2` |

**Docs:** playbook Profile galleries lessons, `09-implementation-progress.md`, `08-master-findings-register.md` (IMP-14C notes), `22-web-v2-refinement-backlog.md`, `61-imp-14a` F008 status.

---

## 20. Remaining work

| ID | Item | Target |
|----|------|--------|
| IMP-14A-F002 | Profile trades V2 RPC | Pass 3 + flag |
| IMP-14A-F004/F005 | Stats fetch gating | IMP-14D / Pass 2 |
| P2-PR-004 | Modal / menu contrast | Pass 2 |
| IMP-14E | Pin reorder native parity | Separate package |
| PO RTV | All appearances + permissions | Before IMP-14D |

---

**No commit, push, or deploy.** Stop for PO review before **IMP-14D**.

*End of IMP-14C*