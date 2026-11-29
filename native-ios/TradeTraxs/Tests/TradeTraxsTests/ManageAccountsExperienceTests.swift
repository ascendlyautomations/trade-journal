import XCTest
@testable import TradeTraxs

@MainActor
final class ManageAccountsExperienceTests: XCTestCase {
    override func setUp() {
        super.setUp()
        SessionAccountsStore.shared.invalidate()
        AccountMutationStore.shared.invalidate()
    }

    override func tearDown() {
        SessionAccountsStore.shared.invalidate()
        AccountMutationStore.shared.invalidate()
        super.tearDown()
    }

    func testTradingAccountsRouteTitleIsManageAccounts() {
        XCTAssertEqual(SettingsRoute.tradingAccounts.title, "Manage Accounts")
    }

    func testFundedUpgradeDraftPreservesEvaluationAccountName() {
        let viewModel = ManageAccountsViewModel(
            trades: ManageAccountsStubTradeRepository(),
            session: ManageAccountsStubSession(userID: SettingsFixtures.viewerID.rawValue),
            detailCache: DetailPresentationCache()
        )
        let evaluation = TradingAccount(
            id: TradingAccountID("eval-upgrade-name"),
            ownerProfileID: SettingsFixtures.viewerID,
            name: "Apex 50K",
            category: .propFirm,
            mode: .evaluation,
            size: Money(amount: 50_000),
            isActive: true,
            canAddTrades: true,
            showInAccountDropdowns: true
        )
        let draft = viewModel.fundedUpgradeDraft(from: evaluation)
        XCTAssertEqual(draft.name, "Apex 50K")
        XCTAssertEqual(draft.mode, .funded)
        XCTAssertEqual(draft.category, .propFirm)
    }

