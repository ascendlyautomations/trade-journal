import SwiftUI

@MainActor
@Observable
final class PsychologyCoachViewModel {
    nonisolated enum Phase: Equatable {
        case idle
        case loading
        case ready
        case failed(String)
    }

    private(set) var phase: Phase = .idle
    private(set) var messages: [TradeAIMessage] = []
    private(set) var conversationID: AIConversationID?
    private(set) var conversationTitle = "Psychology Coach"
    private(set) var conversations: [TradeAIConversationInboxItem] = []
    private(set) var facts: PsychologyCoachFacts
    private(set) var portfolioScope: TradeAIPortfolioScope
    private(set) var lockedScopeDetailLabel: String?
    private(set) var bootstrapGeneration = 0
    private(set) var isLoadingHistory = false
    private(set) var isConversationScopeHydrating = false
    private(set) var isSendingTurn = false
    private(set) var isCreatingConversation = false
    private(set) var errorMessage: String?

    var draft = ""
    var pendingAttachmentData: Data?
    var pendingAttachmentMime = "image/jpeg"
    var showsTradePicker = false
    var pendingAttachedTrades: [Trade] = []
    private(set) var tradePickerStore: AICoachTradePickerStore?
    var showsNewConversationSheet = false
    var newConversationTitle = ""
    var pendingRenameConversation: TradeAIConversationInboxItem?
    var isRenamingConversation = false

    var showsConversationSwitcher = false
    var showsAllConversationsPage = false
    var showsRenameSheet = false
    var renameDraft = ""
    var renameTargetID: AIConversationID?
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

    private(set) var persistErrorMessage: String?
    private var pendingPersistTurn: (user: TradeAIMessage, assistant: TradeAIMessage)?

    private let ai: any AIRepository
    private let trades: any TradeRepository
    private let detailCache: DetailPresentationCache
    private let rpc: (any RPCClient)?
    private let session: (any SessionProviding)?
    private var attachedTradesByID: [TradeID: Trade] = [:]
    private var profileID: ProfileID?
    private var bootstrapInFlight = false
    private var conversationSelectionGeneration: UInt64 = 0
    private(set) var pendingRetrySendText: String?
    private var conversationScopeCache: [AIConversationID: TradeAIPortfolioScope] = [:]
    private var accounts: [TradingAccount] = []

    var scopeController = AICoachScopeController(kind: .psychology)

    init(
        facts: PsychologyCoachFacts,
        portfolioScope: TradeAIPortfolioScope,
        ai: any AIRepository,
        trades: any TradeRepository,
        detailCache: DetailPresentationCache,
        rpc: (any RPCClient)?,
        session: (any SessionProviding)?
    ) {
        self.facts = facts
        self.portfolioScope = portfolioScope
        self.ai = ai
        self.trades = trades
        self.detailCache = detailCache
        self.rpc = rpc
        self.session = session
    }

