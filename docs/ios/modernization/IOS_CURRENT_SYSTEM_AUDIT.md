# TradeTraxs iOS — Phase 0 Current System Audit

**Date:** 2025-12-12  
**Scope:** Read-only audit of `native-ios/`  
**Branch audited:** `staging` @ `1a8dee280107d12c1646dac7f257d853ecd9b4be`  
**Status:** For approval before any implementation

---

## Executive summary

TradeTraxs native iOS is a **mature SwiftUI-first application** with a documented architecture (`native-ios/ARCHITECTURE.md`), a **central Experience design system** (72 Swift files), **typed per-tab navigation** with restoration, **CompositionRoot DI**, and **deep unit-test coverage** (~313 test files). The app targets **iOS 18.0** and is built with **Xcode 26.6** (Swift 5.0 toolchain as declared in the Xcode project).

Modernization should **evolve the existing shell and DesignSystem**, not replace LiveKit, Supabase, or navigation infrastructure. The highest-risk areas for visual work are **`MainTabShellView.swift`** (~2.2k lines, tab bar UIKit introspection, global overlays), **feature-local card chrome** (low adoption of `ExperienceCard`), and **dual UIKit/SwiftUI bar styling** (`ExperienceNavigationBarAppearance` + SwiftUI chrome).

A **parallel backend security track** is active on `staging` (entitlement, admin, broker, messaging/social migrations and web BFF changes). Only one native iOS file is dirty in the working tree and it **overlaps messaging Phase 4A** (`DefaultMessageRepository.swift`). iOS modernization work should use a **separate branch/worktree** and avoid carrying unrelated web/supabase diffs.

---

## 0. Development environment and isolation

### Git state

| Item | Value |
|------|--------|
| Branch | `staging` |
| HEAD | `1a8dee28` — *chore(dev): stage-safe web and native iOS environment configuration.* |
| Working tree | **Large uncommitted surface** — predominantly **web** (`app/`, `lib/`, `package.json`) and **Supabase security migrations** (`supabase/migrations/20261212*`, phase 1–4 scripts, `docs/security/`) |
| Native iOS delta | **Single modified file:** `native-ios/TradeTraxs/TradeTraxs/Data/Repositories/DefaultMessageRepository.swift` (2-line RPC rename: `users_have_active_block` → `users_have_active_block_with_peer`, aligns with **Messaging Social Phase 4A** — see `docs/security/MESSAGING_SOCIAL_PHASE4A_IMPLEMENTATION_REPORT.md`) |
| Overlap risk | **High** if iOS modernization branches from current dirty tree; **Low** if branched from clean HEAD and only touches `native-ios/` + `docs/ios/modernization/` |

### Recommended branch / worktree strategy

1. **Do not** switch branches, stash, or commit as part of this audit (per phase charter).
2. When implementation is approved:
   - Create **`feature/ios-modernization`** (or `feature/ios-ux-phase-1`) from **`staging` at a commit that matches deployed staging**, ideally **after** security migrations are merged or from a **clean** `git stash` / separate clone of security work.
   - Prefer **`git worktree add ../trade-journal-ios-ux staging`** (or the chosen base) so backend security edits on the main worktree continue uninterrupted.
   - **Path filter for PRs:** `native-ios/**`, `docs/ios/**` only; no `supabase/`, `app/api/`, or RLS unless a modernization item is blocked and explicitly approved.
3. **Rebase policy:** Rebase UX branch onto `staging` weekly; resolve conflicts only in `native-ios/` and docs.

### Toolchain and devices

| Setting | Value |
|---------|--------|
| **IPHONEOS_DEPLOYMENT_TARGET** | **18.0** (`native-ios/TradeTraxs/TradeTraxs.xcodeproj/project.pbxproj`) |
| **Swift** | 5.0 (project setting) |
| **Xcode (host)** | 26.6 (Build 17F113) — verified via `xcodebuild -version` |
| **TARGETED_DEVICE_FAMILY** | **1** (iPhone) for main app target; extension/widget targets include **1,2** where configured |
| **Implication** | Full **iOS 18** APIs (`Tab` + `tabBarOnly`, materials, scroll edge effects). **iOS 26+** code paths already exist behind availability (e.g. `tabViewBottomAccessory`, Liquid Glass) in `MainTabShellView.swift`. |

