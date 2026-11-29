import SwiftUI

@MainActor
@Observable
final class GeneralTradeAICoachViewModel {
    private(set) var messages: [TradeAIMessage] = []
    private(set) var isLoading = false
    private(set) var isLoadingHistory = false
    private(set) var errorMessage: String?
    private(set) var persistErrorMessage: String?
    private(set) var conversations: [TradeAIConversationInboxItem] = []
    private(set) var conversationID: AIConversationID?
    private(set) var conversationTitle = "General Trade AI"

    var draft = ""
    var pendingAttachmentData: Data?
    var pendingAttachmentMime = "image/jpeg"
    var showsNewConversationSheet = false
    var newConversationTitle = ""
    var showsConversationSwitcher = false
    var showsAllConversationsPage = false
    var showsRenameSheet = false
    var renameDraft = ""
    var pendingRenameConversation: TradeAIConversationInboxItem?
    var renameTargetID: AIConversationID?
    var isRenamingConversation = false
    var renameErrorMessage: String?
    var pendingDeleteConversationID: AIConversationID?
    var showsDeleteConversationConfirmation = false
    var isDeletingConversation = false
    var deleteConversationErrorMessage: String?
    var isConversationSelectMode = false
    var selectedConversationIDs: Set<AIConversationID> = []
    var showsBulkDeleteConfirmation = false
    var pendingBulkDeleteIDs: Set<AIConversationID> = []
    var isBulkDeletingConversations = false
    var bulkDeleteResultMessage: String?
    var showsTradePicker = false
    var pendingAttachedTrades: [Trade] = []
    private(set) var tradePickerStore: AICoachTradePickerStore?

    var scopeController = AICoachScopeController(kind: .generalTrade)
    private(set) var isScopeFilterLocked = false
    private(set) var lockedScopeLabel: String?
    private(set) var lockedScopeDetailLabel: String?
    private(set) var isConversationScopeHydrating = false

    private let ai: any AIRepository
    private let trades: any TradeRepository
    private let detailCache: DetailPresentationCache
    private let rpc: (any RPCClient)?
    private let session: (any SessionProviding)?
    private var accounts: [TradingAccount] = []
    private var profileID: ProfileID?
    private var attachedTradesByID: [TradeID: Trade] = [:]
    private var pendingPersistTurn: (user: TradeAIMessage, assistant: TradeAIMessage)?
    private var conversationSelectionGeneration: UInt64 = 0
    private var conversationScopeCache: [AIConversationID: TradeAIPortfolioScope] = [:]

    init(
        ai: any AIRepository,
        trades: any TradeRepository,
        detailCache: DetailPresentationCache,
        rpc: (any RPCClient)?,
        session: (any SessionProviding)?
    ) {
        self.ai = ai
        self.trades = trades
        self.detailCache = detailCache
        self.rpc = rpc
        self.session = session
    }

    func tradeForAttachment(_ id: TradeID) -> Trade? {
        attachedTradesByID[id]
            ?? detailCache.trade(id: id)
    }

    func presentTradePicker() {
        ExperienceHaptics.play(.selection)
        Task {
            await ensureTradePickerStore()
            showsTradePicker = true
        }
    }

    func ensureTradePickerStore() async {
        tradePickerStore = await AICoachTradePickerBootstrap.store(
            existing: tradePickerStore,
            trades: trades,
            rpc: rpc,
            detailCache: detailCache,
            session: session,
            profileID: profileID
        )
    }

    func stageTrade(_ trade: Trade) {
        guard !pendingAttachedTrades.contains(where: { $0.id == trade.id }) else {
            showsTradePicker = false
            return
        }
        pendingAttachedTrades.append(trade)
        attachedTradesByID[trade.id] = trade
        detailCache.seedPresentationSeed(TradeSummaryMapper.presentationSeed(fromListTrade: trade))
        showsTradePicker = false
    }

    func removeStagedTrade(_ id: TradeID) {
        pendingAttachedTrades.removeAll { $0.id == id }
    }

