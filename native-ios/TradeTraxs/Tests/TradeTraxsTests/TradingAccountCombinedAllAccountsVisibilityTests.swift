import XCTest
@testable import TradeTraxs

final class TradingAccountCombinedAllAccountsVisibilityTests: XCTestCase {
    func testOrphanTradeAccountCountsTowardCombinedAll() {
        XCTAssertTrue(
            TradingAccountCombinedAllAccountsVisibility.contributes(
                tradeAccountID: nil,
                visibilityByAccountID: [:]
            )
        )
    }

    func testUnknownAccountIdDefaultsIncluded() {
        let account = TradingAccountID("00000000-0000-4000-8000-000000000101")
        XCTAssertTrue(
            TradingAccountCombinedAllAccountsVisibility.contributes(
                tradeAccountID: account,
                visibilityByAccountID: [:]
            )
        )
    }

    func testHiddenAccountExcludedFromCombinedAll() {
        let hidden = TradingAccountID("00000000-0000-4000-8000-000000000102")
        let map = [hidden: false]
        XCTAssertFalse(
            TradingAccountCombinedAllAccountsVisibility.contributes(
                tradeAccountID: hidden,
                visibilityByAccountID: map
            )
        )
    }

    func testMatchesTradeAllExcludesHiddenUnlessMembershipOnly() {
        let profile = ProfileID("00000000-0000-4000-8000-000000000200")
        var hidden = PropFirmFixtures.accounts(owner: profile).first!
        hidden.showInAccountDropdowns = false
        let visible = PropFirmFixtures.accounts(owner: profile).dropFirst().first!
        let trade = makeTrade(
            id: "vis-1",
            profileID: profile,
            accountID: hidden.id,
            side: .long,
            pnl: 10
        )
        let map = TradingAccountCombinedAllAccountsVisibility.map(from: [hidden, visible])
        XCTAssertFalse(
            DashboardAccountFilterCopyTradingSupport.matchesTrade(
                trade,
                filter: .all,
                copyGroups: [],
                accountShowInDropdowns: map
            )
        )
        XCTAssertTrue(
            DashboardAccountFilterCopyTradingSupport.matchesTrade(
                trade,
                filter: .all,
                copyGroups: [],
                allAccountsPolicy: .membershipOnly,
                accountShowInDropdowns: map
            )
        )
    }

    func testDashboardPayoutScopeExcludesHiddenAccount() {
        let profile = ProfileID("00000000-0000-4000-8000-000000000203")
        var hidden = PropFirmFixtures.accounts(owner: profile).first!
        hidden.showInAccountDropdowns = false
        let visible = PropFirmFixtures.accounts(owner: profile).dropFirst().first!
        let scope = DashboardClientScopeFilter(
            accountFilter: .all,
            dateRange: .all,
            customInterval: nil,
            accountMode: .all,
            showPublicOnly: false,
            accountShowInDropdowns: TradingAccountCombinedAllAccountsVisibility.map(from: [hidden, visible])
        )
        let hiddenItem = PayoutHistoryItem(
            id: "ledger:hidden",
            amount: 500,
            date: Date(),
            accountID: hidden.id,
            ledgerEntryID: AccountPayoutEntryID("e1"),
            source: .liveLedger,
            note: nil
        )
        let visibleItem = PayoutHistoryItem(
            id: "ledger:visible",
            amount: 200,
            date: Date(),
            accountID: visible.id,
            ledgerEntryID: AccountPayoutEntryID("e2"),
            source: .liveLedger,
            note: nil
        )
        XCTAssertTrue(
            PayoutHistorySupport.matchesDashboardScope(
                item: visibleItem,
                accountFilter: .all,
                scope: scope
            )
        )
        XCTAssertFalse(
            PayoutHistorySupport.matchesDashboardScope(
                item: hiddenItem,
                accountFilter: .all,
                scope: scope
            )
        )
    }

    func testExplicitAccountScopeStillIncludesHiddenAccount() {
        let profile = ProfileID("00000000-0000-4000-8000-000000000201")
        var hidden = PropFirmFixtures.accounts(owner: profile).first!
        hidden.showInAccountDropdowns = false
        let trade = makeTrade(
            id: "vis-2",
            profileID: profile,
            accountID: hidden.id,
            side: .long,
            pnl: 5
        )
        let map = TradingAccountCombinedAllAccountsVisibility.map(from: [hidden])
        XCTAssertTrue(
            DashboardAccountFilterCopyTradingSupport.matchesTrade(
                trade,
                filter: .account(hidden.id),
                copyGroups: [],
                accountShowInDropdowns: map
            )
        )
    }

    private func makeTrade(
        id: String,
        profileID: ProfileID,
        accountID: TradingAccountID?,
        side: TradeSide,
        pnl: Double
    ) -> Trade {
        let now = Date()
        return Trade(
            id: TradeID(id),
            ownerProfileID: profileID,
            accountID: accountID,
            symbol: Symbol(ticker: "ES"),
            side: side,
            mode: .live,
            quantity: 1,
            entryPrice: 1,
            exitPrice: 2,
            entryAt: now,
            exitAt: now.addingTimeInterval(60),
            realizedPnL: Money(amount: Decimal(pnl)),
            riskReward: nil,
            points: nil,
            sessionLabel: "NY",
            visibility: .private,
            publicCaption: nil,
            thumbnail: nil,
            notePreview: nil,
            createdAt: now,
            updatedAt: now
        )
    }
}