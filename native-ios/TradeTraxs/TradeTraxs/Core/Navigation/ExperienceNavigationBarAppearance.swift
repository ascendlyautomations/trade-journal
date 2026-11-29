import SwiftUI
import UIKit

/// Process-wide navigation bar chrome. Chevron-only backs are applied per pushed route via
/// ``ExperienceChevronOnlyBackNavigationChrome``, not global bar appearance (avoids hiding
/// Settings / Feed back labels on stacks that use the system back button).
enum ExperienceNavigationBarAppearance {
    /// Mirrored by ``MainTabShellView``, drives ``syncShellBarChrome()`` on tab/theme changes.
    nonisolated(unsafe) static var usesFeedOpaqueChrome = false

    /// Set only by ``DashboardHomeView`` while the Dashboard root is visible (Home tab, empty path).
    nonisolated(unsafe) static var dashboardScrollHeaderOpaqueNavBarActive = false

    /// Launch hook retained for tests; chevron-only backs are route-scoped in SwiftUI.
    static func configureArrowOnlyBackButtons() {}

    /// Non-Feed shell chrome, semantic ``navigationBackground`` / ``tabBarBackground`` (pre-opacity SwiftUI parity).
    ///
    /// Do not use `configureWithDefaultBackground()`; system bar material reads warm brown/tan in dark mode.
    static func configureDefaultBarChrome(colors: SemanticColorPalette = ThemePaletteAnchor.current) {
        let background = UIColor(colors.navigationBackground)

        let navigation = UINavigationBarAppearance()
        navigation.configureWithOpaqueBackground()
        navigation.backgroundColor = background

        let navigationBar = UINavigationBar.appearance()
        navigationBar.isTranslucent = true
        navigationBar.standardAppearance = navigation
        navigationBar.scrollEdgeAppearance = navigation
        navigationBar.compactAppearance = navigation
        if #available(iOS 15.0, *) {
            navigationBar.compactScrollEdgeAppearance = navigation
        }

        let tab = UITabBarAppearance()
        tab.configureWithOpaqueBackground()
        tab.backgroundColor = background

        let tabBar = UITabBar.appearance()
        tabBar.isTranslucent = true
        tabBar.standardAppearance = tab
        if #available(iOS 15.0, *) {
            tabBar.scrollEdgeAppearance = tab
        }
    }

    static func syncShellBarChrome(colors: SemanticColorPalette = ThemePaletteAnchor.current) {
        if usesFeedOpaqueChrome || dashboardScrollHeaderOpaqueNavBarActive {
            configureOpaqueBarChrome(colors: colors)
        } else {
            configureDefaultBarChrome(colors: colors)
        }
        ExperienceGroupedListAppearance.sync(colors: colors)
    }

    /// Opaque nav bar (`isTranslucent = false`), Feed tab and Dashboard root.
    /// Uses the same ``SemanticColorPalette/navigationBackground`` as default Home chrome.
    static func configureOpaqueBarChrome(colors: SemanticColorPalette = ThemePaletteAnchor.current) {
        let background = UIColor(colors.navigationBackground)

        let navigation = UINavigationBarAppearance()
        navigation.configureWithOpaqueBackground()
        navigation.backgroundColor = background

        let navigationBar = UINavigationBar.appearance()
        navigationBar.isTranslucent = false
        navigationBar.standardAppearance = navigation
        navigationBar.scrollEdgeAppearance = navigation
        navigationBar.compactAppearance = navigation
        if #available(iOS 15.0, *) {
            navigationBar.compactScrollEdgeAppearance = navigation
        }

        // Tab bar: opaque fill via appearance only, do NOT set `isTranslucent = false`.
        // SwiftUI `TabView` keeps compact item layout when the bar stays translucent;
        // `isTranslucent = false` reserves the home-indicator inset as empty bar height
        // above the icons (regression). SwiftUI `toolbarBackground` on MainTabShellView
        // also paints the tab surface.
        let tab = UITabBarAppearance()
        tab.configureWithOpaqueBackground()
        tab.backgroundColor = background

        let tabBar = UITabBar.appearance()
        tabBar.standardAppearance = tab
        if #available(iOS 15.0, *) {
            tabBar.scrollEdgeAppearance = tab
        }
    }
}

/// Process-wide UITableView / UICollectionView defaults for SwiftUI `List`.
///
/// System grouped list fills read warm brown in dark mode until TradeTraxs theme modifiers paint;
/// syncing appearance at launch and on theme changes avoids a first-frame flash.
enum ExperienceGroupedListAppearance {
    static func sync(colors: SemanticColorPalette = ThemePaletteAnchor.current) {
        let page = UIColor(colors.backgroundPrimary)
        let separator = UIColor(colors.separator)

        UITableView.appearance().backgroundColor = page
        UICollectionView.appearance().backgroundColor = page
        UITableView.appearance().separatorColor = separator
        // Deliver the tap to the text field immediately. The default delay waits to see
        // if the touch is a scroll, which holds the keyboard open before typing starts.
        UIScrollView.appearance().delaysContentTouches = false
        UITableView.appearance().delaysContentTouches = false
        UICollectionView.appearance().delaysContentTouches = false
    }
}
