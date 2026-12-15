# TradeTraxs iOS — Focused Navigation Modernization Feasibility

**Phase:** Investigation only (no implementation)  
**Date:** 2025-12-12  
**Scope:** Bottom/top navigation chrome, scroll-aware behavior, livestream coexistence — **not** page content redesign  
**Constraints:** iOS **18.0** minimum unchanged; no backend; no `DefaultMessageRepository.swift`; no security-track interference  

---

## Executive summary

The app already implements the right **navigation architecture** (retained `TabView` + per-tab `NavigationStack` + `NavigationCoordinator`). The desired “floating, rounded, translucent” bottom bar and scroll-aware chrome is achievable **without replacing that architecture**.

**Recommended path: Approach C (enhanced system tab bar) with Approach A on iOS 26+**, not a fully custom floating tab bar (Approach B).

| Approach | Verdict |
|----------|---------|
| **A — Native iOS 26 `tabBarMinimizeBehavior`** | **Adopt** for scroll minimization on 26+; trivial diff from today’s `.never` |
| **B — Custom floating tab bar** | **Avoid** for v1 — high regression risk with Create shield, tour, mini-player metrics, voice insets |
| **C — System tab bar + materials + scroll policy** | **Primary** — aligns with `MainTabShellView`, `ExperienceNavigationBarAppearance`, existing metrics |

**Top bar:** Adjust chrome only via `experienceNavigationTitle`, toolbar styling, and a **reusable scroll coordinator** (pattern already proven in `FeedFilterBarScrollCoordinator`). No “TradeTraxs” wordmark assets were found on authenticated tab roots; redundancy is mainly **text tab labels** and **inline principal titles** on roots.

**Isolation:** No dedicated `ios-modernization` worktree exists. Staging has large unrelated WIP. Use a **new worktree** from a clean `staging` commit (see §6).

---

## 1. Current navigation implementation

### Entry and shell

```
AppRootView → MainTabShellView (authenticated)
  TabView(selection:) + .tabViewStyle(.tabBarOnly)
    HomeNavigationStack / FeedNavigationStack / MessagesNavigationStack / ProfileNavigationStack
      NavigationStack(path: [HomeRoute|FeedRoute|…])
```

| Component | File |
|-----------|------|
| Tab shell | `native-ios/TradeTraxs/TradeTraxs/Core/Navigation/Shell/MainTabShellView.swift` |
| Tab IDs | `Core/Navigation/Destinations/TabIdentifier.swift` |
| Coordinator | `Core/Navigation/Routing/NavigationCoordinator.swift` |
| Path store | `Core/Navigation/Routing/NavigationStore.swift`, `NavigationPathStore.swift` |
| App chrome modifier | `DesignSystem/Surfaces/ExperienceChrome.swift` (`experienceAppChrome`) |
| UIKit bar sync | `Core/Navigation/ExperienceNavigationBarAppearance.swift` |
| Inline titles | `Core/Navigation/ExperienceNavigationTitle.swift` |
| Create tab intercept | `CreateTabSelectionGate` (private, inside `MainTabShellView.swift`) |
| Create policy | `Core/Navigation/Shell/CreateTabSelectionGatePolicy.swift` |
| Custom Home/Feed icons | `Core/Navigation/Shell/MainTabBarCustomIcons.swift` + asset PDFs |
| Voice/broadcast bottom chrome | `Features/TradeRooms/Live/LiveVoiceTabShellLayout.swift` |
| Tab bar measurement | `Features/TradeRooms/Live/MainTabBarLayoutMetrics.swift` |
| Floating mini-player | `Features/TradeRooms/Live/BroadcastFloatingMiniPlayerView.swift` |

### Bottom tab bar today