    func stageTrades(_ trades: [Trade]) {
        for trade in trades {
            stageTrade(trade)
        }
        tradePickerStore?.clearSelection()
    }

    var stagedTradeIDsForPicker: Set<TradeID> {
        Set(pendingAttachedTrades.map(\.id))
    }

    func bootstrap(initialConversationID: AIConversationID?) async {
        defer { GeneralTradeCoachSessionStore.shared.clearReopenConversation() }

        guard let profileID = SessionBootstrapStore.shared.last.map({ ProfileID($0.data.viewer.id) }) else {
            return
        }
        self.profileID = profileID
        accounts = detailCache.accounts(for: profileID) ?? []
        scopeController.hydrate(profileID: profileID, accounts: accounts)
        await refreshConversationList()

        let target =
            initialConversationID
            ?? GeneralTradeCoachSessionStore.shared.pendingReopenConversationID

        if let target {
            await selectConversation(target)
        } else if let recent = conversations.first {
            await selectConversation(recent.id)
        }
    }

    var sortedGeneralConversations: [TradeAIConversationInboxItem] {
        conversations.sorted { ($0.lastMessageAt ?? .distantPast) > ($1.lastMessageAt ?? .distantPast) }
    }

    var dropdownConversations: [TradeAIConversationInboxItem] {
        Array(sortedGeneralConversations.prefix(6))
    }

    var hasMoreConversationsThanDropdown: Bool {
        sortedGeneralConversations.count > 6
    }

    func refreshConversationList() async {
        do {
            let inbox = try await ai.loadConversationInbox(limit: 100)
            conversations = inbox
                .filter { $0.kind == "general_trade" }
                .sorted { ($0.lastMessageAt ?? .distantPast) > ($1.lastMessageAt ?? .distantPast) }
        } catch {
            conversations = []
        }
    }

    func requestDeleteConversation(_ id: AIConversationID) {
        pendingDeleteConversationID = id
        showsDeleteConversationConfirmation = true
    }

    func cancelDeleteConversation() {
        pendingDeleteConversationID = nil
        showsDeleteConversationConfirmation = false
    }

    func toggleConversationListSelection(_ id: AIConversationID) {
        if selectedConversationIDs.contains(id) {
            selectedConversationIDs.remove(id)
        } else {
            selectedConversationIDs.insert(id)
        }
    }

    func selectAllListedConversations(_ items: [TradeAIConversationInboxItem]) {
        selectedConversationIDs = Set(items.map(\.id))
    }

    func deselectAllConversations() {
        selectedConversationIDs = []
    }

    func requestBulkDeleteSelectedConversations() {
        guard !selectedConversationIDs.isEmpty else { return }
        pendingBulkDeleteIDs = selectedConversationIDs
        showsBulkDeleteConfirmation = true
    }

    func cancelBulkDeleteConversations() {
        showsBulkDeleteConfirmation = false
        pendingBulkDeleteIDs = []
    }

    func confirmBulkDeleteSelectedConversations() async {
        let ids = pendingBulkDeleteIDs
        guard !ids.isEmpty else { return }
        isBulkDeletingConversations = true
        defer { isBulkDeletingConversations = false }
        showsBulkDeleteConfirmation = false
        let result = await AICoachConversationDeletionSupport.deleteConversations(
            ids: ids,
            ai: ai,
            activeConversationID: conversationID,
            onDeleted: { id in
                conversations.removeAll { $0.id == id }
                selectedConversationIDs.remove(id)
            },
            onActiveConversationDeleted: {
                resetToFreshConversation()
            }
        )
        pendingBulkDeleteIDs = []
        if !result.failedIDs.isEmpty {
            let deletedCount = result.deletedIDs.count
            let failedCount = result.failedIDs.count
            var parts: [String] = []
            if deletedCount > 0 {
                parts.append("Deleted \(deletedCount) conversation\(deletedCount == 1 ? "" : "s").")
            }
            parts.append("\(failedCount) could not be deleted.")
            if let detail = result.lastErrorMessage {
                parts.append(detail)
            }
            bulkDeleteResultMessage = parts.joined(separator: " ")
        } else {
            isConversationSelectMode = false
            selectedConversationIDs = []
        }
        await refreshConversationList()
    }

