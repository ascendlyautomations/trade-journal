import SwiftUI

struct AICoachConversationBulkDeleteBar: View {
    let count: Int
    let isDeleting: Bool
    let onDelete: () -> Void

    @Environment(\.themeColors) private var colors

    var body: some View {
        VStack(spacing: 0) {
            colors.separator.frame(height: ExperienceBorder.hairline)
            Button(action: onDelete) {
                Text(isDeleting ? "Deleting…" : "Delete \(count) Chat\(count == 1 ? "" : "s")")
                    .font(.body.weight(.semibold))
                    .foregroundStyle(colors.error)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, ExperienceSpacing.md)
            }
            .disabled(isDeleting || count == 0)
            .buttonStyle(.experiencePlain)
            .accessibilityIdentifier("aiCoach.conversations.bulkDelete")
        }
        .background(colors.backgroundSecondary.opacity(0.98))
    }
}

struct AICoachConversationListRow: View {
    let item: TradeAIConversationInboxItem
    let isActive: Bool
    let isSelectMode: Bool
    let isSelected: Bool
    let showsRename: Bool
    let showsDetailedMetadata: Bool
    let defaultTitle: String
    let onRename: () -> Void
    let onToggleSelect: () -> Void
    let onOpen: () -> Void

    @Environment(\.themeColors) private var colors

    var body: some View {
        HStack(spacing: ExperienceSpacing.sm) {
            if isSelectMode {
                Button(action: onToggleSelect) {
                    Image(systemName: isSelected ? "checkmark.circle.fill" : "circle")
                        .font(.system(size: 22, weight: .semibold))
                        .foregroundStyle(isSelected ? colors.accent : colors.tertiaryText)
                        .frame(width: ExperienceAccessibility.minTouchTarget, height: ExperienceAccessibility.minTouchTarget)
                }
                .buttonStyle(.experiencePlain)
                .accessibilityLabel(isSelected ? "Deselect" : "Select")
            } else if showsRename {
                Button(action: onRename) {
                    Image(systemName: "pencil")
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(colors.secondaryText)
                        .frame(width: ExperienceAccessibility.minTouchTarget, height: ExperienceAccessibility.minTouchTarget)
                }
                .buttonStyle(.experiencePlain)
                .accessibilityLabel("Rename \(item.title ?? defaultTitle)")
            }

            Button {
                if isSelectMode {
                    onToggleSelect()
                } else {
                    onOpen()
                }
            } label: {
                HStack(spacing: ExperienceSpacing.xs) {
                    if showsDetailedMetadata, showsDetailedPreview {
                        detailedTitleBlock
                    } else {
                        Text(item.title ?? defaultTitle)
                            .experienceStyle(.body, color: colors.primaryText)
                            .lineLimit(1)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    if !isSelectMode, isActive {
                        Image(systemName: "checkmark")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(colors.accent)
                    }
                }
            }
            .buttonStyle(.experiencePlain)
        }
    }

    private var showsDetailedPreview: Bool {
        item.preview?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false
            || item.lastMessageAt != nil
    }

    @ViewBuilder
    private var detailedTitleBlock: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
            HStack(alignment: .firstTextBaseline, spacing: ExperienceSpacing.xs) {
                Text(item.title ?? defaultTitle)
                    .experienceStyle(.body, color: colors.primaryText)
                    .lineLimit(1)
                Spacer(minLength: 4)
                if let timestamp = item.lastMessageAt {
                    Text(MessagesInboxSupport.relativeTimestamp(timestamp))
                        .experienceStyle(.caption, color: colors.tertiaryText)
                        .lineLimit(1)
                }
            }
            if let preview = item.preview?.trimmingCharacters(in: .whitespacesAndNewlines), !preview.isEmpty {
                Text(preview)
                    .experienceStyle(.caption, color: colors.secondaryText)
                    .lineLimit(2)
                    .multilineTextAlignment(.leading)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.vertical, ExperienceSpacing.xxs)
    }
}

/// Conversation inbox chrome — normal mode vs bulk-select mode (sheet popup and full list).
struct AICoachConversationListToolbar: ToolbarContent {
    @Binding var isSelectMode: Bool
    var totalCount: Int
    var showsNewConversation: Bool = false
    var onDismissSheet: (() -> Void)?
    var onNewConversation: (() -> Void)?
    var onSelectAll: () -> Void
    var onDeselectAll: () -> Void

