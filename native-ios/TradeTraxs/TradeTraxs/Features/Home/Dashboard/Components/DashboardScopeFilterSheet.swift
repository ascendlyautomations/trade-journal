import SwiftUI

/// Dashboard scope filters, time period, account type, visibility (account picker stays in the header).
struct DashboardScopeFilterSheet: View {
    @Bindable var viewModel: DashboardViewModel
    @Environment(\.themeColors) private var colors
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                DashboardScopeFilterCard(
                    draft: $viewModel.draftScopeFilters,
                    accessibilityPrefix: "dashboard.scopeFilters"
                )
                .padding(.horizontal, ExperienceSpacing.md)
                .padding(.vertical, ExperienceSpacing.sm)
            }
            .background(colors.backgroundPrimary.ignoresSafeArea())
            .experienceNavigationTitle("Filters")
            .toolbar {
                DashboardScopeFilterSheetChrome(
                    accessibilityPrefix: "dashboard.filters",
                    onCancel: { dismiss() },
                    onReset: { viewModel.resetDraftScopeFilters() },
                    onApply: {
                        viewModel.applyDraftScopeFilters()
                        dismiss()
                    }
                )
            }
        }
        .accessibilityIdentifier("dashboard.filterSheet")
    }
}

/// Shared time period picker row, Dashboard filter sheet and Trading Rules Analytics.
struct DashboardScopeTimePeriodFields: View {
    @Binding var draft: DashboardScopeFilterDraft

    @Environment(\.themeColors) private var colors

    private let labelControlSpacing = ExperienceSpacing.xs

    var body: some View {
        menuPickerRow(title: "Period") {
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
        }

        if draft.timePeriod == .custom {
            VStack(spacing: labelControlSpacing) {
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
            }
        }
    }

    @ViewBuilder
    private func menuPickerRow<PickerContent: View>(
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
        .padding(.horizontal, ExperienceSpacing.sm)
        .experienceFilterMenuRow(cornerRadius: 10)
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