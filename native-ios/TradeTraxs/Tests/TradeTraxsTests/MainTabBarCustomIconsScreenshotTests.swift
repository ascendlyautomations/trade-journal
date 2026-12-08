import SwiftUI
import UIKit
import XCTest
@testable import TradeTraxs

/// Renders custom Home / Feed tab icons into `Docs/Screenshots/MainTabBar/`.
@MainActor
final class MainTabBarCustomIconsScreenshotTests: XCTestCase {
    func testCaptureMainTabBarCustomIconScreenshots() throws {
        let size = CGSize(width: 390, height: 220)

        try capture(
            name: "light-home-selected",
            size: size,
            environment: Self.lightEnvironment,
            selected: .home
        )
        try capture(
            name: "light-feed-selected",
            size: size,
            environment: Self.lightEnvironment,
            selected: .feed
        )
        try capture(
            name: "light-messages-selected-inactive-custom",
            size: size,
            environment: Self.lightEnvironment,
            selected: .messages
        )

        try capture(
            name: "dark-home-selected",
            size: size,
            environment: Self.darkEnvironment,
            selected: .home
        )
        try capture(
            name: "dark-feed-selected",
            size: size,
            environment: Self.darkEnvironment,
            selected: .feed
        )
        try capture(
            name: "dark-messages-selected-inactive-custom",
            size: size,
            environment: Self.darkEnvironment,
            selected: .messages
        )

        try capture(
            name: "tradetraxs-og-home-selected",
            size: size,
            environment: Self.tradeTraxsOGEnvironment,
            selected: .home
        )
        try capture(
            name: "tradetraxs-og-feed-selected",
            size: size,
            environment: Self.tradeTraxsOGEnvironment,
            selected: .feed
        )
        try capture(
            name: "tradetraxs-og-messages-selected-inactive-custom",
            size: size,
            environment: Self.tradeTraxsOGEnvironment,
            selected: .messages
        )
    }

    private func capture(
        name: String,
        size: CGSize,
        environment: ThemeEnvironment,
        selected: TabIdentifier
    ) throws {
        let root = MainTabBarCustomIconsVerificationView(
            selectedTab: selected
        )
        .applyThemeEnvironment(environment)
        .frame(width: size.width, height: size.height)

        let host = UIHostingController(rootView: root)
        host.view.bounds = CGRect(origin: .zero, size: size)
        host.view.backgroundColor = UIColor(environment.colors.tabBarBackground)

        let window = UIWindow(frame: CGRect(origin: .zero, size: size))
        window.rootViewController = host
        window.makeKeyAndVisible()
        host.view.setNeedsLayout()
        host.view.layoutIfNeeded()
        RunLoop.current.run(until: Date().addingTimeInterval(0.05))

        let format = UIGraphicsImageRendererFormat()
        format.scale = 2
        format.opaque = true
        let renderer = UIGraphicsImageRenderer(size: size, format: format)
        let image = renderer.image { _ in
            host.view.drawHierarchy(in: host.view.bounds, afterScreenUpdates: true)
        }
        guard let data = image.pngData() else {
            XCTFail("Failed to encode \(name)")
            return
        }

        let dir = screenshotDirectory()
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let url = dir.appendingPathComponent("\(name).png")
        try data.write(to: url, options: .atomic)
        XCTAssertGreaterThan(data.count, 8_000, "Screenshot \(name) looks empty")
        window.isHidden = true
    }

