import XCTest
@testable import TradeTraxs

@MainActor
final class AddTradeExperienceTests: XCTestCase {
    override func tearDown() {
        GlobalUploadCoordinator.shared.resetForTesting()
        TradeJournalMutationStore.shared.invalidate()
        ContentMutationStore.shared.invalidate()
        AddTradeViewModel.resetSessionDefaultsForTesting()
        super.tearDown()
    }

    func testCreateTabOpensAddTradeFullScreen() {
        let store = NavigationStore()
        store.sessionPhase = .authenticated
        let coordinator = NavigationCoordinator(store: store)
        coordinator.selectTab(.create)
        XCTAssertEqual(store.presentedSheet, .composeChooser)
        coordinator.dismissSheet()
        coordinator.openCompose(.trade)
        XCTAssertEqual(store.presentedFullScreen, .addTrade)
    }

    func testSessionLabelMatchesWebBuckets() {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "America/New_York")!
        let nyAM = calendar.date(from: DateComponents(year: 2026, month: 6, day: 10, hour: 10))!
        let nyLunch = calendar.date(from: DateComponents(year: 2026, month: 6, day: 10, hour: 12))!
        let asia = calendar.date(from: DateComponents(year: 2026, month: 6, day: 10, hour: 19))!
        XCTAssertEqual(TradingSessionLabel.session(from: nyAM), "NY AM")
        XCTAssertEqual(TradingSessionLabel.session(from: nyLunch), "NY Lunch")
        XCTAssertEqual(TradingSessionLabel.session(from: asia), "Asia")
        XCTAssertEqual(TradingSessionLabel.easternTradeDateString(from: nyAM), "2026-06-10")
    }

    func testInsertBodyIncludesCoreQuickTradeFields() {
        let draft = TradeDraft(
            accountID: TradingAccountID("acct-1"),
            accountName: "Alpha 50K",
            accountSizeLabel: "50000",
            accountModeLabel: "evaluation",
            accountCategoryLabel: "propFirm",
            symbol: Symbol(ticker: "mnq"),
            side: .long,
            mode: .live,
            quantity: 2,
            entryPrice: 21452.25,
            exitPrice: 21468.75,
            entryAt: Date(timeIntervalSince1970: 1_700_000_000),
            exitAt: Date(timeIntervalSince1970: 1_700_000_600),
            realizedPnL: Money(amount: 660),
            riskReward: 2,
            fullTakeProfit: true,
            points: 16.5,
            sessionLabel: "NY",
            strategy: "ORB",
            visibility: .private,
            publicCaption: nil,
            noteBody: "Waited for confirmation",
            imageURL: "https://example.com/shot.jpg"
        )
        let body = TradeMapper.insertBody(from: draft, userID: UserID("user-1"))
        XCTAssertEqual(body.ticker, "MNQ")
        XCTAssertEqual(body.direction, "Long")
        XCTAssertEqual(body.contracts, 2)
        XCTAssertEqual(body.pnl, 660)
        XCTAssertEqual(body.full_tp, true)
        XCTAssertEqual(body.points, 16.5)
        XCTAssertEqual(body.session, "NY")
        XCTAssertEqual(body.strategy, "ORB")
        XCTAssertEqual(body.notes, "Waited for confirmation")
        XCTAssertEqual(body.image_url, "https://example.com/shot.jpg")
        XCTAssertEqual(body.is_public, false)
        XCTAssertEqual(body.account_name, "Alpha 50K")
        XCTAssertNotNil(body.trade_date)
        XCTAssertNotNil(body.entry_time)
    }

    func testViewModelRequiresSymbolAndEligibleAccount() async {
        let cache = DetailPresentationCache()
        var dismissed = false
        let viewModel = AddTradeViewModel(
            trades: AddTradeStubRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: AddTradeFixtures.viewerID.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: { dismissed = true }
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        XCTAssertFalse(viewModel.eligibleAccounts.isEmpty)

        viewModel.save()
        await waitFor { viewModel.fieldErrors[.symbol] != nil }
        XCTAssertNotNil(viewModel.fieldErrors[.symbol])
        XCTAssertFalse(dismissed)

        viewModel.symbolText = "MNQ"
        viewModel.pnlText = "100"
        viewModel.contractsText = "1"
        viewModel.save()
        await waitFor { dismissed }
        await waitFor { TradeJournalMutationStore.shared.revision == 1 }
        XCTAssertTrue(dismissed)
        XCTAssertEqual(TradeJournalMutationStore.shared.revision, 1)
    }

    func testHistoricalCanAddTradesFalseAccountCanBeSelected() async throws {
        let cache = DetailPresentationCache()
        var dismissed = false
        let viewModel = AddTradeViewModel(
            trades: AddTradeStubRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: AddTradeFixtures.viewerID.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: { dismissed = true }
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        let historical = try XCTUnwrap(
            viewModel.accountsForPicker.first(where: { !$0.canAddTrades })
        )
        viewModel.selectAccount(historical.id)
        XCTAssertEqual(viewModel.selectedAccountID, historical.id)
        XCTAssertEqual(viewModel.accountPickerSelectionTag, historical.id.rawValue)
        XCTAssertNil(viewModel.fieldErrors[.account])
        XCTAssertTrue(viewModel.eligibleAccounts.contains(where: { $0.id == historical.id }))

        viewModel.symbolText = "ES"
        viewModel.pnlText = "10"
        viewModel.contractsText = "1"
        viewModel.save()
        await waitFor { dismissed }
        XCTAssertNil(viewModel.fieldErrors[.account])
        XCTAssertTrue(dismissed)
    }

    func testRememberedReadOnlyAccountStaysSelectedWhenVisibleInPicker() async throws {
        let cache = DetailPresentationCache()
        let readOnly = AddTradeFixtures.accounts().first(where: { !$0.canAddTrades })!
        AddTradeViewModel.rememberLastAccountID(readOnly.id)

        let viewModel = AddTradeViewModel(
            trades: AddTradeStubRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: AddTradeFixtures.viewerID.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: {}
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        XCTAssertEqual(viewModel.selectedAccountID, readOnly.id)
        XCTAssertEqual(viewModel.accountPickerSelectionTag, readOnly.id.rawValue)
        XCTAssertTrue(viewModel.accountsForPicker.contains(where: { $0.id == readOnly.id }))
        XCTAssertNil(viewModel.fieldErrors[.account])
    }

    func testAccountPickerVisibilityFollowsShowInAccountDropdownsNotCanAddTrades() async {
        let owner = ProfileID("user.addtrade.visibility")
        let accounts = AddTradeExperienceTests.visibilityMatrixAccounts(owner: owner)
        let cache = DetailPresentationCache()
        cache.seed(accounts: accounts, for: owner)

        let viewModel = AddTradeViewModel(
            trades: AddTradeVisibilityStubRepository(accounts: accounts),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: owner.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: {}
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }

        let pickerIDs = Set(viewModel.accountsForPicker.map(\.id))
        XCTAssertTrue(pickerIDs.contains(TradingAccountID("acct-writable-on")))
        XCTAssertTrue(pickerIDs.contains(TradingAccountID("acct-readonly-on")))
        XCTAssertFalse(pickerIDs.contains(TradingAccountID("acct-writable-off")))
        XCTAssertFalse(pickerIDs.contains(TradingAccountID("acct-readonly-off")))
        XCTAssertTrue(pickerIDs.contains(TradingAccountID("acct-broker-on")))
        XCTAssertTrue(pickerIDs.contains(TradingAccountID("acct-funded-on")))
        XCTAssertTrue(pickerIDs.contains(TradingAccountID("acct-eval-on")))

        XCTAssertTrue(viewModel.eligibleAccounts.contains(where: { $0.id.rawValue == "acct-writable-on" }))
        XCTAssertTrue(viewModel.eligibleAccounts.contains(where: { $0.id.rawValue == "acct-readonly-on" }))
        XCTAssertTrue(viewModel.eligibleAccounts.contains(where: { $0.id.rawValue == "acct-writable-off" }))
        XCTAssertFalse(pickerIDs.contains(TradingAccountID("acct-writable-off")))
        viewModel.selectAccount(TradingAccountID("acct-readonly-on"))
        XCTAssertNil(viewModel.fieldErrors[.account])
        XCTAssertFalse(
            viewModel.accountsForPicker.contains { $0.name.localizedCaseInsensitiveContains("Read Only") }
        )
    }

    func testAccountPickerSentinelTagsAreNotAccountIds() {
        XCTAssertNotEqual(AddTradeViewModel.addAccountPickerTag, "")
        XCTAssertNotEqual(AddTradeViewModel.manageAccountPickerTag, "")
        XCTAssertNotEqual(AddTradeViewModel.addAccountPickerTag, AddTradeViewModel.manageAccountPickerTag)
    }

    func testAccountPickerTagMatchesVisibleRows() async {
        let cache = DetailPresentationCache()
        let viewModel = AddTradeViewModel(
            trades: AddTradeStubRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: AddTradeFixtures.viewerID.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: {}
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        let tag = viewModel.accountPickerSelectionTag
        XCTAssertFalse(tag.isEmpty)
        XCTAssertTrue(viewModel.accountsForPicker.contains(where: { $0.id.rawValue == tag }))
    }

    func testExitBeforeEntryFailsValidation() async {
        let cache = DetailPresentationCache()
        var dismissed = false
        let viewModel = AddTradeViewModel(
            trades: AddTradeStubRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: AddTradeFixtures.viewerID.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: { dismissed = true }
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        viewModel.symbolText = "ES"
        viewModel.pnlText = "10"
        viewModel.entryAt = Date()
        viewModel.includeExitTime = true
        viewModel.exitAt = Date().addingTimeInterval(-3_600)
        viewModel.save()
        await waitFor { viewModel.formError != nil }
        XCTAssertFalse(dismissed)
    }

    func testDuplicateSavePreventionWhileSaving() async {
        let cache = DetailPresentationCache()
        let repo = AddTradeSlowRepository()
        var dismissCount = 0
        let viewModel = AddTradeViewModel(
            trades: repo,
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: "user.real"),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: { dismissCount += 1 }
        )
        // Seed accounts via cache so open doesn't wait on network-shaped path.
        cache.seed(accounts: AddTradeFixtures.accounts(owner: ProfileID("user.real")), for: ProfileID("user.real"))
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        viewModel.symbolText = "NQ"
        viewModel.pnlText = "50"
        viewModel.contractsText = "1"
        viewModel.save()
        viewModel.save()
        await waitFor { dismissCount == 1 }
        XCTAssertEqual(GlobalUploadCoordinator.shared.jobs.count, 1)
        await waitFor { repo.saveCalls == 1 }
        XCTAssertEqual(dismissCount, 1)
    }

    func testFailedSaveSurfacesGlobalUploadFailure() async {
        var dismissed = false
        let cache = DetailPresentationCache()
        let viewModel = AddTradeViewModel(
            trades: AddTradeFailingRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: "user.real"),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: { dismissed = true }
        )
        cache.seed(accounts: AddTradeFixtures.accounts(owner: ProfileID("user.real")), for: ProfileID("user.real"))
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        viewModel.symbolText = "CL"
        viewModel.pnlText = "-20"
        viewModel.contractsText = "1"
        viewModel.notesText = "Keep me"
        viewModel.save()
        await waitFor { dismissed }
        await waitFor {
            GlobalUploadCoordinator.shared.jobs.contains { $0.phase == .failed }
        }
        XCTAssertTrue(dismissed)
    }

    func testMediaSelectionAndRemoval() async {
        let cache = DetailPresentationCache()
        let viewModel = AddTradeViewModel(
            trades: AddTradeStubRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: AddTradeFixtures.viewerID.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: {}
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        #if DEBUG
        viewModel.applyScreenshotMediaFixture()
        XCTAssertNotNil(viewModel.screenshotPreview)
        XCTAssertNotNil(viewModel.screenshotData)
        viewModel.clearScreenshot()
        XCTAssertNil(viewModel.screenshotPreview)
        XCTAssertNil(viewModel.screenshotData)
        #endif
    }

    func testDraftProtectionFlag() async {
        let cache = DetailPresentationCache()
        let viewModel = AddTradeViewModel(
            trades: AddTradeStubRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: AddTradeFixtures.viewerID.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: {}
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        XCTAssertFalse(viewModel.hasUnsavedChanges)
        viewModel.symbolText = "ES"
        XCTAssertTrue(viewModel.hasUnsavedChanges)
    }

    func testShareVisibilityMapsToPublicDraft() {
        let draft = TradeDraft(
            accountID: TradingAccountID("a"),
            symbol: Symbol(ticker: "MNQ"),
            side: .short,
            mode: .live,
            quantity: 1,
            entryPrice: 1,
            exitPrice: 2,
            entryAt: Date(),
            exitAt: nil,
            realizedPnL: Money(amount: 10),
            visibility: .public,
            publicCaption: "Nice scalp",
            noteBody: nil
        )
        let body = TradeMapper.insertBody(from: draft, userID: UserID("u1"))
        XCTAssertEqual(body.is_public, true)
        XCTAssertEqual(body.public_description, "Nice scalp")
        XCTAssertEqual(body.direction, "Short")
    }

    func testPropAccountInsertUsesDenormalizedLabels() {
        let draft = TradeDraft(
            accountID: TradingAccountID("prop-1"),
            accountName: "Alpha 50K",
            accountSizeLabel: "50000",
            accountModeLabel: "evaluation",
            accountCategoryLabel: "propFirm",
            symbol: Symbol(ticker: "MES"),
            side: .long,
            mode: .live,
            quantity: 1,
            entryPrice: nil,
            exitPrice: nil,
            entryAt: Date(),
            exitAt: nil,
            realizedPnL: Money(amount: 100),
            visibility: .private,
            publicCaption: nil,
            noteBody: nil
        )
        let body = TradeMapper.insertBody(from: draft, userID: UserID("u1"))
        XCTAssertEqual(body.account_category, "propFirm")
        XCTAssertEqual(body.account_type, "evaluation")
        XCTAssertEqual(body.account_name, "Alpha 50K")
    }

    func testLinkReelSelectionAndClear() async throws {
        let cache = DetailPresentationCache()
        let viewModel = AddTradeViewModel(
            trades: AddTradeStubRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: AddTradeFixtures.viewerID.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: {}
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        viewModel.loadUnattachedReelsIfNeeded()
        await waitFor { !viewModel.unattachedReels.isEmpty }
        let reel = try XCTUnwrap(viewModel.unattachedReels.first)
        viewModel.selectLinkedReel(reel)
        XCTAssertEqual(viewModel.linkedReel?.id, reel.id)
        XCTAssertNil(viewModel.reelDraft)
        viewModel.clearLinkedReel()
        XCTAssertNil(viewModel.linkedReel)
    }

    func testNewClipDraftClearsLinkedReelAndPreservesTradeFields() async {
        let cache = DetailPresentationCache()
        let viewModel = AddTradeViewModel(
            trades: AddTradeStubRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: AddTradeFixtures.viewerID.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: {}
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        viewModel.symbolText = "MNQ"
        viewModel.pnlText = "660"
        viewModel.loadUnattachedReelsIfNeeded()
        await waitFor { !viewModel.unattachedReels.isEmpty }
        viewModel.selectLinkedReel(viewModel.unattachedReels[0])
        viewModel.applyClipDraftFixture()
        XCTAssertNotNil(viewModel.reelDraft)
        XCTAssertNil(viewModel.linkedReel)
        XCTAssertEqual(viewModel.symbolText, "MNQ")
        XCTAssertEqual(viewModel.pnlText, "660")
        viewModel.clearReelDraft()
        XCTAssertNil(viewModel.reelDraft)
    }

    func testSaveWithClipDraftPublishesWithoutDuplicatingTrade() async {
        let cache = DetailPresentationCache()
        var dismissed = false
        let viewModel = AddTradeViewModel(
            trades: AddTradeStubRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: AddTradeFixtures.viewerID.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: { dismissed = true }
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        viewModel.symbolText = "MNQ"
        viewModel.pnlText = "100"
        viewModel.contractsText = "1"
        viewModel.applyClipDraftFixture()
        viewModel.save()
        await waitFor { dismissed }
        await waitFor {
            GlobalUploadCoordinator.shared.jobs.isEmpty
                || GlobalUploadCoordinator.shared.jobs.allSatisfy { $0.phase == .completed }
        }
        XCTAssertNil(viewModel.tradeAwaitingClip)
        XCTAssertEqual(ContentMutationStore.shared.revision, 1)
        XCTAssertNotNil(ContentMutationStore.shared.latestReelID)
    }

    func testCreateChooserOpensPostAchievementAndReel() {
        let store = NavigationStore()
        store.sessionPhase = .authenticated
        let coordinator = NavigationCoordinator(store: store)
        coordinator.openCompose(.post)
        XCTAssertEqual(store.presentedFullScreen, .newPost)
        coordinator.dismissFullScreen()
        coordinator.openCompose(.achievement)
        XCTAssertEqual(store.presentedFullScreen, .newAchievement)
        coordinator.dismissFullScreen()
        coordinator.openCompose(.reel)
        XCTAssertEqual(store.presentedFullScreen, .newReel)
        coordinator.dismissFullScreen()
        coordinator.openCompose(.importCSV)
        XCTAssertEqual(store.presentedFullScreen, .importCSV)
    }

    func testBacktestAccountRequiresStrategyBeforeSave() async {
        // Non-`dev.*` viewer so `loadAccounts` uses cache + stub repository (not dev fixtures).
        let owner = ProfileID("user.real")
        let backtest = TradingAccount(
            id: TradingAccountID("acct.backtest.lab"),
            ownerProfileID: owner,
            name: "Backtest Lab",
            category: .backtest,
            mode: .backtest,
            size: nil,
            isActive: true,
            canAddTrades: true,
            accountNumber: nil
        )
        let cache = DetailPresentationCache()
        cache.seed(accounts: [backtest], for: owner)
        let viewModel = AddTradeViewModel(
            trades: AddTradeVisibilityStubRepository(accounts: [backtest]),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: owner.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: {}
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        viewModel.selectAccount(backtest.id)
        XCTAssertEqual(viewModel.selectedAccountID, backtest.id)
        viewModel.symbolText = "MNQ"
        viewModel.contractsText = "1"
        viewModel.pnlText = "100"
        viewModel.strategyText = "   "
        viewModel.save()
        await waitFor { viewModel.fieldErrors[.strategy] != nil }
        XCTAssertEqual(
            viewModel.fieldErrors[.strategy],
            "Strategy / setup is required for backtest trades"
        )
    }

    func testCustomInstrumentNormalizesAndApplies() async {
        let cache = DetailPresentationCache()
        let viewModel = AddTradeViewModel(
            trades: AddTradeStubRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: AddTradeFixtures.viewerID.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: {}
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        viewModel.applyCustomSymbol("  mgc ")
        XCTAssertEqual(viewModel.symbolText, "MGC")
        XCTAssertNil(viewModel.fieldErrors[.symbol])
        viewModel.applyCustomSymbol("   ")
        XCTAssertEqual(viewModel.fieldErrors[.symbol], "Symbol is required")
    }

    func testCustomInstrumentPersistsInUserStore() async {
        let profileID = ProfileID("user-custom-instruments")
        let store = UserCustomInstrumentStore(defaults: UserDefaults(suiteName: "test.custom.instruments")!)
        store.add("TEST", for: profileID)
        store.add("test", for: profileID)
        XCTAssertEqual(store.customSymbols(for: profileID), ["TEST"])
        store.add("MGC", for: profileID)
        XCTAssertEqual(store.customSymbols(for: profileID).prefix(2), ["MGC", "TEST"])
        store.remove("TEST", for: profileID)
        XCTAssertEqual(store.customSymbols(for: profileID), ["MGC"])
    }

    func testApplyCustomSymbolRegistersForViewer() async {
        let cache = DetailPresentationCache()
        let profileID = ProfileID("live-custom-symbol-viewer")
        UserCustomInstrumentStore.shared.remove("TEST", for: profileID)

        let viewModel = AddTradeViewModel(
            trades: AddTradeStubRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: profileID.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: {}
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        viewModel.applyCustomSymbol("TEST")
        XCTAssertEqual(viewModel.symbolText, "TEST")
        XCTAssertEqual(UserCustomInstrumentStore.shared.customSymbols(for: profileID).first, "TEST")
    }

    func testInstrumentCatalogMostUsedEmptyWithoutTradeHistory() {
        let cache = DetailPresentationCache()
        let profileID = ProfileID("live-empty-history")
        let mostUsed = InstrumentCatalog.mostUsedSymbols(for: profileID, detailCache: cache)
        XCTAssertTrue(mostUsed.isEmpty)
    }

    func testInstrumentCatalogUsesTradeHistoryWhenAvailable() {
        let cache = DetailPresentationCache()
        let profileID = ProfileID("live-history")
        let trade = Trade(
            id: TradeID("t1"),
            ownerProfileID: profileID,
            accountID: nil,
            symbol: Symbol(ticker: "MGC"),
            side: .long,
            mode: .live,
            quantity: 1,
            entryPrice: 100,
            exitPrice: 101,
            entryAt: Date(timeIntervalSince1970: 100),
            exitAt: Date(timeIntervalSince1970: 200),
            realizedPnL: Money(amount: 10),
            riskReward: nil,
            points: nil,
            sessionLabel: nil,
            visibility: .private,
            publicCaption: nil,
            thumbnail: nil,
            createdAt: Date(timeIntervalSince1970: 100),
            updatedAt: Date(timeIntervalSince1970: 200)
        )
        SessionOwnerTradesStore.shared.seed([trade], for: profileID, detailCache: cache)
        defer { SessionOwnerTradesStore.shared.invalidate(profileID: profileID) }

        let mostUsed = InstrumentCatalog.mostUsedSymbols(for: profileID, detailCache: cache, limit: 4)
        XCTAssertEqual(mostUsed.first, "MGC")
    }

    func testInstrumentCatalogRanksByFrequencyThenRecency() {
        let cache = DetailPresentationCache()
        let profileID = ProfileID("live-frequency")
        let older = Date(timeIntervalSince1970: 100)
        let newer = Date(timeIntervalSince1970: 500)
        let trades = [
            makeInstrumentHistoryTrade(id: "t1", profileID: profileID, ticker: "NQ", at: newer),
            makeInstrumentHistoryTrade(id: "t2", profileID: profileID, ticker: "ES", at: newer),
            makeInstrumentHistoryTrade(id: "t3", profileID: profileID, ticker: "ES", at: older),
            makeInstrumentHistoryTrade(id: "t4", profileID: profileID, ticker: "MNQ", at: older),
        ]
        SessionOwnerTradesStore.shared.seed(trades, for: profileID, detailCache: cache)
        defer { SessionOwnerTradesStore.shared.invalidate(profileID: profileID) }

        let mostUsed = InstrumentCatalog.mostUsedSymbols(for: profileID, detailCache: cache, limit: 4)
        XCTAssertEqual(mostUsed, ["ES", "NQ", "MNQ"])
    }

    func testInstrumentPickerSnapshotIncludesBuiltInFutures() {
        let snapshot = InstrumentCatalog.pickerSnapshot(
            for: ProfileID("live-picker"),
            detailCache: DetailPresentationCache()
        )
        XCTAssertTrue(snapshot.futures.contains("NQ"))
        XCTAssertTrue(snapshot.futures.contains("MNQ"))
        XCTAssertTrue(snapshot.futures.contains("ES"))
        XCTAssertTrue(snapshot.futures.contains("MES"))
    }

    func testInstrumentPickerSearchFiltersAllSections() {
        let snapshot = InstrumentPickerSnapshot(
            mostUsed: ["NQ"],
            custom: ["MNQ"],
            futures: ["ES", "MES"],
            stocks: ["AAPL"],
            options: [],
            crypto: ["BTC"],
            forex: ["EURUSD"]
        )
        let filtered = snapshot.filtering(matching: "es")
        XCTAssertTrue(filtered.futures.contains("ES"))
        XCTAssertTrue(filtered.futures.contains("MES"))
        XCTAssertTrue(filtered.custom.isEmpty)
        XCTAssertTrue(filtered.mostUsed.isEmpty)
    }

    func testRiskRewardFormattingAndParsing() {
        XCTAssertEqual(AddTradeViewModel.formatRiskReward(Decimal(string: "2.35")!), "1 : 2.35")
        XCTAssertEqual(AddTradeViewModel.formatRiskReward(2), "1 : 2")
        XCTAssertEqual(AddTradeViewModel.parseOptionalRiskReward(""), nil)
        XCTAssertEqual(AddTradeViewModel.parseOptionalRiskReward("2.35"), Decimal(string: "2.35"))
        XCTAssertEqual(AddTradeViewModel.parseOptionalRiskReward("1 : 2.35"), Decimal(string: "2.35"))
        XCTAssertNil(AddTradeViewModel.parseOptionalRiskReward("abc"))
        XCTAssertEqual(AddTradeViewModel.normalizeSymbol("  es "), "ES")
    }

    func testInvalidRRFailsValidation() async {
        let cache = DetailPresentationCache()
        var dismissed = false
        let viewModel = AddTradeViewModel(
            trades: AddTradeStubRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: AddTradeFixtures.viewerID.rawValue),
            detailCache: cache,
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: { dismissed = true }
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .ready }
        viewModel.symbolText = "NQ"
        viewModel.pnlText = "10"
        viewModel.rrText = "not-a-ratio"
        viewModel.save()
        await waitFor { viewModel.fieldErrors[.rr] != nil }
        XCTAssertFalse(dismissed)
        XCTAssertEqual(viewModel.fieldErrors[.rr], "Enter a valid R:R")
    }

    func testMaxRrHiddenWhenPnLEmptyAndNoEarlyExit() {
        let viewModel = makeAddTradeViewModelForVisibility()
        viewModel.pnlText = ""
        viewModel.earlyExit = false
        XCTAssertFalse(viewModel.showsMaxRrReachedField)
    }

    func testMaxRrHiddenWhenPnLPositiveAndNoEarlyExit() {
        let viewModel = makeAddTradeViewModelForVisibility()
        viewModel.pnlText = "250"
        viewModel.earlyExit = false
        XCTAssertFalse(viewModel.showsMaxRrReachedField)
    }

    func testMaxRrHiddenWhenPnLZeroAndNoEarlyExit() {
        let viewModel = makeAddTradeViewModelForVisibility()
        viewModel.pnlText = "0"
        viewModel.earlyExit = false
        XCTAssertFalse(viewModel.showsMaxRrReachedField)
    }

    func testMaxRrShownWhenPnLNegativeAndNoEarlyExit() {
        let viewModel = makeAddTradeViewModelForVisibility()
        viewModel.pnlText = "-120"
        viewModel.earlyExit = false
        XCTAssertTrue(viewModel.showsMaxRrReachedField)
    }

    func testMaxRrShownWhenEarlyExitRegardlessOfPnL() {
        let viewModel = makeAddTradeViewModelForVisibility()
        viewModel.earlyExit = true
        for pnl in ["", "500", "0", "-50"] {
            viewModel.pnlText = pnl
            XCTAssertTrue(viewModel.showsMaxRrReachedField, "expected visible for pnl=\(pnl)")
        }
    }

    func testMaxRrTextPreservedWhenFieldHidden() {
        let viewModel = makeAddTradeViewModelForVisibility()
        viewModel.pnlText = "-100"
        viewModel.maxRrReachedText = "1.25"
        XCTAssertTrue(viewModel.showsMaxRrReachedField)
        viewModel.pnlText = "200"
        XCTAssertFalse(viewModel.showsMaxRrReachedField)
        XCTAssertEqual(viewModel.maxRrReachedText, "1.25")
    }

    private func makeAddTradeViewModelForVisibility() -> AddTradeViewModel {
        AddTradeViewModel(
            trades: AddTradeStubRepository(),
            feed: AddTradeStubFeedRepository(),
            session: AddTradeStubSession(userID: AddTradeFixtures.viewerID.rawValue),
            detailCache: DetailPresentationCache(),
            uploadService: AddTradeStubUpload(),
            objectStorage: AddTradeStubStorage(),
            onDismiss: {}
        )
    }

    private func waitFor(timeout: TimeInterval = 2, _ condition: @escaping () -> Bool) async {
        let start = Date()
        while !condition() {
            if Date().timeIntervalSince(start) > timeout {
                XCTFail("Timed out")
                return
            }
            try? await Task.sleep(nanoseconds: 20_000_000)
        }
    }
}

// MARK: - Stubs

private struct AddTradeStubSession: SessionProviding {
    let userID: String?
    var currentUserID: UserID? { get async { userID.map { UserID($0) } } }
    var accessToken: String? { get async { userID == nil ? nil : "token" } }
}

private final class AddTradeStubFeedRepository: FeedRepository, @unchecked Sendable {
    private(set) var attachCalls = 0
    var shouldFailAttach = false
    private var lastCreatedReel: Reel?

    func feed(scope: FeedScope, contentFilter: FeedContentFilter, page: PageRequest) async throws -> FeedPageResult {
        FeedPageResult(items: [], nextCursor: nil, embeddedTrades: [])
    }
    func post(id: PostID) async throws -> Post { throw AppError.unknown(message: "stub") }
    func posts(authoredBy profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Post> {
        CursorPage(items: [], nextCursor: nil)
    }
    func createPost(_ post: Post) async throws -> Post { post }
    func deletePost(id: PostID) async throws {}
    func comments(for postID: PostID, page: PageRequest) async throws -> CursorPage<Comment> {
        CursorPage(items: [], nextCursor: nil)
    }
    func addComment(_ comment: Comment) async throws -> Comment { comment }
    func setReaction(on item: FeedItem, kind: ReactionKind, isActive: Bool) async throws {}
    func stories(for viewer: ProfileID) async throws -> [Story] { [] }
    func createStory(userID: ProfileID, imageURL: String) async throws -> Story {
        Story(
            id: StoryID("stub-story"),
            authorProfileID: userID,
            media: MediaReference(id: imageURL, kind: .image, altText: nil),
            expiresAt: Date().addingTimeInterval(ActiveStorySemantics.window),
            createdAt: Date(),
            viewerHasSeen: false
        )
    }
    func reel(id: ReelID) async throws -> ReelLoadResult {
        guard let lastCreatedReel, lastCreatedReel.id == id else {
            throw AppError.unknown(message: "stub")
        }
        return ReelLoadResult(reel: lastCreatedReel, embeddedTrade: nil)
    }
    func reels(authoredBy profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Reel> {
        CursorPage(items: AddTradeFixtures.unattachedReels(owner: profileID), nextCursor: nil)
    }
    func profileReels(for profileID: ProfileID) async throws -> ProfileReelsResult {
        ProfileReelsResult(reels: AddTradeFixtures.unattachedReels(owner: profileID), embeddedTrades: [])
    }
    func createReel(_ reel: Reel) async throws -> Reel {
        lastCreatedReel = reel
        return reel
    }
    func unattachedReels(
        for profileID: ProfileID,
        limit: Int,
        includingReelID: ReelID?
    ) async throws -> [Reel] {
        Array(AddTradeFixtures.unattachedReels(owner: profileID).prefix(limit))
    }

    func tradeIDsWithAttachedReels(owner: ProfileID) async throws -> Set<TradeID> { [] }
    func attachReel(id: ReelID, to tradeID: TradeID) async throws {
        attachCalls += 1
        if shouldFailAttach {
            throw AppError.unknown(message: "attach failed")
        }
    }
    func tradeHasAttachedReel(_ tradeID: TradeID) async throws -> Bool { false }
}

private struct AddTradeStubUpload: UploadService {
    func upload(_ request: UploadRequest) async throws -> MediaReference {
        MediaReference(id: request.path, kind: .image, altText: nil)
    }
}

private struct AddTradeStubStorage: ObjectStorageProviding {
    func upload(bucket: String, path: String, data: Data, contentType: String, cacheControl: String? = nil) async throws -> String { path }
    func download(bucket: String, path: String) async throws -> Data { Data() }
    func delete(bucket: String, path: String) async throws {}
    func publicURL(bucket: String, path: String) -> URL? {
        URL(string: "https://example.com/\(path)")
    }

    func signedURL(bucket: String, path: String, expiresIn: Int) async throws -> URL {
        try await ObjectStorageTestSupport.signedURL(
            bucket: bucket,
            path: path,
            publicURL: publicURL(bucket: bucket, path: path)
        )
    }
}

extension AddTradeExperienceTests {
    static func visibilityMatrixAccounts(owner: ProfileID) -> [TradingAccount] {
        func account(
            id: String,
            name: String,
            canAddTrades: Bool,
            showInAccountDropdowns: Bool,
            mode: TradingAccountMode = .live,
            category: TradingAccountCategory = .personal
        ) -> TradingAccount {
            TradingAccount(
                id: TradingAccountID(id),
                ownerProfileID: owner,
                name: name,
                category: category,
                mode: mode,
                size: Money(amount: 50_000),
                isActive: true,
                canAddTrades: canAddTrades,
                showInAccountDropdowns: showInAccountDropdowns,
                accountNumber: "100"
            )
        }

        return [
            account(id: "acct-writable-on", name: "Writable ON", canAddTrades: true, showInAccountDropdowns: true),
            account(id: "acct-readonly-on", name: "Readonly ON", canAddTrades: false, showInAccountDropdowns: true),
            account(id: "acct-writable-off", name: "Writable OFF", canAddTrades: true, showInAccountDropdowns: false),
            account(id: "acct-readonly-off", name: "Readonly OFF", canAddTrades: false, showInAccountDropdowns: false),
            account(id: "acct-broker-on", name: "Broker ON", canAddTrades: true, showInAccountDropdowns: true),
            account(
                id: "acct-funded-on",
                name: "Funded ON",
                canAddTrades: true,
                showInAccountDropdowns: true,
                mode: .live,
                category: .propFirm
            ),
            account(
                id: "acct-eval-on",
                name: "Eval ON",
                canAddTrades: false,
                showInAccountDropdowns: true,
                mode: .evaluation,
                category: .propFirm
            ),
        ]
    }
}

private func makeInstrumentHistoryTrade(
    id: String,
    profileID: ProfileID,
    ticker: String,
    at: Date
) -> Trade {
    Trade(
        id: TradeID(id),
        ownerProfileID: profileID,
        accountID: nil,
        symbol: Symbol(ticker: ticker),
        side: .long,
        mode: .live,
        quantity: 1,
        entryPrice: 100,
        exitPrice: 101,
        entryAt: at,
        exitAt: at,
        realizedPnL: Money(amount: 1),
        riskReward: nil,
        points: nil,
        sessionLabel: nil,
        visibility: .private,
        publicCaption: nil,
        thumbnail: nil,
        createdAt: at,
        updatedAt: at
    )
}

private struct AddTradeVisibilityStubRepository: TradeRepository {
    let accounts: [TradingAccount]

    func trade(id: TradeID) async throws -> Trade { throw AppError.unknown(message: "stub") }
    func trades(ownedBy: ProfileID, accountID: TradingAccountID?, page: PageRequest, publicOnly: Bool) async throws -> CursorPage<Trade> {
        CursorPage(items: [], nextCursor: nil)
    }
    func trades(ownedBy: ProfileID, accountID: TradingAccountID?, entryFrom: Date, entryTo: Date, limit: Int) async throws -> [Trade] { [] }
    func save(_ draft: TradeDraft) async throws -> Trade { try await AddTradeStubRepository().save(draft) }
    func update(_ trade: Trade) async throws -> Trade { trade }
    func delete(id: TradeID) async throws {}
    func images(for tradeID: TradeID) async throws -> [TradeImage] { [] }
    func notes(for tradeID: TradeID) async throws -> [TradeNote] { [] }
    func statistics(for profileID: ProfileID, interval: DateIntervalValue) async throws -> TradeStatistics {
        TradeStatistics(tradeCount: 0, winCount: 0, lossCount: 0, totalPnL: Money(amount: 0), averagePnL: Money(amount: 0), averageRiskReward: nil, winRate: 0)
    }
    func accounts(for profileID: ProfileID) async throws -> [TradingAccount] { accounts }
}

private struct AddTradeStubRepository: TradeRepository {
    func trade(id: TradeID) async throws -> Trade { throw AppError.unknown(message: "stub") }
    func trades(ownedBy: ProfileID, accountID: TradingAccountID?, page: PageRequest, publicOnly: Bool) async throws -> CursorPage<Trade> {
        CursorPage(items: [], nextCursor: nil)
    }
    func trades(ownedBy: ProfileID, accountID: TradingAccountID?, entryFrom: Date, entryTo: Date, limit: Int) async throws -> [Trade] { [] }
    func save(_ draft: TradeDraft) async throws -> Trade {
        Trade(
            id: TradeID("saved"),
            ownerProfileID: ProfileID("user"),
            accountID: draft.accountID,
            symbol: draft.symbol,
            side: draft.side,
            mode: draft.mode,
            quantity: draft.quantity,
            entryPrice: draft.entryPrice,
            exitPrice: draft.exitPrice,
            entryAt: draft.entryAt,
            exitAt: draft.exitAt,
            realizedPnL: draft.realizedPnL,
            riskReward: draft.riskReward,
            points: draft.points,
            sessionLabel: draft.sessionLabel,
            visibility: draft.visibility,
            publicCaption: draft.publicCaption,
            thumbnail: nil,
            notePreview: draft.noteBody,
            createdAt: .now,
            updatedAt: .now
        )
    }
    func update(_ trade: Trade) async throws -> Trade { trade }
    func delete(id: TradeID) async throws {}
    func images(for tradeID: TradeID) async throws -> [TradeImage] { [] }
    func notes(for tradeID: TradeID) async throws -> [TradeNote] { [] }
    func statistics(for profileID: ProfileID, interval: DateIntervalValue) async throws -> TradeStatistics {
        TradeStatistics(tradeCount: 0, winCount: 0, lossCount: 0, totalPnL: Money(amount: 0), averagePnL: Money(amount: 0), averageRiskReward: nil, winRate: 0)
    }
    func accounts(for profileID: ProfileID) async throws -> [TradingAccount] {
        AddTradeFixtures.accounts(owner: profileID)
    }
}

private final class AddTradeSlowRepository: TradeRepository, @unchecked Sendable {
    private(set) var saveCalls = 0
    func trade(id: TradeID) async throws -> Trade { throw AppError.unknown(message: "stub") }
    func trades(ownedBy: ProfileID, accountID: TradingAccountID?, page: PageRequest, publicOnly: Bool) async throws -> CursorPage<Trade> {
        CursorPage(items: [], nextCursor: nil)
    }
    func trades(ownedBy: ProfileID, accountID: TradingAccountID?, entryFrom: Date, entryTo: Date, limit: Int) async throws -> [Trade] { [] }
    func save(_ draft: TradeDraft) async throws -> Trade {
        saveCalls += 1
        try await Task.sleep(nanoseconds: 80_000_000)
        return try await AddTradeStubRepository().save(draft)
    }
    func update(_ trade: Trade) async throws -> Trade { trade }
    func delete(id: TradeID) async throws {}
    func images(for tradeID: TradeID) async throws -> [TradeImage] { [] }
    func notes(for tradeID: TradeID) async throws -> [TradeNote] { [] }
    func statistics(for profileID: ProfileID, interval: DateIntervalValue) async throws -> TradeStatistics {
        TradeStatistics(tradeCount: 0, winCount: 0, lossCount: 0, totalPnL: Money(amount: 0), averagePnL: Money(amount: 0), averageRiskReward: nil, winRate: 0)
    }
    func accounts(for profileID: ProfileID) async throws -> [TradingAccount] {
        AddTradeFixtures.accounts(owner: profileID)
    }
}

private struct AddTradeFailingRepository: TradeRepository {
    func trade(id: TradeID) async throws -> Trade { throw AppError.unknown(message: "stub") }
    func trades(ownedBy: ProfileID, accountID: TradingAccountID?, page: PageRequest, publicOnly: Bool) async throws -> CursorPage<Trade> {
        CursorPage(items: [], nextCursor: nil)
    }
    func trades(ownedBy: ProfileID, accountID: TradingAccountID?, entryFrom: Date, entryTo: Date, limit: Int) async throws -> [Trade] { [] }
    func save(_ draft: TradeDraft) async throws -> Trade {
        throw AppError.unknown(message: "network down")
    }
    func update(_ trade: Trade) async throws -> Trade { trade }
    func delete(id: TradeID) async throws {}
    func images(for tradeID: TradeID) async throws -> [TradeImage] { [] }
    func notes(for tradeID: TradeID) async throws -> [TradeNote] { [] }
    func statistics(for profileID: ProfileID, interval: DateIntervalValue) async throws -> TradeStatistics {
        TradeStatistics(tradeCount: 0, winCount: 0, lossCount: 0, totalPnL: Money(amount: 0), averagePnL: Money(amount: 0), averageRiskReward: nil, winRate: 0)
    }
    func accounts(for profileID: ProfileID) async throws -> [TradingAccount] {
        AddTradeFixtures.accounts(owner: profileID)
    }
}
