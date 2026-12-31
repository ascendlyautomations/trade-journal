# Mobile web architecture audit (Stage C)

**Branch:** `work/web-modernization-reconciliation`  
**Shell breakpoint:** `MOBILE_WEB_SHELL_MEDIA` — max-width **1023px** (`lib/mobileWebShellBreakpoint.ts`, `useMobileWebShellViewport`).  
**Chrome:** `PlatformChrome` → `WebAppChrome` → `Navbar` + `MobileWebTabBar` (`lib/mobileWebTabBar.ts`, hamburger overlay).

This document maps **what actually renders** on mobile web versus overlapping desktop/legacy paths. It is a living audit for reconciliation work—not a full parity spec.

---

## Summary pattern

| Layer | Role |
|-------|------|
| **`MobileWebViewport`** | CSS-gated wrapper; shows children only inside mobile shell media |
| **`useMobileWebShellViewport()`** | Client hook for branching logic, modals, portal targets |
| **`*MobileWeb.css`** | Route-level responsive layout next to desktop canvas CSS |
| **`app/components/mobile/*`** | iOS-aligned surfaces (headers, sheets, tab chrome) |
| **Shared desktop components** | Often still mounted but hidden via CSS (`tt-dash-hide-*`, `max-lg:hidden`) — **consolidation target** |

---

## Active implementations by area

| Area | Route / entry | Mobile-active UI | Desktop / shared | Overlap / redundancy notes |
|------|----------------|------------------|------------------|----------------------------|
| **Dashboard** | `app/(app)/dashboard/page.tsx` | V2 canvas `tt-dash-v2-mobile` (1023px CSS); mobile blocks from `DashboardCharts` + `dashboardMobileWeb.css`; gear sheet `MobileWebDashboardEquityDrawdownSettingsSheet` | `tt-dash-v2-main` (≥1024px); hero/prop firm, discipline grid, journal column | **Stage C:** client `isMobileDashboard` + single `DashboardCharts` with `mobileOnly` on phone; psychology portal uses mobile/desktop slots only (no 768px tablet slot). Legacy v1 trees gated by `dashboardCanvas.css` at 1024px. |
| **Trades** | `trades/page.tsx` → `TradesPageMainContent.tsx` | `MobileWebTradesSurface` + filter/action sheets | Desktop table, `TradesDesktopFiltersDialog`, KPI strip | Same data path; mobile search historically scoped to visible page slice (see modernization docs). |
| **Trade detail** | `app/trade/[id]/TradeDetailPageClient.tsx` | `MobileWebTradeDetailSurface` | Desktop detail layout in same client | Clear split by viewport wrapper pattern. |
| **Calendar** | `app/calendar/page.tsx` | `MobileWebCalendarMonthSummary`, `MobileWebCalendarSelectedDayPanel`, `calendarMobileWeb.css` | Full desktop calendar grid | Hybrid page: desktop grid + mobile panels in one tree. |
| **Feed** | `app/(app)/feed/page.tsx` | `MobileWebViewport`, `MobileWebClipsPager`, clips immersive tab-bar hooks | Desktop feed columns | Large page; mobile clips path is distinct immersive mode. |
| **Profile** | `app/profile/[id]/page.tsx` | `MobileWebViewport`, profile header, section picker, network notice | Desktop profile chrome and tabs | Profile cards/modals use `useMobileWebShellViewport` for sheets vs dialogs. |
| **Messages** | `MessagesShell.tsx`, `messages/[id]/page.tsx` | `MobileWebMessagesInbox` + chrome; DM thread mobile headers/back (`followMobileWebBack`); `MobileWebDmMessageActionSheet` | `MessagesDesktopInbox` split helper shared | List vs thread routing; desktop inbox not used on phone shell. |
| **Explore** | `app/explore/page.tsx` | `MobileWebExploreHome` (primary mobile tree) | Desktop discovery in same file behind breakpoints | Mobile home component is the main phone entry. |
| **Leaderboard** | `app/leaderboard/page.tsx` | `MobileWebLeaderboardSurface` + mobile filters | Desktop leaderboard table/cards | Explicit mobile surface component. |
| **Settings** | `app/settings/page.tsx` | `MobileWebSettingsHome` inside `MobileWebViewport` | Desktop settings sections | Dual navigation: mobile home hub vs desktop sidebar sections. |
| **Create / upload** | Various + `MobileWebQuickTradeHost`, upload bars/sheets | Global mobile upload queue/status components | Desktop create flows | Host-level components in `app/components/mobile/`. |
| **Nav / headers** | `Navbar`, `MobileWebTabBar`, `MobileWebPageHeader`, hamburger | Bottom tabs, in-app back stack, page title resolution via `resolveMobileWebPageHeader` | Desktop navbar + sidebar | Single chrome stack; feature flags hide tabs on immersive routes (clips, social detail). |
| **Trade rooms / live** | Trade room mobile tab shells, broadcast overlays | `MobileWebTradeRoomsHome`, session chrome hosts | Desktop room layout | Native-adjacent broadcast UX on mobile web only. |
| **Analytics prop firm** | `analytics/propfirm/page.tsx` | `MobileWebPropFirmSurface` | Desktop analytics canvas | Optional mobile surface for long analytics page. |