- **Five tabs:** Home, Feed, Create (action), Messages, Profile — unchanged requirement.
- **SwiftUI iOS 18 `Tab` API** with `.tabBarOnly` style.
- **Comments in code** explicitly describe **edge-anchored** bar (not floating capsule); background reaches physical bottom.
- **iOS 26:** `tabBarMinimizeBehavior(.never)` is applied today — minimization is intentionally disabled.
- **Create:** UIKit overlay shield on `UITabBar` prevents SwiftUI from switching to empty Create page (`CreateTabSelectionGate`).
- **Profile tab:** Custom `ProfileTabBarIcon` (28×28 avatar); accessibility on icon is `.accessibilityHidden(true)` — **rely on tab item accessibility from `Tab` label**.
- **Live session bars:** `safeAreaInset(edge: .bottom)` stacks `RoomBroadcastBar` / `RoomLiveVoiceBar` **above** measured tab strip height (`tabBarStripHeight`).

### Top navigation today

- **Convention:** `experienceNavigationTitle(_:)` → inline mode + `.principal` `Text` (`.headline`).
- **Root examples:** Dashboard, Feed, Messages use contextual titles (not brand wordmarks).
- **No `AppLogo` / “TradeTraxs” text** in authenticated tab root toolbars (logo appears on login/onboarding only).
- **Feed** already has **scroll-driven** hide/reveal for the **content filter strip** via `FeedFilterBarScrollCoordinator` + `onScrollGeometryChange` (`FeedHomeView.swift`).
- **Dashboard** uses opaque nav bar experiment (`DashboardScrollHeaderOpaqueNavBarExperiment.swift`) tied to UIKit `syncShellBarChrome()`.
- **Messages** uses `.searchable(..., placement: .navigationBarDrawer(displayMode: .always))` — any nav collapse must not break search placement.

### Scroll geometry in production

`onScrollGeometryChange` is already used on:

| Screen | File |
|--------|------|
| Feed timeline | `Features/Feed/Views/FeedHomeView.swift` |
| Trading rules detail | `Features/Analytics/TradingRulesComplianceDetailView.swift` |
| DM thread | `Features/Messages/Conversation/ConversationView.swift` |
| Trade room thread | `Features/TradeRooms/Conversation/RoomConversationView.swift` |

---

## 2. Native platform APIs (Xcode 26.6 / iPhoneSimulator 26.5 SDK)

Verified in SDK swiftinterfaces (deployment still **18.0**; gate with `#available`).

| API | Present in SDK | Typical availability | In app today |
|-----|----------------|----------------------|--------------|
| `tabBarMinimizeBehavior(_:)` | Yes | **iOS 26+** (not in iOS 18 binaries) | `.never` on 26+ only |
| `TabBarMinimizeBehavior` | `.automatic`, `.onScrollDown`, `.onScrollUp`, `.never` | iOS 26+ | `.never` |
| `tabViewBottomAccessory` | Yes | **iOS 26+** | **Comment only** — not wired |
| `tabViewBottomAccessoryPlacement` | Yes | iOS 26+ | Not used |
| `glassEffect(_:in:)` | Yes (SwiftUICore) | **iOS 26+** | Not used in navigation |
| `GlassEffectContainer` | Yes | iOS 26+ | Not used |
| `onScrollGeometryChange` | Yes | **Already used** (implies ≥ iOS 18 in project) | Feed, threads, rules |
| `onScrollPhaseChange` | Yes | iOS 18+ (present in 26 SDK module) | Not used |
| SwiftUI `Material` / `toolbarBackground` | Yes | iOS 18+ | `ExperienceChrome`, `ExperienceMaterials` |

**Note:** Only **iPhoneSimulator26.5.sdk** is installed alongside Xcode 26.6; there is no separate iOS 18 SDK on disk. APIs above are integrated with `#available(iOS 26.0, *)` where needed.

**`ExperienceChrome` iOS 26 policy:** `scrollEdgeEffectStyle(.hard, for: [.top, .bottom])` on 26+ — intentionally avoids relying on soft scroll-edge fade instead of real bar backgrounds. Floating glass nav should **complement**, not fight, this choice.

---

## 3. Bottom navigation — three approaches compared

### A. Native iOS 26 tab bar minimization

**Mechanism:** On `tabView`, set `tabBarMinimizeBehavior(.onScrollDown)` or `.automatic` instead of `.never`. System coordinates with scroll views inside the selected tab’s hierarchy.

