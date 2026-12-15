# TradeTraxs iOS — Design Component Inventory

**Phase 0 — read-only**  
**Canonical path:** `native-ios/TradeTraxs/TradeTraxs/DesignSystem/` (72 Swift files)  
**Naming:** Experience System (`Experience*` APIs, `@Environment(\.themeColors)`)

---

## Executive summary

TradeTraxs already has a **production-grade design system** with theme switching, semantic colors, typography roles, spacing/radius/elevation tokens, buttons, inputs, feedback states, and app/sheet chrome. **~468 feature files** consume `themeColors`; **~216** call `ExperienceHaptics.play`.

The main modernization leverage is **consolidation**, not greenfield components:

1. **Cards** — `ExperienceCard` / `experienceSurface` are canonical but **rarely used**; features implement ~19+ private `*CardChrome` modifiers.
2. **Skeletons** — four feature-local skeleton views duplicate `ExperienceListSkeleton`.
3. **Colors** — dual access (`themeColors` vs `ExperienceColor` static defaults) creates subtle drift risk.
4. **Immersive media** — intentional hardcoded white/black on video/story/broadcast overlays (theme-aware scrim tokens optional later).

**Recommendation:** **Preserve** ThemeEngine and chrome; **modernize** token values and materials; **consolidate** cards/skeletons/empty states; **avoid** new parallel button/card types per feature.

---

## Classification legend

| Tag | Meaning |
|-----|---------|
| **Preserve** | Keep API; optional visual refresh |
| **Modernize** | Update styling/motion to match premium target |
| **Consolidate** | Merge duplicates into DesignSystem |
| **Feature-local OK** | Domain-specific; keep but align tokens |

---

## Theme and color

| Component | Files | Major consumers | Action |
|-----------|-------|-----------------|--------|
| ThemeEngine (manager, registry, palettes) | `DesignSystem/ThemeEngine/*`, `Themes/BuiltInThemes.swift`, `TradeTraxsThemeTokens.swift`, `ThemePalettes.swift` | `CompositionRoot`, `SettingsAppearance*`, all themed views | **Modernize** brand palettes for futuristic premium look; preserve architecture |
| Semantic palette | `Colors/SemanticColors.swift`, `Color+Dynamic.swift` | App-wide via `themeColors` | **Modernize** accent, elevation, separator contrast |
| Experience theme bundle | `Theme/ExperienceTheme.swift` | P&amp;L metric coloring | **Preserve** |
| Theme transitions | `ThemeAnimation.swift`, `ThemeTransition.swift` | Settings, root | **Modernize** motion curves sparingly |

**Light/dark:** Fully supported via dynamic colors and `ThemeManager`.

**Inconsistency:** `ExperienceColor.textPrimary` defaults vs `@Environment(\.themeColors)` — audit during token refresh.

---

## Typography

| Component | File | Consumers (examples) | Action |
|-----------|------|----------------------|--------|
| Roles + `experienceStyle` | `Typography/TypographyTokens.swift` | Dashboard, settings, monetization sheets, CSV import | **Modernize** scale/weight for hierarchy; **Preserve** API |
| Legacy aliases | — | — | **Preserve** |

---

## Spacing, radius, border, elevation, opacity

| Token | File | Action |
|-------|------|--------|
| `ExperienceSpacing`, `minTouchTarget` | `Tokens/SpacingTokens.swift` | **Preserve**; tune dashboard compact scale if needed |
| `Spacing` alias | `Spacing/Spacing+LegacyAliases.swift` | **Preserve** |
| `ExperienceRadius` | `Tokens/RadiusTokens.swift` | **Modernize** — larger default card radius for premium feel |
| Borders / opacity / elevation | `BorderTokens`, `OpacityTokens`, `ElevationTokens.swift` | **Modernize** subtle shadows |
| `experienceElevation` | Elevation tokens | **Consolidate** feature card shadows |

---

## Materials and surfaces

| Component | File | Consumers | Action |
|-----------|------|-----------|--------|
| `ExperienceMaterials`, `MaterialToken` | `Tokens/MaterialTokens.swift` | Surfaces layer | **Modernize** |
| `experienceSurface`, `SurfaceRole` | `Surfaces/SurfaceStyle.swift` | Cards, dashboard | **Consolidate** |
| Themed list/form chrome | `Surfaces/ExperienceThemedMaterials.swift` | Settings, forms | **Preserve** |
| App/screen chrome | `Surfaces/ExperienceChrome.swift` | `MainTabShellView`, most roots | **Modernize** — scroll edge (`scrollEdgeEffectStyle`) already used |
| Sheet chrome | `Surfaces/ExperienceSheetChrome.swift` | Modals | **Modernize** |
| Dashboard surfaces | `ExperienceDashboardSurface.swift`, `ExperienceDashboardGroupedRows.swift` | `DashboardHomeView` | **Modernize** — primary home visual |
| Trading rules surfaces | `ExperienceTradingRulesSurface.swift` | Analytics/rules | **Preserve** |