### Staging vs production configuration

Enforced in `native-ios/TradeTraxs/TradeTraxs/Config/ClientEnvironmentPolicy.swift`:

| Build lane | Supabase project ref | BFF (`API_BASE_URL`) |
|------------|----------------------|----------------------|
| Debug / Staging | `vasclfbyzwlhngbiwiaq` | **Local/LAN only** (not `www.tradetraxs.com`) |
| Production (Release) | `fobudrkniacatvilbofw` | `https://www.tradetraxs.com` |

Debug requires configured staging Supabase + LAN BFF; misconfiguration **fails closed** at launch validation (`AppConfigurationValidator`).

Secrets: plist-based via `native-ios/TradeTraxs/Scripts/sync-development-secrets.sh` (not audited for contents).

---

## 1. Native application architecture

**Source of truth:** `native-ios/ARCHITECTURE.md` (aligned with codebase).

### Entry and root hierarchy

```
TradeTraxsApp.swift (@main)
  → AppRootView.swift (auth gates, root sheets/fullScreenCovers, universal links)
    → MainTabShellView.swift (authenticated 5-tab shell)
      → HomeNavigationStack / FeedNavigationStack / MessagesNavigationStack / ProfileNavigationStack
```

| File | Role |
|------|------|
| `App/TradeTraxsApp.swift` | Scene phase, env injection, DEBUG UI-test launch arguments |
| `App/CompositionRoot.swift` | Builds `AppEnvironment` / `DependencyContainer` |
| `App/AppLaunchController.swift` | Cold start, deferred bootstrap when logged out |
| `App/AppDelegate.swift` | Push, universal links, UIKit bar prefs at launch |
| `Core/Navigation/Shell/AppRootView.swift` | Auth vs `MainTabShellView` |
| `Core/Navigation/Shell/MainTabShellView.swift` | Tab shell + majority of global overlays |

### SwiftUI vs UIKit

- **Default:** SwiftUI views, `NavigationStack`, iOS 18 `Tab` API.
- **UIKit bridges (material to modernization):** tab bar introspection (`CreateTabSelectionGate`, contextual tour frame reporter), Feed clips `UIScrollView` pager, LiveKit `VideoView`, message thread layout, image zoom/crop, `ExperienceActivityIndicator`, global `UINavigationBar`/`UITabBar` appearance.

### Feature organization

**43+ domains** under `TradeTraxs/Features/` with conventional `Views/`, `ViewModels/`, `Components/`, `Stores/`, `Support/`.

Layers: `App/`, `Core/`, `Config/`, `Data/`, `Domain/`, `DesignSystem/`, `Platform/`, `Features/`.

### Navigation

| Component | Path |
|-----------|------|
| Route types | `Core/Navigation/Destinations/AppRoute.swift` (`HomeRoute`, `FeedRoute`, `MessagesRoute`, `ProfileRoute`, `AuthRoute`) |
| Path store | `Core/Navigation/Routing/NavigationPathStore.swift` (typed, Codable) |
| State | `Core/Navigation/Routing/NavigationStore.swift` |
| Coordinator | `Core/Navigation/Routing/NavigationCoordinator.swift` |
| Deep links | `DeepLinkRouter.swift`, `DeepLinkParsing.swift`, `NotificationRouting.swift` |
| Modals | `PresentationDestinations.swift` |

**Strengths:** Retained tab roots, explicit routes, restoration-friendly paths, centralized coordinator.

**Modernization risks:** `MainTabShellView` concentration; Feed opaque chrome exceptions; placeholder routes for some `HomeRoute` cases (`.tools`, `.achievements`, `.streaks`).

### State management and DI

- **`@Observable`** widely (ViewModels, `NavigationStore`, coordinators).
- **Environment:** `appEnvironment`, `navigationEnvironment`, `themeManager`, `authenticationManager`, `currentUserProfile`.
- **Single `EnvironmentObject`:** `OwnerAccountFilterDropdownController.shared` (legacy).
- **Session singletons (intentional):** `RoomBroadcastCoordinator`, `RoomLiveVoiceCoordinator`, upload/tour/monetization coordinators — drive overlays and persisted realtime sessions.

### Data layer