| Pros | Cons |
|------|------|
| Minimal code; keeps `TabView` + stacks | **No effect on iOS 18** |
| Compatible with `NavigationCoordinator` / retained stacks | Behavior on **nested** `NavigationStack` pushes needs QA |
| Works with system tab bar accessibility | May interact with **custom Create shield** when bar is minimized/hidden — retest shield hit targets |
| | **Voice/broadcast** `safeAreaInset` layout predates accessory API — may need iOS 26 `tabViewBottomAccessory` migration |

**Compatibility with existing architecture:** **High** — same `MainTabShellView` structure.

**Floating / rounded / translucent:** Minimization ≠ floating capsule. Visual “float” on 26 likely needs **`glassEffect`** on bar (if Apple exposes tab bar glass via toolbar) and/or **horizontal inset** via UITabBar appearance — verify in prototype. True detached capsule may still need ornament APIs (`TabBarPlacement.ornament`) — **spike on device**.

### B. Custom floating tab bar + scroll-aware hide

**Mechanism:** Hide system tab bar (`.toolbar(.hidden, for: .tabBar)` or UIKit), overlay SwiftUI `HStack` capsule, drive opacity/offset from scroll coordinator.

| Pros | Cons |
|------|------|
| Pixel-perfect float on **all** OS versions | Breaks **`CreateTabSelectionGate`** (indexes into `UITabBar` subviews) |
| Icon-only + blue Create trivial in SwiftUI | Breaks **`ContextualTourMainTabBarFrameReporter`** |
| | Breaks **`MainTabBarLayoutMetrics`** (`findVisibleTabBar`) — mini-player math wrong unless rewritten |
| | Must reimplement **selection**, **haptics**, **VoiceOver** focus order |
| | **Tab reselect scroll-to-top** in `NavigationCoordinator` assumes system tab bar |
| | High maintenance vs OS updates |

**Compatibility:** **Low** without reimplementing shell integrations.

**Verdict:** **Defer** unless Approach C fails acceptance on iOS 18 float aesthetic.

### C. Existing tab bar + appearance + scroll visibility (recommended base)

**Mechanism:**

1. **Visual:** `ExperienceNavigationBarAppearance` + `experienceAppChrome` → translucent/material tab bar (`ExperienceMaterials.tabBar`), semantic **accent** for selected state (UIKit `UITabBarAppearance` item colors + SwiftUI tint).
2. **Icon-only:** Use `Tab { content } label: { Image… }` for all tabs; set `.accessibilityLabel` on labels; hide visible text via label composition (Icon + `Label` with hidden title tricks) — **prototype** iOS 18 `Tab` label API.
3. **Create:** Keep shield; optionally style Create item with **prominent** template image / UITabBar item inset (UIKit appearance) for circular blue affordance without custom bar.
4. **Scroll (iOS 18):** Shared **`NavigationChromeScrollCoordinator`** (extracted from feed filter pattern) publishes `tabBarSuppressed` / `topBarSuppressed` to shell via `@Observable` + environment; shell applies `toolbarVisibility` or controlled UIKit `tabBar.isHidden` with animation — **only on tab roots with empty navigation path**.
5. **Scroll (iOS 26):** Enable **`tabBarMinimizeBehavior(.onScrollDown)`**; reduce custom hide logic on 26 where system handles it.

| Pros | Cons |
|------|------|
| Preserves stacks, coordinator, Create gate, tour, metrics | “Floating capsule” on 18 may be **approximate** (inset + shadow + material) |
| Incremental; smallest viable prototype | Dual behavior 18 vs 26 requires testing matrix |
| Reuses `FeedFilterBarScrollCoordinator` thresholds | |

**Compatibility:** **High**.

### Comparison matrix

| Criterion | A (26 minimize) | B (custom bar) | C (enhanced system) |
|-----------|-----------------|----------------|---------------------|
| Retained NavigationStacks | Yes | Yes (but fragile) | Yes |
| NavigationCoordinator | Yes | Must remap tab API | Yes |
| Create tab shield | Likely yes | **No** | Yes |
| MainTabBarLayoutMetrics | Yes | **Rewrite** | Yes (refresh on hide) |
| iOS 18 scroll hide | No | Yes | Yes (custom coordinator) |
| iOS 26 scroll hide | Yes | Yes | Yes (+ native) |
| Icon-only + a11y | System | Custom | System + labels |
| Implementation size | S on 26 | XL | M |

