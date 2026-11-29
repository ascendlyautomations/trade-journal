import Foundation

/// Withdrawals screen account filter — independent from dashboard persistence.
nonisolated enum WithdrawalsScopePersistence {
  private static func storageKey(profileID: ProfileID) -> String {
    "withdrawals.scopeFilters.v1.\(profileID.rawValue)"
  }

  struct Stored: Codable, Equatable, Sendable {
    var accountFilterKey: String?
  }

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