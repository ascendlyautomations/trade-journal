# IMP-17D — Activity Unread Badge & Read-State Reconciliation

**Status:** Implemented — **verification pending (PO review)**  
**Date:** 2025-12-01  
**Authority:** [68-imp-17a](./68-imp-17a-notifications-activity-web-v2-preflight-report.md), [69-imp-17b](./69-imp-17b-activity-workspace-web-v2-report.md), [70-imp-17c](./70-imp-17c-activity-notification-navigation-report.md)

---

## 1. Summary

| Deliverable | Result |
|-------------|--------|
| Authoritative count hook | `useSocialNotificationUnreadCount` — HEAD count, inbox types, shared RT + refresh events |
| Shell reconciliation | `useAppNavBadges`, `DesktopAppTopBar`, `Navbar`, `MobileWebDashboardHeader` use hook |
| Mark-all affordance | Driven by **authoritative** count, not grouped rows |
| Read mutations | Skip already-read IDs; mark-all concurrency guard |
| Inbox refresh split | `tj-unread-notifications-refresh` → badges only; `notification-update` → inbox refetch |
| Clear-all modal | `ActivityV2ClearAllModal` (V2 semantic) + accurate delete copy |
| Tests | `activityReadState.test.ts` (+ prior IMP-17B/C tests) |

**Unchanged:** 200-row fetch, grouping, mark-all DB scope, clear-all API, single shared RT channel, no dropdown, no `backendV2.activity`.

---

## 2. Unread count definition

| Consumer | Definition | Source |
|----------|------------|--------|
| Desktop top bar bell | Unread **rows** in `notifications` for recipient | `fetchSocialNotificationUnreadCount` (HEAD) |
| Mobile Navbar / dashboard bell | Same | Hook |
| Activity filter tab counts | **Grouped cards** in loaded slice only | Client presentation |
| Row unread dot | Group / record `read` flags in loaded data | Client presentation |
| Activity page header | **No global count** (IMP-17B preserved) | — |
| Mark all as read button | Shown when **authoritative** unread > 0 | Hook |

**iOS:** Native badge uses store + repository; web badge uses Postgres HEAD count — same inbox types via `NOTIFICATION_INBOX_TYPES`.

---

## 3. State ownership inventory

| Owner | Responsibility |
|-------|----------------|
| `fetchSocialNotificationUnreadCount` | Authoritative count query + in-flight dedupe per user |
| `useSocialNotificationUnreadCount` | Badge state, stale-response guard, `mount` vs `event` refresh |
| `subscribeNotificationChanges` | One Supabase channel per user, fan-out listeners |
| `app/notifications/page.tsx` | Inbox rows (200), optimistic read/clear, dispatches `tj-unread-notifications-refresh` |
| `notificationsSessionCache` | Paint cache; not badge authority |
| Session bootstrap badges | Initial hydrate; **overridden on event refresh** via HEAD |

---

## 4. Reconciliation behavior

### Individual / grouped mark-read

- `unreadNotificationIdsAmong` limits optimistic update + DB `.in("id", unreadIds)`.
- Re-opening read rows does not dispatch badge refresh.
- Group semantics unchanged: `groupedCardNotificationIds` → all underlying IDs.

### Mark all as read

- DB: `UPDATE … WHERE user_id AND type IN inbox AND read = false` (full history).
- UI optimistic: loaded rows only.
- `markingAll` + generation guard against overlapping submits.
- Badge: `tj-unread-notifications-refresh` → HEAD (not session cache-only).

### Clear all

- Unchanged API `DELETE /api/notifications/clear` (full user inbox delete).
- Failed clear restores snapshot + badge refresh event.

### Realtime

- INSERT/UPDATE/DELETE on inbox → inbox state on Activity page + hook `refresh("event")`.
- Activity page no longer refetches entire inbox on `tj-unread-notifications-refresh` (avoids races with optimistic read).

---

## 5. Mark-as-unread parity

Web has **no** authorized notification mark-unread mutation (messages only). **Gap documented** — IMP-17A-009 remains open for product.

---

## 6. Clear-all semantics

Deletes all engagement notifications for the signed-in user via existing API — not mark-read, not limited to 200-row slice. Confirmation copy updated to state permanent deletion.

---

## 7. Realtime subscription inventory

| Listener | Channel |
|----------|---------|
| Activity inbox page | `subscribeNotificationChanges` |
| `useSocialNotificationUnreadCount` | Same shared channel (additional listener) |

No new channels. Navbar duplicate notification RT subscription **removed** (uses hook).

---

## 8. Files touched

| File | Role |
|------|------|
| `lib/useSocialNotificationUnreadCount.ts` | Authoritative badge hook |
| `lib/useAppNavBadges.ts` | Delegates notification count to hook |
| `lib/activityReadState.ts` | Unread ID filter for mark-read |
| `app/notifications/page.tsx` | Reconciliation + clear modal + mark-all |
| `app/components/activity/ActivityV2ClearAllModal.tsx` | V2 clear confirm |
| `app/components/Navbar.tsx` | Hook; remove duplicate fetch/RT |
| `app/components/mobile/dashboard/MobileWebDashboardHeader.tsx` | Hook |
| `lib/activityReadState.test.ts` | Unit tests |

---

## 9. Verification

| Check | Result |
|-------|--------|
| `node --test` activityReadState + storyFeedDeepLink + activityV2Presentation | **Pass** (6) |
| `tsc` touched paths | **Not isolated** — pre-existing unrelated project errors |
| `npm run build` | **Not run** |
| Browser / cross-tab / cross-device RTV | **Not run** — PO |

---

## 10. IMP-17C dependency check (section 28)

| Dependency | Status |
|------------|--------|
| IMP-15F `comment=` highlight | **Open** — Feed still opens comments panel only |
| IMP-15G story not in catalog | Deep link waits for catalog; missing story → Feed without viewer (not conflated with expired) |

**IMP-17E:** Integrated regression RTV, Navbar vs desktop shell badge parity browser proof, cross-device.

---

## 11. Remaining / Pass 3

- IMP-17A-006 **mitigated** for shell badge vs mark-all; grouped vs row mismatch in tab counts is **documented**.
- IMP-17A-010 **partial** — Navbar consolidated; hook adds second listener on shared channel when Activity + shell both mounted (by design).
- IMP-17B-03 **closed** for join + clear modals V2.

**Protected dependencies:** Confirmed unchanged (native, schema, producers, flags, mark-all/clear scope).

**Stop gate:** PO review before IMP-17E.