# IMP-17E — Activity Web V2 Integrated Regression & Pass 1 Sign-off

**Status:** Regression audit complete — **Pass 1 sign-off pending product owner verification**  
**Date:** 2025-12-01  
**Disposition:** **Pass 1 implementation complete with outstanding verification**  
**Packages:** [IMP-17A](./68-imp-17a-notifications-activity-web-v2-preflight-report.md) → [IMP-17B](./69-imp-17b-activity-workspace-web-v2-report.md) → [IMP-17C](./70-imp-17c-activity-notification-navigation-report.md) → [IMP-17D](./71-imp-17d-activity-unread-badge-reconciliation-report.md)

---

## 1. Executive summary

Activity Web V2 Pass 1 is **functionally complete** in source: adaptive workspace, engagement navigation (including story deep links), join/clear modals, authoritative unread badge reconciliation, and existing mutation/read contracts preserved.

**No release blockers** were confirmed in source-level regression for Activity-scoped files. **Required before production-ready claim:** authenticated browser RTV (appearance, responsive matrix, badge cross-tab), cross-device spot checks, and unrelated **production build** stabilization (`ImportPageContent.tsx` type error).

**Outstanding integration (documented, not blockers for Pass 1 code freeze):** Feed does not consume `comment=` for scroll/highlight (IMP-15F scope); Story deep link requires story in loaded Feed catalog (IMP-15G / Pass 3); multi-mount `useSocialNotificationUnreadCount` duplicates listeners (HEAD deduped).

**Localized fix in IMP-17E:** removed unused import on notifications page.

**Native iOS:** No modifications in IMP-17A–17E web packages (source inspection).

---

## 2. IMP-17A–17E completion matrix

| Package | Scope | Code | Automated tests | Browser RTV | PO review |
|---------|-------|------|-----------------|-------------|-----------|
| IMP-17A | Preflight audit | N/A | N/A | N/A | Complete (read-only) |
| IMP-17B | V2 workspace | Done | 2 pass | **Not run** | Pending |
| IMP-17C | Navigation + join modal | Done | 2 pass (+ deep link) | **Not run** | Pending |
| IMP-17D | Badge + read reconcile | Done | 2 pass | **Not run** | Pending |
| IMP-17E | Integrated regression | Audit | 6 pass total | **Not run** | This gate |

---

## 3. Complete notification inventory (web Activity)

| Type | Inbox | Badge (`NOTIFICATION_INBOX_TYPES`) | Grouping | Web destination | Interactive actions | Native parity | Verification |
|------|-------|-----------------------------------|----------|-----------------|---------------------|---------------|--------------|
| `like` | Yes | Yes | By target key | Feed / story deep link | Navigate | Story: catalog gap | Source ✓ |
| `comment` | Yes | Yes | By target | Feed + `comments=1` | Navigate | No `comment_id` highlight | Source ✓ |
| `follow` | Yes | Yes | Rolling 24h groups | Profile / followers | Navigate | — | Source ✓ |
| `follow_request` | Yes | Yes | Group | Profile | Panel in Activity | — | Source ✓ |
| `follow_request_accepted` | Yes | Yes | Single | Actor profile | Navigate | — | Source ✓ |
| `room_join` | Yes | Yes | Single | Community room | Navigate | — | Source ✓ |
| `trade_room_join_request` | Yes | Yes | Single | `?joinRequest=` modal | Approve/decline API | — | Source ✓ |
| `trade_room_join_accepted` | Yes | Yes | Single | Room | Navigate | — | Source ✓ |
| `trade_room_join_declined` | Yes | Yes | Single | Notifications | — | — | Source ✓ |
| `room_mention` | Yes | Yes | Room group | Room + section/message | Navigate | — | Source ✓ |
| `affiliate_*` | Yes | Yes | Single | Affiliate href | Navigate | — | Source ✓ |
| `trading_report` | Yes | Yes | Single | Report href | Navigate | — | Source ✓ |
| `message` | No | No | — | Messages | — | Messaging | N/A |
| `room_message` | No | No | — | — | — | Chat-only | N/A |
| `room_live` | No | No | — | Push/community | — | Push | N/A |

