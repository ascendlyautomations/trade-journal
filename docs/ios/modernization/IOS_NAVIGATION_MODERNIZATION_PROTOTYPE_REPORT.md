# TradeTraxs iOS — Navigation Modernization Prototype Report

**Branch:** `feature/ios-modernization`  
**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-ios-modernization`  
**Base commit:** `1a8dee28` (staging)  
**Date:** 2025-12-12  

---

## Implementation summary

Prototype implements **Approach C + A** per approved feasibility:

- Keeps **system `TabView`**, **`NavigationCoordinator`**, retained **`NavigationStack`s**, and **`CreateTabSelectionGate`**.
- Adds **local feature flags** (`NavigationChromeExperiments`) for rollout and rollback.
- **iOS 26+:** `tabBarMinimizeBehavior(.onScrollDown)` when enabled; **clear** tab/nav toolbar backgrounds to allow **Liquid Glass**; Feed tab no longer forces opaque UIKit chrome on 26+.
- **iOS 18:** **`.ultraThinMaterial`** tab bar (stable translucent system bar); **no** custom scroll-collapse on 18 (deferred).
- **Icon-only** tab labels via `.labelStyle(.iconOnly)` with explicit **accessibility labels** on tabs.
- **TradeTraxs blue** selection via `.tint(colors.accent)` + `configureModernizationBarChrome` UIKit tints.
- **Messages** tab **badge** from `MessagesInboxStore.totalDirectMessageUnread` (capped at 99).
- **Create** tab: **palette-styled** `plus.circle.fill` (`ModernizationCreateTabIcon`) — native item + existing shield; no separate floating button infrastructure.
- **Feed-only top chrome:** removed root **“Feed”** principal title; **circular glass/material** toolbar icons; **scroll-linked** nav bar background visibility via extended **`FeedFilterBarScrollCoordinator`**.

**Not done (by design / approval):** `tabViewBottomAccessory` migration for voice/broadcast, Home/Messages header changes, custom floating tab bar, LiveKit lifecycle changes.

---

## Files changed

| File | Change |
|------|--------|
| `native-ios/TradeTraxs/TradeTraxs/Core/Navigation/Chrome/NavigationChromeExperiments.swift` | **New** — feature flags |
| `native-ios/TradeTraxs/TradeTraxs/Core/Navigation/Chrome/NavigationModernizationChrome.swift` | **New** — tab icons, circular toolbar, Feed root chrome |
| `native-ios/TradeTraxs/TradeTraxs/Core/Navigation/Shell/MainTabShellView.swift` | Tab labels, minimize behavior, tint, messages badge, scene refresh → metrics |
| `native-ios/TradeTraxs/TradeTraxs/Core/Navigation/ExperienceNavigationBarAppearance.swift` | `configureModernizationBarChrome` |
| `native-ios/TradeTraxs/TradeTraxs/DesignSystem/Surfaces/ExperienceChrome.swift` | Modernization app chrome branch |
| `native-ios/TradeTraxs/TradeTraxs/Features/Feed/Support/FeedFilterBarScrollCoordinator.swift` | `isNavigationBarChromeVisible` |
| `native-ios/TradeTraxs/TradeTraxs/Features/Feed/Views/FeedHomeView.swift` | Feed root title removal, toolbar icons, nav chrome modifier |
| `native-ios/TradeTraxs/TradeTraxs/Features/TradeRooms/Live/MainTabBarLayoutMetrics.swift` | Refresh on probe dismantle |
| `native-ios/TradeTraxs/Tests/TradeTraxsTests/FeedExperienceTests.swift` | Assert nav chrome visibility with filter bar |

**Untracked (local build only, not for commit):** `Config/Secrets.development.plist` copied from main worktree for simulator build.

**Not modified:** `DefaultMessageRepository.swift`, backend, feed content, dashboard, security paths.

---

## Feature flags and rollback

| Key | Default | Effect |
|-----|---------|--------|
| `navigationChrome.modernizationEnabled` | `true` if unset | Master switch: glass/material tabs, icon-only, Feed nav prototype |
| `navigationChrome.tabBarMinimizeOnScroll` | `true` if unset (requires master) | iOS 26 `tabBarMinimizeBehavior(.onScrollDown)` |

**Rollback (no redeploy):**

```text
defaults write com.tradetraxs.TradeTraxs navigationChrome.modernizationEnabled -bool false
defaults write com.tradetraxs.TradeTraxs navigationChrome.tabBarMinimizeOnScroll -bool false
```

Delete app / reinstall to clear UserDefaults, or set keys to false and relaunch.

**DEBUG tests:** `NavigationChromeExperiments.setModernizationEnabledForTests(_:)`, `setTabBarMinimizeOnScrollForTests(_:)`.

---

## Native API behavior observed

| API | Behavior in prototype |
|-----|----------------------|
| `tabBarMinimizeBehavior(.onScrollDown)` | Enabled when flags on; replaces prior `.never` on iOS 26+ |
| `toolbarBackground(.clear, for: .tabBar)` | Used with `.toolbarBackgroundVisibility(.automatic)` to expose system glass on 26 |
| `glassEffect()` | Used on **circular Feed toolbar** icon backgrounds (iOS 26) |
| `Material` / `.ultraThinMaterial` | iOS 18 tab bar; iOS 26 fallback for toolbar icons |
| `tabViewBottomAccessory` | **Not integrated** — voice/broadcast still use `LiveVoiceTabShellLayout` `safeAreaInset` |

**Create tab:** Distinct blue circular glyph via **SwiftUI palette** on system symbol; **CreateTabSelectionGate** unchanged (UIKit shield on center item). No extra infrastructure; if Liquid Glass conflicts with palette on device, fallback is standard template Create icon (toggle modernization off).

---

## Build and test results

| Check | Result |
|-------|--------|
| `xcodebuild build` (Screenshot Phone, iOS 26.5) | **BUILD SUCCEEDED** (with local `Secrets.development.plist`) |
| `FeedExperienceTests.testFeedFilterBarScrollCoordinatorThresholds` | **Passed** |
| `BroadcastMiniPlayerLayoutTests` (all) | **Passed** |
| `CreateTabSelectionGatePolicyTests` (all) | **Passed** |
| `MainTabBarIconsRuntimeUITests.testCaptureLiveTabBarWithCustomIcons` | **Failed** (authenticated shell / tab bar not found within timeout — likely UITest env / `-uitesting-navigation-shell` fixture; not a compile failure) |

**Simulator:** iOS **26.5** on “Screenshot Phone”. No iOS 18 simulator runtime installed on this Mac — **iOS 18 fallback verified by code path only**, not captured visually.

---

## Visual verification

| Asset | Location |
|-------|----------|
| **Before** (pre-prototype baseline, copied from main repo) | `native-ios/TradeTraxs/Docs/Screenshots/NavigationModernization/before/runtime-light-*.png` |
| **After** | UITest did not complete; **no new certified after PNGs** in this run |
| **Manual capture recommended** | Run app from worktree on Screenshot Phone; scroll Feed to exercise minimize + filter bar; exercise Create, mini-player, voice bar |

**Short screen recording:** Not produced in this run (UITest failure before stable shell).

---

## Known limitations

1. **Floating “capsule” tab bar** is largely **system-defined** on iOS 26 (glass + minimize); we did not add horizontal inset / custom capsule geometry (would approach Approach B).
2. **iOS 18** has **material tab bar** but **no** scroll minimization (intentionally deferred).
3. **Feed opaque chrome** disabled on **iOS 26 only** when modernization on; **clips mode** still uses `experienceFeedClipsChrome` opaque nav.
4. **Scroll-linked top bar** hides **toolbar background**, not toolbar buttons — title already removed at root; buttons remain visible (by design).
5. **CreateTabSelectionGate** policy rejects shield when `tabBar.isHidden` or **fully transparent** — native minimize must be validated so Create remains tappable when bar is visible; when minimized/hidden, Create may be unavailable until bar restores (retest on device).
6. **`tabViewBottomAccessory`:** not migrated; voice/broadcast stack above tab strip via existing inset + `MainTabBarLayoutMetrics`.
7. **UITest** tab bar capture failed without authenticated `-uitesting-navigation-shell` credentials/fixture in worktree.

---

## Remaining compatibility concerns

- **Contextual tour** tab bar frames after icon-only + glass layout.
- **MainTabBarLayoutMetrics** during **animated** minimize — refresh on `scenePhase.active` and probe lifecycle added; may need scroll-end hook if mini-player drifts.
- **Feed clips** + glass nav interaction.
- **Deep links / notification routing** — no code changes; regression smoke still required.
- **Keyboard + searchable Messages** — unchanged in this prototype; Feed scroll coordinator only.

---

## Next steps (after visual approval)

1. Manual QA matrix on **iOS 26** device/simulator: minimize, restore, tab switch, Create, live mini-player, voice bar.
2. Install **iOS 18** simulator runtime; capture material tab bar fallback.
3. Decide on **`tabViewBottomAccessory`** for voice/broadcast vs current inset.
4. Expand top chrome pattern to Home/Messages **only if approved**.
5. Fix or re-run **UITest** shell fixture for automated before/after captures.

---

## Worktree isolation

```text
git worktree add -b feature/ios-modernization /Users/TradeTraxs/Developer/trade-journal-ios-modernization staging
```

Original `staging` working tree with security WIP was **not** modified. No pushes performed.