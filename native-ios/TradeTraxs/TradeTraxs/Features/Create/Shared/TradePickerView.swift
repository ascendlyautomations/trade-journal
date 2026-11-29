import SwiftUI

/// Bounded recent-trade picker reused by Create flows and DM/Room trade share.
struct TradePickerView: View {
    let trades: [Trade]
    let imagePipeline: any ImagePipeline
    var isLoading: Bool
    var title: String = "Link Trade"
    var emptyTitle: String = "No trades yet"
    var emptyMessage: String = "Log a trade first, then link it here."
    var allowsMultipleSelection: Bool = false
    /// Trades already staged on the composer; shown disabled and cannot be selected again.
    var disabledTradeIDs: Set<TradeID> = []
    /// Max trades the user may newly select in this session (excluding `disabledTradeIDs`).
    var maximumNewSelections: Int?
    /// When set, search/date/pagination use server trade history (AI coach attach flows).
    var pickerStore: AICoachTradePickerStore?
    var showsScopeBar: Bool = false
    var onSelect: (Trade) -> Void
    var onSelectMultiple: (([Trade]) -> Void)?
    var onClose: () -> Void

    @Environment(\.themeColors) private var colors
    @State private var selectedIDs: Set<TradeID> = []
    @State private var searchText = ""

    private var usesServerHistory: Bool { pickerStore != nil }

    private var displayTrades: [Trade] {
        pickerStore?.tradesList ?? trades
    }

    private var displayIsLoading: Bool {
        pickerStore?.isLoading ?? isLoading
    }

    private var filteredTrades: [Trade] {
        guard !usesServerHistory else { return displayTrades }
        let query = searchText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !query.isEmpty else { return displayTrades }
        return displayTrades.filter { trade in
            let ticker = TradeDisplay.tickerText(trade.symbol).lowercased()
            let account = trade.accountID?.rawValue.lowercased() ?? ""
            return ticker.contains(query.lowercased()) || account.contains(query.lowercased())
        }
    }

    private var selectionCap: Int {
        maximumNewSelections ?? displayTrades.count
    }

    private var serverEmptyTitle: String {
        if usesServerHistory, pickerStore?.didFailLoad == true {
            return "Couldn't load trades"
        }
        return emptyTitle
    }

    private var serverEmptyMessage: String {
        if usesServerHistory, let pickerStore {
            return pickerStore.emptyStateMessage
        }
        return emptyMessage
    }

    private var searchBinding: Binding<String> {
        if let pickerStore {
            return Binding(
                get: { pickerStore.searchText },
                set: { pickerStore.searchText = $0 }
            )
        }
        return $searchText
    }

