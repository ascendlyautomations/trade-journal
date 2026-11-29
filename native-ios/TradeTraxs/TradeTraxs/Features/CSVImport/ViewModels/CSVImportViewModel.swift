import Foundation
import Observation
import OSLog
import UniformTypeIdentifiers

@Observable
@MainActor
final class CSVImportViewModel {
    enum Phase: Equatable {
        case chooseFile
        case parsing
        case mapping
        case preview
        case importing
        case result(CSVImportResult)
        case failed(String)
    }

    private let trades: any TradeRepository
    private let session: any SessionProviding
    private let detailCache: DetailPresentationCache
    private let uploadService: (any UploadService)?
    private let objectStorage: (any ObjectStorageProviding)?
    private let onDismiss: () -> Void

    private(set) var phase: Phase = .chooseFile
    private(set) var accounts: [TradingAccount] = []
    private(set) var selectedAccountID: TradingAccountID?
    private(set) var summary: CSVParseSummary?
    private(set) var columnMappings: [CSVColumnMapping] = []
    private(set) var isImporting = false
    private(set) var reviewTradeID: String?

    private var rawCSVText: String?
    private var sourceFileName: String = "import.csv"
    private var parseTask: Task<Void, Never>?
    private var importDraftOverlays: [String: CSVImportTradeDraftOverlay] = [:]

    init(
        trades: any TradeRepository,
        session: any SessionProviding,
        detailCache: DetailPresentationCache,
        uploadService: (any UploadService)? = nil,
        objectStorage: (any ObjectStorageProviding)? = nil,
        onDismiss: @escaping () -> Void
    ) {
        self.trades = trades
        self.session = session
        self.detailCache = detailCache
        self.uploadService = uploadService
        self.objectStorage = objectStorage
        self.onDismiss = onDismiss
    }

    var eligibleAccounts: [TradingAccount] {
        let tier = ownerProfileID.map { TradeEntryEntitlementGate.viewerTier(profileID: $0) } ?? .free
        let base = TradingAccountDropdownFilter.selectableForNewTrades(accounts) {
            TradeEntryEntitlementGate.accountAllowsNewTrade($0, viewerTier: tier)
        }
        let resolved = OwnerAccountDropdownSupport.resolvedAccounts(
            profileID: ownerProfileID,
            fallback: accounts
        )
        let byID = Dictionary(resolved.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        return base.map { byID[$0.id] ?? $0 }
    }

    var ownerProfileID: ProfileID? {
        accounts.first?.ownerProfileID
    }

    var selectedAccount: TradingAccount? {
        eligibleAccounts.first { $0.id == selectedAccountID } ?? eligibleAccounts.first
    }

    var importableTrades: [CSVParsedTrade] {
        summary?.trades.filter(\.isImportable) ?? []
    }

    var canImport: Bool {
        selectedAccount != nil
            && !importableTrades.isEmpty
            && !isImporting
            && (phase == .preview)
    }

    var acceptedContentTypes: [UTType] {
        var types: [UTType] = [.commaSeparatedText, .plainText, .data]
        if let csv = UTType(filenameExtension: "csv") {
            types.append(csv)
        }
        var seen = Set<String>()
        return types.filter { seen.insert($0.identifier).inserted }
    }

    func loadAccountsIfNeeded() {
        Task { await loadAccounts() }
    }

    func dismiss() {
        onDismiss()
    }

    func openManageAccounts() {
        // Profile Settings stack, preserve import cover until user returns via Create.
        NavigationCoordinatorProxy.openManageAccounts?()
    }

    func selectAccount(_ id: TradingAccountID) {
        selectedAccountID = id
        ExperienceHaptics.play(.selection)
        #if DEBUG
        print("[CSV_IMPORT] accountSelected accountID=\(id.rawValue)")
        #endif
    }

    func ingestPickedFile(data: Data, fileName: String) {
        parseTask?.cancel()
        phase = .parsing
        parseTask = Task {
            guard data.count <= 10 * 1_024 * 1_024 else {
                phase = .failed("CSV must be 10 MB or smaller.")
                return
            }
            guard let text = CSVTextDecoding.decode(from: data) else {
                phase = .failed("Unable to read this CSV file.")
                return
            }
            #if DEBUG
            CSVTextParser.logDecodedShape(byteCount: data.count, text: text)
            #endif
            rawCSVText = text
            sourceFileName = fileName.isEmpty ? "import.csv" : fileName
            print("[CSV] parser started")
            await parseCurrentText(mappings: nil)
        }
    }

    #if DEBUG
    func ingestFixtureText(_ text: String, fileName: String = "fixture.csv") {
        rawCSVText = text
        sourceFileName = fileName
        phase = .parsing
        Task { await parseCurrentText(mappings: nil) }
    }
    #endif

    func applyMappingsAndContinue() {
        guard columnMappings.contains(where: { $0.field != nil }) else { return }
        phase = .parsing
        Task { await parseCurrentText(mappings: columnMappings) }
    }

    func updateMapping(header: String, field: CSVLogicalField?) {
        guard let index = columnMappings.firstIndex(where: { $0.header == header }) else { return }
        // Keep unique field assignments.
        if let field {
            for i in columnMappings.indices where columnMappings[i].field == field {
                columnMappings[i].field = nil
            }
        }
        columnMappings[index].field = field
    }

    func updateTrade(_ trade: CSVParsedTrade) {
        guard var summary else { return }
        if let index = summary.trades.firstIndex(where: { $0.id == trade.id }) {
            var updated = trade
            if updated.symbol.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                updated.status = .invalid
            } else if !updated.warningMessages.isEmpty {
                updated.status = .needsReview
            } else {
                updated.status = .ready
            }
            summary.trades[index] = updated
            self.summary = summary
        }
        reviewTradeID = nil
    }