---

## 4. Recommended bottom bar implementation

**Ship C, enhance with A on iOS 26.**

### Phase prototype (smallest scope)

1. **`MainTabShellView.swift`**
   - iOS 26: change `tabBarMinimizeBehavior(.never)` → `.onScrollDown` (or `.automatic`) behind feature flag `NavigationChromeExperiments.tabBarMinimizeOnScroll`.
   - Apply **accent** selection tint (likely `ThemePaletteAnchor` / `colors.accent`) via `ExperienceNavigationBarAppearance` tab item selected icon color.
   - Icon-only tab labels (all five); verify VoiceOver reads Home/Feed/Create/Messages/Profile.
2. **`ExperienceNavigationBarAppearance.swift`**
   - Add translucent tab appearance path: `configureWithDefaultBackground()` or transparent + material via SwiftUI `toolbarBackground(.ultraThinMaterial, for: .tabBar)` on shell (watch dark-mode warm tint regression noted in comments).
   - Optional horizontal **layoutMargins** on `UITabBar` via appearance (if insufficient, document limitation).
3. **`MainTabBarLayoutMetrics.swift`**
   - On tab hide/minimize notifications, call `refresh()`; treat **hidden** tab bar with fallback strip height used today for voice inset.
4. **Do not** replace `TabView` or navigation stores in prototype.

### Create button (circular blue)

- **Preferred:** UITabBar **standardAppearance** stacked / prominent style for center item **or** larger template `plus.circle.fill` with accent — still using Create shield.
- **Avoid:** Separate floating `Button` overlay not aligned to tab hit area (tour + a11y).

### Smooth selection transitions

- Use existing `ExperienceMotion` + tab change haptics in `NavigationCoordinator.selectTab` (already central).
- Optional: cross-fade tab icon tints via asset rendering mode — presentation only.

---

## 5. Recommended top bar implementation

**Goal:** Compact contextual chrome without changing page bodies.

### Removing redundant wordmarks / titles

| Finding | Action |
|---------|--------|
| No brand wordmark on Dashboard/Feed/Messages roots | None required for brand |
| Tab bar shows **text labels** via `Tab("Home", …)` | Move to icon-only labels (bottom) |
| `experienceNavigationTitle("Dashboard")` etc. duplicates wayfinding when bottom tab selected | On **tab roots only** (path empty), use **`experienceRootNavigationChrome`** variant: toolbar actions only, **no principal title** (or single-word minimal title user prefers to keep) |
| Profile uses principal `Text(profileNavigationTitle)` | Keep for owner/visitor context — not redundant with tab |

**Affected files (titles only, not content):**

- `Features/Home/Dashboard/Views/DashboardHomeView.swift`
- `Features/Feed/Views/FeedHomeView.swift`
- `Features/Messages/Views/MessagesHomeView.swift`
- `Features/Profile/Views/ProfileView.swift` (selective)
- `Core/Navigation/ExperienceNavigationTitle.swift` (new helper)
- Pushed routes: **keep** `experienceNavigationTitle` — unchanged

### Compact circular toolbar buttons

- Add **`experienceCircularToolbarIcon`** modifier in `ExperienceNavigationTitle.swift` or small `Core/Navigation/ToolbarIconButtonStyle.swift` — wraps existing Feed/Dashboard `Button { Image(systemName:) }` in consistent circle (material or solid fill).
- Apply only at root toolbars in prototype; expand later.

### Collapsing top bar on scroll

