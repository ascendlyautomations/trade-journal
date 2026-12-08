import XCTest

/// Captures the live ``TabView`` tab bar (not fixture views) after the authenticated shell loads.
final class MainTabBarIconsRuntimeUITests: XCTestCase {
    private var app: XCUIApplication!

    private let screenshotDirectory: URL = {
        let here = URL(fileURLWithPath: #filePath)
        return here
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appendingPathComponent("Docs/Screenshots/MainTabBar", isDirectory: true)
    }()

    override func setUpWithError() throws {
        continueAfterFailure = false
        app = XCUIApplication()
        app.launchArguments += ["-uitesting-navigation-shell"]
        app.launch()
        awaitAuthenticatedShell(timeout: 60)
    }

    @MainActor
    func testCaptureLiveTabBarWithCustomIcons() throws {
        try FileManager.default.createDirectory(at: screenshotDirectory, withIntermediateDirectories: true)

        let appearance = ProcessInfo.processInfo.environment["UITEST_APPEARANCE"] ?? "light"
        let prefix = appearance == "dark" ? "runtime-dark" : "runtime-light"

        selectTab("Home")
        XCTAssertTrue(tabBarButton("Home").isSelected)
        saveScreenshot(named: "\(prefix)-home-selected")

        selectTab("Feed")
        XCTAssertTrue(tabBarButton("Feed").isSelected)
        saveScreenshot(named: "\(prefix)-feed-selected")

        selectTab("Messages")
        XCTAssertTrue(tabBarButton("Messages").isSelected)
        XCTAssertFalse(tabBarButton("Home").isSelected)
        XCTAssertFalse(tabBarButton("Feed").isSelected)
        saveScreenshot(named: "\(prefix)-messages-selected-inactive-custom")

        XCTAssertTrue(tabBarButton("Create").exists)
        XCTAssertTrue(tabBarButton("Profile").exists)
    }

    private func awaitAuthenticatedShell(timeout: TimeInterval) {
        let homeTab = app.tabBars.buttons["Home"]
        if homeTab.waitForExistence(timeout: timeout) {
            return
        }
        XCTFail("Main tab bar did not appear within \(timeout)s")
    }

    private func selectTab(_ name: String) {
        let tab = tabBarButton(name)
        XCTAssertTrue(tab.waitForExistence(timeout: 8))
        tab.tap()
    }

    private func tabBarButton(_ name: String) -> XCUIElement {
        app.tabBars.buttons[name]
    }

    private func saveScreenshot(named: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.lifetime = .keepAlways
        add(attachment)
        let url = screenshotDirectory.appendingPathComponent("\(named).png")
        let image = app.screenshot().image
        guard let data = image.pngData() else {
            XCTFail("Could not encode screenshot \(named)")
            return
        }
        try? data.write(to: url, options: .atomic)
    }
}