    func confirmDeleteConversation() async {
        guard let id = pendingDeleteConversationID else { return }
        isDeletingConversation = true
        defer { isDeletingConversation = false }
        showsDeleteConversationConfirmation = false
        defer { pendingDeleteConversationID = nil }
        do {
            try await ai.deleteAICoachConversation(id: id)
            conversations.removeAll { $0.id == id }
            if conversationID == id {
                resetToFreshConversation()
            }
        } catch {
            deleteConversationErrorMessage = UserFacingError.message(for: error)
        }
    }

    func resetToFreshConversation() {
        conversationSelectionGeneration &+= 1
        conversationID = nil
        conversationTitle = "General Trade AI"
        messages = []
        pendingPersistTurn = nil
        persistErrorMessage = nil
        errorMessage = nil
        pendingAttachedTrades = []
        pendingAttachmentData = nil
        draft = ""
        isScopeFilterLocked = false
        lockedScopeLabel = nil
        lockedScopeDetailLabel = nil
        isConversationScopeHydrating = false
        if profileID != nil {
            scopeController.seedScopeFromDashboard()
        }
    }

    private func portfolioScopeForTurn() -> TradeAIPortfolioScope {
        if isScopeFilterLocked, let conversationID, let cached = conversationScopeCache[conversationID] {
            return cached
        }
        let filter = scopeController.clientScopeFilter()
        var scope = TradeAIPortfolioScopeMapper.map(filter, accounts: accounts)
        TradeAIPortfolioScopePresentation.applyPresentation(to: &scope, filter: filter, accounts: accounts)
        if isScopeFilterLocked {
            scope.scopeLocked = true
        }
        return scope
    }

    private func applyLockedScopePresentation(
        scope: TradeAIPortfolioScope?,
        fallbackScopeLabel: String?
    ) {
        let presentation = AICoachConversationScopeLock.presentation(
            scope: scope,
            filter: scopeController.clientScopeFilter(),
            accounts: accounts,
            fallbackScopeLabel: fallbackScopeLabel
        )
        lockedScopeLabel = presentation?.primary ?? fallbackScopeLabel
        lockedScopeDetailLabel = presentation?.detail
    }

    private func applyConversationScope(
        _ scope: TradeAIPortfolioScope?,
        hasPersistedTurns: Bool,
        fallbackScopeLabel: String?
    ) {
        guard let profileID else { return }
        let locked = AICoachConversationScopeLock.isEffectivelyLocked(
            scope: scope,
            hasPersistedTurns: hasPersistedTurns
        )
        if let scope, locked {
            var normalized = scope
            normalized.scopeLocked = true
            TradeAIPortfolioScopeImport.apply(
                normalized,
                to: scopeController,
                accounts: accounts,
                profileID: profileID,
                preserveUnresolvedCopyScope: true
            )
            applyLockedScopePresentation(
                scope: normalized,
                fallbackScopeLabel: fallbackScopeLabel
            )
        } else if locked, scope == nil {
            applyLockedScopePresentation(scope: nil, fallbackScopeLabel: fallbackScopeLabel)
        } else if let scope {
            TradeAIPortfolioScopeImport.apply(
                scope,
                to: scopeController,
                accounts: accounts,
                profileID: profileID,
                preserveUnresolvedCopyScope: false
            )
            lockedScopeLabel = nil
            lockedScopeDetailLabel = nil
        } else {
            lockedScopeLabel = nil
            lockedScopeDetailLabel = nil
        }
        isScopeFilterLocked = locked
    }

    func presentRename(for item: TradeAIConversationInboxItem) {
        pendingRenameConversation = item
        showsConversationSwitcher = false
    }