| Strategy | Detail |
|----------|--------|
| **Reuse feed pattern** | Generalize `FeedFilterBarScrollCoordinator` → `NavigationChromeScrollCoordinator` with same thresholds (`hideDownThreshold: 24`, `revealUpThreshold: 70`, `jitterThreshold: 2.5`, `atTopThreshold: 10`) |
| **Outputs** | `topChromeVisible`, optional `tabChromeVisible` (18 only) |
| **Application** | `.toolbar(topChromeVisible ? .visible : .hidden, for: .navigationBar)` on roots — **only when** `paths.*.isEmpty` and tab active |
| **iOS 26** | Prefer letting tab bar minimize natively; top bar collapse still custom |
| **Reduce Motion** | Force `topChromeVisible = true`, disable tab suppression |
| **Clips / non-scroll** | Disable tracking (`FeedHomeView` already disables for clips) |
| **Keyboard** | Suspend on `onScrollPhaseChange` → `.interacting` / composer focus (Messages) |
| **Nested stacks** | Coordinator `setTrackingEnabled(pathIsEmpty && tabIsActive)` |

**Dashboard note:** Opaque nav experiment may conflict with translucent collapse — toggle experiment off for navigation prototype or scope opacity to scroll offset.

---

## 6. Scroll behavior strategy (reusable, lightweight)

### Proposed type

```text
Core/Navigation/Chrome/NavigationChromeScrollCoordinator.swift   (@Observable @MainActor)
Core/Navigation/Chrome/NavigationChromeScrollReporting.swift       (ViewModifier)
```

**Modifier** attaches to primary `ScrollView`/`List`:

- Reads `onScrollGeometryChange` → `contentOffset.y`
- Applies same delta/jitter logic as `FeedFilterBarScrollCoordinator`
- Writes to coordinator; **does not** use per-frame `@State` on `MainTabShellView` body — shell observes one `@Observable` with coarse `Bool` / enum changes only

### Preference / environment option

- `environment(\.navigationChromeScrollCoordinator, coord)` injected at each `*NavigationStack` root
- Feed keeps **filter bar** coordinator separate; optionally **AND** nav visibility with filter coordinator output

### Edge cases

| Case | Handling |
|------|----------|
| Short non-scrollable page | No offset changes → chrome stays visible |
| Nested scroll (thread) | Do not attach shell reporter on conversation views |
| Tab switch | Reset coordinator `revealAtTop()` in `MainTabShellView.onChange(selectedTab)` |
| Push destination | Parent stack path non-empty → disable tracking in child via environment |
| Interactive pop | Re-enable when path becomes empty (`onChange` paths) |
| Overscroll | Ignore `y < 0` (feed already does) |
| Bounce flicker | Jitter + cumulative thresholds |

### Performance

- **Avoid** publishing every scroll tick to SwiftUI global state — coordinator updates `Bool` only when crossing thresholds (same as feed filter).
- **Avoid** invalidating entire `MainTabShellView` — prefer modifier on `tabView` reading `@Bindable` coordinator.

---

## 7. iOS 18 fallback strategy

| Feature | iOS 18 | iOS 26+ |
|---------|--------|---------|
| Tab bar scroll minimize | Custom coordinator → `toolbarVisibility` / UIKit hide **or** leave visible | `tabBarMinimizeBehavior(.onScrollDown)` |
| Floating translucent look | `Material` + `toolbarBackground` + UIKit tab appearance | Add `glassEffect` on accessory/chrome where appropriate |
| Voice/broadcast above tab | Existing `LiveVoiceTabShellLayout` `safeAreaInset` | Migrate to `tabViewBottomAccessory { LiveVoiceTabShellLayout.bottomAccessory }` |
| Scroll-edge effect | Default | `scrollEdgeEffectStyle(.hard)` (keep) |
| Top bar collapse | Custom coordinator | Same |

Feature flag: `NavigationChromeExperiments` in `Core/Configuration/` (or DEBUG UserDefaults) to A/B without shipping regressions.

---

## 8. Livestream and overlay compatibility

### Coexistence with floating / hidden tab bar

| Layer | Z-order / layout | Risk if tab bar changes |
|-------|------------------|-------------------------|
| `broadcastFloatingMiniPlayerOverlay` | `zIndex(900)` on shell | **Layout** uses `MainTabBarLayoutMetrics.tabBarTopInsetFromBottom` — must refresh when bar hidden/minimized or draggable bounds wrong |
| `LiveVoiceTabShellLayout` | Bottom `safeAreaInset` + `tabBarStripHeight` spacer | Double gap or overlap if metrics stale |
| Expanded watch sheet | Modal above shell | Low |
| Global upload / monetization sheets | Shell modifiers | Low — modals independent |
| `broadcastStream*Overlay` | Shell alerts | Low |
| Create / tour | UITabBar subtree | Tab hide must **disable** Create shield cleanly |

