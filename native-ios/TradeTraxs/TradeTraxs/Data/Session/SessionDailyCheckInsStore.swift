import Foundation

/// Session-scoped daily check-ins for dashboard psychology analytics.
@MainActor
final class SessionDailyCheckInsStore {
    static let shared = SessionDailyCheckInsStore()

    private(set) var checkIns: [TraderDailyCheckIn] = []
    private(set) var dataRevision: UInt64 = 0
    private var profileID: ProfileID?
    private var loadedRange: (start: String, end: String)?

    private init() {}

    private func bumpDataRevision() {
        dataRevision &+= 1
    }

    func seed(_ checkIns: [TraderDailyCheckIn], for profileID: ProfileID, range: (start: String, end: String)) {
        self.profileID = profileID
        self.checkIns = checkIns
        self.loadedRange = range
        bumpDataRevision()
    }

    func upsert(_ checkIn: TraderDailyCheckIn) {
        if profileID == nil {
            profileID = checkIn.ownerProfileID
        }
        guard profileID == checkIn.ownerProfileID else { return }
        if var range = loadedRange {
            if checkIn.checkInDate < range.start { range.start = checkIn.checkInDate }
            if checkIn.checkInDate > range.end { range.end = checkIn.checkInDate }
            loadedRange = range
        }
        if let index = checkIns.firstIndex(where: { $0.checkInDate == checkIn.checkInDate }) {
            checkIns[index] = checkIn
        } else {
            checkIns.append(checkIn)
            checkIns.sort { $0.checkInDate > $1.checkInDate }
        }
        bumpDataRevision()
    }

    func invalidate() {
        checkIns = []
        profileID = nil
        loadedRange = nil
        bumpDataRevision()
    }

    func needsLoad(
        for profileID: ProfileID,
        startDate: String,
        endDate: String
    ) -> Bool {
        guard self.profileID == profileID, let loadedRange else { return true }
        if loadedRange.start > startDate || loadedRange.end < endDate { return true }
        return false
    }

    /// Window was hydrated (including an authoritative empty result) for this profile.
    func hasSatisfiedWindow(
        for profileID: ProfileID,
        startDate: String,
        endDate: String
    ) -> Bool {
        !needsLoad(for: profileID, startDate: startDate, endDate: endDate)
    }
}