**Mark as unread (web):** **No** contract — IMP-17A-009 remains open (product).

---

## 4. Activity workspace regression (IMP-17B)

| Area | Expected | Source status |
|------|----------|---------------|
| Route `/notifications` | Single page | ✓ |
| Title | Desktop shell "Activity"; mobile H1 in header | ✓ `desktopShellPageTitle` |
| Timeline width | ~45rem | ✓ `activityV2Canvas.css` |
| Prefs rail | `@container` ≥66rem; gated fetch | ✓ `useActivityPreferencesRailEligible` |
| Filters + 200-row note | Five tabs + disclosure | ✓ `ActivityV2Filters` |
| Loading / empty / error | Dedicated components | ✓ |
| Unread row styling | Semantic dot/background | ✓ |
| Dropdown | **None** | ✓ bell → `/notifications` |

**Browser RTV:** Not run.

---

## 5. Notification navigation matrix (post–IMP-17C)

| Content | Href mechanism | Unavailable behavior | RTV |
|---------|----------------|----------------------|-----|
| Trade | `/feed?trade=` | Feed deep-link fetch | Not run |
| Post | `/feed?post=` | Same | Not run |
| Reel | `/feed?reel=` | Same | Not run |
| Achievement | `/feed?achievement=` | Same | Not run |
| Story like | `/feed?story=&storyOwner=` | Catalog miss → stay on Feed | **Gap IMP-17E-003** |
| Comment like | `comments=1` + `comment=` | Panel only | **Gap IMP-17E-002** |
| Follow | Profile paths | Gate at profile | Not run |
| Room | `/community?room=` | Community auth | Not run |
| Join request | In-page modal | Stale/resolved UI | Not run |

---

## 6. Comment targeting (IMP-15F)

| Contract element | Activity emits | Feed consumes |
|------------------|----------------|---------------|
| `comments=1` | Yes | Yes — `openCommentsRef` |
| `comment=` (highlight) | Yes (comment-likes) | **No** — parsed in `feedDeepLink.ts` only |

**Conclusion:** Specific comment/reply targeting **not complete**. Working fallback: open content + comments panel. Owner: Feed IMP-15F / Pass 3.

---

## 7. Story targeting (IMP-15G)

| Scenario | Behavior (source) |
|----------|-------------------|
| Story in `storiesByUser` catalog | Opens viewer at index |
| Owner known, story absent from catalog | Marks deep link handled; **no** viewer |
| No catalog loaded yet | Waits for `storiesByUser` |
| Expired / deleted | Indistinguishable from catalog miss without authorized single-story fetch |

**Conclusion:** Notifications for stories **not** in the current Feed story bar (e.g. non-followed owner, following-mode catalog gap) may not open viewer. **Not** conflated with private archive. Pass 3 / IMP-15G authorized entry context.

---

## 8. Unavailable content

Destination surfaces retain authorization; Activity does not bypass RLS. No actor-profile fallback for broken content hrefs (IMP-17C). Story miss does not open full catalog.

---

## 9. Grouping regression

`buildGroupedNotificationCards` unchanged. Story comments use `story:` key; navigation uses `storyIdFromEngagementGroupKey`. Underlying IDs preserved in `groupedCardNotificationIds`.

---

## 10. Date sections

`NOTIFICATION_TIME_SECTION_*` — social timestamps; **not** futures trading-day rollover. Source consistent with IMP-17A.

---

## 11. Authoritative unread count

**Definition:** Count of `notifications` rows where `user_id = recipient`, `read = false`, `type IN NOTIFICATION_INBOX_TYPES` (HEAD).

**Not used for badge:** grouped row count, tab counts, 200-row slice.

**Mark all button:** `authoritativeUnreadCount` from `useSocialNotificationUnreadCount`.

---

## 12. Shared unread hook ownership