    func beginRenameIfPending() {
        guard let item = pendingRenameConversation else { return }
        pendingRenameConversation = nil
        renameTargetID = item.id
        renameDraft = item.title ?? ""
        renameErrorMessage = nil
        showsRenameSheet = true
    }

    func submitRename() async {
        let trimmed = renameDraft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, let target = renameTargetID else {
            renameErrorMessage = "Enter a conversation name."
            return
        }
        renameErrorMessage = nil
        isRenamingConversation = true
        defer { isRenamingConversation = false }
        do {
            try await ai.renameAICoachConversation(id: target, title: trimmed)
            showsRenameSheet = false
            renameTargetID = nil
            if conversationID == target {
                conversationTitle = trimmed
            }
            if let index = conversations.firstIndex(where: { $0.id == target }) {
                var row = conversations[index]
                row.title = trimmed
                conversations[index] = row
            }
            await refreshConversationList()
        } catch {
            renameErrorMessage = UserFacingError.message(for: error)
        }
    }

    func selectConversation(_ id: AIConversationID) async {
        conversationSelectionGeneration &+= 1
        let generation = conversationSelectionGeneration
        let scopeEpochAtSelect = scopeController.scopeUserEditGeneration
        if let profileID {
            OwnerAccountFilterMenuSupport.requestCopyGroupsLoad(profileID: profileID)
        }
        conversationID = id
        if let row = conversations.first(where: { $0.id == id }) {
            conversationTitle = row.title ?? "General Trade AI"
        }
        let inboxRow = conversations.first(where: { $0.id == id })
        let inboxScopeLabel = inboxRow?.scopeLabel
        let likelyHasTurns = inboxRow?.lastMessageAt != nil
        if let cached = conversationScopeCache[id] {
            applyConversationScope(
                cached,
                hasPersistedTurns: likelyHasTurns,
                fallbackScopeLabel: inboxScopeLabel
            )
            isConversationScopeHydrating = false
        } else {
            isConversationScopeHydrating = true
        }
        messages = []
        isLoadingHistory = true
        defer {
            if generation == conversationSelectionGeneration {
                isLoadingHistory = false
            }
        }
        do {
            let loaded = try await ai.loadConversationMessages(conversationID: id)
            guard generation == conversationSelectionGeneration else { return }
            let messageCount = loaded.1.count
            let hasTurns = messageCount > 0
            let metaScope = loaded.0.portfolioScope
            let lockedFromServer = AICoachConversationScopeLock.isEffectivelyLocked(
                scope: metaScope,
                hasPersistedTurns: hasTurns
            )
            let shouldApplyRestoredScope =
                scopeEpochAtSelect == scopeController.scopeUserEditGeneration || lockedFromServer
            if shouldApplyRestoredScope {
                if var scope = loaded.0.portfolioScope {
                    if AICoachConversationScopeLock.isEffectivelyLocked(
                        scope: scope,
                        hasPersistedTurns: hasTurns
                    ) {
                        scope.scopeLocked = true
                    }
                    conversationScopeCache[id] = scope
                    applyConversationScope(
                        scope,
                        hasPersistedTurns: hasTurns,
                        fallbackScopeLabel: loaded.0.scopeLabel ?? inboxScopeLabel
                    )
                } else if hasTurns {
                    applyConversationScope(
                        nil,
                        hasPersistedTurns: true,
                        fallbackScopeLabel: loaded.0.scopeLabel ?? inboxScopeLabel
                    )
                } else {
                    applyConversationScope(
                        nil,
                        hasPersistedTurns: false,
                        fallbackScopeLabel: nil
                    )
                }
            } else if var scope = loaded.0.portfolioScope {
                if AICoachConversationScopeLock.isEffectivelyLocked(
                    scope: scope,
                    hasPersistedTurns: hasTurns
                ) {
                    scope.scopeLocked = true
                }
                conversationScopeCache[id] = scope
            }
            isConversationScopeHydrating = false
            messages = loaded.1.sorted { $0.createdAt < $1.createdAt }
            await hydrateAttachedTradesFromMessages()
            guard generation == conversationSelectionGeneration else { return }
            errorMessage = nil
        } catch {
            guard generation == conversationSelectionGeneration else { return }
            isConversationScopeHydrating = false
            errorMessage = UserFacingError.message(for: error)
        }
    }

