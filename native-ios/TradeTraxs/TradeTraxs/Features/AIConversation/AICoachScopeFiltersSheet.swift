import SwiftUI

/// Combined time period and advanced filters for AI coach scope (single Apply).
struct AICoachScopeFiltersSheet: View {
    @Bindable var scope: TradingRulesAnalyticsScopeController
    @Environment(\.themeColors) private var colors
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: ExperienceSpacing.md) {
                    AICoachScopeFilterCard(draft: $scope.draftScopeFilters)

                    Button("Reset Filters") {
                        scope.resetDraftScopeFilters()
                    }
                    .font(ExperienceTypography.subheadline.weight(.medium))
                    .foregroundStyle(colors.accent)
                    .frame(maxWidth: .infinity, alignment: .center)
                    .padding(.top, ExperienceSpacing.xxs)
                    .accessibilityIdentifier("aiCoach.scopeFilters.reset")
                }
                .padding(ExperienceSpacing.md)
            }
            .background(colors.backgroundPrimary.ignoresSafeArea())
            .experienceNavigationTitle("Filters")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                        .accessibilityIdentifier("aiCoach.scopeFilters.cancel")
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Apply") {
                        scope.applyAllFiltersFromDraft()
                        dismiss()
                    }
                    .accessibilityIdentifier("aiCoach.scopeFilters.apply")
                }
            }
        }
        .accessibilityIdentifier("aiCoach.scopeFiltersSheet")
    }
}

/// One card: time period, optional custom dates, account type, visibility.
private struct AICoachScopeFilterCard: View {
    @Binding var draft: DashboardScopeFilterDraft
    @Environment(\.themeColors) private var colors

    var body: some View {
        VStack(spacing: 0) {
            filterMenuRow(title: "Time Period") {
                Picker("Time Period", selection: $draft.timePeriod) {
                    ForEach(DashboardTimePeriodPicker.allCases) { period in
                        Text(period.title).tag(period)
                    }
                }
                .labelsHidden()
            }
            .accessibilityIdentifier("aiCoach.scopeFilters.timePeriod")

            if draft.timePeriod == .custom {
                cardDivider
                customDateRow(title: "Start Date", selection: customStartBinding)
                    .accessibilityIdentifier("aiCoach.scopeFilters.customStart")
                cardDivider
                customDateRow(title: "End Date", selection: customEndBinding)
                    .accessibilityIdentifier("aiCoach.scopeFilters.customEnd")
            }

            cardDivider

            labeledSegmentedSection(title: "Account Type") {
                Picker("Account Type", selection: $draft.accountType) {
                    ForEach(DashboardScopeFilterSupport.dashboardAccountTypeCases) { mode in
                        Text(DashboardScopeFilterSupport.accountTypeTitle(mode)).tag(mode)
                    }
                }
                .pickerStyle(.segmented)
            }
            .accessibilityIdentifier("aiCoach.scopeFilters.accountType")

            cardDivider

            labeledSegmentedSection(title: "Visibility") {
                Picker("Visibility", selection: $draft.visibility) {
                    ForEach(DashboardTradeVisibilityFilter.allCases) { value in
                        Text(value.title).tag(value)
                    }
                }
                .pickerStyle(.segmented)
                .accessibilityHint("Public trades appear on your profile and feed")
            }
            .accessibilityIdentifier("aiCoach.scopeFilters.visibility")
        }
        .padding(.vertical, ExperienceSpacing.sm)
        .experienceTradingRulesCard(prominence: .standard)
    }

    private var cardDivider: some View {
        Divider()
            .overlay(colors.separator)
            .padding(.horizontal, ExperienceSpacing.md)
    }

    @ViewBuilder
    private func filterMenuRow<PickerContent: View>(
        title: String,
        @ViewBuilder picker: () -> PickerContent
    ) -> some View {
        HStack(spacing: ExperienceSpacing.sm) {
            Text(title)
                .experienceStyle(.body, color: colors.primaryText)
            Spacer(minLength: ExperienceSpacing.xs)
            picker()
                .pickerStyle(.menu)
                .tint(colors.accent)
        }
        .frame(minHeight: ExperienceSpacing.minTouchTarget, alignment: .center)
        .padding(.horizontal, ExperienceSpacing.md)
    }

    private func customDateRow(title: String, selection: Binding<Date>) -> some View {
        HStack(spacing: ExperienceSpacing.sm) {
            Text(title)
                .experienceStyle(.body, color: colors.primaryText)
            Spacer(minLength: ExperienceSpacing.xs)
            DatePicker(
                title,
                selection: selection,
                in: ...Date(),
                displayedComponents: .date
            )
            .labelsHidden()
            .datePickerStyle(.compact)
            .tint(colors.accent)
        }
        .frame(minHeight: ExperienceSpacing.minTouchTarget, alignment: .center)
        .padding(.horizontal, ExperienceSpacing.md)
    }

    @ViewBuilder
    private func labeledSegmentedSection<Content: View>(
        title: String,
        @ViewBuilder content: () -> Content
    ) -> some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xs) {
            Text(title)
                .font(ExperienceTypography.caption.weight(.semibold))
                .foregroundStyle(colors.secondaryText)
            content()
        }
        .padding(.horizontal, ExperienceSpacing.md)
        .padding(.vertical, ExperienceSpacing.xs)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var customStartBinding: Binding<Date> {
        Binding(
            get: { draft.customStart ?? Date() },
            set: { draft.customStart = $0 }
        )
    }

    private var customEndBinding: Binding<Date> {
        Binding(
            get: { draft.customEnd ?? Date() },
            set: { draft.customEnd = $0 }
        )
    }
}