import SwiftUI

/// Unified scope filter card: time period, custom dates, account type, visibility.
struct DashboardScopeFilterCard: View {
    @Binding var draft: DashboardScopeFilterDraft
    var accessibilityPrefix: String

    @Environment(\.themeColors) private var colors

    private let sectionTitleFont = ExperienceTypography.caption.weight(.semibold)
    private let segmentedFont = ExperienceTypography.caption

    var body: some View {
        VStack(spacing: 0) {
            periodMenuRow
                .accessibilityIdentifier("\(accessibilityPrefix).timePeriod")

            if draft.timePeriod == .custom {
                cardDivider
                customDateRow(title: "Start Date", selection: customStartBinding)
                    .accessibilityIdentifier("\(accessibilityPrefix).customStart")
                cardDivider
                customDateRow(title: "End Date", selection: customEndBinding)
                    .accessibilityIdentifier("\(accessibilityPrefix).customEnd")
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
            .accessibilityIdentifier("\(accessibilityPrefix).accountType")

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
            .accessibilityIdentifier("\(accessibilityPrefix).visibility")
        }
        .padding(.vertical, ExperienceSpacing.xs)
        .experienceTradingRulesCard(prominence: .standard)
    }

    private var periodMenuRow: some View {
        HStack(spacing: ExperienceSpacing.sm) {
            Text("Period")
                .experienceStyle(.body, color: colors.primaryText)
                .fixedSize(horizontal: true, vertical: true)
            Spacer(minLength: ExperienceSpacing.xs)
            Picker("Time Period", selection: $draft.timePeriod) {
                ForEach(DashboardTimePeriodPicker.allCases) { period in
                    Text(period.title)
                        .lineLimit(1)
                        .minimumScaleFactor(0.85)
                        .allowsTightening(true)
                        .tag(period)
                }
            }
            .labelsHidden()
            .pickerStyle(.menu)
            .tint(colors.accent)
            .accessibilityLabel("Time Period")
        }
        .frame(minHeight: ExperienceSpacing.minTouchTarget, alignment: .center)
        .padding(.horizontal, ExperienceSpacing.sm)
        .experienceFilterMenuRow(cornerRadius: 10)
        .padding(.horizontal, ExperienceSpacing.md)
        .padding(.vertical, ExperienceSpacing.xxs)
    }

    private var cardDivider: some View {
        Divider()
            .overlay(colors.separator)
            .padding(.horizontal, ExperienceSpacing.md)
    }

    private func customDateRow(title: String, selection: Binding<Date>) -> some View {
        HStack(spacing: ExperienceSpacing.sm) {
            Text(title)
                .experienceStyle(.body, color: colors.primaryText)
                .fixedSize(horizontal: true, vertical: true)
            Spacer(minLength: ExperienceSpacing.xxs)
            DatePicker(
                title,
                selection: selection,
                in: ...Date(),
                displayedComponents: .date
            )
            .labelsHidden()
            .datePickerStyle(.compact)
            .tint(colors.accent)
            .controlSize(.small)
            .layoutPriority(1)
        }
        .frame(minHeight: ExperienceSpacing.minTouchTarget, alignment: .center)
        .padding(.horizontal, ExperienceSpacing.md)
    }

    @ViewBuilder
    private func labeledSegmentedSection<Content: View>(
        title: String,
        @ViewBuilder content: () -> Content
    ) -> some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
            Text(title)
                .font(sectionTitleFont)
                .foregroundStyle(colors.secondaryText)
            content()
                .font(segmentedFont)
        }
        .padding(.horizontal, ExperienceSpacing.md)
        .padding(.vertical, ExperienceSpacing.sm)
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

/// Shared filter sheet chrome: Cancel, Reset, centered Filters title, Apply.
struct DashboardScopeFilterSheetChrome: ToolbarContent {
    let accessibilityPrefix: String
    let onCancel: () -> Void
    let onReset: () -> Void
    let onApply: () -> Void

    var body: some ToolbarContent {
        ToolbarItem(placement: .cancellationAction) {
            Button("Cancel", action: onCancel)
                .accessibilityIdentifier("\(accessibilityPrefix).cancel")
        }
        ToolbarItem(placement: .topBarLeading) {
            Button("Reset", action: onReset)
                .accessibilityIdentifier("\(accessibilityPrefix).reset")
        }
        ToolbarItem(placement: .confirmationAction) {
            Button("Apply", action: onApply)
                .accessibilityIdentifier("\(accessibilityPrefix).apply")
        }
    }
}