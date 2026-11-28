import SwiftUI

/// Picker-local time period sheet; defaults to All Time and does not touch coach analytics scope.
struct AICoachTradePickerTimePeriodSheet: View {
    @Bindable var store: AICoachTradePickerStore
    @Environment(\.themeColors) private var colors
    @Environment(\.dismiss) private var dismiss

    private var draftBinding: Binding<DashboardScopeFilterDraft> {
        Binding(
            get: {
                DashboardScopeFilterDraft(
                    timePeriod: store.draftTimePeriod,
                    customStart: store.draftCustomStart,
                    customEnd: store.draftCustomEnd,
                    accountType: .all,
                    visibility: .allTrades
                )
            },
            set: { draft in
                store.draftTimePeriod = draft.timePeriod
                store.draftCustomStart = draft.customStart
                store.draftCustomEnd = draft.customEnd
            }
        )
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: ExperienceSpacing.lg) {
                    VStack(alignment: .leading, spacing: ExperienceSpacing.xs) {
                        Text("TIME PERIOD")
                            .font(ExperienceTypography.caption.weight(.semibold))
                            .foregroundStyle(colors.secondaryText)
                        DashboardScopeTimePeriodFields(draft: draftBinding)
                    }
                }
                .padding(.horizontal, ExperienceSpacing.md)
                .padding(.vertical, ExperienceSpacing.sm)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .background(colors.backgroundPrimary.ignoresSafeArea())
            .experienceNavigationTitle("Time Period")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .topBarLeading) {
                    Button("Reset") {
                        store.resetTimePeriodDraftToAllTime()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Apply") {
                        store.applyTimePeriodFromDraft()
                        dismiss()
                    }
                }
            }
        }
        .accessibilityIdentifier("aiCoach.tradePicker.timePeriodSheet")
    }
}