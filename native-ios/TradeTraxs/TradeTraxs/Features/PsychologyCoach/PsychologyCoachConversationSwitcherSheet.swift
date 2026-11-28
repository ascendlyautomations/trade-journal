import SwiftUI

struct PsychologyCoachConversationSwitcherSheet: View {
    @Bindable var viewModel: PsychologyCoachViewModel
    let onSeeMore: () -> Void

    @Environment(\.themeColors) private var colors
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List {
                Section {
                    ForEach(viewModel.dropdownConversations) { item in
                        conversationRow(item)
                            .listRowBackground(colors.fillSecondary)
                            .swipeActions(edge: .trailing, allowsFullSwipe: true) {
                                Button(role: .destructive) {
                                    viewModel.requestDeleteConversation(item.id)
                                } label: {
                                    Label("Delete", systemImage: "trash")
                                }
                            }
                    }
                }

                if viewModel.hasMoreConversationsThanDropdown {
                    Section {
                        Button {
                            dismiss()
                            onSeeMore()
                        } label: {
                            Text("See More")
                                .experienceStyle(.body, color: colors.accent)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        .listRowBackground(colors.fillSecondary)
                    }
                }
            }
            .scrollContentBackground(.hidden)
            .experiencePlainListStyle()
            .experienceScreenBackground()
            .experienceNavigationTitle("Conversations")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Done") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button {
                        dismiss()
                        viewModel.startNewConversation()
                    } label: {
                        Image(systemName: "plus")
                            .font(.body.weight(.semibold))
                    }
                    .accessibilityLabel("New Conversation")
                }
            }
        }
        .experienceSheetChrome(
            detents: viewModel.hasMoreConversationsThanDropdown ? [.height(400), .medium] : [.height(340)],
            dragIndicator: .visible
        )
    }

    private func conversationRow(_ item: TradeAIConversationInboxItem) -> some View {
        HStack(spacing: ExperienceSpacing.sm) {
            Button {
                viewModel.presentRename(for: item)
            } label: {
                Image(systemName: "pencil")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(colors.secondaryText)
                    .frame(width: ExperienceAccessibility.minTouchTarget, height: ExperienceAccessibility.minTouchTarget)
            }
            .buttonStyle(.experiencePlain)

            Button {
                Task {
                    await viewModel.selectConversation(item.id)
                    dismiss()
                }
            } label: {
                HStack(spacing: ExperienceSpacing.xs) {
                    Text(item.title ?? "Psychology Coach")
                        .experienceStyle(.body, color: colors.primaryText)
                        .lineLimit(1)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    if viewModel.conversationID == item.id {
                        Image(systemName: "checkmark")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(colors.accent)
                    }
                }
            }
            .buttonStyle(.experiencePlain)
        }
    }
}