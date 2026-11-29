import Foundation

/// Client-side gate for real AI coach screens (inbox, history, turns). Sample preview is separate.
@MainActor
enum AICoachAccessGate {
    static func restrictsRealCoachAccess(profileID: ProfileID?) -> Bool {
        ProMonetizationPolicy.shouldRestrictPremiumPsychologyAndAI(
            demoModeActive: ExploreModeSupport.isActive,
            profileID: profileID
        )
    }

  static func activeProfileID() -> ProfileID? {
        SessionBootstrapStore.shared.last.map { ProfileID($0.data.viewer.id) }
    }

    static var isRestricted: Bool {
        restrictsRealCoachAccess(profileID: activeProfileID())
    }

    /// Shows the AI locked sheet when the user is verified Free. Returns `true` when presentation started.
    @discardableResult
    static func presentLockedGateIfNeeded(coach: AICoachKind) -> Bool {
        guard isRestricted else { return false }
        AICoachLockedCoordinator.shared.present(coach: coach)
        return true
    }

    static func presentLockedGate(coach: AICoachKind) {
        AICoachLockedCoordinator.shared.present(coach: coach)
    }
}