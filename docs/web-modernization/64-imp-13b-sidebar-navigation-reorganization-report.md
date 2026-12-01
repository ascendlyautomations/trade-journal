# IMP-13B — Desktop Sidebar Navigation Reorganization

**Date:** 2025-12-01  
**Prerequisites:** [59-imp-13a-sidebar-navigation-audit-report](./59-imp-13a-sidebar-navigation-audit-report.md) (PO-approved structure)  
**Status:** **Implemented — verification pending (PO visual review)**  
**Scope:** Desktop sidebar config + `DesktopAppSidebar` only; no mobile nav, no page interiors, no backend

---

## 1. Executive summary

Implemented the PO-approved desktop sidebar order, corrected **Payouts** to open **`/withdrawals`**, added **Expense Tracker**, renamed **Import Trades**, introduced **dual Profile** entry points (Community + footer avatar), and tightened **own-profile** active-route matching. Configuration tests added in `lib/desktopAppNavConfig.test.ts`.

---

## 2. Approved navigation structure (as implemented)

| Section | Items (order) | Routes |
|---------|---------------|--------|
| **Journal** | Dashboard, Trades, Calendar, Scorecard & Rules | `/dashboard`, `/trades`, `/calendar`, `/scorecard` |
| **Community** | Feed, Profile, Explore, Messages, Trade Rooms, Leaderboard, Vault | `/feed`, `profilePath(owner)`, `/explore`, `/messages`, `/community`, `/leaderboard`, `/vault` |
| **Analytics & Tools** | AI Analyst, Psychology Analytics, Psychology Coach, Backtesting | `/analyst`, `/psychology/analytics`, `/psychology/coach`, `/backtest` |
| **Prop & Finances** | Prop Firm, Payouts, Expense Tracker | `/analytics/propfirm`, **`/withdrawals`**, `/prop-firm-expenses` |
| **Progress & Data** | Achievements, Streaks, Import Trades | `/achievements`, `/streaks`, `/import` |
| **Account** | Admin (staff only) | `/admin` |
| **Footer** | Profile (avatar), Settings | `profilePath(owner)`, `/settings` |

Create hub, logo, collapse control, Messages badge, Pro captions, admin gate, and top-bar notifications/account menu **unchanged**.

---

## 3. Payouts correction

| Before | After |
|--------|-------|
| `href: "/payouts"` (affiliate page) | `href: "/withdrawals"` |
| `matchPrefixes: ["/payouts", "/withdrawals"]` | `matchPrefixes: ["/withdrawals"]` only |
| Label | **Payouts** (unchanged per PO) |

Affiliate route **`/payouts`** and page implementation **untouched**. Visiting `/payouts` no longer activates trading Payouts nav.

Prop Firm `matchPrefixes` no longer includes `/prop-firm-expenses` (separate Expense Tracker item).

---

## 4. Dual Profile entry points

| Location | Id | Icon / chrome | Destination | Active when |
|----------|-----|---------------|-------------|-------------|
| Community (below Feed) | `profile-community` | Lucide `User` | `resolveDesktopNavItemHref` → `profilePath(profile)` | `isOwnProfileNavPath` (owner URL, `/profile`, `/profile/insights`) |
| Footer | *(footer link)* | `ProfileAvatarImg` or `User` fallback | Same `profileHref` | Same helper |

Other users' profiles (`/profile/[id]`) do **not** activate Profile nav. Unique React keys: `profile-community` vs footer markup.

---

## 5. Files changed

| File | Change |
|------|--------|
| `lib/desktopAppNavConfig.ts` | Section reorganization, payouts/expense/props, `navKind`, `isOwnProfileNavPath`, `resolveDesktopNavItemHref` |
| `lib/desktopAppNavConfig.test.ts` | **New** — destinations, active matching, section order, unique ids |
| `app/components/desktop/DesktopAppSidebar.tsx` | Profile href resolution, footer avatar, own-profile active states |
| `package.json` | `desktopAppNavConfig.test.ts` in `test:lib-units` |
| Docs | Playbook, progress, product decisions, findings register, backlog |

---

## 6. Verification

### Automated (run)

| Check | Result |
|-------|--------|
| `node --experimental-strip-types --test lib/desktopAppNavConfig.test.ts` | **8/8 pass** |
| ESLint `lib/desktopAppNavConfig.ts` | Clean |
| ESLint `DesktopAppSidebar.tsx` | Pre-existing `react-hooks/set-state-in-effect` on admin check (unchanged) |

### Source verification

- 21 primary nav items in config + footer Profile/Settings.
- All `proOnly` / `adminOnly` flags preserved on same logical pages.
- Mobile `MobileWebTabBar` / `desktopAppNavConfig` — **no mobile edits**.

### Not run (PO / browser RTV)

- Authenticated click-through all destinations.
- Light / Dark / TradeTraxs OG footer avatar contrast.
- Viewports 1440×900, 1366×768, 1920×1080, 2560×1440, 1024×768, 768×1024 expanded/collapsed.
- Sidebar preference persistence after reorder.
- Avatar update without full refresh.

### Production build

Not run — unrelated known blocker in `app/backtest/page.tsx` (pre-existing); IMP-13B does not touch that file per protection rules.

---

## 7. Protection compliance

No changes to: native iOS, Supabase, RLS, RPCs, billing, affiliate/trading/expense calculations, entitlements, feature flags, global palettes, mobile navigation, `/payouts` page logic, or unrelated packages.

---

## 8. Follow-ups (deferred)

| Item | Owner |
|------|--------|
| Browser RTV matrix | PO |
| `resolveDesktopShellPageTitle` for sidebar routes | P3-NAV-001 |
| Affiliate entry copy alignment | IMP-16 |
| Optional distinct icons (Wallet duplication) | P2-NAV-003 |

---

*Stop — await product owner visual review. No commit, push, or deploy in this package.*