    var body: some View {
        Group {
            if displayIsLoading {
                ExperienceLoadingSpinner(message: "Loading trades…")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if displayTrades.isEmpty {
                VStack(spacing: ExperienceSpacing.md) {
                    ExperienceEmptyState(
                        icon: .trades,
                        title: serverEmptyTitle,
                        message: serverEmptyMessage
                    )
                    if usesServerHistory, pickerStore?.didFailLoad == true {
                        ExperienceButton(title: "Try Again", kind: .secondary) {
                            Task { await pickerStore?.prepareForPresentation() }
                        }
                        .padding(.horizontal, ExperienceSpacing.md)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                List {
                    ForEach(filteredTrades) { trade in
                        if allowsMultipleSelection {
                            Button {
                                toggleSelection(for: trade)
                            } label: {
                                TradePickerRowView(
                                    trade: trade,
                                    imagePipeline: imagePipeline,
                                    isSelected: isTradeSelected(trade),
                                    showsSelectionCheckmark: true,
                                    isDisabled: disabledTradeIDs.contains(trade.id),
                                    accountTitle: pickerStore?.displayAccountTitle(for: trade),
                                    showsExistingConversationBadge: pickerStore?.conversationTradeIDs.contains(trade.id) == true
                                )
                            }
                            .buttonStyle(.experiencePlain)
                            .disabled(disabledTradeIDs.contains(trade.id))
                            .accessibilityIdentifier(pickerAccessibilityID(for: trade))
                            .onAppear {
                                guard usesServerHistory, trade.id == filteredTrades.last?.id else { return }
                                Task { await pickerStore?.loadMoreIfNeeded() }
                            }
                        } else {
                            Button {
                                onSelect(trade)
                            } label: {
                                TradePickerRowView(
                                    trade: trade,
                                    imagePipeline: imagePipeline,
                                    accountTitle: pickerStore?.displayAccountTitle(for: trade),
                                    showsExistingConversationBadge: pickerStore?.conversationTradeIDs.contains(trade.id) == true
                                )
                            }
                            .accessibilityIdentifier(pickerAccessibilityID(for: trade))
                        }
                    }
                    if usesServerHistory, pickerStore?.isLoadingMore == true {
                        HStack {
                            Spacer()
                            ProgressView()
                            Spacer()
                        }
                        .listRowBackground(Color.clear)
                    }
                }
                .experienceInsetGroupedListStyle(pageBackground: false)
                .searchable(
                    text: searchBinding,
                    prompt: usesServerHistory ? "Search trades…" : "Search ticker"
                )
                .onChange(of: pickerStore?.searchText) { _, _ in
                    pickerStore?.scheduleSearchReload()
                }
            }
        }
        .experienceScreenBackground()
        .experienceNavigationTitle(title)
        .safeAreaInset(edge: .top, spacing: 0) {
            if showsScopeBar, let pickerStore {
                AICoachTradePickerScopeBar(store: pickerStore)
            }
        }
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Close", action: onClose)
            }
            if usesServerHistory, !showsScopeBar, let pickerStore {
                ToolbarItem(placement: .topBarTrailing) {
                    HStack(spacing: ExperienceSpacing.xs) {
                        sortMenu(store: pickerStore)
                        timePeriodButton(store: pickerStore)
                    }
                }
            }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if allowsMultipleSelection, !displayIsLoading, !displayTrades.isEmpty {
                attachFooter
            }
        }
        .sheet(isPresented: timePeriodSheetBinding) {
            if let pickerStore {
                AICoachTradePickerTimePeriodSheet(store: pickerStore)
                    .experienceSheetChrome()
            }
        }
        .accessibilityIdentifier(rootAccessibilityIdentifier)
    }

    @ViewBuilder
    private func sortMenu(store: AICoachTradePickerStore) -> some View {
        Menu {
            ForEach(
                [
                    TradeHistorySort.newest,
                    .oldest,
                    .highestPnL,
                    .lowestPnL,
                    .highestRR,
                    .lowestRR
                ],
                id: \.self
            ) { sort in
                Button {
                    store.setSort(sort)
                } label: {
                    if store.filters.sort == sort {
                        Label(sort.title, systemImage: "checkmark")
                    } else {
                        Text(sort.title)
                    }
                }
            }
        } label: {
            Image(systemName: "arrow.up.arrow.down")
                .font(.footnote.weight(.semibold))
                .frame(minWidth: 32, minHeight: 32)
                .experienceFilterCapsule()
        }
        .accessibilityLabel("Sort trades")
    }

    @ViewBuilder
    private func timePeriodButton(store: AICoachTradePickerStore) -> some View {
        Button {
            ExperienceHaptics.play(.selection)
            store.openTimePeriodSheet()
        } label: {
            HStack(spacing: 4) {
                Image(systemName: "slider.horizontal.3")
                    .font(.footnote.weight(.semibold))
                Text(store.timePeriodLabel)
                    .experienceStyle(.footnote, color: colors.primaryText)
                    .lineLimit(1)
            }
            .padding(.horizontal, ExperienceSpacing.sm)
            .frame(minHeight: 32)
            .experienceFilterCapsule()
            .overlay(alignment: .topTrailing) {
                if store.showsTimePeriodFilterIndicator {
                    Circle()
                        .fill(colors.accent)
                        .frame(width: 7, height: 7)
                        .offset(x: 4, y: -4)
                }
            }
        }
        .buttonStyle(.experiencePlain)
        .accessibilityLabel("Time period")
        .accessibilityValue(store.timePeriodLabel)
        .accessibilityIdentifier("aiCoach.tradePicker.timePeriod")
    }

    private var timePeriodSheetBinding: Binding<Bool> {
        Binding(
            get: { pickerStore?.showsTimePeriodSheet ?? false },
            set: { newValue in
                pickerStore?.showsTimePeriodSheet = newValue
            }
        )
    }

    @ViewBuilder
    private var attachFooter: some View {
        let count = effectiveSelectedCount
        VStack(spacing: ExperienceSpacing.xs) {
            ExperienceButton(
                title: count == 0 ? "Attach Trades" : "Attach \(count) Trade\(count == 1 ? "" : "s")",
                kind: .primary
            ) {
                if let pickerStore {
                    onSelectMultiple?(pickerStore.resolvedSelectedTrades())
                } else {
                    let chosen = displayTrades.filter { selectedIDs.contains($0.id) }
                    onSelectMultiple?(chosen)
                }
                onClose()
            }
            .disabled(count == 0)
            .accessibilityIdentifier("aiCoach.tradePicker.attach")
        }
        .padding(.horizontal, ExperienceSpacing.md)
        .padding(.vertical, ExperienceSpacing.sm)
        .background(colors.navigationBackground.opacity(0.96))
    }

    private var effectiveSelectedCount: Int {
        if let pickerStore {
            return pickerStore.selectedIDs.subtracting(disabledTradeIDs).count
        }
        return selectedIDs.count
    }

    private func isTradeSelected(_ trade: Trade) -> Bool {
        if let pickerStore {
            return pickerStore.isTradeSelected(trade, disabledIDs: disabledTradeIDs)
        }
        return disabledTradeIDs.contains(trade.id) || selectedIDs.contains(trade.id)
    }

    private func toggleSelection(for trade: Trade) {
        if let pickerStore {
            let changed = pickerStore.toggleSelection(
                for: trade,
                selectionCap: selectionCap,
                disabledIDs: disabledTradeIDs
            )
            ExperienceHaptics.play(changed ? .selection : .warning)
            return
        }
        guard !disabledTradeIDs.contains(trade.id) else { return }
        if selectedIDs.contains(trade.id) {
            selectedIDs.remove(trade.id)
            ExperienceHaptics.play(.selection)
            return
        }
        guard selectedIDs.count < selectionCap else {
            ExperienceHaptics.play(.warning)
            return
        }
        selectedIDs.insert(trade.id)
        ExperienceHaptics.play(.selection)
    }

    private var rootAccessibilityIdentifier: String {
        title == "Send Trade" ? "conversation.tradePicker" : "create.tradePicker"
    }

    private func pickerAccessibilityID(for trade: Trade) -> String {
        title == "Send Trade"
            ? "conversation.tradePicker.\(trade.id.rawValue)"
            : "create.tradePicker.\(trade.id.rawValue)"
    }
}