**Navigation chrome (Core, not DesignSystem):**

| File | Role | Action |
|------|------|--------|
| `Core/Navigation/ExperienceNavigationBarAppearance.swift` | UIKit bar colors | **Modernize** in sync with SwiftUI chrome |
| `Core/Navigation/ExperienceNavigationTitle.swift` | Back button, titles | **Modernize** |

---

## Buttons and controls

| Component | File | Call sites (~53 for `ExperienceButton`) | Action |
|-----------|------|----------------------------------------|--------|
| `ExperienceButton`, `ExperienceIconButton` | `Components/Buttons/ExperienceButton.swift` | Login, payouts, live voice sheet, tour | **Modernize** — fill, pressed state, material secondary |
| `PrimaryButton` alias | `Buttons/Buttons+LegacyAliases.swift` | Legacy name | **Preserve** |
| `ExperienceChip`, `ExperienceTag` | `Components/Controls/ExperienceChip.swift` | Profile filters, trade detail, onboarding | **Preserve** |
| Raw `Button` in monetization | `Features/Settings/Monetization/*` | Paywall stacks | **Consolidate** where possible |

---

## Inputs and keyboard

| Component | File | Consumers | Action |
|-----------|------|-----------|--------|
| `ExperienceSearchField` | `Components/Inputs/ExperienceSearchField.swift` | Explore, new chat | **Modernize** |
| `NumericInputField` | `Components/Inputs/NumericInputField.swift` | Add trade, CSV | **Preserve** |
| Form keyboard suite | `ExperienceFormKeyboard.swift`, `ExperienceKeyboardDoneToolbar.swift`, dismiss/suppressor/zero/accessory files | Forms, story reply | **Preserve** |
| `KeyboardSafeBottomInset` | `Components/Inputs/KeyboardSafeBottomInset.swift` | Composers | **Preserve** |
| Feature text fields | `ProfileBioTextField.swift`, `StoryReplyMultilineTextField.swift` | Profile, stories | **Feature-local OK** — align border/radius to tokens |

---

## Display, cards, lists

| Component | File | Adoption | Action |
|-----------|------|----------|--------|
| `ExperienceCard`, `ExperienceListRow`, `ExperienceAvatar`, `ExperienceSectionContainer` | `Components/Display/ExperienceDisplay.swift` | **~2** `ExperienceCard` usages | **Consolidate** — migrate `*CardChrome` modifiers here |
| Expandable text | `ExperienceExpandableText.swift`, measurement helper | Feed captions | **Preserve** |
| Profile follow trailing | `ExperienceProfileListFollowTrailing.swift` | Follow lists | **Preserve** |
| **Trade card system** | `Features/Shared/PublicTradeCardComponents.swift` | Feed, clips, profile trades | **Modernize** visuals; consider moving to `DesignSystem` or `Features/Shared/Design` |
| **Domain cards** | `TradeJournalCard`, `ProfileTradeCard`, `ExploreTraderCard`, `AICoachMessageCard`, `TradeAIMessageCard`, etc. | Per-feature | **Modernize** + **Consolidate** duplicate AI message cards |

---

## Feedback, loading, empty/error

| Component | File | Consumers | Action |
|-----------|------|-----------|--------|
| `ExperienceSkeleton`, empty/error, toast | `Components/Feedback/ExperienceFeedbackViews.swift` | Shell, explore, trades | **Modernize** shimmer; fix empty state typography |
| List skeleton presets | `ExperienceListSkeleton.swift` | Backtest, activity, trades, explore, leaderboard | **Consolidate** feature skeletons into styles |
| `ExperienceActivityIndicator` | `Loading/ExperienceActivityIndicator.swift` | Feedback views | **Preserve** (UIKit-backed) |
| Save success toast | `SaveSuccessToastOverlay.swift`, `SaveSuccessConfirmationCenter.swift` | Settings/profile | **Modernize** |

**Feature-local skeletons to merge:**

- `Features/Feed/Components/FeedSkeleton.swift`
- `Features/Messages/Components/MessagesInboxSkeleton.swift`
- `Features/Profile/Components/ProfileHeaderSkeleton.swift`
- `Features/TradeRooms/Home/TradeRoomsSkeleton.swift`

---

## Badges and status

