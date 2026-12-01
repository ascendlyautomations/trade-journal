# IMP-14B — Profile Web V2 Shell, Header, Statistics and Tabs

**Status:** Implemented — IMP-14C galleries landed; **PO review** continues for full Profile V2  
**Date:** 2025-12-01  
**Design direction:** Option C — Balanced Profile (IMP-14A)  
**Authority:** IMP-14A preflight (`61-imp-14a-profile-web-v2-preflight-report.md`)

---

## Executive summary

| Topic | Outcome |
|-------|---------|
| **Canvas** | `[data-tt-profile-v2]` + `profileV2Canvas.css` — page-local tokens; **removed** `socialDesktopTheme.css` import from profile route |
| **Width** | `tt-profile-v2-canvas` / `tt-profile-v2-tab-pane` — `max-width: 80rem` (~1280px), centered |
| **Light mode** | **IMP-14A-F001 addressed** in scoped shell (header, stats, tabs); tab **content cards** still legacy glass (**IMP-14C**) |
| **Statistics** | Unified `tt-profile-v2-stats-band` — single surface, divided items (not seven full-width cards) |
| **Tabs** | Semantic `tt-profile-v2-tab` with `aria-selected`, keyboard focus ring; mobile picker uses native tab order (**no Calendar** on mobile web — see IMP-14D/14G) |
| **Extraction** | `ProfileV2Layout.tsx` — Workspace / Outer / Canvas / TabPane boundaries; data remains in `page.tsx` |
| **Pinned content** | **No strip** in Pass 1. PO: pins sort **within tab content** (trades/posts), **not** above Create/actions row — documented for **IMP-14E** |
| **Protected** | No RPC/flag/schema changes; `backendV2.profile` still **OFF** |
| **Build** | `next build` compiles; **full TS check blocked** by pre-existing `ImportPageContent.tsx` error (unchanged per instructions) |

---

## 1. Files changed

| File | Change |
|------|--------|
| `app/components/profile/profileV2Canvas.css` | **New** — scoped V2 tokens (light/dark/OG), header, stats, tabs |
| `app/components/profile/ProfileV2Layout.tsx` | **New** — `ProfileV2Workspace`, `ProfileV2Outer`, `ProfileV2Canvas`, `ProfileV2TabPane` |
| `app/components/profile/ProfileHeader.tsx` | Compact desktop layout; semantic classes; reduced padding |
| `app/components/profile/ProfileOverviewStats.tsx` | Unified stats band presentation |
| `app/components/profile/ProfileTabs.tsx` | V2 tab chrome + a11y ids |
| `app/components/mobile/profile/MobileWebProfileHeader.tsx` | `tt-profile-v2-header` wrapper |
| `app/components/mobile/profile/MobileWebProfileSectionPicker.tsx` | V2 tab classes; tab order matches desktop; Calendar tab |
| `app/profile/[id]/page.tsx` | V2 layout wiring; removed `tt-phase1-dark` / `socialDesktopTheme` on route |

**Not changed:** Tab bodies (`ProfileTradesTab`, cards, stats tab charts), data fetching, mutations, flags.

---

## 2. Component boundaries (for IMP-14C+)

```
ProfileV2Workspace [data-tt-profile-v2]
  └─ ProfileV2Outer
       ├─ ProfileV2Canvas (header, stats, tabs)
       │    ├─ PlatformProfileHeader → ProfileHeader
       │    ├─ MobileWebProfileHeader (mobile)
       │    ├─ ProfileOverviewStats (desktop)
       │    └─ ProfileTabs / MobileWebProfileSectionPicker
       └─ ProfileV2TabPane (tab panels — legacy card UI inside)
```

**Data ownership:** Unchanged — `app/profile/[id]/page.tsx` + existing caches/RPC calls.

---

## 3. IMP-14A findings — resolution

| ID | Status |
|----|--------|
| **IMP-14A-F001** (light contrast shell) | **Resolved** for header/stats/tabs via `[data-tt-profile-v2]` |
| **IMP-14A-F008** (empty trade media) | **Resolved tab browse** — [IMP-14C](./63-imp-14c-profile-trades-clips-posts-report.md) |
| **IMP-14A-F002** (trades V2 RPC) | **Open** — Pass 3 |
| **IMP-14A-F004/F005** (eager stats / unbounded fetch) | **Open** — documented only |
| **IMP-14A-F006** (pinned strip) | **Deferred** — within-tab pin sort only today; **IMP-14E** per PO: **no strip above Create row** |
| **IMP-14A-F010** (Create duplication) | **Unresolved** — Create menu **preserved** per IMP-14B scope |

---

## 4. Product owner decisions (IMP-14A §27)

| Decision | IMP-14B action |
|----------|----------------|
| Layout A/B/C | **C implemented** |
| max-width | **~1280px (`80rem`)** — adjustable |
| Remove Profile Create on desktop | **Not removed** — awaiting separate PO approval |
| Pinned content scope | **Documented:** category-top sort only; no global strip above tabs/create |
| Profile Insights visibility | Unchanged (flag OFF) |
| Flag cutover timing | **Not in 14B** |

---

## 5. Appearance verification

| Check | Method | Result |
|-------|--------|--------|
| Light header/stats/tabs contrast | Source + CSS token review | **Pass (source)** |
| Dark / OG shell | Token inheritance from `web-v2-appearance.css` | **Pass (source)** |
| Owner / visitor / public route | Same component; permission props unchanged | **Pass (source)** |
| Tab content readability | Legacy card classes | **Partial** — RTV / IMP-14C |
| 1440×900, 390×844, sidebar states | — | **RTV** (not run in agent session) |
| Browser runtime | — | **Not performed** |

---

## 6. Verification commands

| Command | Result |
|---------|--------|
| `next build` compile | ✓ Compiled |
| Project `tsc` | ✗ Blocked by `ImportPageContent.tsx:260` (pre-existing) |
| ESLint (touched profile files) | ✓ No errors reported |

---

## 7. Pass 2 refinements (optional)

- Portaled `ProfileCreateMenu` dropdown light surfaces under `[data-tt-profile-v2]` if contrast gaps remain
- `ProfileTradeRoomSection` spacing inside compact header
- Skeleton profile page tokens for V2 boundary

---

## 8. Pass 3 requirements

- Enable `backendV2.profile` + `rpc_v1_profile_tab_trades_v2` (staging shadow)
- Gate `rpc_v1_profile_statistics_bootstrap` to Stats tab
- Pinned content via **`rpc_v1_profile_pin_content`** — **within each tab list**, sorted first (**not** above section picker / Create row)
- Numeric parity RTV (MF-029 streak)

---

## 9. Protected-path confirmation

No changes to: iOS, Supabase, RLS, RPCs, flags, feed, shared engagement contracts, `socialDesktopTheme.css`, story viewer internals.

---

**Stop for PO review before IMP-14C.**

*End of IMP-14B*