**Required prototype tests:**

1. Minimize/hide tab bar → drag mini-player to bottom corners → expand sheet.
2. Join voice → switch tabs → bar minimize on Feed scroll → voice bar still tappable.
3. OBS manage sheet + program video recovery surface (hidden 2×2 renderer).

### iOS 26 accessory migration (presentation/lifecycle boundary)

Move `LiveVoiceTabShellLayout.bottomAccessory` from `safeAreaInset` to:

```swift
if #available(iOS 26.0, *) {
  tabView.tabViewBottomAccessory { … }
}
```

Keeps voice/broadcast **attached to tab chrome** per Apple’s model when tab bar minimizes. **No LiveKit changes.**

### Livestream player — presentation-only improvements (approved scope)

| Improvement | Files | Backend |
|-------------|-------|---------|
| Floating circular media controls + auto-fade | `RoomBroadcastWatchView.swift`, `RoomBroadcastStudioVideoSection.swift`, maybe `BroadcastStreamZoomableVideoView.swift` | No |
| Compact LIVE + viewer count | `RoomBroadcastWatchView.swift` header, `BroadcastFloatingMiniPlayerView.swift` badge | No |
| Refined mini-player (material, accent ring) | `BroadcastFloatingMiniPlayerView.swift` | No |
| Fullscreen control cleanup | `RoomBroadcastWatchView.swift` `fullscreenPlayer` | No |

**Preserve:** `RoomBroadcastCoordinator`, program video surface attachment, audio session, reconnect policies.

---

## 9. Exact affected Swift files (implementation touch list)

### Bottom / shell (primary)

- `Core/Navigation/Shell/MainTabShellView.swift`
- `Core/Navigation/ExperienceNavigationBarAppearance.swift`
- `DesignSystem/Surfaces/ExperienceChrome.swift`
- `Core/Navigation/Destinations/TabIdentifier.swift` (if label API changes)
- `Core/Navigation/Shell/MainTabBarCustomIcons.swift` (icon-only sizing)
- `Core/Navigation/Shell/CreateTabSelectionGatePolicy.swift` (QA only unless shield rules change)
- `Features/TradeRooms/Live/MainTabBarLayoutMetrics.swift`
- `Features/TradeRooms/Live/LiveVoiceTabShellLayout.swift`
- `Features/ContextualTour/ContextualTourTabBarIntrospection.swift` (if bar layout changes)

### Top chrome

- `Core/Navigation/ExperienceNavigationTitle.swift`
- `Features/Home/Dashboard/Views/DashboardHomeView.swift`
- `Features/Home/Dashboard/Support/DashboardScrollHeaderOpaqueNavBarExperiment.swift`
- `Features/Feed/Views/FeedHomeView.swift`
- `Features/Feed/Support/FeedFilterBarScrollCoordinator.swift` (reference / optional shared extraction)
- `Features/Messages/Views/MessagesHomeView.swift`
- `Features/Profile/Views/ProfileView.swift` (toolbar only)

### New (proposed)

- `Core/Navigation/Chrome/NavigationChromeScrollCoordinator.swift`
- `Core/Navigation/Chrome/NavigationChromeScrollReportingModifier.swift`
- `Core/Navigation/Chrome/NavigationChromeExperiments.swift`

### Livestream presentation (optional parallel track)

- `Features/TradeRooms/Live/BroadcastFloatingMiniPlayerView.swift`
- `Features/TradeRooms/Live/RoomBroadcastWatchView.swift`
- `Features/TradeRooms/Live/RoomBroadcastStudioVideoSection.swift`

### Tests to extend