    func importPreviewDraft(for trade: CSVParsedTrade) -> TradeDraft? {
        guard let account = selectedAccount else { return nil }
        return CSVImportTradeDraftSupport.resolvedDraft(
            for: trade,
            account: account,
            overlay: importDraftOverlays[trade.id]
        )
    }

    func importPreviewScreenshotData(for tradeID: String) -> Data? {
        CSVImportTradeDraftSupport.pendingScreenshotData(
            tradeID: tradeID,
            overlay: importDraftOverlays[tradeID]
        )
    }

    func commitImportPreviewEdit(
        tradeID: String,
        draft: TradeDraft,
        screenshotData: Data?
    ) {
        importDraftOverlays[tradeID] = CSVImportTradeDraftOverlay(
            draft: draft,
            pendingScreenshotData: screenshotData,
            wasManuallyEdited: true
        )
        guard var summary else { return }
        if let index = summary.trades.firstIndex(where: { $0.id == tradeID }) {
            var updated = summary.trades[index]
            CSVImportTradeDraftSupport.syncParsedTrade(&updated, from: draft)
            summary.trades[index] = updated
            self.summary = summary
        }
        reviewTradeID = nil
    }

    func wasManuallyEdited(tradeID: String) -> Bool {
        importDraftOverlays[tradeID]?.wasManuallyEdited == true
    }

    func beginReview(_ trade: CSVParsedTrade) {
        reviewTradeID = trade.id
    }

    func cancelReview() {
        reviewTradeID = nil
    }

