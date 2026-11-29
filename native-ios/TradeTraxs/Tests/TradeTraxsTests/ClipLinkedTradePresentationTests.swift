import XCTest
@testable import TradeTraxs

final class ClipLinkedTradePresentationTests: XCTestCase {
    func testFieldsIncludeRealizedRrAndPointsLabels() {
        var trade = ProfileTradeFixtures.samples(owner: ProfileID("clip.linked"))[0]
        trade.riskReward = 2.5
        trade.realizedRr = Decimal(string: "-0.3")
        trade.points = Decimal(string: "-5")
        trade.exitAt = trade.entryAt.addingTimeInterval(42 * 60)

        let fields = ClipLinkedTradePresentation.fields(for: trade)

        XCTAssertTrue(fields.inlineMetricTitles.contains("RR -0.3"))
        XCTAssertTrue(fields.inlineMetricTitles.contains("Pts -5"))
        XCTAssertTrue(fields.dateAndExecutionLine.contains("·"))
    }

    func testOmitsUnavailableInlineMetricsWithoutTargetingRrFallback() {
        var trade = ProfileTradeFixtures.samples(owner: ProfileID("clip.linked"))[0]
        trade.riskReward = 2.5
        trade.realizedRr = nil
        trade.points = nil

        let fields = ClipLinkedTradePresentation.fields(for: trade)

        XCTAssertFalse(fields.inlineMetricTitles.contains(where: { $0.hasPrefix("RR ") }))
        XCTAssertFalse(fields.inlineMetricTitles.contains(where: { $0.hasPrefix("Pts ") }))
        XCTAssertEqual(fields.inlineMetricTitles.first, TradeDisplay.sideTitle(trade.side))
    }
}