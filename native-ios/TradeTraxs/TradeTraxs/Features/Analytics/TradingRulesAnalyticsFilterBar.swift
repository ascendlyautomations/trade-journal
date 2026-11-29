import SwiftUI

struct TradingRulesAnalyticsFilterBar: View {
    @Bindable var scope: TradingRulesAnalyticsScopeController
    var onManageAccounts: () -> Void
    var onFiltersTap: () -> Void
    var interactionDisabled = false
    /// When set, shows a lock chip immediately left of the account menu.
    var scopeLockLabel: String?

    @Environment(\.themeColors) private var colors

    var body: some View {
        HStack(alignment: .center, spacing: ExperienceSpacing.sm) {
            if let scopeLockLabel {
                AICoachScopeLockIndicator(label: scopeLockLabel)
                    .fixedSize(horizontal: true, vertical: false)
            }

            accountMenu
                .frame(maxWidth: .infinity, alignment: .leading)
                .layoutPriority(1)

            filtersButton
                .fixedSize(horizontal: true, vertical: false)
                .layoutPriority(2)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityIdentifier("tradingRulesAnalytics.filterBar")
    }

    private var accountMenu: some View {
        let profileID = scope.profileID
        let title = scope.accountMenuTitle
        return OwnerAccountFilterDropdown(
            accounts: scope.accountsForMenu,
            selectedFilter: scope.accountFilter,
            copyGroups: OwnerAccountFilterMenuSupport.copyGroups(for: profileID),
            isLoadingCopyGroups: OwnerAccountFilterMenuSupport.isLoadingCopyGroups(for: profileID),
            onSelectFilter: { guard !interactionDisabled else { return }; scope.setAccountFilter($0) },
            onManageAccounts: onManageAccounts,
            onManageCopyGroups: { scope.openManageCopyTradingGroups() },
            onRequestCopyGroups: {
                OwnerAccountFilterMenuSupport.requestCopyGroupsLoad(profileID: profileID)
            },
            accessibilityIdentifier: "tradingRulesAnalytics.account",
            boundary: .dashboard,
            profileID: profileID
        ) {
            accountMenuLabel(title)
        }
        .accessibilityLabel("Account")
        .accessibilityValue(title)
    }

    private var filtersButton: some View {
        Button {
            guard !interactionDisabled else { return }
            onFiltersTap()
        } label: {
            HStack(spacing: 4) {
                Image(systemName: "line.3.horizontal.decrease.circle")
                    .font(.footnote.weight(.semibold))
                Text("Filters")
                    .experienceStyle(.footnote, color: colors.primaryText)
                    .lineLimit(1)
            }
            .padding(.horizontal, ExperienceSpacing.sm)
            .frame(minHeight: 32)
            .experienceFilterCapsule()
            .overlay(alignment: .topTrailing) {
                if scope.showsCombinedScopeFilterIndicator {
                    Circle()
                        .fill(colors.accent)
                        .frame(width: 7, height: 7)
                        .offset(x: 4, y: -4)
                }
            }
        }
        .buttonStyle(.experiencePlain)
        .accessibilityLabel("Filters")
        .accessibilityValue(scope.scopeFilterTimeLabel)
        .accessibilityIdentifier("tradingRulesAnalytics.filters")
    }

    private func accountMenuLabel(_ title: String) -> some View {
        HStack(spacing: 4) {
            Text(title)
                .experienceStyle(.footnote, color: colors.primaryText)
                .lineLimit(1)
                .truncationMode(.tail)
                .frame(minWidth: 0, maxWidth: .infinity, alignment: .leading)
            ExperienceIcon(icon: .chevronDown, size: .xs, color: colors.secondaryText)
                .fixedSize(horizontal: true, vertical: false)
        }
        .padding(.horizontal, ExperienceSpacing.sm)
        .frame(maxWidth: .infinity, minHeight: 32, alignment: .leading)
        .experienceFilterCapsule()
    }
}