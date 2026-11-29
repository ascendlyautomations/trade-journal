import Foundation
import Observation

@Observable
@MainActor
final class BrokerIntegrationsViewModel {
    enum Phase: Equatable {
        case idle
        case loaded
    }

    enum BrokerProviderLoadPhase: Equatable {
        case idle
        case loading
        case loaded
        case failed(String)
    }

    private(set) var phase: Phase = .idle
    private(set) var tradovateLoadPhase: BrokerProviderLoadPhase = .idle
    private(set) var rithmicConnectionsLoadPhase: BrokerProviderLoadPhase = .idle
    private var refreshTask: Task<Void, Never>?
    private(set) var tradovateConnections: [TradovateConnectionSummary] = []
    private(set) var rithmicConnections: [TradovateConnectionSummary] = []
    enum RithmicConnectCapabilitiesPhase: Equatable {
        case loading
        case loaded
        case failed
    }

    private(set) var rithmicConnectCapabilities: RithmicConnectCapabilitiesResponse?
    private(set) var rithmicConnectCapabilitiesPhase: RithmicConnectCapabilitiesPhase = .loading
    private(set) var accountsByConnection: [String: [BrokerIntegrationAccount]] = [:]
    private(set) var pendingTradovateLinkByConnectionId: [String: BrokerConnectionPendingLinkPreference] = [:]
    private(set) var pendingTradovateLinkConfirmSignal: UInt64 = 0
    private(set) var isConnecting = false
    private(set) var isConnectingRithmic = false
    private(set) var isDisconnecting = false
    private var activeConnectTask: Task<Void, Never>?
    var showsTradovateEnvironmentPicker = false
    private var pendingTradovateReconnectConnectionId: String?

    var showsRithmicConnectSheet = false
    private(set) var rithmicSystemChoices: [String] = []
    var rithmicReconnectConnectionId: String?
    private(set) var rithmicImportReauthConnectionId: String?
    private(set) var rithmicImportReauthMappingId: String?

    var rithmicConnectSheetMode: RithmicConnectSheetMode {
        rithmicImportReauthMappingId == nil ? .connect : .importTrades
    }

    var rithmicSheetPrefilledUsername: String? {
        if let connectionId = rithmicImportReauthConnectionId ?? rithmicReconnectConnectionId {
            return rithmicConnections.first(where: { $0.id == connectionId })?.brokerLoginUsername
        }
        return nil
    }

    var rithmicSheetPrefilledSystemName: String? {
        if let connectionId = rithmicImportReauthConnectionId ?? rithmicReconnectConnectionId {
            return rithmicConnections.first(where: { $0.id == connectionId })?.providerDisplayName
        }
        return nil
    }

    var rithmicSheetLocksUsername: Bool {
        rithmicImportReauthMappingId != nil
            || (rithmicReconnectConnectionId != nil && rithmicSheetPrefilledUsername != nil)
    }

    var isBrokerConnectionMutationActive: Bool {
        isConnecting || isConnectingRithmic || isDisconnecting
    }
    private(set) var isRefreshingAccounts: Set<String> = []
    /// Connections whose broker-account discovery has finished for the current refresh pass.
    private var brokerAccountsLoadCompletedConnectionIds: Set<String> = []
    private(set) var importingMappingIds: Set<String> = []
    private(set) var actionMessage: String?
    private(set) var actionIsError = false
    private(set) var oauthErrorMessage: String?

    var pendingReviewTradeIDs: [TradeID] = []
    var showsReviewImportedTrades = false

    struct PendingTradovateImportPreview: Equatable, Sendable {
        var connectionId: String
        var mappingId: String
        var trades: [TradovateImportPreviewTrade]
    }

    var pendingTradovateImportPreview: PendingTradovateImportPreview?
    var showsTradovateImportPreview = false
    var isConfirmingTradovateImport = false
    var showsTradovateNoTradeHistorySheet = false

    struct ImportReconnectPrompt: Equatable, Sendable {
        var provider: BrokerIntegrationProvider
        var connectionId: String
        var mappingId: String
        /// Rithmic password entry on the existing mapping. Other reconnects use the connection reconnect flow.
        var usesImportPasswordReauth: Bool = false
        var tradovateSyncMode: TradovateSyncRequestMode = .preview
    }

    private(set) var importReconnectPrompt: ImportReconnectPrompt?
    private(set) var importRetryPrompt: ImportReconnectPrompt?

    /// Set after OAuth / Rithmic connect succeeds; cleared when the auto-link pass completes.
    private(set) var shouldAttemptAutoLinkPrompt = false
    /// Bumps after post-connect refresh so auto-link observers re-run when broker accounts settle.
    private(set) var autoLinkPromptSignal: UInt64 = 0
    private var postConnectAutoLinkDiscoveryTask: Task<Void, Never>?

    var isRithmicConnectUIAvailable: Bool {
        rithmicConnectCapabilitiesPhase == .loaded
            && rithmicConnectCapabilities?.showConnectUi == true
    }

    var isRithmicBrokerIntegrationVisible: Bool {
        isRithmicConnectUIAvailable
    }

    var visibleBrokerProviders: [BrokerIntegrationProvider] {
        BrokerIntegrationsCatalog.providers.filter { provider in
            switch provider {
            case .tradovate:
                return true
            case .rithmic:
                return isRithmicBrokerIntegrationVisible
            }
        }
    }

    /// Broker onboarding / connect pickers — Rithmic only when the server exposes dev connect UI.
    var showsRithmicBrokerOnboardingOption: Bool {
        isRithmicConnectUIAvailable
    }

    var hasActiveConnectedBroker: Bool {
        activeConnectedConnections().isEmpty == false
    }

    var unlinkedBrokerAccountsCount: Int {
        activeConnectedConnections().reduce(into: 0) { partial, connection in
            partial += accounts(for: connection.id).filter { !$0.hasTradetraxsMapping }.count
        }
    }

    /// Connected broker with every discovered account linked (or none discovered yet).
    var brokerOnboardingReadyToContinue: Bool {
        guard hasActiveConnectedBroker else { return false }
        return unlinkedBrokerAccountsCount == 0
    }