    func importTrades() {
        #if DEBUG
        print(
            "[CSV_IMPORT] confirmTapped trades=\(importableTrades.count) " +
                "accountID=\(selectedAccountID?.rawValue ?? "nil") canImport=\(canImport) " +
                "phase=\(String(describing: phase))"
        )
        #endif
        guard canImport, let account = selectedAccount else {
            #if DEBUG
            print(
                "[CSV_IMPORT] failed stage=confirmGuard canImport=\(canImport) " +
                    "account=\(selectedAccount != nil) importable=\(importableTrades.count)"
            )
            #endif
            if importableTrades.isEmpty {
                phase = .failed("No trades are ready to import.")
            }
            return
        }
        isImporting = true
        phase = .importing
        let tradesToImport = importableTrades
        #if DEBUG
        print(
            "[CSV_IMPORT] persistenceStarted trades=\(tradesToImport.count) " +
                "format=\(summary?.format.rawValue ?? "nil")"
        )
        #endif
        Task {
            do {
                var drafts = tradesToImport.map {
                    CSVImportTradeDraftSupport.resolvedDraft(
                        for: $0,
                        account: account,
                        overlay: importDraftOverlays[$0.id]
                    )
                }
                try await uploadPendingImportScreenshots(
                    trades: tradesToImport,
                    drafts: &drafts,
                    viewerID: account.ownerProfileID
                )
                #if DEBUG
                for draft in drafts where draft.exitAt != nil {
                    let seconds = draft.exitAt!.timeIntervalSince(draft.entryAt)
                    if seconds >= 14_400 {
                        print(
                            """
                            [CSV_IMPORT][HOLD_TRACE]
                            symbol=\(draft.symbol.ticker)
                            entryAt=\(draft.entryAt)
                            exitAt=\(draft.exitAt!)
                            durationSeconds=\(Int(seconds.rounded()))
                            """
                        )
                    }
                }
                #endif
                let count = try await trades.importCSVTrades(drafts, isInitialImport: true)
                guard count > 0 else {
                    throw AppError.unknown(message: "No trades were saved. Try again.")
                }
                #if DEBUG
                print("[CSV_IMPORT] cacheInvalidationStarted inserted=\(count)")
                #endif
                TradeJournalMutationStore.shared.noteBulkImport(
                    owner: account.ownerProfileID,
                    source: .csv,
                    persistedTradeCount: count
                )
                let skipped = (summary?.failedCount ?? 0)
                    + (summary?.trades.filter { $0.status == .invalid }.count ?? 0)
                let result = CSVImportResult(
                    importedCount: count,
                    netPnL: tradesToImport.reduce(0) { $0 + $1.realizedPnL },
                    skippedInvalidCount: skipped,
                    failureMessage: nil
                )
                ExperienceHaptics.play(.success)
                #if DEBUG
                print(
                    "[CSV_IMPORT] persistenceCompleted inserted=\(count) skipped=\(skipped) failed=0"
                )
                print("[CSV_IMPORT] completed")
                #endif
                phase = .result(result)
            } catch {
                ExperienceHaptics.play(.warning)
                #if DEBUG
                print("[CSV_IMPORT] failed stage=persistence error=\(UserFacingError.message(for: error))")
                #endif
                if ProLimitPresentation.presentUpgradeIfProGate(error) {
                    phase = .chooseFile
                } else {
                    phase = .failed(UserFacingError.message(for: error))
                }
            }
            isImporting = false
        }
    }

    func resetToChooser() {
        phase = .chooseFile
        summary = nil
        rawCSVText = nil
        columnMappings = []
        reviewTradeID = nil
        importDraftOverlays = [:]
    }

    func fail(_ message: String) {
        phase = .failed(message)
    }

    #if DEBUG
    /// Screenshot / UI-preview hook, seeds a parsed summary into preview phase.
    func applySummaryForScreenshot(_ summary: CSVParseSummary) {
        self.summary = summary
        if accounts.isEmpty {
            let owner = ProfileID("dev.csv.screenshots")
            accounts = PropFirmFixtures.accounts(owner: owner)
        }
        if selectedAccountID == nil {
            selectedAccountID = eligibleAccounts.first?.id
        }
        phase = .preview
    }

    /// Screenshot / UI-preview hook, seeds column mappings into mapping phase.
    func applyMappingsForScreenshot(_ mappings: [CSVColumnMapping]) {
        columnMappings = mappings
        phase = .mapping
    }
    #endif

    // MARK: - Private

    private func loadAccounts() async {
        guard let userID = await session.currentUserID else { return }
        let profileID = ProfileID(userID.rawValue)
        if profileID.rawValue.hasPrefix("dev.") {
            accounts = PropFirmFixtures.accounts(owner: profileID)
            SessionAccountsStore.shared.seed(accounts, for: profileID, detailCache: detailCache)
        } else {
            do {
                accounts = try await SessionAccountsStore.shared.accounts(
                    for: profileID,
                    detailCache: detailCache,
                    repository: trades,
                    requiresFullOwnerSnapshot: true
                )
            } catch {
                accounts = SessionAccountsStore.shared.cached(for: profileID)
                    ?? detailCache.accounts(for: profileID)
                    ?? []
            }
        }
        if selectedAccountID == nil {
            selectedAccountID = eligibleAccounts.first?.id
        }
        preselectAccountFromCSVIfPossible()
    }