    var lockedScopeLabel: String {
        AICoachConversationScopeLock.presentation(
            scope: portfolioScope,
            filter: scopeController.clientScopeFilter(),
            accounts: accounts,
            fallbackScopeLabel: portfolioScope.scopeLabel ?? facts.scope.label
        )?.primary ?? facts.scope.label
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

    private func hydrateAttachedTradesFromMessages() async {
        let ids = Set(messages.flatMap { $0.attachments.compactMap(\.tradeID) })
        guard !ids.isEmpty else { return }
        for id in ids where attachedTradesByID[id] == nil {
            if let cached = detailCache.trade(id: id) {
                attachedTradesByID[id] = cached
                continue
            }
            if let loaded = try? await trades.trade(id: id) {
                attachedTradesByID[id] = loaded
                detailCache.seedPresentationSeed(
                    TradeSummaryMapper.presentationSeed(fromListTrade: loaded)
                )
            }
        }
    }

    var deterministicFallback: String {
        facts.deterministicCoach.overview
    }

    var isLoading: Bool { isSendingTurn }

    var showsConversationStarters: Bool {
        messages.isEmpty && !isLoadingHistory && !isSendingTurn && !isCreatingConversation
    }

    var sortedPsychologyConversations: [TradeAIConversationInboxItem] {
        conversations
            .filter { $0.kind == "psychology" }
            .sorted { ($0.lastMessageAt ?? .distantPast) > ($1.lastMessageAt ?? .distantPast) }
    }

    var dropdownConversations: [TradeAIConversationInboxItem] {
        Array(sortedPsychologyConversations.prefix(6))
    }

    var hasMoreConversationsThanDropdown: Bool {
        sortedPsychologyConversations.count > 6
    }

    var isScopeLocked: Bool {
        AICoachConversationScopeLock.isEffectivelyLocked(
            scope: portfolioScope,
            hasPersistedTurns: !messages.isEmpty
        )
    }

    private func refreshLockedScopePresentation(fallbackScopeLabel: String?) {
        let presentation = AICoachConversationScopeLock.presentation(
            scope: portfolioScope,
            filter: scopeController.clientScopeFilter(),
            accounts: accounts,
            fallbackScopeLabel: fallbackScopeLabel
        )
        lockedScopeDetailLabel = presentation?.detail
        guard let presentation else { return }
        let storedPrimary = portfolioScope.scopeLabel?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if !storedPrimary.isEmpty, !TradeAIPortfolioScopePresentation.isLegacyDateOnlyLabel(storedPrimary) {
            if portfolioScope.scopeDetailLabel?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty != false {
                portfolioScope.scopeDetailLabel = presentation.detail
            }
            return
        }
        portfolioScope.scopeLabel = presentation.primary
        portfolioScope.scopeDetailLabel = presentation.detail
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
        if var scope, locked {
            scope.scopeLocked = true
            portfolioScope = scope
            TradeAIPortfolioScopeImport.apply(
                scope,
                to: scopeController,
                accounts: accounts,
                profileID: profileID,
                preserveUnresolvedCopyScope: true
            )
        } else if let scope {
            var mutable = scope
            mutable.scopeLocked = false
            portfolioScope = mutable
            TradeAIPortfolioScopeImport.apply(
                mutable,
                to: scopeController,
                accounts: accounts,
                profileID: profileID,
                preserveUnresolvedCopyScope: false
            )
        } else if locked {
            portfolioScope.scopeLocked = true
        }
        if isScopeLocked {
            refreshLockedScopePresentation(fallbackScopeLabel: fallbackScopeLabel)
        } else {
            lockedScopeDetailLabel = nil
        }
    }

    func syncPortfolioScopeFromController() {
        let filter = scopeController.clientScopeFilter()
        var scope = TradeAIPortfolioScopeMapper.map(filter, accounts: accounts)
        TradeAIPortfolioScopePresentation.applyPresentation(to: &scope, filter: filter, accounts: accounts)
        scope.scopeLocked = false
        portfolioScope = scope
    }

    func refreshConversationList() async {
        do {
            let inbox = try await ai.loadConversationInbox(limit: 100)
            conversations = inbox.filter { $0.kind == "psychology" }
        } catch {
            conversations = []
        }
    }

    func prepareForNewConversationSheet() {
        newConversationTitle = ""
        errorMessage = nil
    }

    func createConversation() async {
        let title = newConversationTitle.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !title.isEmpty else { return }
        if !isScopeLocked {
            syncPortfolioScopeFromController()
        }
        isCreatingConversation = true
        errorMessage = nil
        defer { isCreatingConversation = false }
        do {
            let created = try await ai.createPsychologyConversation(
                PsychologyAICreateConversationRequest(
                    title: title,
                    portfolioScope: portfolioScope,
                    facts: facts
                )
            )
            guard created.kind == "psychology" else {
                errorMessage = "Could not start a psychology conversation. Try again."
                return
            }
            conversationSelectionGeneration &+= 1
            PsychologyCoachSessionStore.shared.clearReopenConversation()
            conversationID = created.conversationID
            conversationTitle = title
            messages = []
            pendingPersistTurn = nil
            persistErrorMessage = nil
            pendingRetrySendText = nil
            PsychologyCoachSessionStore.shared.noteActiveConversation(id: created.conversationID)
            portfolioScope.scopeLocked = false
            lockedScopeDetailLabel = nil
            pendingAttachedTrades = []
            pendingAttachmentData = nil
            draft = ""
            showsNewConversationSheet = false
            newConversationTitle = ""
            PsychologyCoachSessionStore.shared.applyPortfolioScope(portfolioScope)
            phase = .ready
            await refreshConversationList()
        } catch is ThirdPartyAIConsentError {
            errorMessage = nil
        } catch {
            errorMessage = UserFacingError.message(for: error)
        }
    }

    func resetToFreshConversation() {
        conversationSelectionGeneration &+= 1
        PsychologyCoachSessionStore.shared.clearReopenConversation()
        conversationID = nil
        conversationTitle = "Psychology Coach"
        messages = []
        pendingPersistTurn = nil
        persistErrorMessage = nil
        errorMessage = nil
        pendingRetrySendText = nil
        PsychologyCoachSessionStore.shared.noteActiveConversation(id: nil)
        pendingAttachedTrades = []
        pendingAttachmentData = nil
        draft = ""
        isConversationScopeHydrating = false
        portfolioScope.scopeLocked = false
        lockedScopeDetailLabel = nil
        if var scope = PsychologyCoachSessionStore.shared.portfolioScope {
            scope.scopeLocked = false
            portfolioScope = scope
        }
        if profileID != nil {
            scopeController.seedScopeFromDashboard()
            applyConversationScope(
                portfolioScope,
                hasPersistedTurns: false,
                fallbackScopeLabel: nil
            )
        }
        phase = .ready
    }

    func startNewConversation(draftTitle: String? = nil) {
        resetToFreshConversation()
        if let draftTitle {
            conversationTitle = draftTitle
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
        let activeID = conversationID
        let result = await AICoachConversationDeletionSupport.deleteConversations(
            ids: ids,
            ai: ai,
            activeConversationID: activeID,
            onDeleted: { id in
                conversations.removeAll { $0.id == id }
                selectedConversationIDs.remove(id)
            },
            onActiveConversationDeleted: {
                startNewConversation()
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
                startNewConversation()
            }
        } catch {
            deleteConversationErrorMessage = UserFacingError.message(for: error)
        }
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
        PsychologyCoachSessionStore.shared.noteActiveConversation(id: id)
        if let row = conversations.first(where: { $0.id == id }) {
            conversationTitle = row.title ?? "Psychology Coach"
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
        phase = .loading
        defer {
            if generation == conversationSelectionGeneration {
                isLoadingHistory = false
            }
        }
        do {
            let loaded = try await ai.loadConversationMessages(conversationID: id)
            guard generation == conversationSelectionGeneration else { return }
            let hasTurns = !loaded.1.isEmpty
            let metaScope = loaded.0.portfolioScope
            let lockedFromServer = AICoachConversationScopeLock.isEffectivelyLocked(
                scope: metaScope,
                hasPersistedTurns: hasTurns
            )
            let shouldApplyRestoredScope =
                scopeEpochAtSelect == scopeController.scopeUserEditGeneration || lockedFromServer
            if let snapshot = loaded.0.psychologyFactsSnapshot {
                facts = snapshot
            }
            if let raw = loaded.0.title?.trimmingCharacters(in: .whitespacesAndNewlines),
               !raw.isEmpty
            {
                conversationTitle = raw
            }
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
            if portfolioScope.scopeLocked == true {
                PsychologyCoachSessionStore.shared.applyPortfolioScope(portfolioScope)
            }
            messages = loaded.1
            await hydrateAttachedTradesFromMessages()
            guard generation == conversationSelectionGeneration else {
                #if DEBUG
                PsychologyCoachTrace.conversationHistoryApplied(
                    messageCount: loaded.1.count,
                    factsApplied: loaded.0.psychologyFactsSnapshot != nil,
                    scopeHydrated: loaded.0.portfolioScope != nil,
                    staleSelection: true
                )
                #endif
                return
            }
            #if DEBUG
            PsychologyCoachTrace.conversationHistoryApplied(
                messageCount: loaded.1.count,
                factsApplied: loaded.0.psychologyFactsSnapshot != nil,
                scopeHydrated: loaded.0.portfolioScope != nil,
                staleSelection: false
            )
            #endif
            errorMessage = nil
            phase = .ready
        } catch {
            guard generation == conversationSelectionGeneration else { return }
            isConversationScopeHydrating = false
            #if DEBUG
            PsychologyCoachTrace.conversationHistoryDecodeFailed(
                status: 0,
                byteCount: 0,
                errorType: String(describing: type(of: error))
            )
            #endif
            errorMessage = Self.userFacingCoachError(error)
            phase = .ready
        }
    }

    func bootstrap(forceRefresh: Bool = false) async {
        _ = forceRefresh
        profileID = SessionBootstrapStore.shared.last.map { ProfileID($0.data.viewer.id) }
        if let profileID {
            accounts = detailCache.accounts(for: profileID) ?? []
            scopeController.hydrate(profileID: profileID, accounts: accounts)
        }
        if bootstrapInFlight {
            PsychologyCoachTrace.bootstrapSkipped(reason: "in_flight")
            return
        }
        bootstrapInFlight = true
        defer { bootstrapInFlight = false }

        if TraxsProPreviewSession.shared.activePreviewEnvironment != nil
            || ExploreModeSupport.isActive
        {
            messages = []
            phase = .ready
            return
        }

        defer { PsychologyCoachSessionStore.shared.clearReopenConversation() }

        if let reopen = PsychologyCoachSessionStore.shared.pendingReopenConversationID {
            PsychologyCoachTrace.bootstrapPhase("reopen_selectConversation")
            await selectConversation(reopen)
            if portfolioScope.scopeLocked == true {
                PsychologyCoachSessionStore.shared.applyPortfolioScope(portfolioScope)
            }
            return
        }

        await refreshConversationList()
        if PsychologyCoachSessionStore.shared.pendingReopenConversationID == nil,
           conversationID == nil,
           messages.isEmpty
        {
            let restoreID =
                PsychologyCoachSessionStore.shared.lastActiveConversationID
                ?? sortedPsychologyConversations.first(where: { $0.lastMessageAt != nil })?.id
            if let restoreID,
               sortedPsychologyConversations.contains(where: { $0.id == restoreID })
            {
                await selectConversation(restoreID)
                return
            }
        }
        messages = []
        phase = .ready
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
            PsychologyCoachSessionStore.shared.noteActiveConversation(id: conversationID)
            await refreshConversationList()
        } catch {
            persistErrorMessage =
                "Your reply is on screen, but saving to your account failed. Tap Retry Save."
        }
    }

    private static func userFacingCoachError(_ error: Error) -> String {
        let message = UserFacingError.message(for: error)
        if message.isEmpty || message.lowercased().contains("cancelled") {
            return "The coach request did not finish. Pull to refresh or tap Try again."
        }
        return message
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

    func sendFollowUp(_ question: String) async {
        await sendMessage(question)
    }

    func retryLastFailedSend() async {
        guard let text = pendingRetrySendText else { return }
        errorMessage = nil
        if messages.last?.role == .user, messages.last?.content == text {
            await sendMessage(text, resendExistingUser: messages.last)
        } else {
            await sendMessage(text)
        }
    }

    private func sendMessage(
        _ rawText: String,
        resendExistingUser existingUser: TradeAIMessage? = nil
    ) async {
        let trimmed = rawText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }

        if AICoachAccessGate.isRestricted {
            AICoachAccessGate.presentLockedGate(coach: .psychology)
            return
        }

        if TraxsProPreviewSession.shared.activePreviewEnvironment != nil || ExploreModeSupport.isActive {
            let user = TradeAIMessage(role: .user, content: trimmed)
            let assistant = TradeAIMessage(role: .assistant, content: deterministicFallback, promptKey: "preview")
            messages.append(contentsOf: [user, assistant])
            phase = .ready
            return
        }

        let turnGeneration = conversationSelectionGeneration
        errorMessage = nil
        persistErrorMessage = nil
        pendingPersistTurn = nil
        pendingRetrySendText = nil

        var attachments: [TradeAIAttachment] = []
        if existingUser == nil {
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
                    pendingRetrySendText = trimmed
                    return
                }
            }
        } else if let existingUser {
            attachments = existingUser.attachments
        }

        let user: TradeAIMessage
        if let existingUser {
            user = existingUser
        } else {
            user = TradeAIMessage(
                role: .user,
                content: trimmed,
                promptKey: "custom",
                attachments: attachments
            )
            messages.append(user)
        }

        isSendingTurn = true
        defer { isSendingTurn = false }

        if !isScopeLocked {
            syncPortfolioScopeFromController()
        }

        do {
            if conversationID == nil {
                let title = conversationTitle.trimmingCharacters(in: .whitespacesAndNewlines)
                let resolvedTitle = title.isEmpty ? "Psychology Coach" : title
                let created = try await ai.createPsychologyConversation(
                    PsychologyAICreateConversationRequest(
                        title: resolvedTitle,
                        portfolioScope: portfolioScope,
                        facts: facts
                    )
                )
                guard created.kind == "psychology" else {
                    throw AppError.unknown(message: "Could not start a psychology conversation.")
                }
                guard turnGeneration == conversationSelectionGeneration else {
                    #if DEBUG
                    PsychologyCoachTrace.sendStale(
                        turnGeneration: turnGeneration,
                        currentGeneration: conversationSelectionGeneration
                    )
                    #endif
                    return
                }
                conversationID = created.conversationID
                conversationTitle = resolvedTitle
                PsychologyCoachSessionStore.shared.noteActiveConversation(id: created.conversationID)
                await refreshConversationList()
            }

            let apiMessages: [PsychologyCoachAIMessage] = messages.map {
                PsychologyCoachAIMessage(
                    role: $0.role.rawValue,
                    content: $0.content,
                    attachments: $0.attachments.isEmpty ? nil : $0.attachments
                )
            }
            let response = try await ai.explainPsychologyCoach(
                PsychologyCoachAIRequest(
                    facts: facts,
                    portfolioScope: portfolioScope,
                    messages: apiMessages,
                    mode: .followUp,
                    conversationID: conversationID,
                    createConversation: false,
                    assistantMessageID: UUID().uuidString,
                    userMessage: PsychologyCoachAITurnUserMessage(
                        id: user.id,
                        displayContent: trimmed,
                        createdAt: ISO8601.string(from: user.createdAt),
                        attachments: attachments.isEmpty ? nil : attachments
                    )
                )
            )
            guard turnGeneration == conversationSelectionGeneration else {
                #if DEBUG
                PsychologyCoachTrace.sendStale(
                    turnGeneration: turnGeneration,
                    currentGeneration: conversationSelectionGeneration
                )
                #endif
                return
            }
            if let id = response.conversationID, conversationID == nil {
                conversationID = id
                PsychologyCoachSessionStore.shared.noteActiveConversation(id: id)
            }
            let isFirstSuccessfulTurn = !messages.contains { $0.role == .assistant }
            if isFirstSuccessfulTurn, conversationID != nil {
                portfolioScope.scopeLocked = true
                if let conversationID {
                    conversationScopeCache[conversationID] = portfolioScope
                }
                refreshLockedScopePresentation(fallbackScopeLabel: portfolioScope.scopeLabel)
                PsychologyCoachSessionStore.shared.applyPortfolioScope(portfolioScope)
            }
            let assistant = TradeAIMessage(
                id: response.assistantMessageID ?? UUID().uuidString,
                role: .assistant,
                content: response.reply,
                promptKey: "followUp"
            )
            messages.append(assistant)
            if response.shouldPersist {
                pendingPersistTurn = nil
                persistErrorMessage = nil
                await refreshConversationList()
            } else if let persistError = response.persistError, !persistError.isEmpty {
                pendingPersistTurn = (user, assistant)
                persistErrorMessage =
                    "Your reply is on screen, but saving to your account failed. Tap Retry Save."
            } else if response.conversationID == nil, conversationID == nil {
                pendingPersistTurn = (user, assistant)
                persistErrorMessage =
                    "Your reply is on screen, but saving to your account failed. Tap Retry Save."
            }
            PsychologyCoachSessionStore.shared.applyCachedAI(
                explanation: response.reply,
                factsHash: facts.factsHash
            )
            pendingRetrySendText = nil
            phase = .ready
        } catch is ThirdPartyAIConsentError {
            guard turnGeneration == conversationSelectionGeneration else { return }
            if messages.last?.id == user.id, existingUser == nil {
                messages.removeLast()
            }
            phase = .ready
        } catch {
            guard turnGeneration == conversationSelectionGeneration else { return }
            pendingRetrySendText = trimmed
            errorMessage = Self.userFacingCoachError(error)
            phase = .ready
        }
    }
}