    func firstUnlinkedBrokerAccount(
        excludingMappingIDs: Set<String> = []
    ) -> (provider: BrokerIntegrationProvider, connectionId: String, account: BrokerIntegrationAccount)? {
        for connection in tradovateConnections.filter({ $0.isActiveForBrokerUI && $0.connected }) {
            if let account = accounts(for: connection.id).first(where: {
                !$0.hasTradetraxsMapping && !excludingMappingIDs.contains($0.id)
            }) {
                return (.tradovate, connection.id, account)
            }
        }
        if isRithmicBrokerIntegrationVisible {
            for connection in rithmicConnections.filter({ $0.isActiveForBrokerUI && $0.connected }) {
                if let account = accounts(for: connection.id).first(where: {
                    !$0.hasTradetraxsMapping && !excludingMappingIDs.contains($0.id)
                }) {
                    return (.rithmic, connection.id, account)
                }
            }
        }
        return nil
    }

    func noteBrokerConnectSucceededForAutoLink() {
        shouldAttemptAutoLinkPrompt = true
        autoLinkPromptSignal &+= 1
    }

    func clearAutoLinkPromptRequest() {
        shouldAttemptAutoLinkPrompt = false
    }

    var isRunningPostConnectAutoLinkDiscovery: Bool {
        postConnectAutoLinkDiscoveryTask != nil
    }

    /// Single entry for OAuth deep links and in-session callbacks: discover accounts, then auto-link.
    func finishBrokerConnectForAutoLinkDiscovery(presentConnectedMessage: Bool = false) async {
        noteBrokerConnectSucceededForAutoLink()
        if let postConnectAutoLinkDiscoveryTask {
            await postConnectAutoLinkDiscoveryTask.value
            if presentConnectedMessage {
                presentMessage("Tradovate connected.", error: false)
            }
            return
        }
        let task = Task { @MainActor in
            await self.runPostConnectAutoLinkDiscoveryPasses()
        }
        postConnectAutoLinkDiscoveryTask = task
        await task.value
        postConnectAutoLinkDiscoveryTask = nil
        if presentConnectedMessage {
            presentMessage("Tradovate connected.", error: false)
        }
    }

    private func runPostConnectAutoLinkDiscoveryPasses() async {
        let maxPasses = 16
        for pass in 0 ..< maxPasses {
            guard !Task.isCancelled else { return }
            await refreshAll(announceChange: pass == 0)
            guard shouldAttemptAutoLinkPrompt else { return }

            let active = activeConnectedConnections()
            let discoverySettled = active.isEmpty == false
                && !isDiscoveringBrokerAccountsAfterConnect
            let mappedAccounts = active.reduce(0) { $0 + accounts(for: $1.id).count }
            BrokerIntegrationDebugLog.postConnectDiscoveryPass(
                pass: pass,
                connectedConnections: active.count,
                mappedAccounts: mappedAccounts,
                discoverySettled: discoverySettled
            )

            if discoverySettled, mappedAccounts > 0 || pass >= maxPasses - 1 {
                autoLinkPromptSignal &+= 1
                pendingTradovateLinkConfirmSignal &+= 1
                return
            }
            try? await Task.sleep(nanoseconds: 400_000_000)
        }
        if shouldAttemptAutoLinkPrompt {
            autoLinkPromptSignal &+= 1
        }
    }

    /// True while a post-connect auto-link pass is still fetching broker-side accounts.
    var isDiscoveringBrokerAccountsAfterConnect: Bool {
        guard shouldAttemptAutoLinkPrompt else { return false }
        if !isRefreshingAccounts.isEmpty { return true }
        let active = activeConnectedConnections()
        guard !active.isEmpty else { return true }
        return active.contains { !brokerAccountsLoadCompletedConnectionIds.contains($0.id) }
    }

    var brokerAccountsDiscoveryBusy: Bool {
        !isRefreshingAccounts.isEmpty || isDiscoveringBrokerAccountsAfterConnect
    }

    private func activeConnectedConnections() -> [TradovateConnectionSummary] {
        let rithmic =
            isRithmicBrokerIntegrationVisible ? rithmicConnections : []
        return (tradovateConnections + rithmic).filter { $0.isActiveForBrokerUI && $0.connected }
    }

    private let broker: any BrokerIntegrationRepository
    private let trades: any TradeRepository
    private let manageAccounts: ManageAccountsViewModel
    private let session: any SessionProviding
    private let detailCache: DetailPresentationCache
    private let onOpenCSVImport: () -> Void

    init(
        broker: any BrokerIntegrationRepository,
        trades: any TradeRepository,
        manageAccounts: ManageAccountsViewModel,
        session: any SessionProviding,
        detailCache: DetailPresentationCache,
        onOpenCSVImport: @escaping () -> Void = {}
    ) {
        self.broker = broker
        self.trades = trades
        self.manageAccounts = manageAccounts
        self.session = session
        self.detailCache = detailCache
        self.onOpenCSVImport = onOpenCSVImport
    }

    func openTradovatePerformanceCSVImport() {
        onOpenCSVImport()
    }

    func loadIfNeeded() {
        guard phase == .idle else { return }
        Task { await refreshAll() }
    }

    func refreshAll(announceChange: Bool = true) async {
        if let refreshTask {
            await refreshTask.value
            return
        }
        let task = Task { await performRefreshAll(announceChange: announceChange) }
        refreshTask = task
        defer { refreshTask = nil }
        await task.value
    }

    private func performRefreshAll(announceChange: Bool) async {
        phase = .loaded
        importingMappingIds.removeAll()
        brokerAccountsLoadCompletedConnectionIds.removeAll()

        await withTaskGroup(of: Void.self) { group in
            group.addTask { await self.refreshTradovateConnections() }
            group.addTask { await self.refreshRithmicCapabilities() }
        }
        if isRithmicBrokerIntegrationVisible {
            await refreshRithmicConnections()
        } else {
            rithmicConnections = []
            rithmicConnectionsLoadPhase = .loaded
        }

        pruneStaleAccountsByConnection()
        reconcileImportPromptsWithPersistedState()
        if shouldAttemptAutoLinkPrompt {
            autoLinkPromptSignal &+= 1
        }
        if announceChange {
            noteBrokerIntegrationChanged()
        }
    }