| Consumer | Hook instance | RT listener | Window listeners | HEAD on event |
|----------|---------------|-------------|------------------|---------------|
| `DesktopAppTopBar` → `useAppNavBadges` | 1 | Yes (shared channel) | 2 | Yes |
| `Navbar` | 1 | Yes | 2 | Yes |
| `MobileWebDashboardHeader` | 1 | Yes | 2 | Yes |
| `/notifications` (mark-all) | 1 | Yes | 2 | Yes |

**Measured:** Up to **4** hook mounts on desktop Activity + shell; **1** Supabase channel per user (`notif-shared-{userId}`); **N** listeners on that channel. `fetchSocialNotificationUnreadCount` **in-flight dedupes** per user → one HEAD per burst.

**Finding IMP-17E-001 (P2):** Independent `useState` per mount; counts converge after shared HEAD. Optional Pass 3: `useSyncExternalStore` coordinator (not a second badge owner).

---

## 13–15. Read-state, mark-all, concurrency

| Check | Status |
|-------|--------|
| `unreadNotificationIdsAmong` | ✓ tested |
| Already-read tap | No mutation / refresh |
| Mark-all DB scope | All inbox unread rows |
| `markingAll` guard | ✓ |
| Stale HEAD | `refreshGenerationRef` ✓ |
| Post mark-all unread ≠ 0 | Allowed (new inserts) |

---

## 16. Refresh event separation

| Event | Producers | Consumers |
|-------|-----------|-----------|
| `tj-unread-notifications-refresh` | Mark read/all, clear, dismiss APIs, join response | Hook(s) HEAD |
| `notification-update` | Like/comment side effects | Activity inbox refetch |

**Verified:** Activity does **not** refetch inbox on badge-only event (IMP-17D).

---

## 17. Clear-all

`DELETE /api/notifications/clear` — permanent delete all engagement notifications. `ActivityV2ClearAllModal` copy states deletion. Failure restores snapshot + badge refresh.

**Concurrency:** Restoring snapshot could theoretically race with RT INSERT; existing RT merge handles new rows on next event. **RTV** recommended.

---

## 18. Mark-as-unread

**Gap retained** — no web mutation. Product decision required.

---

## 19. Interactive actions

`ActivityV2JoinRequestModal` — pending-only, stale request id guards, API unchanged. No new invitation types.

---

## 20. Nested click isolation

`ProfileAvatarLink` `stopPropagation`; dismiss/expand stop propagation; navigate via body buttons (IMP-17C). **RTV** keyboard: not run.

---

## 21. Realtime inventory

| Owner | Channel | Events |
|-------|---------|--------|
| `notificationRealtime.ts` | `notif-shared-{userId}` | INSERT/UPDATE/DELETE |
| Activity page | Listener | Inbox patch |
| Each hook mount | Listener | Badge refresh |

No new channels in 17A–17E. No polling added.

---

## 22. Cross-device

Mechanism: Postgres + shared RT + HEAD refresh. **Native/web runtime parity not executed** in this audit.

---

## 23. Notification preferences

`NotificationPreferencesSettingsSection` in rail when eligible; IMP-16C unchanged. No auto browser permission. Prefs do not clear inbox.

---

## 24. Session isolation

Queries scoped `user_id`; demo guards; cleanup on unmount via RT unsubscribe. **RTV** account switch: not run.

---

## 25. Security

No service-role in client Activity paths. Notification metadata = navigation only. Join APIs server-authorized. **No Activity regression** weakening RLS observed.

---

## 26–27. Appearance & responsive

**Not run** — record for PO checklist (Light/Dark/OG; viewports 1440×900, 390×844, …; sidebar expanded/collapsed).

---

## 28. Performance

- 200-row cap preserved  
- Badge HEAD deduped  
- **P2:** redundant hook listeners on full shell + Activity (see §12)  
- Grouping client-side on ≤200 rows  

---

## 29. Automated verification