    func prepareForNewConversationSheet() {
        resetToFreshConversation()
    }

    func createConversation() async {
        let title = newConversationTitle.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !title.isEmpty else { return }
        let filter = scopeController.clientScopeFilter()
        var scope = TradeAIPortfolioScopeMapper.map(filter, accounts: accounts)
        TradeAIPortfolioScopePresentation.applyPresentation(to: &scope, filter: filter, accounts: accounts)
        isLoading = true
        defer { isLoading = false }
        do {
            let created = try await ai.createGeneralTradeConversation(
                TradeAICreateConversationRequest(title: title, scope: scope)
            )
            conversationID = created.conversationID
            conversationTitle = title
            messages = []
            isScopeFilterLocked = false
            lockedScopeLabel = nil
            lockedScopeDetailLabel = nil
            showsNewConversationSheet = false
            newConversationTitle = ""
            await refreshConversationList()
        } catch {
            errorMessage = UserFacingError.message(for: error)
        }
    }

    var showsConversationStarters: Bool {
        messages.isEmpty && !isLoading && !isLoadingHistory
    }

    func submitSuggestedQuestion(_ question: String) async {
        await sendMessage(question)
    }

    func send() async {
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        draft = ""
        await sendMessage(text)
    }

    private func sendMessage(_ rawText: String) async {
        let text = rawText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        if Self.isPremiumRestricted {
            ProUpgradeCoordinator.shared.present(reason: .feature(.aiAnalyst))
            return
        }

        errorMessage = nil
        persistErrorMessage = nil
        pendingPersistTurn = nil

        var attachments: [TradeAIAttachment] = []
        for staged in pendingAttachedTrades {
            attachments.append(.attachedTrade(staged.id))
            attachedTradesByID[staged.id] = staged
        }
        pendingAttachedTrades = []
        if let imageData = pendingAttachmentData {
            pendingAttachmentData = nil
            do {
                let uploaded = try await ai.uploadAICoachAttachment(
                    TradeAIUploadAttachmentRequest(
                        imageData: imageData,
                        mimeType: pendingAttachmentMime,
                        conversationID: conversationID
                    )
                )
                attachments.append(uploaded)
            } catch {
                errorMessage = "We couldn't upload that image. Try again."
                return
            }
        }

        let user = TradeAIMessage(
            role: .user,
            content: text,
            promptKey: "custom",
            attachments: attachments
        )
        messages.append(user)
        let turnGeneration = conversationSelectionGeneration
        isLoading = true
        defer { isLoading = false }

        let scope = portfolioScopeForTurn()
        let apiMessages = GeneralTradeAIAPIMessageBuilder.messagesForAPI(from: messages)

        do {
            let turn = try await ai.analyzePortfolioTurn(
                TradeAIPortfolioTurnRequest(
                    conversationID: conversationID,
                    scope: scope,
                    title: conversationTitle,
                    userMessage: user,
                    apiMessages: apiMessages
                )
            )
            guard turnGeneration == conversationSelectionGeneration else { return }
            guard turn.analysisSucceeded else {
                if messages.last?.id == user.id {
                    messages.removeLast()
                }
                errorMessage = turn.reply
                return
            }

            conversationID = turn.conversationID
            let assistant = TradeAIMessage(
                id: turn.assistantMessageID,
                role: .assistant,
                content: turn.reply
            )
            messages.append(assistant)
            var lockedScope = scope
            lockedScope.scopeLocked = true
            if let conversationID {
                conversationScopeCache[conversationID] = lockedScope
            }
            applyConversationScope(
                lockedScope,
                hasPersistedTurns: true,
                fallbackScopeLabel: nil
            )
            if turn.shouldPersist {
                pendingPersistTurn = nil
                persistErrorMessage = nil
                #if DEBUG
                TradeAITrace.persistTurnSkipped(reason: "server_persisted")
                #endif
            } else if let persistError = turn.persistError, !persistError.isEmpty {
                pendingPersistTurn = (user, assistant)
                persistErrorMessage =
                    "Analysis is on screen, but saving to your account failed. Tap Retry Save."
            }
            await refreshConversationList()
        } catch is ThirdPartyAIConsentError {
            guard turnGeneration == conversationSelectionGeneration else { return }
            if messages.last?.id == user.id {
                messages.removeLast()
            }
        } catch {
            guard turnGeneration == conversationSelectionGeneration else { return }
            errorMessage = UserFacingError.message(for: error)
        }
    }