    @Environment(\.themeColors) private var colors

    var body: some ToolbarContent {
        if isSelectMode {
            ToolbarItem(placement: .topBarLeading) {
                selectModeButton("Select All", action: onSelectAll)
                    .disabled(totalCount == 0)
            }
            ToolbarItem(placement: .principal) {
                selectModeButton("Deselect All", action: onDeselectAll)
            }
            ToolbarItem(placement: .topBarTrailing) {
                selectModeButton("Done", font: .body.weight(.semibold)) {
                    ExperienceHaptics.play(.selection)
                    onDeselectAll()
                    isSelectMode = false
                }
            }
        } else {
            if let onDismissSheet {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Done", action: onDismissSheet)
                        .foregroundStyle(colors.accent)
                }
            }
            if showsNewConversation, let onNewConversation {
                ToolbarItem(placement: .confirmationAction) {
                    Button(action: onNewConversation) {
                        Image(systemName: "plus")
                            .font(.body.weight(.semibold))
                    }
                    .accessibilityLabel("New Conversation")
                }
            }
            ToolbarItem(placement: .topBarTrailing) {
                Button("Select") {
                    ExperienceHaptics.play(.selection)
                    isSelectMode = true
                }
                .foregroundStyle(colors.accent)
            }
        }
    }

    private func selectModeButton(
        _ title: String,
        font: Font = .subheadline.weight(.medium),
        action: @escaping () -> Void
    ) -> some View {
        Button(title, action: action)
            .font(font)
            .foregroundStyle(colors.accent)
            .lineLimit(1)
            .minimumScaleFactor(0.85)
    }
}

extension View {
    /// Hides the navigation title while bulk selection is active.
    func aiCoachConversationListNavigationTitle(
        _ title: String,
        isSelectMode: Bool
    ) -> some View {
        experienceNavigationTitle(isSelectMode ? "" : title)
            .navigationBarTitleDisplayMode(.inline)
    }
}

struct AICoachConversationInboxListContent: View {
    let items: [TradeAIConversationInboxItem]
    let activeConversationID: AIConversationID?
    @Binding var isSelectMode: Bool
    @Binding var selectedIDs: Set<AIConversationID>
    let defaultTitle: String
    let showsDetailedRows: Bool
    let onRename: (TradeAIConversationInboxItem) -> Void
    let onOpen: (AIConversationID) -> Void
    let onRequestDelete: (AIConversationID) -> Void

    @Environment(\.themeColors) private var colors
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.aiCoachConversationListPresentation) private var listPresentation

    var body: some View {
        ForEach(items) { item in
            AICoachConversationListRow(
                item: item,
                isActive: activeConversationID == item.id,
                isSelectMode: isSelectMode,
                isSelected: selectedIDs.contains(item.id),
                showsRename: !isSelectMode,
                showsDetailedMetadata: showsDetailedRows,
                defaultTitle: defaultTitle,
                onRename: { onRename(item) },
                onToggleSelect: { toggle(item.id) },
                onOpen: { onOpen(item.id) }
            )
            .listRowBackground(
                AICoachConversationListChrome.rowBackground(
                    colors,
                    colorScheme: colorScheme,
                    presentation: listPresentation
                )
            )
            .listRowSeparatorTint(colors.separator)
            .swipeActions(edge: .trailing, allowsFullSwipe: !isSelectMode) {
                Button(role: .destructive) {
                    onRequestDelete(item.id)
                } label: {
                    Label("Delete", systemImage: "trash")
                }
            }
        }
    }

    private func toggle(_ id: AIConversationID) {
        if selectedIDs.contains(id) {
            selectedIDs.remove(id)
        } else {
            selectedIDs.insert(id)
        }
        ExperienceHaptics.play(.selection)
    }
}

/// Individual Trade AI inbox row — trade metadata plus last coach activity.
struct AICoachIndividualTradeConversationRow: View {
    let item: TradeAIConversationInboxItem
    let tradeSummary: TradeSummary?

    @Environment(\.themeColors) private var colors

