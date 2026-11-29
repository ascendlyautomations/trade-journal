import SwiftUI

/// Presents the AI-specific locked sheet and isolated sample conversation (no TraxsPro preview session).
@MainActor
@Observable
final class AICoachLockedCoordinator {
    static let shared = AICoachLockedCoordinator()

    var isLockedGatePresented = false
    var isSamplePreviewPresented = false
    private(set) var coachKind: AICoachKind = .generalTrade

    private init() {}

    func present(coach: AICoachKind) {
        coachKind = coach
        isLockedGatePresented = true
    }

    func dismissLockedGate() {
        isLockedGatePresented = false
    }

    func presentSamplePreview(coach: AICoachKind) {
        coachKind = coach
        isSamplePreviewPresented = true
    }

    func dismissSamplePreview() {
        isSamplePreviewPresented = false
    }

    func unlockFromLockedGate() {
        isLockedGatePresented = false
        presentTraxsProPurchase()
    }

    func previewFromLockedGate() {
        isLockedGatePresented = false
        isSamplePreviewPresented = true
    }

    func unlockFromSamplePreview() {
        isSamplePreviewPresented = false
        presentTraxsProPurchase()
    }

    private func presentTraxsProPurchase() {
        guard ProMonetizationPolicy.canPresentProPaywall(
            demoModeActive: ExploreModeSupport.isActive,
            enforcement: IosSubscriptionReleaseConfiguration.entitlementEnforcementEnabled,
            paywallEnabled: IosSubscriptionReleaseConfiguration.iosPaywallEnabled
        ) else { return }
        ProUpgradeCoordinator.shared.present(
            reason: .feature(.aiAnalyst),
            suppressPreview: true
        )
    }

    func resetForTesting() {
        isLockedGatePresented = false
        isSamplePreviewPresented = false
        coachKind = .generalTrade
    }
}

struct AICoachLockedGateModifier: ViewModifier {
    func body(content: Content) -> some View {
        content
            .sheet(isPresented: Binding(
                get: { AICoachLockedCoordinator.shared.isLockedGatePresented },
                set: { presented in
                    if !presented { AICoachLockedCoordinator.shared.dismissLockedGate() }
                }
            )) {
                AICoachLockedGateSheet(coach: AICoachLockedCoordinator.shared.coachKind)
            }
            .fullScreenCover(isPresented: Binding(
                get: { AICoachLockedCoordinator.shared.isSamplePreviewPresented },
                set: { presented in
                    if !presented { AICoachLockedCoordinator.shared.dismissSamplePreview() }
                }
            )) {
                AICoachSamplePreviewView(coach: AICoachLockedCoordinator.shared.coachKind)
            }
    }
}

extension View {
    @MainActor
    func aiCoachLockedGate() -> some View {
        modifier(AICoachLockedGateModifier())
    }
}