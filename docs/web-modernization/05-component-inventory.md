# Audit 05 — Shared Component Inventory

**Date:** 2025-11-30

Classifications: **A** consistent reusable · **B** reusable, inconsistent style · **D** duplicated · **M** mobile/desktop variant · **I** isolated feature · **C** consolidate candidate · **L** legacy

---

## 1. Core UI primitives (`app/components/ui/`)

| Component | Class | Notes |
|-----------|-------|-------|
| `Button.tsx` | **A** | Variant map + `uiPrimitiveStyles` |
| `ActionButton.tsx` | **C** | Overlaps Button |
| `Card.tsx` | **A** | |
| `Modal.tsx`, `ScrollableModalShell`, `DetailModalShell` | **A** | Z-index in `modalLayout.ts` |
| `ConfirmModal`, `FeedbackModal` | **A** | |
| `DropdownMenu.tsx` | **A** | z 10070 |
| `EmptyState.tsx` | **A** | |
| `Skeleton.tsx`, `skeletons.tsx` | **B** | Dashboard-specific skeletons large |
| `Toast.tsx` / `ToastProvider` | **A** | |
| `StorageImage`, `DetailModalImage`, `DetailModalVideo` | **A** | Media |
| `TradeScreenshotPreview` | **I** | Journal |
| `AuthPasswordInput`, `NativeDateInput`, `NativeTimeInput` | **M** | Platform-styled inputs |
| `ExpandableText.tsx` | **A** | Social |
| `InlineMicroSpinner` | **A** | |

---

## 2. Platform & shell

| Component | Class | Notes |
|-----------|-------|-------|
| `platform/PlatformChrome.tsx` | **A** | |
| `platform/web/WebAppChrome.tsx` | **A** | Tab bar offset |
| `platform/web/WebNavbar.tsx` → `Navbar.tsx` | **B** | 1800+ LOC — mega component **C** |
| `mobile/MobileWebTabBar.tsx` | **A** | |
| `mobile/MobileWebHamburgerMenu.tsx` | **A** | |
| `mobile/MobileWebPageHeader.tsx` | **M** | |
| `MobileWebViewport.tsx` / `DesktopWebViewport` | **M** | Presentation split |
| `NativeIos*` under `platform/native/` | **I** | Capacitor |

---

## 3. Journal & analytics components

| Component | Class | Path hint |
|-----------|-------|-----------|
| `dashboard/DashboardCharts.tsx` | **I** | Charts |
| `dashboard/DashboardModals.tsx` | **I** | |
| `dashboard/DashboardTradingScorecard.tsx` | **B** | |
| `scorecard/TradingScorecardDetailView.tsx` | **I** | |
| `TradesPageMainContent.tsx` | **D** | Desktop vs `MobileWebTradesSurface` |
| `mobile/trades/MobileWebTradesSurface.tsx` | **M** | |
| `mobile/dashboard/MobileWebDashboard*` (18 files) | **M** | Parallel dashboard metrics UI **C** with shared metrics hook |
| `TradeAccountPicker.tsx` | **A** | Used widely |
| `CustomSelect.tsx` | **B** | Legacy select vs `DropdownMenu` |
| `calendar/page.tsx` inline + `MobileWebCalendar*` | **M** | |

---

## 4. Social & feed

| Component | Class |
|-----------|-------|
| `feed/FeedPostList.tsx`, `FeedStoriesBar.tsx`, modals | **I** |
| `mobile/feed/MobileWebClipsPager.tsx` | **M** |
| `profile/ProfileHeader.tsx`, tab components | **B** | vs `MobileWebProfileHeader` |
| `AchievementCard.tsx` | **B** |
| `FollowButton.tsx` | **A** |

---

## 5. Messaging & rooms

| Component | Class |
|-----------|-------|
| `messages/MessagesShell.tsx` | **I** |
| `mobile/messages/MobileWebMessagesInbox.tsx` | **M** |
| `MessagesConversationRow.tsx` | **A** |
| `tradeRooms/live/*` (many) | **I** | Broadcast |
| `mobile/tradeRooms/MobileWeb*` | **M** |
| `community/page.tsx` (monolith) | **L** | Not a component — **C** extract |

---

## 6. Settings & forms

| Component | Class |
|-----------|-------|
| `settings/page.tsx` (monolith) | **L** |
| `mobile/settings/MobileWebSettingsHome.tsx` | **M** |
| `TradingAccountsSettingsSection.tsx` | **I** |
| `BrokerIntegrationsSettingsSection.tsx` | **I** |
| `ImageCropModal.tsx` | **A** |

---

## 7. Modals & sheets inventory (representative)

| Pattern | Desktop | Mobile | Class |
|---------|---------|--------|-------|
| `QuickTradeModal` | Center modal | Same + host | **A** |
| `PlatformSheet` / `NativeIosPlatformSheet` | — | Sheet | **M** |
| `MobileWebTradesFilterSheet` | — | Bottom sheet | **M** |
| `MobileWebGlobalUploadQueueSheet` | Rare | Sheet | **M** |
| Feed detail modals | `DetailModalShell` | Full screen clips | **M** |

**Overlay system:** `modalLayout.ts` documents z-index ladder — **A** for policy; enforcement **B** (some inline z-index).

---

## 8. MobileWeb inventory (54 files, verified grep)

Domains: dashboard (18), trades (3), feed (1), messages (3), profile (4), calendar (2), explore (2), leaderboard (2), analytics (1), tradeRooms (4), upload (2), activity (1), settings (2), shell (9).

**Architecture verdict:**

- **Necessary M:** Clips pager, trades filter sheet, DM mobile actions, tab bar.
- **C consolidate:** Dashboard metric blocks → single `DashboardMetricStrip` with responsive layout props (data from shared hook per Audit 03).
- **D concern:** Parallel dashboard mobile components duplicate desktop chart sections without sharing chart containers.

---

## 9. Candidate consolidation map (implementation phase only)

| From | To |
|------|-----|
| `ActionButton` + ad-hoc buttons | `Button` variants |
| Glass utility strings | `UI_CARD_GLASS` |
| `CustomSelect` | `DropdownMenu` where possible |
| `MobileWebDashboard*` metric rows | Responsive `DashboardSection` grid |
| Settings inline sections | `SettingsSection` layout component (hash nav exists) |
| Community page sections | `TradeRoomsLayout` + sidebars |

---

## 10. Preserve as-is (high value)

- `modalLayout.ts` scroll lock + escape stack
- `uiPrimitiveStyles.ts` token mapping
- `authenticatedAppearance.css` semantic layer
- `FeedStoryViewer`, `DetailModalVideo` idle reel policy
- `MobileWebTabBar` + `lib/mobileWebTabBar.ts` route hide rules
- Capacitor `NativeIos*` adapters (isolated)