    private func pruneStaleAccountsByConnection() {
        let validConnectionIds = Set(
            (tradovateConnections + rithmicConnections).map(\.id)
        )
        accountsByConnection = accountsByConnection.filter { validConnectionIds.contains($0.key) }
        pendingTradovateLinkByConnectionId = pendingTradovateLinkByConnectionId.filter {
            validConnectionIds.contains($0.key)
        }
    }

    func pendingTradovateLink(for connectionId: String) -> BrokerConnectionPendingLinkPreference? {
        pendingTradovateLinkByConnectionId[connectionId]
    }

    func tradovateConnectionHasNoBrokerAccounts(_ connectionId: String) -> Bool {
        guard tradovateConnections.contains(where: { $0.id == connectionId && $0.connected }) else {
            return false
        }
        return accounts(for: connectionId).isEmpty
    }

    func firstPendingTradovateLinkConfirmation(
        excludingBrokerMappingIDs: Set<String> = []
    ) -> (
        provider: BrokerIntegrationProvider,
        connectionId: String,
        account: BrokerIntegrationAccount,
        pending: BrokerConnectionPendingLinkPreference
    )? {
        for connection in tradovateConnections.filter({ $0.isActiveForBrokerUI && $0.connected }) {
            guard let pending = pendingTradovateLinkByConnectionId[connection.id] else { continue }
            guard let account = accounts(for: connection.id).first(where: {
                !$0.hasTradetraxsMapping && !excludingBrokerMappingIDs.contains($0.id)
            }) else {
                continue
            }
            return (.tradovate, connection.id, account, pending)
        }
        return nil
    }

    private func reconcileImportPromptsWithPersistedState() {
        func isValid(_ prompt: ImportReconnectPrompt?) -> Bool {
            guard let prompt else { return false }
            return accounts(for: prompt.connectionId).contains { $0.id == prompt.mappingId }
        }
        if !isValid(importReconnectPrompt) {
            importReconnectPrompt = nil
        }
        if !isValid(importRetryPrompt) {
            importRetryPrompt = nil
        }
        if let retry = importRetryPrompt, retry.provider == .tradovate, isValid(retry) {
            importReconnectPrompt = ImportReconnectPrompt(
                provider: retry.provider,
                connectionId: retry.connectionId,
                mappingId: retry.mappingId,
                tradovateSyncMode: retry.tradovateSyncMode
            )
            importRetryPrompt = nil
        }
    }

    private func refreshTradovateConnections() async {
        if tradovateConnections.isEmpty {
            tradovateLoadPhase = .loading
        }
        do {
            let response = try await broker.listTradovateConnections()
            tradovateConnections = response.connections
            BrokerIntegrationDebugLog.uiConnections(count: tradovateConnections.count)
            let active = tradovateConnections.filter(\.isActiveForBrokerUI).count
            BrokerIntegrationDebugLog.uiActiveConnections(count: active, connected: tradovateConnections.filter(\.connected).count)
            tradovateLoadPhase = .loaded
            await loadAccountsInParallel(
                provider: .tradovate,
                connections: tradovateConnections.filter(\.isActiveForBrokerUI),
                forceRefresh: shouldAttemptAutoLinkPrompt
            )
        } catch {
            let category = TradovateConnectionDiagnostics.safeFailureCategory(for: error)
            BrokerIntegrationDebugLog.tradovateLoadFailed(category: category)
            let message = UserFacingError.message(for: error)
            if tradovateConnections.isEmpty {
                tradovateLoadPhase = .failed(message)
            } else {
                tradovateLoadPhase = .loaded
                presentMessage(message, error: true)
            }
        }
    }

    private func refreshRithmicConnections() async {
        if rithmicConnections.isEmpty {
            rithmicConnectionsLoadPhase = .loading
        }
        do {
            let response = try await broker.listRithmicConnections()
            rithmicConnections = response.connections
            rithmicConnectionsLoadPhase = .loaded
            await loadAccountsInParallel(
                provider: .rithmic,
                connections: rithmicConnections.filter(\.isActiveForBrokerUI),
                forceRefresh: shouldAttemptAutoLinkPrompt
            )
        } catch {
            let message = UserFacingError.message(for: error)
            if rithmicConnections.isEmpty {
                rithmicConnectionsLoadPhase = .failed(message)
            } else {
                rithmicConnectionsLoadPhase = .loaded
                presentMessage(message, error: true)
            }
        }
    }

    private func refreshRithmicCapabilities() async {
        if rithmicConnectCapabilitiesPhase != .loaded {
            rithmicConnectCapabilitiesPhase = .loading
        }
        do {
            rithmicConnectCapabilities = try await broker.fetchRithmicConnectCapabilities()
            rithmicConnectCapabilitiesPhase = .loaded
        } catch {
            rithmicConnectCapabilities = nil
            rithmicConnectCapabilitiesPhase = .failed
        }
    }

    private func loadAccountsInParallel(
        provider: BrokerIntegrationProvider,
        connections: [TradovateConnectionSummary],
        forceRefresh: Bool
    ) async {
        await withTaskGroup(of: Void.self) { group in
            for connection in connections {
                group.addTask {
                    await self.loadAccounts(
                        provider: provider,
                        connectionId: connection.id,
                        forceRefresh: forceRefresh
                    )
                }
            }
        }
    }

    /// Providers offered in compact connect pickers (dashboard `+`, onboarding).
    var connectSheetProviders: [BrokerIntegrationProvider] {
        BrokerIntegrationsCatalog.providers.filter { provider in
            switch provider {
            case .tradovate:
                return true
            case .rithmic:
                return showsRithmicBrokerOnboardingOption
            }
        }
    }

    func isConnectDisabled(for provider: BrokerIntegrationProvider) -> Bool {
        if isBrokerConnectionMutationActive { return true }
        if provider == .rithmic, !isRithmicConnectUIAvailable { return true }
        return false
    }

    func beginConnect(for provider: BrokerIntegrationProvider, flowSource: String = "brokerIntegrations") {
        BrokerConnectFlowDebugLog.stage("providerSelected", source: flowSource, detail: provider.rawValue)
        switch provider {
        case .tradovate:
            promptConnectTradovate(flowSource: flowSource)
        case .rithmic:
            presentRithmicConnect()
        }
    }

