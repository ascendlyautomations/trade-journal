# IMP-17B — Activity Workspace & Notification Presentation (Web V2)

**Status:** Implemented — **verification pending (PO visual/functional review)**  
**Date:** 2025-12-01  
**Route:** `/notifications` (unchanged)  
**Authority:** [68-imp-17a](./68-imp-17a-notifications-activity-web-v2-preflight-report.md), Option C approved.

---

## 1. Summary

| Deliverable | Result |
|-------------|--------|
| Scoped V2 canvas | `[data-tt-activity-v2]` + `activityV2Canvas.css` |
| Workspace | `ActivityV2Workspace` — timeline ~720px + optional prefs rail |
| Rail gating | `useActivityPreferencesRailEligible` (1044px column, shared with Feed) |
| Row UI | `ActivityV2NotificationRow` — semantic tokens, type icons, unread states |
| Filters | `ActivityV2Filters` — existing five tabs + **200-row slice disclosure** |
| Data path | Unchanged: Supabase `notifications` limit 200, client grouping, shared RT |
| Top bar title | `/notifications` → **Activity** (`desktopShellPageTitle.ts`) |

**Not in scope (deferred):** navigation fixes (IMP-17C), badge reconciliation (IMP-17D), `backendV2.activity`, notification dropdown, unread count in header.

---

## 2. Files touched

| File | Role |
|------|------|
| `app/notifications/page.tsx` | Route owner; mutations/RT unchanged; V2 shell wiring |
| `app/components/activity/activityV2Canvas.css` | Scoped appearance |
| `app/components/activity/ActivityV2*.tsx` | Presentation extraction (8 components) |
| `lib/useActivityPreferencesRailEligible.ts` | Column-width prefs rail |
| `lib/activityV2Presentation.ts` | Icon kind map, empty copy, filter note |
| `lib/activityV2Presentation.test.ts` | Unit tests (2 cases) |
| `lib/desktopShellPageTitle.ts` | Activity title |

---

## 3. Layout

- **Desktop:** Centered column `max-width: 75rem`; grid timeline + prefs when `@container activity-v2-column (min-width: 66rem)`.
- **Mobile:** Single column; `MobileWebActivityRow` retained under V2 mobile row wrapper.
- **Header:** `ActivityV2Header` — full title on mobile; desktop shell shows subtitle only (top bar supplies title).
- **No empty second column** when prefs ineligible — aside hidden, prefs component not mounted (no extra fetch).

---

## 4. Preserved contracts

| Area | Preservation |
|------|----------------|
| Grouping | `buildGroupedNotificationCards` unchanged |
| Filters | `filterGroupedCardsByTab` + same `TABS` |
| Date sections | `groupCardsByTimeSection` + `NOTIFICATION_TIME_SECTION_*` |
| Mark read / mark all | Same Supabase updates |
| Navigation | `getGroupedNotificationHref` on row tap |
| Join request modal | Unchanged handlers; modal chrome legacy (Pass 2) |
| Preferences | `NotificationPreferencesSettingsSection` `layout="sidebar"`; `/settings#notifications` link intact |
| Realtime | `subscribeNotificationChanges` unchanged |
| 200-row limit | Same query; documented in filter note |

---

## 5. Notification row hierarchy

- Actor avatar (or TT brand for system/affiliate/report).
- Small **type icon** badge (like, comment, follow, room, affiliate, system).
- Primary message (existing formatters).
- Optional subtitle / expandable actor lists.
- Relative timestamp.
- Dismiss control (desktop); mobile row dismiss preserved.
- Unread: semantic background + dot (no read-state semantic changes).

---

## 6. State ownership

All authoritative state remains in `app/notifications/page.tsx`. No new notification or unread stores. No duplicate RT subscriptions. Prefs load only when rail eligible.

---

## 7. Verification

| Check | Result |
|-------|--------|
| `tsc --noEmit` (activity paths) | **Pass** |
| `node --test lib/activityV2Presentation.test.ts` | **Pass** (2 tests) |
| `npm run build` | **Not run** — concurrent `next build` lock in workspace |
| Browser RTV (light/dark/OG, sidebar, viewports) | **Not run** — PO review required |
| Cross-platform read sync | **Not run** |

---

## 8. Remaining work

### IMP-17C

- Story deep links (`IMP-17A-003`).
- Comment `comment_id` coordination with IMP-15F.
- Join-request modal V2 tokens; action button isolation RTV.

### IMP-17D

- Authoritative unread in shell vs grouped page count (`IMP-17A-006`).
- Consolidate `Navbar` + `useAppNavBadges` fetches.

### Pass 3

- `backendV2.activity` + cursor pagination.
- Server-side filters (iOS parity).

---

## 9. Protected dependencies

No changes to: native iOS, Supabase RPC/migrations, notification producers, flags, push, grouping SQL, read contracts, Feed/Profile/Messages/Settings mutation layers beyond read-only reuse of IMP-16C prefs component.

---

**Stop for product owner review** before IMP-17C.

*End of IMP-17B*