import Foundation

/// Per-coach filter persistence — independent from dashboard and other coaches.
nonisolated enum AICoachScopePersistence {
    enum CoachKind: String, Sendable {
        case generalTrade
        case psychology
    }

    typealias Stored = DashboardScopeFilterPersistence.Stored

    private static func storageKey(kind: CoachKind, profileID: ProfileID) -> String {
        "aiCoach.\(kind.rawValue).scopeFilters.v1.\(profileID.rawValue)"
    }

    static func load(kind: CoachKind, profileID: ProfileID) -> Stored? {
        guard let data = UserDefaults.standard.data(forKey: storageKey(kind: kind, profileID: profileID)) else {
            return nil
        }
        return try? JSONDecoder().decode(Stored.self, from: data)
    }

    static func save(kind: CoachKind, profileID: ProfileID, stored: Stored) {
        guard let data = try? JSONEncoder().encode(stored) else { return }
        UserDefaults.standard.set(data, forKey: storageKey(kind: kind, profileID: profileID))
    }
}