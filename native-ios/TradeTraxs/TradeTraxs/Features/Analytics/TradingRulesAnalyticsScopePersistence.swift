import Foundation

/// Trading Rules Analytics scope filters — independent from dashboard persistence.
nonisolated enum TradingRulesAnalyticsScopePersistence {
    private static func storageKey(profileID: ProfileID) -> String {
        "tradingRulesAnalytics.scopeFilters.v1.\(profileID.rawValue)"
    }

    typealias Stored = DashboardScopeFilterPersistence.Stored

    static func load(profileID: ProfileID) -> Stored? {
        guard let data = UserDefaults.standard.data(forKey: storageKey(profileID: profileID)) else {
            return nil
        }
        return try? JSONDecoder().decode(Stored.self, from: data)
    }

    static func save(profileID: ProfileID, stored: Stored) {
        guard let data = try? JSONEncoder().encode(stored) else { return }
        UserDefaults.standard.set(data, forKey: storageKey(profileID: profileID))
    }
}