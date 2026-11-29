import SwiftUI

/// Account, sort, and date filters for Individual Trade AI trade selection (Trades tab parity).
struct AICoachTradePickerScopeBar: View {
    @Bindable var store: AICoachTradePickerStore

    @Environment(\.themeColors) private var colors

    var body: some View {
        ExperiencePinnedAnalyticsFilterBar {
            HStack(spacing: ExperienceSpacing.sm) {
                accountMenu
                Spacer(minLength: 0)
                sortMenu
                timePeriodButton
            }
        }
        .sheet(isPresented: $store.showsTimePeriodSheet) {
            AICoachTradePickerTimePeriodSheet(store: store)
                .experienceSheetChrome()
        }
    }

    private var accountMenu: some View {
        let title = store.accountMenuTitle
        return OwnerAccountFilterDropdown(
            accounts: store.accountsForMenu,
            selectedFilter: store.filters.account,
            copyGroups: OwnerAccountFilterMenuSupport.copyGroups(for: store.profileID),
            isLoadingCopyGroups: OwnerAccountFilterMenuSupport.isLoadingCopyGroups(for: store.profileID),
            onSelectFilter: { store.setAccountFilter($0) },
            onManageAccounts: {},
            onManageCopyGroups: {},
            onRequestCopyGroups: {
                OwnerAccountFilterMenuSupport.requestCopyGroupsLoad(profileID: store.profileID)
            },
            accessibilityIdentifier: "individualTradeAI.tradeSelect.account",
            boundary: .trades,
            profileID: store.profileID
        ) {
            HStack(spacing: 4) {
                Text(title)
                    .experienceStyle(.footnote, color: colors.primaryText)
                    .lineLimit(1)
                ExperienceIcon(icon: .chevronDown, size: .xs, color: colors.secondaryText)
            }
            .padding(.horizontal, ExperienceSpacing.sm)
            .frame(minHeight: 32)
            .experienceFilterCapsule()
        }
        .accessibilityLabel("Account")
        .accessibilityValue(title)
    }

    private var sortMenu: some View {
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
            HStack(spacing: 4) {
                Image(systemName: "arrow.up.arrow.down")
                    .font(.footnote.weight(.semibold))
                Text(store.filters.sort.title)
                    .experienceStyle(.footnote, color: colors.primaryText)
                    .lineLimit(1)
            }
            .padding(.horizontal, ExperienceSpacing.sm)
            .frame(minHeight: 32)
            .experienceFilterCapsule()
        }
        .accessibilityLabel("Sort")
        .accessibilityValue(store.filters.sort.title)
    }

    private var timePeriodButton: some View {
        Button {
            ExperienceHaptics.play(.selection)
            store.openTimePeriodSheet()
        } label: {
            HStack(spacing: 4) {
                Image(systemName: "calendar")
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
        .accessibilityLabel("Date range")
        .accessibilityValue(store.timePeriodLabel)
    }
}