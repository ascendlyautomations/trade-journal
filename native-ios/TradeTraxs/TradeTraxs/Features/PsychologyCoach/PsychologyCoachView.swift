import SwiftUI

@MainActor
@Observable
final class PsychologyCoachViewModel {
    enum Phase: Equatable {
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
    private(set) var bootstrapGeneration = 0
    private(set) var isLoadingHistory = false

    var draft = ""
    var pendingAttachmentData: Data?
    var pendingAttachmentMime = "image/jpeg"
    var showsTradePicker = false
    var pendingAttachedTrades: [Trade] = []
    private(set) var tradePickerStore: AICoachTradePickerStore?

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

    private let ai: any AIRepository
    private let trades: any TradeRepository
    private let detailCache: DetailPresentationCache
    private var attachedTradesByID: [TradeID: Trade] = [:]
    private var profileID: ProfileID?
    private var bootstrapInFlight = false

    init(
        facts: PsychologyCoachFacts,
        portfolioScope: TradeAIPortfolioScope,
        ai: any AIRepository,
        trades: any TradeRepository,
        detailCache: DetailPresentationCache
    ) {
        self.facts = facts
        self.portfolioScope = portfolioScope
        self.ai = ai
        self.trades = trades
        self.detailCache = detailCache
    }

    var lockedScopeLabel: String {
        portfolioScope.scopeLabel ?? facts.scope.label
    }

    func tradeForAttachment(_ id: TradeID) -> Trade? {
        attachedTradesByID[id]
            ?? detailCache.trade(id: id)
    }

    func presentTradePicker() {
        ExperienceHaptics.play(.selection)
        ensureTradePickerStore()
        showsTradePicker = true
    }

    func ensureTradePickerStore() {
        guard tradePickerStore == nil, let profileID else { return }
        tradePickerStore = AICoachTradePickerStore(trades: trades, profileID: profileID)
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

    var isLoading: Bool {
        if case .loading = phase, !messages.isEmpty { return true }
        return false
    }

    var showsConversationStarters: Bool {
        guard messages.isEmpty, !isLoadingHistory, !isLoading else { return false }
        if case .failed = phase { return false }
        return true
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
        portfolioScope.scopeLocked == true || (conversationID != nil && !messages.isEmpty)
    }

    func refreshConversationList() async {
        do {
            let inbox = try await ai.loadConversationInbox(limit: 100)
            conversations = inbox.filter { $0.kind == "psychology" }
        } catch {
            conversations = []
        }
    }

    func startNewConversation() {
        PsychologyCoachSessionStore.shared.clearReopenConversation()
        conversationID = nil
        conversationTitle = "Psychology Coach"
        messages = []
        pendingAttachedTrades = []
        pendingAttachmentData = nil
        if let scope = PsychologyCoachSessionStore.shared.portfolioScope {
            portfolioScope = scope
        }
        phase = .ready
        bootstrapGeneration += 1
    }

    func requestDeleteConversation(_ id: AIConversationID) {
        pendingDeleteConversationID = id
        showsDeleteConversationConfirmation = true
    }

    func cancelDeleteConversation() {
        pendingDeleteConversationID = nil
        showsDeleteConversationConfirmation = false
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
        showsConversationSwitcher = false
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
        do {
            try await ai.renameAICoachConversation(id: target, title: trimmed)
            showsRenameSheet = false
            renameTargetID = nil
            if conversationID == target {
                conversationTitle = trimmed
            }
            await refreshConversationList()
        } catch {
            renameErrorMessage = UserFacingError.message(for: error)
        }
    }

    func selectConversation(_ id: AIConversationID) async {
        conversationID = id
        if let row = conversations.first(where: { $0.id == id }) {
            conversationTitle = row.title ?? "Psychology Coach"
        }
        isLoadingHistory = true
        phase = .loading
        defer { isLoadingHistory = false }
        do {
            let loaded = try await ai.loadConversationMessages(conversationID: id)
            if let snapshot = loaded.0.psychologyFactsSnapshot {
                facts = snapshot
            }
            if let scope = loaded.0.portfolioScope {
                portfolioScope = scope
            }
            messages = loaded.1
            await hydrateAttachedTradesFromMessages()
            phase = .ready
        } catch {
            phase = .failed(Self.userFacingCoachError(error))
        }
    }

    func bootstrap(forceRefresh: Bool = false) async {
        _ = forceRefresh
        profileID = SessionBootstrapStore.shared.last.map { ProfileID($0.data.viewer.id) }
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
            conversationID = reopen
            isLoadingHistory = true
            phase = .loading
            defer {
                isLoadingHistory = false
            }
            do {
                let loaded = try await ai.loadConversationMessages(conversationID: reopen)
                if let snapshot = loaded.0.psychologyFactsSnapshot {
                    facts = snapshot
                }
                if let scope = loaded.0.portfolioScope {
                    portfolioScope = scope
                    PsychologyCoachSessionStore.shared.applyPortfolioScope(scope)
                }
                messages = loaded.1
                conversationTitle = loaded.0.title ?? "Psychology Coach"
                await hydrateAttachedTradesFromMessages()
                phase = .ready
            } catch {
                PsychologyCoachTrace.bootstrapFailed(
                    category: String(describing: type(of: error)).prefix(40).description
                )
                phase = .failed(Self.userFacingCoachError(error))
            }
            return
        }

        await refreshConversationList()
        messages = []
        phase = .ready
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

    private func sendMessage(_ rawText: String) async {
        let trimmed = rawText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }

        if TraxsProPreviewSession.shared.activePreviewEnvironment != nil || ExploreModeSupport.isActive {
            let user = TradeAIMessage(role: .user, content: trimmed)
            let assistant = TradeAIMessage(role: .assistant, content: deterministicFallback, promptKey: "preview")
            messages.append(contentsOf: [user, assistant])
            phase = .ready
            return
        }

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
                phase = .failed("We couldn't upload that image. Try again.")
                return
            }
        }

