import SwiftUI

/// Combined time period and advanced filters for AI coach scope (single Apply).
struct AICoachScopeFiltersSheet: View {
    @Bindable var scope: AICoachScopeController
    @Environment(\.themeColors) private var colors
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                DashboardScopeFilterCard(
                    draft: $scope.draftScopeFilters,
                    accessibilityPrefix: "aiCoach.scopeFilters"
                )
                .padding(.horizontal, ExperienceSpacing.md)
                .padding(.vertical, ExperienceSpacing.sm)
            }
            .background(colors.backgroundPrimary.ignoresSafeArea())
            .experienceNavigationTitle("Filters")
            .toolbar {
                DashboardScopeFilterSheetChrome(
                    accessibilityPrefix: "aiCoach.scopeFilters",
                    onCancel: { dismiss() },
                    onReset: { scope.resetDraftScopeFilters() },
                    onApply: {
                        scope.applyAllFiltersFromDraft()
                        dismiss()
                    }
                )
            }
        }
        .accessibilityIdentifier("aiCoach.scopeFiltersSheet")
    }
}