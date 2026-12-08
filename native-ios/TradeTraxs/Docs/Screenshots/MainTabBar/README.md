# Main tab bar custom icons

Captured from `MainTabBarCustomIconsScreenshotTests` (fixture tab strip with Home / Feed custom vectors plus system Create / Messages / Profile for weight comparison).

| File | State |
|------|--------|
| `light-home-selected.png` | Light · Home selected |
| `light-feed-selected.png` | Light · Feed selected |
| `light-messages-selected-inactive-custom.png` | Light · Messages selected (Home + Feed inactive) |
| `dark-*` | Same three states, dark palette |
| `tradetraxs-og-*` | Same three states, OG token fixture |
| `runtime-light-*` / `runtime-dark-*` | Live `TabView` in Simulator (`simctl io screenshot`) with `-uitesting-navigation-shell` |

Vector PDF sources: `Scripts/generate-tab-bar-icon-pdfs.swift` → `TabBarIconHome.pdf`, `TabBarIconFeed.pdf` (32×32 media box, 24×24 filled artwork centered for SF Symbol–like weight).

Regenerate fixture strip:

```bash
xcodebuild test -scheme TradeTraxs -destination 'platform=iOS Simulator,name=iPhone 17' \
  -only-testing:TradeTraxsTests/MainTabBarCustomIconsScreenshotTests
```