- `Data/DataEnvironment.swift` — 40+ repository protocols, caches, realtime, image pipeline.
- `Data/Repositories/Default*.swift` — Supabase + BFF HTTP.
- `Data/BackendV2/` — bootstrap RPCs, `BackendV2FeatureFlags`, GRDB-oriented paths.

### Feature flags

| System | File |
|--------|------|
| Local (minimal) | `Core/Configuration/FeatureFlags.swift` |
| Primary | `Data/BackendV2/BackendV2FeatureFlags.swift` — per-surface v2 toggles (session, dashboard, feed, messages, rooms, calendar analytics, etc.) |

Visual QA must account for **v1 fallbacks** where flags are off.

### Tests

| Target | Scale | Notes |
|--------|-------|-------|
| `TradeTraxsTests` | ~313 Swift files | Experience tests, navigation policy, trading rules engine, broadcast/voice policy, screenshot tests (`*ScreenshotTests`) |
| `TradeTraxsUITests` | 6 files | Shell navigation, tab bar icon runtime captures, demo walks |

**UITest coverage is narrow;** most regression confidence is unit + selective screenshots.

### Architectural verdict

| Preserve | Avoid unless proven necessary |
|----------|-------------------------------|
| CompositionRoot, typed navigation, DesignSystem, retained tabs, coordinator-based modals | Navigation rewrite, new DI framework, replacing LiveKit/Supabase clients |

---

## 2. Design system (summary)

Full inventory: **`IOS_DESIGN_COMPONENT_INVENTORY.md`**.

- **72 files** under `DesignSystem/` — ThemeEngine, tokens, `ExperienceButton`, feedback/empty/skeleton, chrome surfaces.
- **~468 files** reference `themeColors` / `experienceTheme`.
- **Gap:** `ExperienceCard` barely used; features use private `*CardChrome` modifiers (~19+ feature chrome files).

---

## 3. Navigation and application shell

### Current tab model

Five tabs in `MainTabShellView.swift`: **Home, Feed, Create (action), Messages, Profile** — `TabView` + `.tabViewStyle(.tabBarOnly)`, Create shield via `CreateTabSelectionGate`.

Custom tab assets: `MainTabBarCustomIcons.swift` (Home/Feed vector icons); Messages uses SF Symbol; Profile uses **dynamic avatar** `ProfileTabBarIcon`.

### Feasibility assessment (iOS 18 baseline)

| Idea | Feasibility | Notes |
|------|-------------|-------|
| Floating bottom navigation | **Medium** | Would fight `UITabBar` introspection (tour, create gate, `MainTabBarLayoutMetrics` for mini-player). Incremental: materials, blur, custom tab bar **within** `TabView` before full custom bar. |
| Glass / materials | **High (iOS 18)** | `ExperienceThemedMaterials`, `Material` tokens exist. Liquid Glass (`glassEffect`) gated **iOS 26+** in shell comments. |
| Collapsible tab bar on scroll | **Low–Medium on 18** | No native minimize-on-scroll for `TabView` on 18; iOS 26 `tabViewBottomAccessory` path already sketched. |
| Central Create button | **Partial** | Create is already center action tab with shield; visual prominence is presentation-only. |
| Tab selection animations | **High** | `ExperienceMotion` + Reduce Motion helpers exist. |
| Minimized livestream above tab bar | **Shipped** | `BroadcastFloatingMiniPlayerOverlay` + `LiveVoiceTabShellLayout` |
| Voice controls while navigating tabs | **Shipped** | `RoomLiveVoiceCoordinator` + bottom chrome |

**Must preserve:** Deep links, notification routing, navigation restoration, accessibility labels on tab shield, broadcast/voice session mutex (`LiveRealtimeSessionGuard`).

---

## 4. Screen inventory

Full matrix: **`IOS_SCREEN_MODERNIZATION_MATRIX.md`**.

Confirmed product gaps (not subjective):

- `HomeRoute.analyst` deep link lands on **dashboard**, not Trade AI (documented in shell).
- `HomeRoute` cases **`.tools`**, **`.achievements`**, **`.streaks`** → infrastructure placeholder views.

---

## 5. Livestreaming and voice

Full audit: **`IOS_LIVESTREAM_EXPERIENCE_AUDIT.md`**.

Summary: **In-app mini-player and expanded sheet are production-ready.** System PiP is **not implemented** (LiveKit `VideoView` path). OBS-only host on iOS is intentional.