    func promptConnectTradovate(
        reconnectConnectionId: String? = nil,
        flowSource: String = "brokerIntegrations"
    ) {
        guard !isBrokerConnectionMutationActive else {
            BrokerConnectFlowDebugLog.stage("environmentPicker.skipped", source: flowSource, detail: "mutationActive")
            return
        }
        pendingTradovateReconnectConnectionId = reconnectConnectionId
        showsTradovateEnvironmentPicker = true
        BrokerConnectFlowDebugLog.stage("environmentPicker.requested", source: flowSource, detail: nil)
    }

    func connectTradovateWithEnvironment(_ apiEnvironment: String, flowSource: String = "brokerIntegrations") {
        BrokerConnectFlowDebugLog.stage("environmentPicker.selected", source: flowSource, detail: apiEnvironment)
        showsTradovateEnvironmentPicker = false
        connectTradovate(
            reconnectConnectionId: pendingTradovateReconnectConnectionId,
            apiEnvironment: apiEnvironment,
            flowSource: flowSource
        )
    }

    func connectTradovate(
        reconnectConnectionId: String? = nil,
        apiEnvironment: String? = nil,
        flowSource: String = "brokerIntegrations"
    ) {
        guard !isBrokerConnectionMutationActive else {
            BrokerConnectFlowDebugLog.stage("oauth.skipped", source: flowSource, detail: "mutationActive")
            return
        }
        BrokerConnectFlowDebugLog.stage("oauth.begin", source: flowSource, detail: apiEnvironment)
        BrokerOAuthDebugLog.tap()
        activeConnectTask?.cancel()
        activeConnectTask = Task {
            isConnecting = true
            oauthErrorMessage = nil
            defer {
                isConnecting = false
                activeConnectTask = nil
            }
            do {
                BrokerConnectFlowDebugLog.stage("authorize.fetch", source: flowSource, detail: nil)
                let url = try await broker.beginTradovateNativeOAuth(
                    reconnectConnectionId: reconnectConnectionId,
                    apiEnvironment: apiEnvironment
                )
                BrokerConnectFlowDebugLog.stage("authorize.urlReceived", source: flowSource, detail: "valid")
                BrokerConnectFlowDebugLog.stage("webAuth.present", source: flowSource, detail: nil)
                let outcome = await TradovateBrokerOAuthSession.connect(authorizeURL: url)
                guard !Task.isCancelled else { return }
                switch outcome {
                case .success:
                    BrokerConnectFlowDebugLog.stage("webAuth.success", source: flowSource, detail: nil)
                    oauthErrorMessage = nil
                    await finishBrokerConnectForAutoLinkDiscovery(presentConnectedMessage: true)
                case .cancelled:
                    BrokerConnectFlowDebugLog.stage("webAuth.cancelled", source: flowSource, detail: nil)
                    break
                case .error(let reason):
                    BrokerConnectFlowDebugLog.stage("webAuth.error", source: flowSource, detail: reason)
                    oauthErrorMessage = reason ?? "Tradovate connection failed."
                }
            } catch {
                if !Task.isCancelled {
                    BrokerConnectFlowDebugLog.stage("authorize.error", source: flowSource, detail: UserFacingError.message(for: error))
                    oauthErrorMessage = UserFacingError.message(for: error)
                }
            }
        }
    }

    func presentRithmicConnect(reconnectConnectionId: String? = nil) {
        guard isRithmicConnectUIAvailable, !isBrokerConnectionMutationActive else { return }
        rithmicImportReauthConnectionId = nil
        rithmicImportReauthMappingId = nil
        rithmicReconnectConnectionId = reconnectConnectionId
        if reconnectConnectionId == nil {
            rithmicSystemChoices = []
        }
        showsRithmicConnectSheet = true
    }

    func presentRithmicImportReauth(connectionId: String, mappingId: String) {
        guard !isBrokerConnectionMutationActive else { return }
        rithmicImportReauthConnectionId = connectionId
        rithmicImportReauthMappingId = mappingId
        rithmicReconnectConnectionId = nil
        rithmicSystemChoices = []
        showsRithmicConnectSheet = true
    }

    func submitRithmicConnect(username: String, password: String, systemName: String?) async {
        guard !isBrokerConnectionMutationActive else { return }
        if let connectionId = rithmicImportReauthConnectionId,
           let mappingId = rithmicImportReauthMappingId
        {
            await submitRithmicImportReauth(
                connectionId: connectionId,
                mappingId: mappingId,
                password: password
            )
            return
        }
        isConnectingRithmic = true
        defer { isConnectingRithmic = false }
        do {
            let outcome = try await broker.connectRithmic(
                username: username,
                password: password,
                systemName: systemName,
                reconnectConnectionId: rithmicReconnectConnectionId
            )
            switch outcome {
            case .systemSelectionRequired(let names, let message):
                rithmicSystemChoices = names
                presentMessage(message, error: false)
            case .connected:
                let reconnectedConnectionId = rithmicReconnectConnectionId
                rithmicSystemChoices = []
                rithmicReconnectConnectionId = nil
                showsRithmicConnectSheet = false
                await finishBrokerConnectForAutoLinkDiscovery()
                if await resumeBrokerImportAfterRithmicReconnect(reconnectedConnectionId: reconnectedConnectionId) {
                    return
                }
                presentMessage("Rithmic connected.", error: false)
            }
        } catch {
            presentMessage(UserFacingError.message(for: error), error: true)
        }
    }

    private func submitRithmicImportReauth(
        connectionId: String,
        mappingId: String,
        password: String
    ) async {
        isConnectingRithmic = true
        defer { isConnectingRithmic = false }
        do {
            let response = try await broker.syncRithmicAccount(
                connectionId: connectionId,
                mappingId: mappingId,
                password: password
            )
            accountsByConnection[connectionId] = response.accounts
            if response.summary.ok {
                rithmicImportReauthConnectionId = nil
                rithmicImportReauthMappingId = nil
                showsRithmicConnectSheet = false
                await applyImportSyncResponse(
                    response,
                    provider: .rithmic,
                    connectionId: connectionId,
                    mappingId: mappingId
                )
            } else {
                handleImportSyncFailure(
                    response,
                    provider: .rithmic,
                    connectionId: connectionId,
                    mappingId: mappingId
                )
            }
        } catch {
            importReconnectPrompt = nil
            importRetryPrompt = ImportReconnectPrompt(
                provider: .rithmic,
                connectionId: connectionId,
                mappingId: mappingId
            )
            presentMessage(BrokerSyncPresentation.temporaryFailureMessage(), error: true)
        }
    }

