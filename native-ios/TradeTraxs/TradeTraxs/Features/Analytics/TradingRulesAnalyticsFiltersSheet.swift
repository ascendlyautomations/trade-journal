import SwiftUI

struct TradingRulesAnalyticsFiltersSheet: View {
    @Bindable var scope: TradingRulesAnalyticsScopeController
    @Environment(\.themeColors) private var colors
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                DashboardScopeFilterCard(
                    draft: $scope.draftScopeFilters,
                    accessibilityPrefix: "tradingRulesAnalytics.scopeFilters"
                )
                .padding(.horizontal, ExperienceSpacing.md)
                .padding(.vertical, ExperienceSpacing.sm)
            }
            .background(colors.backgroundPrimary.ignoresSafeArea())
            .experienceNavigationTitle("Filters")
            .toolbar {
                DashboardScopeFilterSheetChrome(
                    accessibilityPrefix: "tradingRulesAnalytics.filters",
                    onCancel: { dismiss() },
                    onReset: { scope.resetDraftScopeFilters() },
                    onApply: {
                        scope.applyAllFiltersFromDraft()
                        dismiss()
                    }
                )
            }
        }
        .accessibilityIdentifier("tradingRulesAnalytics.filtersSheet")
    }
}