    private func parseCurrentText(mappings: [CSVColumnMapping]?) async {
        guard let text = rawCSVText else {
            phase = .failed("No CSV loaded.")
            return
        }
        let fileName = sourceFileName
        let built: Result<CSVParseSummary, Error> = await Task.detached(priority: .userInitiated) {
            Result { try CSVTradeBuilder.build(fileName: fileName, text: text, mappings: mappings) }
        }.value

        switch built {
        case .failure(let error):
            phase = .failed(UserFacingError.message(for: error))
        case .success(let summary):
            self.summary = summary
            print("[CSV] rows parsed")
            print("[CSV] preview built")
            if summary.totalRows == 0 {
                phase = .failed("This CSV doesn't contain any trades.")
                return
            }
            if summary.successCount > 0 {
                if mappings == nil, CSVTradeBuilder.needsManualMapping(summary: summary) {
                    columnMappings = CSVHeaderAliases.suggestedMappings(for: summary.headers)
                    phase = .mapping
                } else {
                    print("[CSV] account mapping started")
                    preselectAccountFromCSVIfPossible()
                    phase = .preview
                    #if DEBUG
                    print(
                        "[CSV_IMPORT] mappingPresented importable=\(importableTrades.count) " +
                            "accountID=\(selectedAccountID?.rawValue ?? "nil")"
                    )
                    #endif
                }
            } else if mappings == nil, CSVTradeBuilder.needsManualMapping(summary: summary) {
                columnMappings = CSVHeaderAliases.suggestedMappings(for: summary.headers)
                phase = .mapping
            } else {
                phase = .failed(summary.failures.first?.reason ?? "This CSV format isn't supported.")
            }
        }
    }

    private func preselectAccountFromCSVIfPossible() {
        guard let name = summary?.trades.compactMap(\.csvAccountName).first?
            .trimmingCharacters(in: .whitespacesAndNewlines),
            !name.isEmpty
        else { return }
        if let match = eligibleAccounts.first(where: {
            $0.name.localizedCaseInsensitiveCompare(name) == .orderedSame
        }) {
            selectedAccountID = match.id
        }
    }

    static func draft(from trade: CSVParsedTrade, account: TradingAccount) -> TradeDraft {
        let sizeLabel = account.size.map { NSDecimalNumber(decimal: $0.amount).stringValue }
        let modeLabel: String = {
            switch account.category {
            case .propFirm:
                return account.mode == .funded ? "Funded" : "Eval"
            case .backtest:
                return "backtest"
            case .personal, .broker:
                return account.mode == .sim ? "Sim" : "Live"
            }
        }()
        let categoryLabel: String = {
            switch account.category {
            case .personal: return "Personal"
            case .broker: return "Broker"
            case .propFirm: return "Prop Firm"
            case .backtest: return "Backtest"
            }
        }()
        return TradeDraft(
            accountID: account.id,
            accountName: account.name,
            accountSizeLabel: sizeLabel,
            accountModeLabel: modeLabel,
            accountCategoryLabel: categoryLabel,
            ownerAccountNumber: account.accountNumber,
            ownerAccountCategory: account.category,
            ownerAccountMode: account.mode,
            symbol: Symbol(ticker: trade.symbol),
            side: trade.side,
            mode: account.mode == .sim ? .sim : .live,
            quantity: trade.quantity,
            entryPrice: trade.entryPrice,
            exitPrice: trade.exitPrice,
            entryAt: trade.entryAt,
            exitAt: trade.exitAt,
            realizedPnL: Money(amount: trade.realizedPnL),
            riskReward: trade.riskReward,
            points: trade.points,
            sessionLabel: trade.sessionLabel,
            strategy: trade.strategy,
            visibility: .private,
            publicCaption: nil,
            noteBody: trade.notes.isEmpty ? nil : trade.notes,
            durationSeconds: trade.durationSeconds,
            imageURL: nil,
            importSource: .csv
        )
    }

    private func uploadPendingImportScreenshots(
        trades: [CSVParsedTrade],
        drafts: inout [TradeDraft],
        viewerID: ProfileID
    ) async throws {
        guard let uploadService, let objectStorage else { return }
        for (trade, index) in zip(trades, drafts.indices) {
            guard drafts[index].imageURL == nil,
                  let data = importDraftOverlays[trade.id]?.pendingScreenshotData
            else { continue }
            let path = StorageOptimizedMedia.objectPath(
                prefix: viewerID.rawValue,
                fileExtension: MediaImagePreparation.fileExtension(forUploadData: data)
            )
            let reference = try await uploadService.upload(
                UploadRequest(
                    bucket: StorageBucket.screenshots.rawValue,
                    path: path,
                    data: data,
                    contentType: MediaImagePreparation.contentType(forUploadData: data),
                    purpose: .tradeScreenshot
                )
            )
            let publicURL = objectStorage.publicURL(
                bucket: StorageBucket.screenshots.rawValue,
                path: reference.id
            )?.absoluteString ?? reference.id
            drafts[index].imageURL = publicURL
        }
    }
}

/// Soft bridge so CSV import can open Manage Accounts without coupling to AppRoot.
enum NavigationCoordinatorProxy {
    @MainActor static var openManageAccounts: (() -> Void)?
}
