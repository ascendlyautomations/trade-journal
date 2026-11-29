import XCTest
@testable import TradeTraxs

@MainActor
final class DashboardDestinationAccountFilterSeedTests: XCTestCase {
    override func tearDown() {
        _ = DashboardDestinationAccountFilterSeed.consume()
        super.tearDown()
    }

    func testStageAndConsumeHandoffOnce() {
        let accountID = TradingAccountID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")
        DashboardDestinationAccountFilterSeed.stage(.account(accountID))
        XCTAssertTrue(DashboardDestinationAccountFilterSeed.hasPending)
        XCTAssertEqual(DashboardDestinationAccountFilterSeed.consume(), .account(accountID))
        XCTAssertFalse(DashboardDestinationAccountFilterSeed.hasPending)
        XCTAssertNil(DashboardDestinationAccountFilterSeed.consume())
    }

    func testCopyTradingGroupRoundTripsThroughImport() {
        let groupID = "group-dashboard-handoff"
        DashboardDestinationAccountFilterSeed.stage(.copyTradingGroup(groupID))
        let controller = TradingRulesAnalyticsScopeController()
        XCTAssertTrue(controller.applyInheritedDashboardAccountFilterIfNeeded())
        if case .copyTradingGroup(let id) = controller.accountFilter {
            XCTAssertEqual(id, groupID)
        } else {
            XCTFail("Expected copy trading group filter")
        }
    }
}