struct PsychologyCoachView: View {
    let imagePipeline: (any ImagePipeline)?
    let navigationCoordinator: NavigationCoordinator
    private let tradesRepo: any TradeRepository
    private let rpc: (any RPCClient)?
    private let detailCache: DetailPresentationCache
    private let session: (any SessionProviding)?

    @State private var viewModel: PsychologyCoachViewModel
    @Environment(\.themeColors) private var colors

    init(
        facts: PsychologyCoachFacts,
        portfolioScope: TradeAIPortfolioScope,
        ai: any AIRepository,
        trades: any TradeRepository,
        detailCache: DetailPresentationCache,
        rpc: (any RPCClient)?,
        session: (any SessionProviding)?,
        imagePipeline: (any ImagePipeline)?,
        navigationCoordinator: NavigationCoordinator
    ) {
        self.imagePipeline = imagePipeline
        self.navigationCoordinator = navigationCoordinator
        self.tradesRepo = trades
        self.rpc = rpc
        self.detailCache = detailCache
        self.session = session
        _viewModel = State(
            initialValue: PsychologyCoachViewModel(
                facts: facts,
                portfolioScope: portfolioScope,
                ai: ai,
                trades: trades,
                detailCache: detailCache,
                rpc: rpc,
                session: session
            )
        )
    }