        let user = TradeAIMessage(
            role: .user,
            content: trimmed,
            promptKey: "custom",
            attachments: attachments
        )
        messages.append(user)
        phase = .loading

        do {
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
                    createConversation: conversationID == nil,
                    assistantMessageID: UUID().uuidString,
                    userMessage: PsychologyCoachAITurnUserMessage(
                        id: user.id,
                        displayContent: trimmed,
                        createdAt: ISO8601.string(from: user.createdAt),
                        attachments: attachments.isEmpty ? nil : attachments
                    )
                )
            )
            if let id = response.conversationID {
                conversationID = id
                portfolioScope.scopeLocked = true
                await refreshConversationList()
            }
            let assistant = TradeAIMessage(
                id: response.assistantMessageID ?? UUID().uuidString,
                role: .assistant,
                content: response.reply,
                promptKey: "followUp"
            )
            messages.append(assistant)
            PsychologyCoachSessionStore.shared.applyCachedAI(
                explanation: response.reply,
                factsHash: facts.factsHash
            )
            phase = .ready
        } catch is ThirdPartyAIConsentError {
            if messages.last?.id == user.id {
                messages.removeLast()
            }
            phase = .ready
        } catch {
            phase = .failed(UserFacingError.message(for: error))
        }
    }
}

struct PsychologyCoachView: View {
    let imagePipeline: (any ImagePipeline)?
    let navigationCoordinator: NavigationCoordinator

    @State private var viewModel: PsychologyCoachViewModel
    @Environment(\.themeColors) private var colors

    init(
        facts: PsychologyCoachFacts,
        portfolioScope: TradeAIPortfolioScope,
        ai: any AIRepository,
        trades: any TradeRepository,
        detailCache: DetailPresentationCache,
        imagePipeline: (any ImagePipeline)?,
        navigationCoordinator: NavigationCoordinator
    ) {
        self.imagePipeline = imagePipeline
        self.navigationCoordinator = navigationCoordinator
        _viewModel = State(
            initialValue: PsychologyCoachViewModel(
                facts: facts,
                portfolioScope: portfolioScope,
                ai: ai,
                trades: trades,
                detailCache: detailCache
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
        .experienceChevronOnlyBackNavigationChrome()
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
        .sheet(isPresented: $viewModel.showsRenameSheet) {
            AICoachRenameConversationSheet(
                title: $viewModel.renameDraft,
                isSaveDisabled: viewModel.renameDraft
                    .trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                onCancel: {
                    viewModel.showsRenameSheet = false
                    viewModel.renameTargetID = nil
                },
                onSave: { Task { await viewModel.submitRename() } }
            )
        }
        .alert("Delete Conversation?", isPresented: $viewModel.showsDeleteConversationConfirmation) {
            Button("Cancel", role: .cancel) { viewModel.cancelDeleteConversation() }
            Button("Delete", role: .destructive) {
                Task { await viewModel.confirmDeleteConversation() }
            }
        } message: {
            Text("This conversation and its messages will be permanently deleted.")
        }
        .toolbar(.hidden, for: .tabBar)
        .sheet(isPresented: $viewModel.showsTradePicker) {
            if let store = viewModel.tradePickerStore, let imagePipeline {
                TradeSharePickerSheet.aiCoachMultiAttach(
                    store: store,
                    imagePipeline: imagePipeline,
                    alreadyStagedIDs: viewModel.stagedTradeIDsForPicker,
                    onAttach: { viewModel.stageTrades($0) },
                    onClose: { viewModel.showsTradePicker = false }
                )
                .task { await store.loadIfNeeded() }
            }
        }
        .task(id: viewModel.bootstrapGeneration) {
            await viewModel.bootstrap()
        }
        .accessibilityIdentifier("psychologyCoach.view")
    }
}