    func clearRithmicSheetStateOnDismiss() {
        rithmicImportReauthConnectionId = nil
        rithmicImportReauthMappingId = nil
        rithmicReconnectConnectionId = nil
        rithmicSystemChoices = []
    }

    func disconnect(provider: BrokerIntegrationProvider, connectionId: String) async {
        guard !isBrokerConnectionMutationActive else { return }
        isDisconnecting = true
        defer { isDisconnecting = false }
        do {
            switch provider {
            case .tradovate:
                try await broker.disconnectTradovate(connectionId: connectionId)
            case .rithmic:
                try await broker.disconnectRithmic(connectionId: connectionId)
            }
            accountsByConnection[connectionId] = nil
            await refreshAll()
            let label = provider == .tradovate ? "Tradovate" : "Rithmic"
            presentMessage("\(label) disconnected. Your trades and accounts were kept.", error: false)
        } catch {
            presentMessage(UserFacingError.message(for: error), error: true)
        }
    }

    func loadAccounts(provider: BrokerIntegrationProvider, connectionId: String, forceRefresh: Bool) async {
        isRefreshingAccounts.insert(connectionId)
        defer {
            isRefreshingAccounts.remove(connectionId)
            brokerAccountsLoadCompletedConnectionIds.insert(connectionId)
        }
        do {
            let payload: TradovateConnectionAccountsResponse
            switch provider {
            case .tradovate:
                payload = try await broker.listTradovateAccounts(connectionId: connectionId, forceRefresh: forceRefresh)
            case .rithmic:
                payload = try await broker.listRithmicAccounts(connectionId: connectionId)
            }
            accountsByConnection[connectionId] = payload.accounts
            if provider == .tradovate {
                if let pending = payload.pendingLink {
                    pendingTradovateLinkByConnectionId[connectionId] = pending
                } else {
                    pendingTradovateLinkByConnectionId[connectionId] = nil
                }
                if !payload.accounts.isEmpty {
                    pendingTradovateLinkConfirmSignal &+= 1
                }
            }
        } catch {
            presentMessage(UserFacingError.message(for: error), error: true)
        }
    }

    func setTradovatePendingLink(
        connectionId: String,
        tradetraxsAccountId: TradingAccountID
    ) async -> Bool {
        do {
            let pending = try await broker.setTradovatePendingLink(
                connectionId: connectionId,
                tradetraxsAccountId: tradetraxsAccountId.rawValue
            )
            pendingTradovateLinkByConnectionId[connectionId] = pending
            noteBrokerIntegrationChanged()
            presentMessage("Saved your TradeTraxs account for when Tradovate accounts appear.", error: false)
            return true
        } catch {
            presentMessage(UserFacingError.message(for: error), error: true)
            return false
        }
    }

    func createTradovatePendingLink(
        connectionId: String,
        draft: TradingAccountDraft,
        livePersonalDrawdown: LivePersonalDrawdownConfig?
    ) async -> Bool {
        do {
            let pending = try await broker.createTradovatePendingLink(
                connectionId: connectionId,
                draft: draft
            )
            pendingTradovateLinkByConnectionId[connectionId] = pending
            if let livePersonalDrawdown {
                _ = await manageAccounts.applyLivePersonalDrawdown(
                    accountID: TradingAccountID(pending.tradetraxsAccountId),
                    config: livePersonalDrawdown
                )
            }
            await refreshCanonicalAccounts()
            noteBrokerIntegrationChanged()
            presentMessage("Created your TradeTraxs account for future linking.", error: false)
            return true
        } catch {
            presentMessage(UserFacingError.message(for: error), error: true)
            return false
        }
    }

    func clearTradovatePendingLink(connectionId: String) async {
        do {
            try await broker.clearTradovatePendingLink(connectionId: connectionId)
            pendingTradovateLinkByConnectionId[connectionId] = nil
        } catch {
            presentMessage(UserFacingError.message(for: error), error: true)
        }
    }

    func confirmPendingTradovateLink(
        connectionId: String,
        brokerAccount: BrokerIntegrationAccount,
        tradetraxsAccountId: TradingAccountID
    ) async -> Bool {
        let linked = await linkExisting(
            provider: .tradovate,
            connectionId: connectionId,
            brokerAccount: brokerAccount,
            tradetraxsAccountId: tradetraxsAccountId
        )
        if linked {
            pendingTradovateLinkByConnectionId[connectionId] = nil
        }
        return linked
    }

    func accounts(for connectionId: String) -> [BrokerIntegrationAccount] {
        accountsByConnection[connectionId] ?? []
    }

    func linkExisting(
        provider: BrokerIntegrationProvider,
        connectionId: String,
        brokerAccount: BrokerIntegrationAccount,
        tradetraxsAccountId: TradingAccountID
    ) async -> Bool {
        do {
            let response: BrokerLinkAccountsResponse
            switch provider {
            case .tradovate:
                response = try await broker.linkTradovateAccount(
                    connectionId: connectionId,
                    brokerIntegrationAccountId: brokerAccount.id,
                    tradetraxsAccountId: tradetraxsAccountId.rawValue
                )
            case .rithmic:
                response = try await broker.linkRithmicAccount(
                    connectionId: connectionId,
                    brokerIntegrationAccountId: brokerAccount.id,
                    tradetraxsAccountId: tradetraxsAccountId.rawValue
                )
            }
            accountsByConnection[connectionId] = response.accounts
            await refreshCanonicalAccounts()
            noteBrokerIntegrationChanged()
            presentMessage("Account linked.", error: false)
            return true
        } catch {
            presentMessage(UserFacingError.message(for: error), error: true)
            return false
        }
    }