    func retryPersistIfNeeded() async {
        guard let pending = pendingPersistTurn, let conversationID else { return }
        persistErrorMessage = nil
        do {
            try await ai.persistTurn(
                TradeAIPersistTurnRequest(
                    conversationID: conversationID,
                    userMessage: pending.user,
                    assistantMessage: pending.assistant
                )
            )
            pendingPersistTurn = nil
        } catch {
            persistErrorMessage =
                "Analysis is on screen, but saving to your account failed. Tap Retry Save."
        }
    }

    private func hydrateAttachedTradesFromMessages() async {
        let ids = Set(messages.flatMap { $0.attachments.compactMap(\.tradeID) })
        guard !ids.isEmpty, profileID != nil else { return }
        for id in ids where attachedTradesByID[id] == nil {
            if let cached = detailCache.trade(id: id) {
                attachedTradesByID[id] = cached
                continue
            }
            if let loaded = try? await trades.trade(id: id) {
                attachedTradesByID[id] = loaded
                detailCache.seedPresentationSeed(TradeSummaryMapper.presentationSeed(fromListTrade: loaded))
            }
        }
    }

    private static var isPremiumRestricted: Bool {
        let profileID = SessionBootstrapStore.shared.last.map { ProfileID($0.data.viewer.id) }
        return ProMonetizationPolicy.shouldRestrictPremiumPsychologyAndAI(
            demoModeActive: ExploreModeSupport.isActive,
            profileID: profileID
        )
    }
}

struct GeneralTradeAICoachView: View {
    let data: DataEnvironment
    let navigationCoordinator: NavigationCoordinator
    var initialConversationID: AIConversationID?

    @State private var viewModel: GeneralTradeAICoachViewModel
    @Environment(\.themeColors) private var colors

    init(
        data: DataEnvironment,
        navigationCoordinator: NavigationCoordinator,
        initialConversationID: AIConversationID? = nil
    ) {
        self.data = data
        self.navigationCoordinator = navigationCoordinator
        self.initialConversationID = initialConversationID
        _viewModel = State(
            initialValue: GeneralTradeAICoachViewModel(
                ai: data.ai,
                trades: data.trades,
                detailCache: data.detailCache,
                rpc: data.rpc,
                session: data.session
            )
        )
    }