    var body: some View {
        Group {
            if case .failed(let message) = viewModel.phase, viewModel.messages.isEmpty {
                VStack(alignment: .leading, spacing: ExperienceSpacing.md) {
                    Text("Coach unavailable")
                        .experienceStyle(.headline)
                    Text(message)
                        .experienceStyle(.body, color: colors.secondaryText)
                    ExperienceButton(title: "Try again", kind: .primary) {
                        Task { await viewModel.bootstrap(forceRefresh: true) }
                    }
                }
                .padding(ExperienceSpacing.md)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            } else {
                PsychologyCoachConversationView(
                    viewModel: viewModel,
                    imagePipeline: imagePipeline,
                    navigationCoordinator: navigationCoordinator
                )
            }
        }
        .aiCoachConversationRootChrome()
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
            }
            ToolbarItem(placement: .topBarTrailing) {
                AICoachCoachSwitcherMenu(current: .psychology) { surface in
                    switch surface {
                    case .psychology:
                        break
                    case .generalTrade:
                        AICoachNavigationSupport.switchCoach(
                            to: .generalTradeCoach,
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
            PsychologyCoachConversationsListView(viewModel: viewModel)
        }
        .sheet(isPresented: $viewModel.showsConversationSwitcher) {
            PsychologyCoachConversationSwitcherSheet(
                viewModel: viewModel,
                onSeeMore: { viewModel.showsAllConversationsPage = true }
            )
        }
        .sheet(isPresented: $viewModel.showsNewConversationSheet) {
            AICoachNewConversationSheet(
                scopeDescription: "Start a new psychology thread. Scope locks after your first message.",
                title: $viewModel.newConversationTitle,
                isCreateDisabled: viewModel.newConversationTitle
                    .trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                    || viewModel.isCreatingConversation,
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
                },
                onSave: { Task { await viewModel.submitRename() } }
            )
        }
        .alert("Delete Conversation?", isPresented: $viewModel.showsDeleteConversationConfirmation) {
            Button("Cancel", role: .cancel) { viewModel.cancelDeleteConversation() }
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
        .toolbar(.hidden, for: .tabBar)
        .sheet(isPresented: $viewModel.scopeController.showsFiltersSheet) {
            AICoachScopeFiltersSheet(scope: viewModel.scopeController)
                .onAppear { viewModel.scopeController.prepareDraftScopeFilters() }
        }
        .onChange(of: viewModel.scopeController.showsFiltersSheet) { _, presented in
            if presented, viewModel.isScopeLocked {
                viewModel.scopeController.showsFiltersSheet = false
            }
        }
        .sheet(isPresented: $viewModel.showsTradePicker) {
            if let store = viewModel.tradePickerStore, let imagePipeline {
                TradeSharePickerSheet.aiCoachMultiAttach(
                    store: store,
                    imagePipeline: imagePipeline,
                    alreadyStagedIDs: viewModel.stagedTradeIDsForPicker,
                    onAttach: { viewModel.stageTrades($0) },
                    onClose: { viewModel.showsTradePicker = false }
                )
            }
        }
        .task(id: viewModel.bootstrapGeneration) {
            await viewModel.bootstrap()
        }
        .accessibilityIdentifier("psychologyCoach.view")
    }
}