- `Tests/TradeTraxsTests/FeedExperienceTests.swift` (coordinator thresholds)
- `Tests/TradeTraxsTests/CreateTabSelectionGatePolicyTests.swift`
- `Tests/TradeTraxsTests/BroadcastMiniPlayerLayoutTests.swift`
- `Tests/TradeTraxsUITests/MainTabBarIconsRuntimeUITests.swift`

---

## 10. Performance and regression risks

| Risk | Severity | Mitigation |
|------|----------|------------|
| Tab bar `isTranslucent = false` regression (empty home indicator band) | **Confirmed historical** | Keep comments in `ExperienceNavigationBarAppearance`; test on SE + Pro Max |
| Create tab one-frame flash | **Confirmed** | Never remove shield without replacement |
| Mini-player positioned under hidden bar | **High** | Metrics refresh + layout tests |
| Feed opaque chrome vs material tab | Medium | Test feed tab + clips mode |
| Messages searchable + hidden nav | Medium | Keep search drawer; test collapse |
| Contextual tour target misalignment | Medium | Re-run tour tests after bar inset |
| iOS 18/26 behavior divergence | Medium | Matrix in TestFlight |
| Scroll-driven toolbar flicker | Medium | Reuse feed jitter thresholds; Reduce Motion off |

**Do not** attach scroll geometry to `MainTabShellView.body` directly.

---

## 11. Smallest viable prototype scope (for approval)

**Goal:** Prove float + scroll minimize + live compatibility in **one build** without page redesign.

1. **Branch/worktree:** `feature/ios-navigation-chrome-prototype` from **clean** `staging` (not current dirty tree). Existing `trade-journal-phase3` worktree (`phase3/visual-refinement`) is separate — do not merge security WIP.

2. **Bottom (all tabs):**
   - Material/translucent tab bar + blue selected tint.
   - Icon-only tabs + accessibility labels.
   - iOS 26: `tabBarMinimizeBehavior(.onScrollDown)` behind flag.
   - iOS 18: optional mild inset/shadow only (no minimize) **OR** coordinator hiding tab bar on **Feed only** as proof.

3. **Top (Feed only first):**
   - Remove principal “Feed” title on root; keep leading/trailing toolbar actions.
   - Circular toolbar icon style for Explore / Trade Rooms.
   - Optional: hide inline nav bar on scroll (separate from filter bar).

4. **Live:**
   - After tab minimize: run `MainTabBarLayoutMetrics.refresh()` on visibility change.
   - Manual QA script: voice bar + mini-player + expand watch.

5. **Out of prototype:** Custom capsule tab bar (Approach B), PiP, dashboard/content changes, new design system, backend.

**Exit criteria:** UITests tab bar screenshots pass; `BroadcastMiniPlayerLayoutTests` pass; Create shield tests pass; no navigation stack/state regressions on tab switch + push + pop.

---

## 12. Worktree / isolation (no staging disturbance)

| Item | Status |
|------|--------|
| Dedicated `ios-modernization` worktree | **Not present** |
| `staging` working tree | Dirty (web + Supabase security) — **do not** prototype here |
| Existing | `/Users/TradeTraxs/Developer/trade-journal-phase3` on `phase3/visual-refinement` |

**Proposed:**

```bash
git worktree add ../trade-journal-ios-nav staging   # or specific clean SHA
cd ../trade-journal-ios-nav
git checkout -b feature/ios-navigation-chrome-prototype
# touch only native-ios/ + docs/ios/modernization/
```

Do **not** modify `DefaultMessageRepository.swift` or security migrations on this branch.

---

## Decision requested

1. Approve **Approach C + A (26+)** vs insist on **full floating custom bar (B)** on iOS 18.  
2. Approve **root title removal** on Home/Feed/Messages (icons + context elsewhere).  
3. Approve prototype scope in §11 before implementation.  

---

## Related documents

- [IOS_CURRENT_SYSTEM_AUDIT.md](./IOS_CURRENT_SYSTEM_AUDIT.md)
- [IOS_LIVESTREAM_EXPERIENCE_AUDIT.md](./IOS_LIVESTREAM_EXPERIENCE_AUDIT.md)
- [IOS_MODERNIZATION_ROADMAP.md](./IOS_MODERNIZATION_ROADMAP.md)