| Component | File | Action |
|-----------|------|--------|
| Verified badge | `Components/Badges/TradeTraxsVerifiedBadge.swift` | **Modernize** |
| Identity badge | `ProfileTradeTraxsIdentityBadge.swift` | **Preserve** |
| Meta chips on trades | `PublicTradeMetaChipRow` (feature) | **Consolidate** with `ExperienceTag` where possible |

---

## Icons

| Component | File | Action |
|-----------|------|--------|
| `AppIcon`, `ExperienceIcon` | `Icons/AppIcon.swift` | **Preserve** catalog |
| Profile bank icon | `Icons/ProfileBankIcon.swift` | **Preserve** |
| Tab bar custom icons | `Core/Navigation/Shell/MainTabBarCustomIcons.swift` | **Modernize** — already vector; tune for glass tab bar |

---

## Haptics, motion, gestures

| Component | File | Usage | Action |
|-----------|------|-------|--------|
| `ExperienceHaptics` | `Haptics/HapticFeedback.swift` | 216+ files | **Preserve** — single UIKit gateway |
| `ExperienceMotion`, springs | `Motion/MotionTokens.swift` | Navigation, selection | **Modernize** tab/sheet transitions |
| Swipe to dismiss | `Gestures/SwipeToDismissModifier.swift` | Sheets | **Preserve** |
| Scroll-to-top guard | `Scrolling/ExperienceSystemScrollToTopGuard.swift` | Lists | **Preserve** |

---

## Feature chrome modifiers (duplicate surface pattern)

Examples — each should migrate to `experienceSurface` or shared card style:

| File | Domain |
|------|--------|
| `Features/Settings/SettingsChrome.swift` | Settings |
| `Features/Create/Shared/CreateComposerChrome.swift` | Compose |
| `Features/Settings/BrokerIntegrations/BrokerIntegrationUIChrome.swift` | Broker |
| `Features/Profile/.../ProfileSectionContainerChrome.swift` | Profile |
| `Features/TradeRooms/Live/*Chrome*` | Live broadcast |
| `Features/Demo/DemoExperienceChrome.swift` | Demo |
| Psychology/scorecard `*CardChrome` | Analytics |

---

## Hardcoded styling hotspots

| Pattern | Where | Action |
|---------|-------|--------|
| `Color.white` / black on video | Story viewer, clips, broadcast watch, mini-player | **Feature-local OK** — optional semantic `overlayPrimary` token |
| `Color.red` destructive | e.g. `MessageReactionFloatingPicker.swift` | **Consolidate** to `themeColors.destructive` |
| System fonts in empty state | `ExperienceCompactEmptyState` | **Modernize** to `experienceStyle` |

---

## Widget extension palette

`TradeTraxsLiveVoiceWidget/TradeTraxsLiveVoiceLiveActivityWidget.swift` — private `LiveVoiceActivityColors`. **Consolidate** with shared token export (App Group) when refreshing brand colors.

---

## Recommended reusable components (post-audit)

| Priority | Component | Rationale |
|----------|-----------|-----------|
| P0 | `ExperienceChrome` + dashboard surfaces | Home first impression |
| P0 | `ExperienceButton` secondary/tertiary variants | Replace raw buttons in monetization/settings |
| P1 | Unified **`ExperienceElevatedCard`** (wrap `experienceSurface`) | Replace `*CardChrome` proliferation |
| P1 | Extended `ExperienceListSkeleton.Style` | Single skeleton API |
| P2 | `ExperienceMediaOverlayScrim` | Stories, broadcast, clips |
| P2 | Tab bar material wrapper | Shell floating nav |

---

## Consumers map (by app area)

| Area | Primary design dependencies |
|------|----------------------------|
| Home dashboard | `ExperienceDashboardSurface`, `ExperienceChrome`, hero components in `Features/Home/Dashboard/` |
| Feed | Feed-opaque nav (`ExperienceNavigationBarAppearance`), `PublicTradeCardComponents`, story rows |
| Messages | Inbox rows, composer — partial DesignSystem |
| Profile | `ProfileHeaderView`, section chrome, stats cards |
| Trade rooms / live | Live-specific chrome + `ExperienceButton` in voice sheet |
| Settings | `ExperienceThemedMaterials`, settings chrome |
| Monetization | Custom presentation (`TraxsPro*`, `ProUpgradeGateSheet`) — **highest inconsistency** |

---

## Unnecessary changes to avoid

- Replacing ThemeEngine with static dark-only theme
- Per-screen hex colors
- New haptic wrappers
- Duplicating `ExperienceButton` as `TraxButton` in features
- Removing UIKit activity indicator without measuring `ProgressView` parity