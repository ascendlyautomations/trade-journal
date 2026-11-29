import SwiftUI

/// Compact conversation picker for General Trade AI (max 6 + See More).
struct GeneralTradeAIConversationSwitcherSheet: View {
    @Bindable var viewModel: GeneralTradeAICoachViewModel
    let onSeeMore: () -> Void

    @Environment(\.themeColors) private var colors
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List {
                Section {
                    AICoachConversationInboxListContent(
                        items: viewModel.dropdownConversations,
                        activeConversationID: viewModel.conversationID,
                        isSelectMode: $viewModel.isConversationSelectMode,
                        selectedIDs: $viewModel.selectedConversationIDs,
                        defaultTitle: "General Trade AI",
                        showsDetailedRows: false,
                        onRename: { viewModel.presentRename(for: $0) },
                        onOpen: { id in
                            Task {
                                await viewModel.selectConversation(id)
                                dismiss()
                            }
                        },
                        onRequestDelete: { viewModel.requestDeleteConversation($0) }
                    )
                }

                if viewModel.hasMoreConversationsThanDropdown, !viewModel.isConversationSelectMode {
                    Section {
                        Button {
                            dismiss()
                            onSeeMore()
                        } label: {
                            Text("See More")
                                .experienceStyle(.body, color: colors.accent)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        .listRowBackground(
                            AICoachConversationListChrome.rowBackground(
                                colors,
                                colorScheme: colorScheme,
                                presentation: .sheet
                            )
                        )
                    }
                }
            }
            .experiencePlainListStyle()
            .aiCoachConversationListCanvas(presentation: .sheet)
            .aiCoachConversationListNavigationTitle(
                "Conversations",
                isSelectMode: viewModel.isConversationSelectMode
            )
            .toolbar {
                AICoachConversationListToolbar(
                    isSelectMode: $viewModel.isConversationSelectMode,
                    totalCount: viewModel.dropdownConversations.count,
                    showsNewConversation: true,
                    onDismissSheet: { dismiss() },
                    onNewConversation: {
                        dismiss()
                        DispatchQueue.main.async {
                            viewModel.showsNewConversationSheet = true
                        }
                    },
                    onSelectAll: {
                        viewModel.selectAllListedConversations(viewModel.dropdownConversations)
                    },
                    onDeselectAll: viewModel.deselectAllConversations
                )
            }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                if viewModel.isConversationSelectMode, !viewModel.selectedConversationIDs.isEmpty {
                    AICoachConversationBulkDeleteBar(
                        count: viewModel.selectedConversationIDs.count,
                        isDeleting: viewModel.isBulkDeletingConversations
                    ) {
                        viewModel.requestBulkDeleteSelectedConversations()
                    }
                }
            }
        }
        .background(colors.sheetBackground.ignoresSafeArea())
        .experienceSheetChrome(
            detents: [.medium, .large],
            dragIndicator: .visible
        )
        .onDisappear {
            viewModel.beginRenameIfPending()
        }
    }
}