    func createAndLink(
        provider: BrokerIntegrationProvider,
        connectionId: String,
        brokerAccount: BrokerIntegrationAccount,
        draft: TradingAccountDraft,
        livePersonalDrawdown: LivePersonalDrawdownConfig? = nil
    ) async -> Bool {
        do {
            let response: BrokerLinkAccountsResponse
            switch provider {
            case .tradovate:
                response = try await broker.createAndLinkTradovateAccount(
                    connectionId: connectionId,
                    brokerIntegrationAccountId: brokerAccount.id,
                    draft: draft
                )
            case .rithmic:
                response = try await broker.createAndLinkRithmicAccount(
                    connectionId: connectionId,
                    brokerIntegrationAccountId: brokerAccount.id,
                    draft: draft
                )
            }
            accountsByConnection[connectionId] = response.accounts
            await refreshCanonicalAccounts()
            noteBrokerIntegrationChanged()
            if let livePersonalDrawdown,
               let accountIDRaw = response.tradetraxsAccountId
            {
                _ = await manageAccounts.applyLivePersonalDrawdown(
                    accountID: TradingAccountID(accountIDRaw),
                    config: livePersonalDrawdown
                )
            }
            presentMessage("Trading account created and linked.", error: false)
            return true
        } catch {
            presentMessage(UserFacingError.message(for: error), error: true)
            return false
        }
    }

    func importTrades(provider: BrokerIntegrationProvider, connectionId: String, mappingId: String) async {
        importingMappingIds.insert(mappingId)
        defer { importingMappingIds.remove(mappingId) }
        do {
            switch provider {
            case .tradovate:
                let response = try await broker.syncTradovateAccount(
                    connectionId: connectionId,
                    mappingId: mappingId,
                    mode: .preview
                )
                BrokerSyncDebugLog.syncReport(
                    provider: provider,
                    connectionID: connectionId,
                    accountMappingID: mappingId,
                    response: response
                )
                if response.summary.ok {
                    importReconnectPrompt = nil
                    importRetryPrompt = nil
                    if BrokerSyncFailureResolution.isNoAvailableTradeHistory(response) {
                        showsTradovateNoTradeHistorySheet = true
                        return
                    }
                    let previews = response.summary.importPreviewTrades
                    if previews.isEmpty {
                        presentMessage("No new trades to import.", error: false)
                    } else {
                        pendingTradovateImportPreview = PendingTradovateImportPreview(
                            connectionId: connectionId,
                            mappingId: mappingId,
                            trades: previews
                        )
                        showsTradovateImportPreview = true
                    }
                } else {
                    handleImportSyncFailure(
                        response,
                        provider: provider,
                        connectionId: connectionId,
                        mappingId: mappingId,
                        tradovateSyncMode: .preview
                    )
                }
            case .rithmic:
                let response = try await broker.syncRithmicAccount(
                    connectionId: connectionId,
                    mappingId: mappingId,
                    password: nil
                )
                BrokerSyncDebugLog.syncReport(
                    provider: provider,
                    connectionID: connectionId,
                    accountMappingID: mappingId,
                    response: response
                )
                await applyImportSyncResponse(
                    response,
                    provider: provider,
                    connectionId: connectionId,
                    mappingId: mappingId
                )
            }
        } catch {
            assignImportFailurePromptsAfterTransportError(
                provider: provider,
                connectionId: connectionId,
                mappingId: mappingId,
                tradovateSyncMode: .preview
            )
            presentMessage(BrokerSyncPresentation.temporaryFailureMessage(), error: true)
        }
    }

    func confirmTradovateImportFromPreview() async {
        guard let pending = pendingTradovateImportPreview else { return }
        isConfirmingTradovateImport = true
        importingMappingIds.insert(pending.mappingId)
        defer {
            isConfirmingTradovateImport = false
            importingMappingIds.remove(pending.mappingId)
        }
        do {
            let response = try await broker.syncTradovateAccount(
                connectionId: pending.connectionId,
                mappingId: pending.mappingId,
                mode: .import
            )
            BrokerSyncDebugLog.syncReport(
                provider: .tradovate,
                connectionID: pending.connectionId,
                accountMappingID: pending.mappingId,
                response: response
            )
            showsTradovateImportPreview = false
            pendingTradovateImportPreview = nil
            await applyImportSyncResponse(
                response,
                provider: .tradovate,
                connectionId: pending.connectionId,
                mappingId: pending.mappingId
            )
        } catch {
            assignImportFailurePromptsAfterTransportError(
                provider: .tradovate,
                connectionId: pending.connectionId,
                mappingId: pending.mappingId,
                tradovateSyncMode: .import
            )
            presentMessage(BrokerSyncPresentation.temporaryFailureMessage(), error: true)
        }
    }

    func cancelTradovateImportPreview() {
        showsTradovateImportPreview = false
        if let pending = pendingTradovateImportPreview {
            Task {
                _ = try? await broker.syncTradovateAccount(
                    connectionId: pending.connectionId,
                    mappingId: pending.mappingId,
                    mode: .cancelPreview
                )
            }
        }
        pendingTradovateImportPreview = nil
    }

    func reconnectBrokerImport(from prompt: ImportReconnectPrompt) {
        switch prompt.provider {
        case .tradovate:
            Task {
                await reconnectTradovateAndImport(
                    connectionId: prompt.connectionId,
                    mappingId: prompt.mappingId
                )
            }
        case .rithmic:
            if prompt.usesImportPasswordReauth || !isRithmicConnectUIAvailable {
                presentRithmicImportReauth(
                    connectionId: prompt.connectionId,
                    mappingId: prompt.mappingId
                )
            } else {
                presentRithmicConnect(reconnectConnectionId: prompt.connectionId)
            }
        }
    }

    /// Retries the import that failed with reconnect-required after Rithmic reconnect on the same connection.
    @discardableResult
    private func resumeBrokerImportAfterRithmicReconnect(reconnectedConnectionId: String?) async -> Bool {
        guard let prompt = importReconnectPrompt,
              prompt.provider == .rithmic,
              reconnectedConnectionId == prompt.connectionId
        else { return false }
        await importTrades(
            provider: .rithmic,
            connectionId: prompt.connectionId,
            mappingId: prompt.mappingId
        )
        return true
    }