---

## 6. Performance and responsiveness

**Documented budgets** (`ARCHITECTURE.md` §12): cold start ≤2s, tab switch ≤100ms perceived, feed disk first paint ≤300ms, 60fps scroll target.

| Area | Observation | Confirmed vs suspected |
|------|-------------|------------------------|
| Large ViewModels | `DashboardViewModel`, `FeedScreenViewModel`, `AddTradeView` — very large sources | **Suspected** maintainability/refresh churn risk; measure with Instruments before splitting |
| Feed clips pager | UIKit scroll island | **Confirmed** intentional for performance |
| Image pipeline | `DefaultImagePipeline` centralized | **Strength** — preserve |
| Backend V2 dual paths | Legacy REST fallbacks when flags fail | **Confirmed** in multiple VMs — extra network on failure paths |
| Main-thread JSON | Architecture forbids; spot-check on hot paths during implementation | **Suspected** — verify in profiling phase |
| SwiftUI body size | `MainTabShellView`, `DashboardHomeView` | **Suspected** diff cost — use Instruments SwiftUI template |

### Baseline measurement strategy (recommended before redesign)

1. **Instruments:** Time Profiler + SwiftUI on cold launch, tab switch (Home↔Feed↔Messages), Feed scroll, conversation scroll, broadcast watch sheet open/mini-player drag.
2. **Metrics:** Hang rate, `os_signpost` around `CompositionRoot.bootstrap` and dashboard bootstrap (if present).
3. **Regression gates:** Existing `*ExperienceTests` + tab bar screenshot tests; add **one** UI perf test only if a bottleneck is confirmed.
4. **Do not** remove bootstrap RPCs, disk caches, or GRDB paths for cosmetic work.

---

## 7. Native iOS experience and accessibility

| Area | Status |
|------|--------|
| **Reduce Motion** | Used in tour, feed filters, profile header, media like overlay — `ExperienceMotion.preferred(..., reduceMotion:)` |
| **VoiceOver** | Widespread `accessibilityLabel` on feed, profile, tour, shell create shield (~699+ grep hits across codebase) |
| **Touch targets** | `ExperienceSpacing.minTouchTarget`, `experienceTouchTarget` in `AccessibilityTokens.swift` |
| **Dynamic Type** | Tour overlay documents height capping when type sizes grow; **inconsistent** in `ExperienceCompactEmptyState` (uses fixed `.subheadline`/`.caption`) |
| **Color / contrast** | Semantic palettes + light/dark via ThemeEngine; immersive media uses raw `Color.white` **by design** on video overlays |
| **Keyboard** | Centralized dismiss-on-tap, form keyboard helpers in DesignSystem |
| **Safe area** | Chrome modifiers document inset rules; live voice/broadcast use dedicated layout (`LiveVoiceTabShellLayout`) |

**Opportunity:** Prefer native `List`/`Form` styling via `ExperienceThemedMaterials` where custom stacks duplicate system behavior.

---

## 8. Visual baseline (screenshots)

### Limitation (this audit run)

- **Xcode 26.6** is installed; **`simctl` did not return available iPhone devices** in the audit sandbox (empty device list). **No new simulator captures were taken** during Phase 0 to avoid long builds and secrets-dependent launch without explicit approval.

### Existing baseline assets (use for visual reference)

Committed screenshot corpora under `native-ios/TradeTraxs/Docs/Screenshots/`:

| Folder | Coverage |
|--------|----------|
| Root (`01-splash` … `06-profile-trades`) | Auth splash, login, onboarding, profile |
| `MainTabBar/` | Light/dark runtime tab bar (incl. custom Home/Feed icons) |
| `Trades/` | Trade list filters, dashboard entry |
| `CSVImport/` | Import flow |
| `TradeRooms/` | Rooms home, conversation, channels |
| `Settings/` | Settings hierarchy, subscription |
| `Profile/` | Extensive profile/header/stats/follow variants |
| `PropFirm/` | Prop firm detail |

**Gap in library:** Full **livestream player** and **voice room** states may be underrepresented — capture in Phase 1 using DEBUG `-uitesting-*` launch args (see `TradeTraxsApp.swift`) on staging fixtures.

---

## 9. Backend compatibility

### Transport

