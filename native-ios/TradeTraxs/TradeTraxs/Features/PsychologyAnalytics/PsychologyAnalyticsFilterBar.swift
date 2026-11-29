import SwiftUI

struct PsychologyAnalyticsFilterBar: View {
    @Bindable var scope: PsychologyAnalyticsScopeController
    var onManageAccounts: () -> Void
    var interactionDisabled = false

    @Environment(\.themeColors) private var colors

    var body: some View {
        HStack(alignment: .center, spacing: ExperienceSpacing.xs) {
            accountMenu
                .frame(minWidth: 0, maxWidth: .infinity, alignment: .leading)
                .layoutPriority(1)
            timePeriodMenu
                .fixedSize(horizontal: true, vertical: false)
                .layoutPriority(0)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityIdentifier("psychologyAnalytics.filterBar")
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
            accessibilityIdentifier: "psychologyAnalytics.account",
            boundary: .dashboard,
            profileID: profileID
        ) {
            accountMenuLabel(title)
        }
        .accessibilityLabel("Account")
        .accessibilityValue(title)
    }

    private var timePeriodMenu: some View {
        Menu {
            ForEach(DashboardTimePeriodPicker.allCases) { period in
                Button {
                    guard !interactionDisabled else { return }
                    scope.applyPresetTimePeriod(period)
                } label: {
                    if scope.selectedTimePeriodPicker == period {
                        Label(period.title, systemImage: "checkmark")
                    } else {
                        Text(period.title)
                    }
                }
            }
        } label: {
            timePeriodMenuLabel
        }
        .disabled(interactionDisabled)
        .accessibilityLabel("Time period")
        .accessibilityValue(scope.scopeFilterTimeLabel)
        .accessibilityIdentifier("psychologyAnalytics.scopeFilters")
    }

    private var timePeriodMenuLabel: some View {
        HStack(spacing: 4) {
            Text(scope.scopeFilterTimeLabel)
                .experienceStyle(.footnote, color: colors.primaryText)
                .lineLimit(1)
                .truncationMode(.tail)
            ExperienceIcon(icon: .chevronDown, size: .xs, color: colors.secondaryText)
                .fixedSize(horizontal: true, vertical: false)
        }
        .padding(.horizontal, ExperienceSpacing.sm)
        .frame(minHeight: 32)
        .experienceFilterCapsule()
        .overlay(alignment: .topTrailing) {
            if scope.showsTimePeriodFilterIndicator {
                Circle()
                    .fill(colors.accent)
                    .frame(width: 7, height: 7)
                    .offset(x: 4, y: -4)
            }
        }
    }

    private func accountMenuLabel(_ title: String) -> some View {
        HStack(spacing: 4) {
            Text(title)
                .experienceStyle(.footnote, color: colors.primaryText)
                .lineLimit(2)
                .truncationMode(.tail)
                .minimumScaleFactor(0.88)
                .frame(minWidth: 0, maxWidth: .infinity, alignment: .leading)
            ExperienceIcon(icon: .chevronDown, size: .xs, color: colors.secondaryText)
                .fixedSize(horizontal: true, vertical: false)
                .layoutPriority(1)
        }
        .padding(.horizontal, ExperienceSpacing.sm)
        .frame(minWidth: 0, maxWidth: .infinity, minHeight: 32, alignment: .leading)
        .experienceFilterCapsule()
    }
}

/// Custom date range only — presets apply from the inline timeframe menu.
struct PsychologyAnalyticsCustomTimePeriodSheet: View {
    @Bindable var scope: PsychologyAnalyticsScopeController
    @Environment(\.themeColors) private var colors
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: ExperienceSpacing.md) {
                Text("CUSTOM RANGE")
                    .font(ExperienceTypography.caption.weight(.semibold))
                    .foregroundStyle(colors.secondaryText)
                DatePicker(
                    "Start",
                    selection: customStartBinding,
                    in: ...Date(),
                    displayedComponents: .date
                )
                .datePickerStyle(.compact)
                DatePicker(
                    "End",
                    selection: customEndBinding,
                    in: ...Date(),
                    displayedComponents: .date
                )
                .datePickerStyle(.compact)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, ExperienceSpacing.md)
            .padding(.vertical, ExperienceSpacing.sm)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(colors.backgroundPrimary.ignoresSafeArea())
            .experienceNavigationTitle("Custom Range")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                        .accessibilityIdentifier("psychologyAnalytics.timePeriod.cancel")
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Apply") {
                        scope.draftScopeFilters.timePeriod = .custom
                        scope.applyTimePeriodFromDraft()
                        dismiss()
                    }
                    .accessibilityIdentifier("psychologyAnalytics.timePeriod.apply")
                }
            }
        }
        .accessibilityIdentifier("psychologyAnalytics.timePeriodSheet")
    }

    private var customStartBinding: Binding<Date> {
        Binding(
            get: { scope.draftScopeFilters.customStart ?? Date() },
            set: { scope.draftScopeFilters.customStart = $0 }
        )
    }

    private var customEndBinding: Binding<Date> {
        Binding(
            get: { scope.draftScopeFilters.customEnd ?? Date() },
            set: { scope.draftScopeFilters.customEnd = $0 }
        )
    }
}