    func reconnectTradovateAndImport(
        connectionId: String,
        mappingId: String,
        fallbackSyncMode: TradovateSyncRequestMode = .preview
    ) async {
        importingMappingIds.insert(mappingId)
        defer { importingMappingIds.remove(mappingId) }
        let syncMode = importReconnectPrompt?.tradovateSyncMode ?? fallbackSyncMode
        let outcome = await BrokerTradovateReconnectImport.reconnectAndSync(
            broker: broker,
            connectionId: connectionId,
            mappingId: mappingId,
            syncMode: syncMode
        )
        switch outcome {
        case .cancelled:
            break
        case .oauthFailed(let message):
            presentMessage(message ?? "Tradovate connection failed.", error: true)
        case .syncUnavailable:
            importRetryPrompt = nil
            importReconnectPrompt = ImportReconnectPrompt(
                provider: .tradovate,
                connectionId: connectionId,
                mappingId: mappingId,
                tradovateSyncMode: syncMode
            )
            presentMessage(BrokerSyncPresentation.temporaryFailureMessage(), error: true)
        case .syncCompleted(let response):
            await refreshAll()
            if syncMode == .preview {
                if response.summary.ok {
                    importReconnectPrompt = nil
                    importRetryPrompt = nil
                    if BrokerSyncFailureResolution.isNoAvailableTradeHistory(response) {
                        showsTradovateNoTradeHistorySheet = true
                        return
                    }
                    let previews = response.summary.importPreviewTrades
                    if previews.isEmpty {
                        presentMessage("No new trades to import.", error: false)
                    } else {
                        pendingTradovateImportPreview = PendingTradovateImportPreview(
                            connectionId: connectionId,
                            mappingId: mappingId,
                            trades: previews
                        )
                        showsTradovateImportPreview = true
                    }
                } else {
                    handleImportSyncFailure(
                        response,
                        provider: .tradovate,
                        connectionId: connectionId,
                        mappingId: mappingId,
                        tradovateSyncMode: .preview
                    )
                }
            } else {
                await applyImportSyncResponse(
                    response,
                    provider: .tradovate,
                    connectionId: connectionId,
                    mappingId: mappingId
                )
            }
        }
    }

    private func applyImportSyncResponse(
        _ response: TradovateAccountSyncResponse,
        provider: BrokerIntegrationProvider,
        connectionId: String,
        mappingId: String
    ) async {
        if !response.accounts.isEmpty {
            accountsByConnection[connectionId] = response.accounts
        }
        if response.summary.ok {
            importReconnectPrompt = nil
            importRetryPrompt = nil
            if BrokerSyncFailureResolution.isNoAvailableTradeHistory(response) {
                showsTradovateNoTradeHistorySheet = true
                return
            }
            let partialSync =
                response.summary.status == "partial"
                || response.summary.errorCode == "import_partial"
            if let userID = await session.currentUserID {
                let owner = ProfileID(userID.rawValue)
                let reconciliation = await BrokerImportReconciliation.apply(
                    owner: owner,
                    summary: response.summary,
                    tradesRepository: trades,
                    detailCache: detailCache
                )
                let count = reconciliation.authoritativeNewImportCount
                noteBrokerIntegrationChanged()
                let resultMessage = partialSync
                    ? BrokerSyncPresentation.partialImportMessage()
                    : BrokerIntegrationDisplay.importResultMessage(newTradeCount: count)
                presentMessage(resultMessage, error: partialSync)
                if !reconciliation.newTradeIDs.isEmpty {
                    pendingReviewTradeIDs = reconciliation.newTradeIDs
                    showsReviewImportedTrades = true
                }
            } else {
                noteBrokerIntegrationChanged()
                let resultMessage = partialSync
                    ? BrokerSyncPresentation.partialImportMessage()
                    : BrokerIntegrationDisplay.importResultMessage(
                        newTradeCount: response.summary.authoritativeNewImportCount
                    )
                presentMessage(resultMessage, error: partialSync)
            }
            return
        }
        handleImportSyncFailure(
            response,
            provider: provider,
            connectionId: connectionId,
            mappingId: mappingId,
            tradovateSyncMode: .import
        )
    }

    private func handleImportSyncFailure(
        _ response: TradovateAccountSyncResponse,
        provider: BrokerIntegrationProvider,
        connectionId: String,
        mappingId: String,
        tradovateSyncMode: TradovateSyncRequestMode = .preview
    ) {
        let resolution = BrokerSyncFailureResolution.from(response)
        let message = BrokerSyncPresentation.message(
            for: response,
            provider: provider,
            resolution: resolution
        )
        switch resolution {
        case .reconnectRequired:
            assignImportReconnectPrompt(
                provider: provider,
                connectionId: connectionId,
                mappingId: mappingId,
                response: response,
                tradovateSyncMode: tradovateSyncMode
            )
            presentMessage(message, error: true)
        case .retryable:
            if provider == .tradovate {
                assignImportReconnectPrompt(
                    provider: provider,
                    connectionId: connectionId,
                    mappingId: mappingId,
                    response: response,
                    tradovateSyncMode: tradovateSyncMode
                )
            } else {
                importReconnectPrompt = nil
                importRetryPrompt = ImportReconnectPrompt(
                    provider: provider,
                    connectionId: connectionId,
                    mappingId: mappingId
                )
            }
            presentMessage(message, error: true)
        case .noAvailableTradeHistory:
            importReconnectPrompt = nil
            importRetryPrompt = nil
            showsTradovateNoTradeHistorySheet = true
        case .success, .importFailed:
            if provider == .tradovate {
                assignImportReconnectPrompt(
                    provider: provider,
                    connectionId: connectionId,
                    mappingId: mappingId,
                    response: response,
                    tradovateSyncMode: tradovateSyncMode
                )
                presentMessage(message, error: true)
            } else {
                importReconnectPrompt = nil
                importRetryPrompt = nil
                presentMessage(message, error: true)
            }
        }
    }

    private func assignImportReconnectPrompt(
        provider: BrokerIntegrationProvider,
        connectionId: String,
        mappingId: String,
        response: TradovateAccountSyncResponse,
        tradovateSyncMode: TradovateSyncRequestMode
    ) {
        importRetryPrompt = nil
        importReconnectPrompt = ImportReconnectPrompt(
            provider: provider,
            connectionId: connectionId,
            mappingId: mappingId,
            usesImportPasswordReauth: response.summary.errorCode == "rithmic_password_required",
            tradovateSyncMode: tradovateSyncMode
        )
    }

    private func assignImportFailurePromptsAfterTransportError(
        provider: BrokerIntegrationProvider,
        connectionId: String,
        mappingId: String,
        tradovateSyncMode: TradovateSyncRequestMode
    ) {
        if provider == .tradovate {
            importRetryPrompt = nil
            importReconnectPrompt = ImportReconnectPrompt(
                provider: provider,
                connectionId: connectionId,
                mappingId: mappingId,
                tradovateSyncMode: tradovateSyncMode
            )
        } else {
            importReconnectPrompt = nil
            importRetryPrompt = ImportReconnectPrompt(
                provider: provider,
                connectionId: connectionId,
                mappingId: mappingId
            )
        }
    }