| Channel | Use |
|---------|-----|
| **Supabase PostgREST + RPC** | Primary reads/writes for social, trades, rooms, messages |
| **Next.js BFF** (`API_BASE_URL`) | AI, psychology coach, broker integrations, LiveKit broadcast/voice tokens, notifications, explore live traders, admin |
| **LiveKit** | Realtime voice + broadcast AV |
| **Realtime** | `Data/Realtime/RealtimeArchitecture.swift`, hub subscriptions |

### RPC / API surfaces relevant to modernization (non-exhaustive)

**Messaging / social (security-sensitive — Phase 4A):**

- `mark_conversation_read`, `get_conversation_unread_counts`, `users_have_active_block_with_peer`, `get_active_block_peer_ids`, group/DM RPCs in `DefaultMessageRepository.swift`
- Stories: `rpc_v1_story_dm_media_access`, `rpc_v1_viewer_active_stories` (`DefaultFeedRepository.swift`)

**Rooms / live:**

- Room joins, bans, unread — `DefaultRoomRepository.swift`
- BFF `/api/livekit/broadcast/*`, `/api/livekit/token` — `LiveKitBroadcastClient.swift`, `LiveKitTokenClient.swift`
- `rpc_v1_broadcast_chat_register_trade_share` — `RoomBroadcastCoordinator.swift`

**Entitlements / monetization (Phase 1):**

- Client gates in shell: `ProUpgradeCoordinator`, `TraxsProPreviewCoordinator`, `PropFirmHomeRouteView`, psychology/AI gated routes
- Server enforcement evolving — **do not** weaken client gates during visual refresh

**Broker (Phase 3):**

- `/api/integrations/tradovate/*`, `/api/integrations/rithmic/*`, `/api/integrations/broker/import/*` — `DefaultBrokerIntegrationRepository.swift`

**AI / analytics:**

- `/api/analyze-trade`, `/api/ai/*`, `/api/psychology-coach` — `DefaultAIRepository*.swift`

### Dependency on ongoing security remediation

| Domain | iOS touchpoints | Modernization constraint |
|--------|-----------------|---------------------------|
| Messaging authorization | `DefaultMessageRepository`, conversation VMs | **No RPC signature changes**; uncommitted `users_have_active_block_with_peer` belongs on security branch |
| Private media | Story/reel viewers, signed URLs | Preserve access RPCs and error UX |
| Realtime subscriptions | Feed, rooms, messages | Visual changes must not drop subscription lifecycle |
| Trading room authorization | Join requests, bans | Presentation-only for join UX |
| Subscription enforcement | Gates, preview cards | Align copy with web; no bypass |

---

## Confirmed problems vs preferences

| Confirmed | Subjective / design preference |
|-----------|-------------------------------|
| Placeholder `HomeRoute` destinations | “More glass” on dashboard |
| Analyst deep link mismatch | Floating tab bar aesthetic |
| Dual legacy/v2 data paths under flags | Card corner radius harmonization |
| Low `ExperienceCard` adoption | Typography rhythm on empty states |
| `MainTabShellView` god-file maintenance risk | iOS 26 Liquid Glass rollout timing |

---

## Regression testing strategy (proposed)

1. **Required per PR:** `TradeTraxsTests` affected suites; run `MainTabBarIconsRuntimeUITests` / navigation UI tests when touching shell.
2. **Screenshot:** Update relevant `Docs/Screenshots/*` when changing tab bar, feed chrome, or dashboard hero.
3. **Manual smoke (staging):** Auth → dashboard → add trade → feed clip → DM → join voice → watch broadcast → minimize player → switch tabs.
4. **Security track:** Do not run destructive Supabase scripts from iOS UX branch.

---

## Related deliverables

- [IOS_DESIGN_COMPONENT_INVENTORY.md](./IOS_DESIGN_COMPONENT_INVENTORY.md)
- [IOS_SCREEN_MODERNIZATION_MATRIX.md](./IOS_SCREEN_MODERNIZATION_MATRIX.md)
- [IOS_LIVESTREAM_EXPERIENCE_AUDIT.md](./IOS_LIVESTREAM_EXPERIENCE_AUDIT.md)
- [IOS_MODERNIZATION_ROADMAP.md](./IOS_MODERNIZATION_ROADMAP.md)