---

## Redundant or inactive (candidates — do not delete without consumer audit)

| Item | Status |
|------|--------|
| **Dashboard duplicate `DashboardCharts` mounts** (premium + free, hidden desktop trees on phone) | **Addressed Stage C** — one mobile mount with `mobileOnly`. |
| **`PSYCHOLOGY_INSIGHTS_SLOT_ID.tablet`** | **Unused** after Stage C portal resolution (desktop vs mobile only). Slot IDs may remain in constants for safety; no tablet DOM target required. |
| **`MobileWebDashboard*` sections** (hero, metric strip, etc.) | Present in codebase; dashboard page composes V2 mobile column—not every legacy `MobileWebDashboard*` block is mounted on current V2 path. Verify before reuse vs delete. |
| **768px breakpoints** in older CSS | Some routes still use `md:` (768px) while shell uses **1024px** — causes “tablet hybrid” (desktop nav + narrow content). Dashboard discipline grid moved to 1024px in Stage C. |
| **Demo routes** (`app/demo/*`) | Separate from production mobile shell; not audited here. |

---

## iOS reference vs mobile web (consistency gaps, prioritized)

1. **Breakpoint alignment (P0)** — Finish auditing routes that branch at 768px instead of `MOBILE_WEB_SHELL_MEDIA` (dashboard psychology fixed Stage C; scan remaining `matchMedia("(min-width: 768px)")` in app routes).
2. **Dashboard density (P0)** — After consolidation, RTV metric order, card radii, and section spacing against iOS `TradeTraxs` dashboard; tune `dashboardMobileWeb.css` / V2 tokens only where needed.
3. **Trades list parity (P1)** — Confirm filter sheet + card typography match iOS trade history; address full-history search if still paginate-limited on mobile.
4. **Calendar (P1)** — Mobile day panel vs iOS month/day navigation; year overview component exists but may need tighter header parity.
5. **Messages thread chrome (P1)** — Header/back already mobile-specific; verify safe-area padding and composer vs iOS DM.
6. **Settings hub (P2)** — Mobile home vs iOS settings grouping; desktop sections deep-link behavior on phone.
7. **Explore / leaderboard filters (P2)** — Shared `MobileWebFilterTrigger` pattern vs one-off filter UIs.
8. **Loading / empty (P2)** — Standardize on mobile dashboard empty copy components across trades/feed where strings differ from iOS.
9. **Trade rooms / broadcast (P3)** — Intentionally web-heavy; parity optional.

---

## Atlas `dashboard-mobile-layout.patch` (Stage C disposition)

| Retained (adapted) | Rejected / deferred |
|--------------------|---------------------|
| `useMobileWebShellViewport` on dashboard page | Blind full-file apply over preserved modernization |
| Single scorecard + trading rules ownership | Removing desktop free-tier hero entirely (desktop hero remains premium-gated) |
| `DashboardCharts` `mobileOnly` prop | Any equity chart change (Stage B owns equity frame) |
| CSS 1023/1024 SSR visibility for v2 mobile/main | Atlas offline-only validation without our CI suite |
| `lib/dashboardViewportOwnership.test.ts` + npm script | |

---

## Validation commands (mobile dashboard subset)

```bash
npm run test:mobile-dashboard-viewport
npm run test:mobile-equity-curve
npx tsc --noEmit
npm run test:admin-shell
npm run test:backend-v2
npm run build
```

---

## Manual RTV checklist (no Playwright in Stage C)

**Mobile Safari (or Chrome device mode) — width 390px and 1023px**

- [ ] Sign in; dashboard loads without duplicate scorecard or rules blocks.
- [ ] Equity curve visible when enabled in gear settings (non-blank plot).
- [ ] Psychology insights card appears in mobile slot; resize across 1023→1024 moves portal to desktop slot.
- [ ] Free vs Pro: entitlement CTAs only when not Pro; Pro mobile charts once.
- [ ] Bottom tab bar visible; gear sheet opens/closes.
- [ ] Scroll: no horizontal bleed; safe-area on home indicator.

**Desktop — width ≥1024px**

- [ ] Dashboard unchanged visually vs pre–Stage C (hero/prop firm for premium, discipline grid, journal column).
- [ ] No mobile-only `tt-dash-v2-mobile` content visible.
- [ ] Filters, account picker, customization dialogs still work.

**Regression spot-check**

- [ ] `/trades` mobile surface loads; `/trade/[id]` mobile detail.
- [ ] `/messages` inbox; thread back navigation.
- [ ] Admin (`/admin`) still gated (unaffected by dashboard commit).

---

*Refs:* [`CURRENT_STATUS.md`](./CURRENT_STATUS.md), [`ATLAS_MOBILE_DASHBOARD_20261229.md`](./ATLAS_MOBILE_DASHBOARD_20261229.md), [`TRADETRAXS_PROJECT_RECONCILIATION.md`](./TRADETRAXS_PROJECT_RECONCILIATION.md).