    var body: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
            HStack(alignment: .firstTextBaseline, spacing: ExperienceSpacing.xs) {
                Text(primaryTitle)
                    .experienceStyle(.body, color: colors.primaryText)
                    .lineLimit(1)
                Spacer(minLength: 4)
                if let timestamp = item.lastMessageAt {
                    Text(MessagesInboxSupport.relativeTimestamp(timestamp))
                        .experienceStyle(.caption, color: colors.tertiaryText)
                        .lineLimit(1)
                }
            }
            if let metadataLine {
                Text(metadataLine)
                    .experienceStyle(.caption, color: colors.secondaryText)
                    .lineLimit(1)
            }
            if let preview = item.preview?.trimmingCharacters(in: .whitespacesAndNewlines), !preview.isEmpty {
                Text(preview)
                    .experienceStyle(.caption, color: colors.tertiaryText)
                    .lineLimit(2)
                    .multilineTextAlignment(.leading)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.vertical, ExperienceSpacing.xxs)
        .accessibilityIdentifier("individualTradeAI.conversation.\(item.id.rawValue)")
    }

    private var primaryTitle: String {
        if let tradeSummary {
            return TradeDisplay.tickerText(tradeSummary.symbol)
        }
        return parsedTicker(from: item.title) ?? item.title ?? "Trade AI"
    }

    private var metadataLine: String? {
        guard let tradeSummary else {
            return item.tradeID != nil ? "Trade · Last activity" : nil
        }
        let side = tradeSummary.side == .long ? "Long" : "Short"
        let pnl = TradeDisplay.pnlText(tradeSummary.realizedPnL)
        let tradedOn = TradeDisplay.dateText(tradeSummary.entryAt)
        return "\(side) · \(pnl) · \(tradedOn)"
    }

    private func parsedTicker(from title: String?) -> String? {
        guard let title else { return nil }
        let parts = title.components(separatedBy: " · ")
        let ticker = parts.first?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return ticker.isEmpty ? nil : ticker
    }
}

struct AICoachIndividualTradeInboxListContent: View {
    let items: [TradeAIConversationInboxItem]
    let tradeSummary: (TradeAIConversationInboxItem) -> TradeSummary?
    @Binding var isSelectMode: Bool
    @Binding var selectedIDs: Set<AIConversationID>
    let onOpen: (TradeAIConversationInboxItem) -> Void
    let onRequestDelete: (AIConversationID) -> Void
    let onEnterSelectMode: (AIConversationID) -> Void

    @Environment(\.themeColors) private var colors
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.aiCoachConversationListPresentation) private var listPresentation

    var body: some View {
        ForEach(items) { item in
            HStack(spacing: ExperienceSpacing.sm) {
                if isSelectMode {
                    Button {
                        toggle(item.id)
                    } label: {
                        Image(systemName: selectedIDs.contains(item.id) ? "checkmark.circle.fill" : "circle")
                            .font(.system(size: 22, weight: .semibold))
                            .foregroundStyle(
                                selectedIDs.contains(item.id) ? colors.accent : colors.tertiaryText
                            )
                            .frame(
                                width: ExperienceAccessibility.minTouchTarget,
                                height: ExperienceAccessibility.minTouchTarget
                            )
                    }
                    .buttonStyle(.experiencePlain)
                    .accessibilityLabel(selectedIDs.contains(item.id) ? "Deselect" : "Select")
                }

                Button {
                    if isSelectMode {
                        toggle(item.id)
                    } else {
                        ExperienceHaptics.play(.selection)
                        onOpen(item)
                    }
                } label: {
                    AICoachIndividualTradeConversationRow(
                        item: item,
                        tradeSummary: tradeSummary(item)
                    )
                }
                .buttonStyle(.experiencePlain)
            }
            .listRowBackground(
                AICoachConversationListChrome.rowBackground(
                    colors,
                    colorScheme: colorScheme,
                    presentation: listPresentation
                )
            )
            .listRowSeparatorTint(colors.separator)
            .contextMenu {
                Button {
                    onEnterSelectMode(item.id)
                } label: {
                    Label("Select", systemImage: "checkmark.circle")
                }
                Button(role: .destructive) {
                    onRequestDelete(item.id)
                } label: {
                    Label("Delete", systemImage: "trash")
                }
            }
            .swipeActions(edge: .trailing, allowsFullSwipe: !isSelectMode) {
                Button(role: .destructive) {
                    onRequestDelete(item.id)
                } label: {
                    Label("Delete", systemImage: "trash")
                }
            }
        }
    }

    private func toggle(_ id: AIConversationID) {
        if selectedIDs.contains(id) {
            selectedIDs.remove(id)
        } else {
            selectedIDs.insert(id)
        }
        ExperienceHaptics.play(.selection)
    }
}