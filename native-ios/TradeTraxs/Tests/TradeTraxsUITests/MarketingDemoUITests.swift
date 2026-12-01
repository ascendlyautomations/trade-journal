import XCTest

/// Shell for marketing walkthrough recordings in Xcode.
/// Does not reset auth or apply `-uitesting-*` navigation fixtures so an existing simulator sign-in can be reused.
/// Record steps into `testMarketingDemoWalk` with the UI test recorder (see TradeTraxsMarketing scheme).
final class MarketingDemoUITests: XCTestCase {
    private var app: XCUIApplication!

    override func setUpWithError() throws {
        continueAfterFailure = false
        app = XCUIApplication()
        addUIInterruptionMonitor(withDescription: "System alerts") { alert in
            let labels = ["Don't Allow", "Don't Allow", "Not Now", "Cancel", "OK"]
            for label in labels where alert.buttons[label].exists {
                alert.buttons[label].tap()
                return true
            }
            return false
        }
        app.launch()
    }

    @MainActor
    func testMarketingDemoWalk() throws {
        // Record UI interactions here with Xcode's UI test recorder.
    }
}