    func isImportingTrades(mappingId: String) -> Bool {
        importingMappingIds.contains(mappingId)
    }

    func showsManualImportActions(
        connection: TradovateConnectionSummary,
        account: BrokerIntegrationAccount
    ) -> Bool {
        BrokerImportActionAvailability.showsManualImportSection(connection: connection, account: account)
    }

    func resolvedImportReconnectPrompt(
        provider: BrokerIntegrationProvider,
        connection: TradovateConnectionSummary,
        account: BrokerIntegrationAccount
    ) -> ImportReconnectPrompt? {
        if let prompt = importReconnectPrompt,
           prompt.mappingId == account.id,
           prompt.provider == provider
        {
            return prompt
        }
        if provider == .tradovate,
           let retry = importRetryPrompt,
           retry.mappingId == account.id
        {
            return ImportReconnectPrompt(
                provider: retry.provider,
                connectionId: retry.connectionId,
                mappingId: retry.mappingId,
                tradovateSyncMode: retry.tradovateSyncMode
            )
        }
        guard BrokerImportActionAvailability.prefersReconnectAction(
            connection: connection,
            account: account,
            sessionReconnectMappingId: nil
        ) else { return nil }
        return ImportReconnectPrompt(
            provider: provider,
            connectionId: connection.id,
            mappingId: account.id,
            tradovateSyncMode: .preview
        )
    }

    func isImportBusy(for account: BrokerIntegrationAccount) -> Bool {
        isImportingTrades(mappingId: account.id)
            || BrokerImportActionAvailability.isSyncInProgressFromPersisted(account: account)
    }

    func manualImportActionTitle(
        connection: TradovateConnectionSummary,
        account: BrokerIntegrationAccount
    ) -> String {
        if connection.provider == .tradovate,
           BrokerImportActionAvailability.showsRetryImportLabel(connection: connection, account: account)
            || resolvedImportReconnectPrompt(
                provider: .tradovate,
                connection: connection,
                account: account
            ) != nil
        {
            return BrokerSyncPresentation.reconnectPrimaryActionTitle(provider: .tradovate)
        }
        if BrokerImportActionAvailability.showsRetryImportLabel(connection: connection, account: account) {
            return "Retry Import"
        }
        return "Import Trades"
    }

    func handleOAuthDeepLink(status: String?, reason: String?) async {
        if status == "success" {
            oauthErrorMessage = nil
            // Email / universal-link completion often finishes while ASWebAuthenticationSession is still open.
            let announceConnection = !isConnecting
            await finishBrokerConnectForAutoLinkDiscovery(presentConnectedMessage: announceConnection)
        } else if status == "error" {
            oauthErrorMessage = reason ?? "Tradovate connection failed."
        }
    }

    func collapsedSummary(for provider: BrokerIntegrationProvider) -> String {
        switch provider {
        case .tradovate:
            switch tradovateLoadPhase {
            case .loading where tradovateConnections.isEmpty:
                return "Loading…"
            case .failed where tradovateConnections.isEmpty:
                return "Couldn’t load"
            default:
                return summaryForConnections(tradovateConnections)
            }
        case .rithmic:
            if case .loading = rithmicConnectionsLoadPhase, rithmicConnections.isEmpty {
                return "Loading…"
            }
            if case .failed = rithmicConnectionsLoadPhase, rithmicConnections.isEmpty {
                return "Couldn’t load connections"
            }
            switch rithmicConnectCapabilitiesPhase {
            case .loading where rithmicConnections.isEmpty:
                return "Checking availability…"
            case .failed where rithmicConnections.isEmpty:
                return "Couldn’t load availability"
            case .loaded:
                if rithmicConnectCapabilities?.showConnectUi != true, rithmicConnections.isEmpty {
                    return "Not available on this server"
                }
                if rithmicConnections.isEmpty {
                    return "Not connected"
                }
                return summaryForConnections(rithmicConnections)
            default:
                return summaryForConnections(rithmicConnections)
            }
        }
    }

    private func summaryForConnections(_ connections: [TradovateConnectionSummary]) -> String {
        let active = connections.filter(\.isActiveForBrokerUI)
        guard !active.isEmpty else { return "Not connected" }
        let accountCount = active.reduce(0) { partial, connection in
            partial + accounts(for: connection.id).count
        }
        let accountsPhrase = accountCount == 1 ? "1 account" : "\(accountCount) accounts"
        if active.contains(where: \.connected) {
            return "Connected · \(accountsPhrase)"
        }
        if active.contains(where: { $0.status == .reconnectRequired }) {
            return "Reconnect needed · \(accountsPhrase)"
        }
        return "\(accountsPhrase)"
    }

    func draftForCreate(from account: BrokerIntegrationAccount) -> TradingAccountDraft {
        switch account.provider {
        case .rithmic:
            return BrokerIntegrationAccountDraftEncoding.rithmicDraft(
                externalAccountId: account.externalAccountId,
                externalAccountName: account.externalAccountName,
                externalDisplayName: account.externalDisplayName,
                metadata: account.metadata
            )
        case .tradovate:
            return BrokerIntegrationAccountDraftEncoding.draft(
                externalAccountId: account.externalAccountId,
                externalAccountName: account.externalAccountName,
                metadata: account.metadata
            )
        }
    }

    // MARK: - Private

    private func refreshCanonicalAccounts() async {
        await manageAccounts.refresh()
        if let userID = await session.currentUserID {
            let viewerID = ProfileID(userID.rawValue)
            AccountMutationStore.shared.noteAccountsChanged(
                allAccounts: manageAccounts.accounts,
                viewerID: viewerID
            )
        }
    }

    private func presentMessage(_ message: String, error: Bool) {
        actionMessage = message
        actionIsError = error
    }

    private func noteBrokerIntegrationChanged() {
        BrokerIntegrationMutationStore.shared.noteBrokerIntegrationChanged()
        BrokerImportEligibilityStore.shared.refresh(fromUserAction: false)
    }
}
