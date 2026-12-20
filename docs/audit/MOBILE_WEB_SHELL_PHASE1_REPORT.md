# Mobile web shell — Phase 0 & Phase 1 implementation report

**Date:** 2026-12-18  
**Scope:** Navigation parity + unified mobile application shell (frontend only).  
**Reference:** [MOBILE_WEB_USABILITY_AUDIT.md](./MOBILE_WEB_USABILITY_AUDIT.md)

## Summary

- **Phase 0:** Phone hamburger menu is generated from `lib/desktopAppNavConfig.ts` via `lib/mobileWebNavConfig.ts`. Settings and Notifications are pinned at the top of the menu (no scrolling required for Settings).
- **Phase 1:** Mobile shell breakpoint coordinated at **1024px** (`lg`). Compact journal toolbars hide the global navbar and expose menu + notifications in-page. Tab bar stays visible on ordinary secondary routes. Get-the-App banner is suppressed on signed-in app routes.

## Breakpoint policy

| Viewport | Shell |
|----------|--------|
| **&lt; 1024px** | Mobile web shell: `Navbar`, bottom tab bar, `MobileWebViewport` layouts, `useDesktopAppShell` false |
| **≥ 1024px** | Desktop sidebar (`DesktopAuthenticatedShell`), `DesktopWebViewport`, no tab bar |

**Rationale:** Documented in `lib/mobileWebShellBreakpoint.ts` — avoids 768px hybrid (desktop page layout + mobile chrome).

Touch-specific CSS may still use 767px where only narrow phones need extra affordances; **structure** uses 1023px / 1024px.

## Header and bottom navigation visibility

| Rule | Behavior |
|------|----------|
| **Tab bar** | Shown for signed-in app routes except immersive: DM thread, `trade/post/reel` detail, `community?room=`, `/room/*` |
| **Global navbar** | Hidden on message threads, clips immersive, and **compact toolbar** routes (`/dashboard`, `/trades`, `/calendar`) |
| **Compact toolbar** | In-page `PlatformPageHeader` with `MobileWebShellNavActions` (menu + notifications on dashboard) |
| **Secondary pages** | Navbar back + title via `resolveMobileWebNavChrome`; hamburger on trailing edge when back is shown |
| **Scorecard** | Removed duplicate in-page “← Dashboard” (navbar back only) |

## Navigation inventory (hamburger)

Sections mirror desktop sidebar (`DESKTOP_APP_NAV_SECTIONS`) plus Create and Support accordions.

**Quick access (always first):** Settings, Notifications  

**Journal:** Dashboard, Trades, Calendar, Scorecard & Rules, Psychology Analytics, Check-In History  

**Community:** Feed, Profile, Messages, Trade Rooms, Explore, Leaderboard  

**Trading tools:** Prop Firm, Trading Payouts, Expense Tracker, AI Analyst, Psychology Coach, Backtest Lab, Vault  

**Progress:** Achievements, Streaks  

**Account:** Import (if exposed), Admin (if admin), Settings extensions (Billing, Affiliate, Referrals — Settings link deduped)  

**Also:** TradeTraxs Homepage, Support (help, review, bug, feature requests, privacy, terms), Admin, Sign out  

Parity validated by `lib/mobileWebNavParity.test.ts`.

## Shared components

| Component | Role |
|-----------|------|
| `lib/mobileWebNavConfig.ts` | Build hamburger sections + quick access from desktop config |
| `MobileWebHamburgerMenu.tsx` | Config-driven accordion UI |
| `MobileWebAppScaffold.tsx` | Optional toolbar + single scroll main region |
| `MobileWebShellNavActions.tsx` | Menu + bell when navbar hidden |
| `lib/mobileWebShellViewport.ts` | `useMobileWebShellViewport()` hook |
| `lib/mobileWebShellBreakpoint.ts` | Breakpoint constants + documentation |
| `lib/mobileWebCompactToolbar.ts` | Compact route detection |
| `lib/mobileWebHamburgerHistory.ts` | Browser back closes hamburger |

## Retained unchanged (by design)

- Five bottom tabs (Home, Feed, Create, Messages, Profile)
- Desktop sidebar and `desktopAppNavConfig` desktop rendering
- `Navbar.tsx` desktop overflow / analytics dropdowns (web ≥1024px)
- Per-route `MobileWeb*` page bodies (dashboard, trades, calendar, trade detail)

## Open in App / Get the App

- **`MobileWebOpenInAppLink`** (deep link) unchanged in `WebAppChrome`
- **`MobileWebOpenAppBanner`:** hidden when `authenticatedAppShell` (signed-in user on global app navbar routes) to avoid permanent vertical loss

## Tests

```bash
node --experimental-strip-types --test \
  lib/mobileWebNavParity.test.ts \
  lib/mobileWebShellBreakpoint.test.ts \
  lib/mobileWebHamburger.test.ts \
  lib/desktopAppNavConfig.test.ts \
  lib/mobileWebOpenAppBanner.test.ts
```

`lib/mobileWebTabBar.test.ts` passes in CI contexts that resolve `@/` imports; local bare `node --test` may fail on `settingsShellTitle` path alias (pre-existing).

## Browser verification

**Not re-run in this pass** after breakpoint change. Prior audit screenshots live under `docs/validation-screenshots/mobile-audit-20261218/`.

**Recommended manual matrix:** 375×667, 390×844, 393×852, 440×956, 768×1024, 820×1180, 1024×768, 1280+ — confirm at **1023px vs 1024px** handoff, hamburger parity, compact dashboard toolbar, tab bar on `/leaderboard` and `/scorecard`.

**Limitations:** No real-device keyboard or full authenticated entitlement matrix in this report.

## Remaining page-specific issues (unchanged)

- Scorecard / prop firm / withdrawals desktop-dense layouts below 1024px (content, not shell)
- Profile monolith dual viewport
- Per-route horizontal padding inconsistencies
- Appearance/token work (separate audit track)

## Screenshots

Before: audit folder (`*-393.png`, dashboard @768 hybrid).  
After: capture locally at 393px and 768px post-change for `/dashboard`, `/scorecard`, hamburger open state, and 1024px sidebar handoff.