    var body: some View {
        GeneralTradeAIConversationView(
            viewModel: viewModel,
            imagePipeline: data.imagePipeline,
            navigationCoordinator: navigationCoordinator
        )
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .principal) {
                Button {
                    ExperienceHaptics.play(.selection)
                    viewModel.showsConversationSwitcher = true
                } label: {
                    HStack(spacing: ExperienceSpacing.xxs) {
                        Text(viewModel.conversationTitle)
                            .font(.headline)
                            .foregroundStyle(colors.primaryText)
                            .lineLimit(1)
                        Image(systemName: "chevron.down")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundStyle(colors.secondaryText)
                    }
                }
                .buttonStyle(.experiencePlain)
                .accessibilityLabel("Switch conversation")
            }
            ToolbarItem(placement: .topBarTrailing) {
                AICoachCoachSwitcherMenu(current: .generalTrade) { surface in
                    switch surface {
                    case .generalTrade:
                        break
                    case .psychology:
                        AICoachNavigationSupport.switchCoach(
                            to: .psychologyCoach,
                            navigationCoordinator: navigationCoordinator
                        )
                    case .individualTrade:
                        AICoachNavigationSupport.switchCoach(
                            to: .individualTradeAICoach,
                            navigationCoordinator: navigationCoordinator
                        )
                    }
                }
            }
        }
        .navigationDestination(isPresented: $viewModel.showsAllConversationsPage) {
            GeneralTradeAIConversationsListView(viewModel: viewModel)
        }
        .sheet(isPresented: $viewModel.showsConversationSwitcher) {
            GeneralTradeAIConversationSwitcherSheet(
                viewModel: viewModel,
                onSeeMore: { viewModel.showsAllConversationsPage = true }
            )
        }
        .sheet(isPresented: $viewModel.showsNewConversationSheet) {
            AICoachNewConversationSheet(
                scopeDescription: "Scope uses the account and date filters above.",
                title: $viewModel.newConversationTitle,
                isCreateDisabled: viewModel.newConversationTitle
                    .trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                    || viewModel.isLoading,
                onCancel: { viewModel.showsNewConversationSheet = false },
                onCreate: { Task { await viewModel.createConversation() } }
            )
            .onAppear { viewModel.prepareForNewConversationSheet() }
        }
        .sheet(isPresented: $viewModel.showsRenameSheet) {
            AICoachRenameConversationSheet(
                title: $viewModel.renameDraft,
                isSaveDisabled: viewModel.renameDraft
                    .trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                    || viewModel.isRenamingConversation,
                onCancel: {
                    viewModel.showsRenameSheet = false
                    viewModel.renameTargetID = nil
                    viewModel.renameErrorMessage = nil
                },
                onSave: { Task { await viewModel.submitRename() } }
            )
        }
        .sheet(isPresented: $viewModel.scopeController.showsFiltersSheet) {
            AICoachScopeFiltersSheet(scope: viewModel.scopeController)
                .onAppear { viewModel.scopeController.prepareDraftScopeFilters() }
        }
        .onChange(of: viewModel.scopeController.showsFiltersSheet) { _, presented in
            if presented, viewModel.isScopeFilterLocked {
                viewModel.scopeController.showsFiltersSheet = false
            }
        }
        .sheet(isPresented: $viewModel.showsTradePicker) {
            if let store = viewModel.tradePickerStore {
                TradeSharePickerSheet.aiCoachMultiAttach(
                    store: store,
                    imagePipeline: data.imagePipeline,
                    alreadyStagedIDs: viewModel.stagedTradeIDsForPicker,
                    onAttach: { viewModel.stageTrades($0) },
                    onClose: { viewModel.showsTradePicker = false }
                )
            }
        }
        .alert("Delete Conversation?", isPresented: $viewModel.showsDeleteConversationConfirmation) {
            Button("Cancel", role: .cancel) {
                viewModel.cancelDeleteConversation()
            }
            Button(
                viewModel.isDeletingConversation ? "Deleting…" : "Delete",
                role: .destructive
            ) {
                Task { await viewModel.confirmDeleteConversation() }
            }
            .disabled(viewModel.isDeletingConversation)
        } message: {
            Text("This conversation and its messages will be permanently deleted.")
        }
        .aiCoachDeleteConversationErrorAlert(message: $viewModel.deleteConversationErrorMessage)
        .aiCoachRenameConversationErrorAlert(message: $viewModel.renameErrorMessage)
        .aiCoachBulkDeleteConversationsConfirmation(
            isPresented: $viewModel.showsBulkDeleteConfirmation,
            count: viewModel.pendingBulkDeleteIDs.count,
            isDeleting: viewModel.isBulkDeletingConversations,
            onConfirm: { Task { await viewModel.confirmBulkDeleteSelectedConversations() } }
        )
        .aiCoachBulkDeleteConversationsResultAlert(message: $viewModel.bulkDeleteResultMessage)
        .task {
            await viewModel.bootstrap(initialConversationID: initialConversationID)
        }
    }

}