| Suite | Tests | Result |
|-------|-------|--------|
| `activityV2Presentation.test.ts` | 2 | **Pass** |
| `activityReadState.test.ts` | 2 | **Pass** |
| `storyFeedDeepLink.test.ts` | 2 | **Pass** |
| `likeNotifications.test.ts` / `commentNotifications.test.ts` | Producer | Not Activity UI |
| Navigation resolver | — | No isolated node test (feedDeepLink pulls `@/` graph) |

**ESLint** (Activity paths): 4 warnings, 0 errors (`notifications/page.tsx` hook deps, unused import **fixed**).

**TypeScript** (Activity-scoped): **No errors** in touched files; full project has unrelated errors.

**Production build:** **Failed** — `ImportPageContent.tsx:260` (unrelated). Next compile succeeded before TS phase.

---

## 30. Authenticated runtime verification

**Status: Not run.** No disposable notification fixtures exercised in browser this pass.

---

## 31. Native iOS protection

No changes under `native-ios/` from IMP-17B–17E web work (inspection). Cross-platform behavior **not** runtime-verified.

---

## 32. Confirmed remaining defects / gaps

| ID | Severity | Finding | Remediation |
|----|----------|---------|-------------|
| IMP-17E-002 | P1 parity | `comment=` not consumed in Feed | IMP-15F / Feed |
| IMP-17E-003 | P1 parity | Story deep link catalog-only | IMP-15G / Pass 3 story entry |
| IMP-17E-001 | P2 perf | Multi-mount hook listeners | Optional coordinator |
| IMP-17A-005 | P2 product | 200-row filter history | Pass 3 bootstrap |
| IMP-17A-009 | PO | Mark-as-unread | Product |
| IMP-17E-004 | Release infra | Unrelated build TS | Import/settings |

**Not classified as defects:** unperformed RTV, unperformed cross-device tests.

---

## 33. Product owner decisions

1. Accept 200-row client filters until `backendV2.activity`.  
2. Mark-as-unread web scope (yes/no).  
3. Story notification parity when story outside feed bar catalog.  
4. Bell → page only (no dropdown) — reaffirm.  

---

## 34. Consolidated Pass 2 backlog (Activity)

| ID | Item | Notes |
|----|------|-------|
| P2-Activity-001 | Full browser RTV (themes, sidebar, prefs rail, viewports) | **Required for sign-off** |
| P2-Activity-003 | Comment highlight parity | Depends Feed |
| P2-Activity-004 | Story off-catalog deep link | Depends 15G |
| P2-Activity-005 | Hook listener consolidation | Optional |
| P2-Activity-006 | Row spacing / icon polish | Cosmetic |

Deduplicated: P2-Activity-002 (modals) **done**.

---

## 35. Consolidated Pass 3 requirements

- Enable `backendV2.activity` + `rpc_v1_activity_bootstrap` (PO flag)  
- Cursor pagination; full-history filters  
- Cross-device notification RTV  
- Mark-as-unread if approved  
- Feed comment + story destination completion  
- Performance measurements (HEAD rate under burst events)  

---

## 36. Manual PO verification checklist

- [ ] Load Activity — loading vs empty vs error  
- [ ] Incoming notification while open / closed  
- [ ] Tap unread + read row  
- [ ] Grouped like/comment expand + navigate  
- [ ] Mark all (with auth unread &gt; loaded groups)  
- [ ] Mark all + notification during pending  
- [ ] Clear all confirm / cancel  
- [ ] Join request approve/decline/resolved  
- [ ] Trade, post, reel, achievement, story, room notifications  
- [ ] Desktop bell badge matches HEAD after above  
- [ ] Mobile Navbar + dashboard bell  
- [ ] Second tab mark-all reconciliation  
- [ ] Prefs rail only when wide enough  
- [ ] Light / Dark / OG  
- [ ] Viewports per matrix §27  

---

## 37. Recommended Pass 1 disposition

**Approve Pass 1 implementation** for Activity Web V2 **subject to** completing **P2-Activity-001** RTV and clearing **unrelated** production build blockers before release.

Do **not** enable `backendV2.activity` or expand scope in Pass 2 without PO approval.

**Stop** — await product owner review; do not start Pass 2/3 automatically.