    func testDashboardOpenManageAccountsPreservesAccountFilter() async {
        let store = NavigationStore()
        store.sessionPhase = .authenticated
        let coordinator = NavigationCoordinator(store: store)
        let viewModel = DashboardViewModel(
            home: ManageAccountsStubHomeRepository(),
            trades: ManageAccountsStubTradeRepository(),
            achievements: ManageAccountsStubAchievementRepository(),
            dailyCheckIns: EmptyTraderDailyCheckInRepository(),
            session: ManageAccountsStubSession(userID: "dev.manage.accounts"),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: coordinator
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        let accountID = viewModel.accounts.first!.id
        viewModel.setAccountFilter(.account(accountID))
        XCTAssertEqual(viewModel.accountFilter, .account(accountID))

        viewModel.openManageAccounts()

        XCTAssertEqual(store.selectedTab, .home)
        XCTAssertEqual(homeSettingsRoutes(in: store), [.tradingAccounts])
        XCTAssertTrue(store.paths.profile.isEmpty)
        XCTAssertEqual(viewModel.accountFilter, .account(accountID))
    }

    func testCalendarOpenManageAccountsPreservesAccountFilter() async {
        let store = NavigationStore()
        store.sessionPhase = .authenticated
        let coordinator = NavigationCoordinator(store: store)
        let viewModel = CalendarViewModel(
            trades: ManageAccountsStubTradeRepository(),
            session: ManageAccountsStubSession(userID: "dev.manage.accounts"),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: coordinator
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        let accountID = viewModel.accounts.first!.id
        viewModel.setAccountFilter(.account(accountID))
        viewModel.openManageAccounts()

        XCTAssertEqual(store.selectedTab, .home)
        XCTAssertEqual(homeSettingsRoutes(in: store), [.tradingAccounts])
        XCTAssertTrue(store.paths.profile.isEmpty)
        XCTAssertEqual(viewModel.accountFilter, .account(accountID))
    }

    func testManageAccountsCreateUpdateActivateBroadcastsMutation() async {
        let repository = ManageAccountsMutatingTradeRepository()
        let cache = DetailPresentationCache()
        let viewModel = ManageAccountsViewModel(
            trades: repository,
            session: ManageAccountsStubSession(userID: SettingsFixtures.viewerID.rawValue),
            detailCache: cache
        )
        viewModel.loadIfNeeded()
        await waitFor { !viewModel.accounts.isEmpty }

        let beforeRevision = AccountMutationStore.shared.revision
        let draft = TradingAccountDraft(
            name: "Apex 50K",
            sizeDigits: "50000",
            accountNumber: "APX-1",
            category: .propFirm,
            mode: .evaluation,
            note: "Eval",
            propFirmRules: PropFirmAccountRules(maxDrawdown: 2_000, profitTarget: 3_000)
        )
        let created = await viewModel.create(draft)
        XCTAssertTrue(created)
        XCTAssertEqual(AccountMutationStore.shared.revision, beforeRevision + 1)
        XCTAssertTrue(viewModel.accounts.contains { $0.name == "Apex 50K" })
        XCTAssertEqual(cache.accounts(for: SettingsFixtures.viewerID)?.count, viewModel.accounts.count)

        let id = viewModel.accounts.first { $0.name == "Apex 50K" }!.id
        var edit = draft
        edit.name = "Apex 50K Funded"
        edit.mode = .funded
        let updated = await viewModel.update(id: id, draft: edit)
        XCTAssertTrue(updated)
        XCTAssertEqual(AccountMutationStore.shared.revision, beforeRevision + 2)
        XCTAssertTrue(viewModel.accounts.contains { $0.name == "Apex 50K Funded" && $0.mode == .funded })

        await viewModel.setActive(id: id, isActive: false)
        XCTAssertEqual(AccountMutationStore.shared.revision, beforeRevision + 3)
        XCTAssertEqual(viewModel.accounts.first { $0.id == id }?.isActive, false)
    }

    func testSaveAccountDisplayPreferencesUpdatesSessionAndBroadcastsMutation() async {
        let repository = ManageAccountsMutatingTradeRepository()
        let cache = DetailPresentationCache()
        let viewModel = ManageAccountsViewModel(
            trades: repository,
            session: ManageAccountsStubSession(userID: SettingsFixtures.viewerID.rawValue),
            detailCache: cache
        )
        viewModel.loadIfNeeded()
        await waitFor { !viewModel.accounts.isEmpty }

        let accountID = viewModel.accounts[0].id
        let beforeRevision = AccountMutationStore.shared.revision

        XCTAssertTrue(viewModel.hasUnsavedAccountDisplayChanges == false)
        viewModel.setDraftShowInAccountDropdowns(id: accountID, show: false)
        XCTAssertTrue(viewModel.hasUnsavedAccountDisplayChanges)

        let saved = await viewModel.saveAccountDisplayPreferences()
        XCTAssertTrue(saved)
        XCTAssertEqual(AccountMutationStore.shared.revision, beforeRevision + 1)
        XCTAssertFalse(viewModel.hasUnsavedAccountDisplayChanges)
        XCTAssertFalse(viewModel.showInAccountDropdowns(for: accountID))
        XCTAssertFalse(viewModel.accounts.first { $0.id == accountID }!.showInAccountDropdowns)
        XCTAssertEqual(
            cache.accounts(for: SettingsFixtures.viewerID)?.first(where: { $0.id == accountID })?.showInAccountDropdowns,
            false
        )
        XCTAssertEqual(
            SessionAccountsStore.shared.cached(for: SettingsFixtures.viewerID)?
                .first(where: { $0.id == accountID })?.showInAccountDropdowns,
            false
        )

        viewModel.setDraftShowInAccountDropdowns(id: accountID, show: true)
        _ = await viewModel.saveAccountDisplayPreferences()
        XCTAssertTrue(viewModel.showInAccountDropdowns(for: accountID))
    }

    func testSessionAccountsStoreDashboardReseedDoesNotFreezeDropdownVisibility() {
        let profile = SettingsFixtures.viewerID
        var dashboard = SettingsFixtures.accounts(owner: profile)
        let accountID = dashboard[0].id
        SessionAccountsStore.shared.seed(dashboard, for: profile, kind: .dashboard)

        dashboard[0].showInAccountDropdowns = false
        SessionAccountsStore.shared.seed(dashboard, for: profile, kind: .dashboard)

        XCTAssertFalse(
            SessionAccountsStore.shared.cached(for: profile)?
                .first(where: { $0.id == accountID })?.showInAccountDropdowns ?? true
        )
    }

    func testCreatePersistsShowInAccountDropdownsWithoutSeparateSave() async {
        let repository = ManageAccountsMutatingTradeRepository()
        let cache = DetailPresentationCache()
        let viewModel = ManageAccountsViewModel(
            trades: repository,
            session: ManageAccountsStubSession(userID: SettingsFixtures.viewerID.rawValue),
            detailCache: cache
        )
        viewModel.loadIfNeeded()
        await waitFor { !viewModel.accounts.isEmpty }

        let draft = TradingAccountDraft(
            name: "Hidden Dropdown",
            sizeDigits: "10000",
            accountNumber: "",
            category: .personal,
            mode: .live,
            note: "",
            propFirmRules: nil
        )
        let created = await viewModel.create(
            draft,
            showInAccountDropdowns: false,
            customPublicStatus: "Private ledger"
        )
        XCTAssertTrue(created)
        let account = viewModel.accounts.first { $0.name == "Hidden Dropdown" }!
        XCTAssertFalse(account.showInAccountDropdowns)
        XCTAssertEqual(account.customPublicStatus, "Private ledger")
        XCTAssertFalse(SessionAccountsStore.shared.cached(for: SettingsFixtures.viewerID)!
            .first { $0.id == account.id }!.showInAccountDropdowns)
        XCTAssertEqual(
            AccountMutationStore.shared.latestOwnerAccounts(for: SettingsFixtures.viewerID)?
                .first { $0.id == account.id }?.showInAccountDropdowns,
            false
        )
    }

    func testStaleInFlightFetchDoesNotDropAccountCreatedDuringFetch() async throws {
        let profile = SettingsFixtures.viewerID
        let baseline = SettingsFixtures.accounts(owner: profile)
        SessionAccountsStore.shared.seed(baseline, for: profile, kind: .rest)

        let createdID = TradingAccountID("created.during.fetch")
        let created = TradingAccount(
            id: createdID,
            ownerProfileID: profile,
            name: "Created Mid-Fetch",
            category: .personal,
            mode: .live,
            size: Money(amount: 5_000),
            isActive: true,
            canAddTrades: true,
            showInAccountDropdowns: true
        )
        let slowRepo = SlowStaleAccountsRepository(
            baseline: baseline,
            delayNanoseconds: 120_000_000
        )

        let fetchTask = Task {
            try await SessionAccountsStore.shared.accounts(
                for: profile,
                repository: slowRepo,
                forceNetwork: true
            )
        }
        try await Task.sleep(nanoseconds: 30_000_000)
        SessionAccountsStore.shared.applyOwnerAccountsMutation(
            baseline + [created],
            for: profile
        )
        let resolved = try await fetchTask.value
        XCTAssertTrue(resolved.contains { $0.id == createdID })
        XCTAssertEqual(
            SessionAccountsStore.shared.cached(for: profile)?.count,
            baseline.count + 1
        )
    }

    func testSessionAccountsStoreRestReseedHonorsDropdownVisibility() {
        let profile = SettingsFixtures.viewerID
        var accounts = SettingsFixtures.accounts(owner: profile)
        let accountID = accounts[0].id
        SessionAccountsStore.shared.seed(accounts, for: profile, kind: .rest)

        accounts[0].showInAccountDropdowns = false
        SessionAccountsStore.shared.seed(accounts, for: profile, kind: .rest)

        XCTAssertFalse(
            SessionAccountsStore.shared.cached(for: profile)?
                .first(where: { $0.id == accountID })?.showInAccountDropdowns ?? true
        )
    }

    func testWriteBodyMatchesWebAccountFields() {
        let body = TradingAccountMapper.writeBody(
            ownerID: ProfileID("user-1"),
            draft: TradingAccountDraft(
                name: "Personal Live",
                sizeDigits: "25000",
                accountNumber: "ACC-9",
                category: .personal,
                mode: .live,
                note: "Main",
                propFirmRules: nil
            ),
            isActive: true,
            canAddTrades: true
        )
        XCTAssertEqual(body.user_id, "user-1")
        XCTAssertEqual(body.name, "Personal Live")
        XCTAssertEqual(body.account_size, "25000")
        XCTAssertEqual(body.account_number, "ACC-9")
        XCTAssertEqual(body.category, "Personal")
        XCTAssertEqual(body.mode, "Live")
        XCTAssertEqual(body.is_active, true)
        XCTAssertEqual(body.can_add_trades, true)
        XCTAssertEqual(body.note, "Main")
        XCTAssertNil(body.max_drawdown)

        let prop = TradingAccountMapper.writeBody(
            ownerID: nil,
            draft: TradingAccountDraft(
                name: "Alpha",
                sizeDigits: "50000",
                accountNumber: "",
                category: .propFirm,
                mode: .funded,
                note: "",
                propFirmRules: PropFirmAccountRules(
                    consistencyPercent: 40,
                    maxDrawdown: 2_000,
                    dailyDrawdown: 1_000,
                    profitTarget: 3_000,
                    winningDaysRequired: 5,
                    winningDayThreshold: 100
                )
            )
        )
        XCTAssertEqual(prop.category, "Prop Firm")
        XCTAssertEqual(prop.mode, "Funded")
        XCTAssertEqual(prop.consistency, 40)
        XCTAssertEqual(prop.max_drawdown, 2_000)
        XCTAssertEqual(prop.daily_drawdown, 1_000)
        XCTAssertEqual(prop.profit_target, 3_000)
        XCTAssertEqual(prop.winning_days, 5)
        XCTAssertEqual(prop.winning_day_threshold, 100)
    }

    func testSubtitleSurfacesInactiveWithoutReadOnly() {
        let viewModel = ManageAccountsViewModel(
            trades: ManageAccountsStubTradeRepository(),
            session: ManageAccountsStubSession(userID: SettingsFixtures.viewerID.rawValue),
            detailCache: DetailPresentationCache()
        )
        var account = SettingsFixtures.accounts()[0]
        account.canAddTrades = false
        account.isActive = false
        let subtitle = viewModel.subtitle(for: account)
        XCTAssertFalse(subtitle.contains("Read Only"))
        XCTAssertTrue(subtitle.contains("Inactive"))
    }

    func testSettingsHomeDoesNotExposePropFirmRoute() {
        let routes = SettingsHomeModel.sections.flatMap(\.items).map(\.route)
        XCTAssertTrue(routes.contains(.tradingAccounts))
        XCTAssertFalse(routes.contains(where: { $0.rawValue == "prop-firm" }))
    }

    func testPropFirmDeepLinkRedirectsToManageAccounts() {
        XCTAssertEqual(SettingsRoute.fromDeepLinkSegment("prop-firm"), .tradingAccounts)
    }

    func testManageAccountsFilteringCombinesPropFirmAndMode() async {
        let userID = "dev.manage.accounts.filter.\(UUID().uuidString)"
        let viewModel = ManageAccountsViewModel(
            trades: ManageAccountsFilteringStubRepository(),
            session: ManageAccountsStubSession(userID: userID),
            detailCache: DetailPresentationCache()
        )
        viewModel.loadIfNeeded()
        await waitFor { !viewModel.accounts.isEmpty }

        XCTAssertEqual(viewModel.availablePropFirms, ["Alpha Futures", "Apex", "Topstep Express"])
        XCTAssertTrue(viewModel.availableModes.contains(.funded))
        XCTAssertTrue(viewModel.availableModes.contains(.evaluation))

        viewModel.setPropFirmFilter(.firm("Alpha Futures"))
        viewModel.setModeFilter(.mode(.funded))
        XCTAssertEqual(viewModel.filteredAccounts.count, 1)
        XCTAssertEqual(viewModel.filteredAccounts.first?.name, "Alpha Futures 50K")
        XCTAssertEqual(viewModel.filteredAccounts.first?.mode, .funded)

        viewModel.clearFilters()
        XCTAssertEqual(viewModel.filteredAccounts.count, viewModel.accounts.count)
        XCTAssertFalse(viewModel.showsFilteredEmptyState)
    }

    func testManageAccountsFilteredEmptyStateRequiresActiveFilters() async {
        let userID = "dev.manage.accounts.filter.\(UUID().uuidString)"
        let viewModel = ManageAccountsViewModel(
            trades: ManageAccountsFilteringStubRepository(),
            session: ManageAccountsStubSession(userID: userID),
            detailCache: DetailPresentationCache()
        )
        viewModel.loadIfNeeded()
        await waitFor { !viewModel.accounts.isEmpty }

        viewModel.setPropFirmFilter(.firm("Tradeify"))
        XCTAssertTrue(viewModel.filteredAccounts.isEmpty)
        XCTAssertTrue(viewModel.showsFilteredEmptyState)

        viewModel.clearFilters()
        XCTAssertFalse(viewModel.showsFilteredEmptyState)
    }

    func testManageAccountsRowHierarchyForPropFirmAccount() async {
        let userID = "dev.manage.accounts.filter.\(UUID().uuidString)"
        let viewModel = ManageAccountsViewModel(
            trades: ManageAccountsFilteringStubRepository(),
            session: ManageAccountsStubSession(userID: userID),
            detailCache: DetailPresentationCache()
        )
        viewModel.loadIfNeeded()
        await waitFor { !viewModel.accounts.isEmpty }

        let account = viewModel.accounts.first { $0.id == TradingAccountID("filter.alpha.funded") }!
        XCTAssertEqual(viewModel.rowTitle(for: account), "Alpha Futures")
        XCTAssertTrue(viewModel.rowSubtitle(for: account).contains("Alpha Futures 50K"))
        XCTAssertTrue(viewModel.rowSubtitle(for: account).contains("Funded"))
    }

    // MARK: - Helpers

    private func homeSettingsRoutes(in store: NavigationStore) -> [SettingsRoute] {
        store.paths.home.compactMap { route in
            if case .settings(let settings) = route { return settings }
            return nil
        }
    }

    private func waitFor(
        timeout: TimeInterval = 2,
        _ condition: @escaping () -> Bool
    ) async {
        let start = Date()
        while !condition() {
            if Date().timeIntervalSince(start) > timeout {
                XCTFail("Timed out waiting for condition")
                return
            }
            try? await Task.sleep(nanoseconds: 20_000_000)
        }
    }
}

// MARK: - Stubs

private struct ManageAccountsStubSession: SessionProviding {
    let userID: String?
    var currentUserID: UserID? {
        get async {
            guard let userID else { return nil }
            return UserID(userID)
        }
    }

    var accessToken: String? {
        get async { userID == nil ? nil : "test-token" }
    }
}

private final class ManageAccountsStubTradeRepository: TradeRepository, @unchecked Sendable {
    func trade(id: TradeID) async throws -> Trade {
        throw AppError.unknown(message: "not found")
    }

    func trades(
        ownedBy profileID: ProfileID,
        accountID: TradingAccountID?,
        page: PageRequest,
        publicOnly: Bool
    ) async throws -> CursorPage<Trade> {
        CursorPage(items: ProfileTradeFixtures.samples(owner: profileID), nextCursor: nil)
    }

    func save(_ draft: TradeDraft) async throws -> Trade {
        throw AppError.unknown(message: "stub")
    }

    func update(_ trade: Trade) async throws -> Trade { trade }
    func delete(id: TradeID) async throws {}
    func images(for tradeID: TradeID) async throws -> [TradeImage] { [] }
    func notes(for tradeID: TradeID) async throws -> [TradeNote] { [] }

    func statistics(
        for profileID: ProfileID,
        interval: DateIntervalValue
    ) async throws -> TradeStatistics {
        TradeStatistics(
            tradeCount: 0,
            winCount: 0,
            lossCount: 0,
            totalPnL: Money(amount: 0),
            averagePnL: Money(amount: 0),
            averageRiskReward: nil,
            winRate: 0
        )
    }

    func accounts(for profileID: ProfileID) async throws -> [TradingAccount] {
        SettingsFixtures.accounts(owner: profileID)
    }
}

private final class ManageAccountsMutatingTradeRepository: TradeRepository, @unchecked Sendable {
    private var stored: [TradingAccount] = SettingsFixtures.accounts()

    func trade(id: TradeID) async throws -> Trade {
        throw AppError.unknown(message: "not found")
    }

    func trades(
        ownedBy profileID: ProfileID,
        accountID: TradingAccountID?,
        page: PageRequest,
        publicOnly: Bool
    ) async throws -> CursorPage<Trade> {
        CursorPage(items: [], nextCursor: nil)
    }

    func save(_ draft: TradeDraft) async throws -> Trade {
        throw AppError.unknown(message: "stub")
    }

    func update(_ trade: Trade) async throws -> Trade { trade }
    func delete(id: TradeID) async throws {}
    func images(for tradeID: TradeID) async throws -> [TradeImage] { [] }
    func notes(for tradeID: TradeID) async throws -> [TradeNote] { [] }

    func statistics(
        for profileID: ProfileID,
        interval: DateIntervalValue
    ) async throws -> TradeStatistics {
        TradeStatistics(
            tradeCount: 0,
            winCount: 0,
            lossCount: 0,
            totalPnL: Money(amount: 0),
            averagePnL: Money(amount: 0),
            averageRiskReward: nil,
            winRate: 0
        )
    }

    func accounts(for profileID: ProfileID) async throws -> [TradingAccount] {
        stored.map { account in
            var copy = account
            copy.ownerProfileID = profileID
            return copy
        }
    }

    func createAccount(ownerID: ProfileID, draft: TradingAccountDraft) async throws -> TradingAccount {
        let created = TradingAccount(
            id: TradingAccountID(UUID().uuidString),
            ownerProfileID: ownerID,
            name: draft.name,
            category: draft.category,
            mode: draft.mode,
            size: Decimal(string: draft.sizeDigits).map { Money(amount: $0) },
            isActive: true,
            canAddTrades: true,
            accountNumber: draft.accountNumber.isEmpty ? nil : draft.accountNumber,
            note: draft.note.isEmpty ? nil : draft.note,
            propFirmRules: draft.propFirmRules
        )
        stored.append(created)
        return created
    }

    func updateAccount(
        id: TradingAccountID,
        ownerID: ProfileID,
        draft: TradingAccountDraft
    ) async throws -> TradingAccount {
        guard let index = stored.firstIndex(where: { $0.id == id }) else {
            throw AppError.unknown(message: "Account not found")
        }
        var account = stored[index]
        account.name = draft.name
        account.category = draft.category
        account.mode = draft.mode
        account.size = Decimal(string: draft.sizeDigits).map { Money(amount: $0) }
        account.accountNumber = draft.accountNumber.isEmpty ? nil : draft.accountNumber
        account.note = draft.note.isEmpty ? nil : draft.note
        account.propFirmRules = draft.category == .propFirm ? draft.propFirmRules : nil
        account.ownerProfileID = ownerID
        stored[index] = account
        return account
    }

    func setAccountActive(id: TradingAccountID, isActive: Bool) async throws {
        guard let index = stored.firstIndex(where: { $0.id == id }) else { return }
        stored[index].isActive = isActive
    }

    func updateAccountInsightsSettings(
        id: TradingAccountID,
        ownerID: ProfileID,
        showInAccountDropdowns: Bool,
        customPublicStatus: String?
    ) async throws -> TradingAccount {
        guard let index = stored.firstIndex(where: { $0.id == id }) else {
            throw AppError.unknown(message: "Account not found")
        }
        stored[index].showInAccountDropdowns = showInAccountDropdowns
        stored[index].customPublicStatus = customPublicStatus
        stored[index].ownerProfileID = ownerID
        return stored[index]
    }
}

private final class ManageAccountsStubHomeRepository: HomeRepository, @unchecked Sendable {
    func dashboard(for profileID: ProfileID) async throws -> HomeDashboard {
        HomeDashboard(
            summary: PerformanceSummary(
                interval: DateIntervalValue(start: Date(), end: Date()),
                statistics: TradeStatistics(
                    tradeCount: 0,
                    winCount: 0,
                    lossCount: 0,
                    totalPnL: Money(amount: 0),
                    averagePnL: Money(amount: 0),
                    averageRiskReward: nil,
                    winRate: 0
                ),
                bestTradeID: nil,
                worstTradeID: nil,
                currentStreakDays: 0
            ),
            widgets: [],
            insights: [],
            shortcutDestinations: [],
            refreshedAt: Date()
        )
    }

    func performance(
        for profileID: ProfileID,
        interval: DateIntervalValue
    ) async throws -> PerformanceSummary {
        try await dashboard(for: profileID).summary
    }
}

private final class ManageAccountsStubAchievementRepository: AchievementRepository, @unchecked Sendable {
    func achievement(id: AchievementID) async throws -> Achievement {
        throw AppError.unknown(message: "not found")
    }

    func achievements(
        for profileID: ProfileID,
        page: PageRequest,
        publicOnly: Bool
    ) async throws -> CursorPage<Achievement> {
        CursorPage(items: [], nextCursor: nil)
    }

    func save(_ achievement: Achievement, metadata: JSONValue?) async throws -> Achievement { achievement }

    func withdrawalAchievementLinks(for profileID: ProfileID) async throws -> [WithdrawalAchievementLinkRow] {
        []
    }
}

private final class SlowStaleAccountsRepository: TradeRepository, @unchecked Sendable {
    private let baseline: [TradingAccount]
    private let delayNanoseconds: UInt64

    init(baseline: [TradingAccount], delayNanoseconds: UInt64) {
        self.baseline = baseline
        self.delayNanoseconds = delayNanoseconds
    }

    func trade(id: TradeID) async throws -> Trade {
        throw AppError.unknown(message: "not found")
    }

    func trades(
        ownedBy profileID: ProfileID,
        accountID: TradingAccountID?,
        page: PageRequest,
        publicOnly: Bool
    ) async throws -> CursorPage<Trade> {
        CursorPage(items: [], nextCursor: nil)
    }

    func save(_ draft: TradeDraft) async throws -> Trade {
        throw AppError.unknown(message: "stub")
    }

    func update(_ trade: Trade) async throws -> Trade { trade }
    func delete(id: TradeID) async throws {}
    func images(for tradeID: TradeID) async throws -> [TradeImage] { [] }
    func notes(for tradeID: TradeID) async throws -> [TradeNote] { [] }

    func statistics(
        for profileID: ProfileID,
        interval: DateIntervalValue
    ) async throws -> TradeStatistics {
        TradeStatistics(
            tradeCount: 0,
            winCount: 0,
            lossCount: 0,
            totalPnL: Money(amount: 0),
            averagePnL: Money(amount: 0),
            averageRiskReward: nil,
            winRate: 0
        )
    }

    func accounts(for profileID: ProfileID) async throws -> [TradingAccount] {
        try await Task.sleep(nanoseconds: delayNanoseconds)
        try Task.checkCancellation()
        return baseline.map { account in
            var copy = account
            copy.ownerProfileID = profileID
            return copy
        }
    }
}

private final class ManageAccountsFilteringStubRepository: TradeRepository, @unchecked Sendable {
    func trade(id: TradeID) async throws -> Trade {
        throw AppError.unknown(message: "not found")
    }

    func trades(
        ownedBy profileID: ProfileID,
        accountID: TradingAccountID?,
        page: PageRequest,
        publicOnly: Bool
    ) async throws -> CursorPage<Trade> {
        CursorPage(items: [], nextCursor: nil)
    }

    func save(_ draft: TradeDraft) async throws -> Trade {
        throw AppError.unknown(message: "stub")
    }

    func update(_ trade: Trade) async throws -> Trade { trade }
    func delete(id: TradeID) async throws {}
    func images(for tradeID: TradeID) async throws -> [TradeImage] { [] }
    func notes(for tradeID: TradeID) async throws -> [TradeNote] { [] }

    func statistics(
        for profileID: ProfileID,
        interval: DateIntervalValue
    ) async throws -> TradeStatistics {
        TradeStatistics(
            tradeCount: 0,
            winCount: 0,
            lossCount: 0,
            totalPnL: Money(amount: 0),
            averagePnL: Money(amount: 0),
            averageRiskReward: nil,
            winRate: 0
        )
    }

    func accounts(for profileID: ProfileID) async throws -> [TradingAccount] {
        [
            TradingAccount(
                id: TradingAccountID("filter.alpha.funded"),
                ownerProfileID: profileID,
                name: "Alpha Futures 50K",
                category: .propFirm,
                mode: .funded,
                size: Money(amount: 50_000),
                isActive: true,
                canAddTrades: true
            ),
            TradingAccount(
                id: TradingAccountID("filter.alpha.eval"),
                ownerProfileID: profileID,
                name: "Alpha Futures 50K",
                category: .propFirm,
                mode: .evaluation,
                size: Money(amount: 50_000),
                isActive: true,
                canAddTrades: true
            ),
            TradingAccount(
                id: TradingAccountID("filter.apex"),
                ownerProfileID: profileID,
                name: "Apex 100K",
                category: .propFirm,
                mode: .evaluation,
                size: Money(amount: 100_000),
                isActive: true,
                canAddTrades: true
            ),
            TradingAccount(
                id: TradingAccountID("filter.topstep"),
                ownerProfileID: profileID,
                name: "Topstep Express",
                category: .propFirm,
                mode: .funded,
                size: Money(amount: 50_000),
                isActive: true,
                canAddTrades: true
            ),
            TradingAccount(
                id: TradingAccountID("filter.personal"),
                ownerProfileID: profileID,
                name: "Personal Live",
                category: .personal,
                mode: .live,
                size: Money(amount: 25_000),
                isActive: true,
                canAddTrades: true
            ),
        ]
    }
}