    private func screenshotDirectory() -> URL {
        let file = URL(fileURLWithPath: #filePath)
        let projectRoot = file
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
        return projectRoot
            .appendingPathComponent("Docs/Screenshots/MainTabBar", isDirectory: true)
    }

    private static let lightEnvironment = ThemeEnvironment(
        identifier: .light,
        colors: ThemePalettes.lightFixed,
        preferredColorScheme: .light,
        experienceTheme: ExperienceTheme(colors: ThemePalettes.lightFixed, prefersHighContrastMetrics: false),
        metadata: .light
    )

    private static let darkEnvironment = ThemeEnvironment(
        identifier: .dark,
        colors: ThemePalettes.darkFixed,
        preferredColorScheme: .dark,
        experienceTheme: ExperienceTheme(colors: ThemePalettes.darkFixed, prefersHighContrastMetrics: false),
        metadata: .dark
    )

    /// Web `data-tt-appearance="og"` accent/surface tokens for verification capture.
    private static let tradeTraxsOGEnvironment = ThemeEnvironment(
        identifier: ThemeIdentifier(rawValue: "tradetraxs-og-screenshot"),
        colors: tradeTraxsOGPalette,
        preferredColorScheme: .dark,
        experienceTheme: ExperienceTheme(colors: tradeTraxsOGPalette, prefersHighContrastMetrics: false),
        metadata: ThemeMetadata(
            identifier: ThemeIdentifier(rawValue: "tradetraxs-og-screenshot"),
            displayName: "TradeTraxs OG",
            detail: "OG screenshot fixture",
            isPremiumSignature: true,
            supportsSystemAppearanceFollow: false
        )
    )

    private static let tradeTraxsOGPalette = SemanticColorPalette(
        accent: Color(hex: 0x3B82F6),
        accentMuted: Color(hex: 0x3B82F6, alpha: 0.18),
        onAccent: Color(hex: 0xFFFFFF),
        backgroundPrimary: Color(hex: 0x0B1628),
        backgroundSecondary: Color(hex: 0x0B1628),
        backgroundGrouped: Color(hex: 0x0B1628),
        backgroundElevated: Color(hex: 0x0F2744),
        surfacePrimary: Color(hex: 0x0F2744),
        surfaceSecondary: Color(hex: 0x0D2138),
        surfaceGrouped: Color(hex: 0x0D2138),
        surfaceOverlay: Color(hex: 0x000000, alpha: 0.58),
        textPrimary: Color(hex: 0xEDF2F7),
        textSecondary: Color(hex: 0xBCCDE0),
        textTertiary: Color(hex: 0xA0B5CC),
        textQuaternary: Color(hex: 0x8CA3BC),
        textInverse: Color(hex: 0x0B1628),
        separator: Color(hex: 0xFFFFFF, alpha: 0.10),
        border: Color(hex: 0xFFFFFF, alpha: 0.10),
        borderStrong: Color(hex: 0xFFFFFF, alpha: 0.16),
        fillPrimary: Color(hex: 0x15325A),
        fillSecondary: Color(hex: 0x1A3D6B),
        fillTertiary: Color(hex: 0x0D2138),
        incomingMessageBubble: Color(hex: 0x0D2138),
        success: Color(hex: 0x4ADE80),
        warning: Color(hex: 0xFBBF24),
        error: Color(hex: 0xF87171),
        info: Color(hex: 0x93C5FD),
        profit: Color(hex: 0x4ADE80),
        loss: Color(hex: 0xF87171),
        neutralMetric: Color(hex: 0x8CA3BC),
        accessibilityAccent: Color(hex: 0x60A5FA),
        accessibilityProfit: Color(hex: 0x4ADE80),
        accessibilityLoss: Color(hex: 0xF87171)
    )
}

/// Simulated tab strip: custom Home/Feed plus unchanged system icons for weight comparison.
private struct MainTabBarCustomIconsVerificationView: View {
    let selectedTab: TabIdentifier

    @Environment(\.themeColors) private var colors

  var body: some View {
        VStack(spacing: 0) {
            Spacer(minLength: 0)
            HStack(spacing: 0) {
                verificationItem(.home) {
                    tabBarAssetIcon(TabIdentifier.home.tabBarImageAssetName!, selected: selectedTab == .home)
                }
                verificationItem(.feed) {
                    tabBarAssetIcon(TabIdentifier.feed.tabBarImageAssetName!, selected: selectedTab == .feed)
                }
                verificationItem(.create) {
                    systemTabIcon(TabIdentifier.create.systemImage, selected: selectedTab == .create)
                }
                verificationItem(.messages) {
                    systemTabIcon(TabIdentifier.messages.systemImage, selected: selectedTab == .messages)
                }
                verificationItem(.profile) {
                    systemTabIcon(TabIdentifier.profile.systemImage, selected: selectedTab == .profile)
                }
            }
            .padding(.horizontal, 8)
            .padding(.top, 10)
            .padding(.bottom, 8)
            .background(colors.tabBarBackground)
        }
        .background(colors.tabBarBackground)
    }

    private func verificationItem<Icon: View>(
        _ tab: TabIdentifier,
        @ViewBuilder icon: () -> Icon
    ) -> some View {
        let isSelected = selectedTab == tab
        return VStack(spacing: 4) {
            icon()
            Text(tab.displayName)
                .font(.caption2)
                .foregroundStyle(isSelected ? colors.accent : colors.textQuaternary)
        }
        .frame(maxWidth: .infinity)
    }

    private func systemTabIcon(_ systemName: String, selected: Bool) -> some View {
        Image(systemName: systemName)
            .font(.system(size: 22))
            .foregroundStyle(selected ? colors.accent : colors.textQuaternary)
    }

    private func tabBarAssetIcon(_ assetName: String, selected: Bool) -> some View {
        Image(assetName)
            .renderingMode(.template)
            .resizable()
            .scaledToFit()
            .frame(width: MainTabBarCustomIconMetrics.layoutSize, height: MainTabBarCustomIconMetrics.layoutSize)
            .foregroundStyle(selected ? colors.accent : colors.textQuaternary)
    }
}