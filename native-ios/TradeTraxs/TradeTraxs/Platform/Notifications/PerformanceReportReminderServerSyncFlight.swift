import Foundation

/// Single-flight mirror of local performance-report reminder state — skips redundant BFF POSTs.
actor PerformanceReportReminderServerSyncFlight {
    static let shared = PerformanceReportReminderServerSyncFlight()

    private var inFlight: Task<Bool, Never>?
    private var lastReportedActive: Bool?
    private var lastReportedInstallationID: String?

    func reportActiveIfChanged(
        _ active: Bool,
        installationID: String,
        perform: @Sendable @escaping (_ active: Bool) async -> Bool
    ) async {
        if let inFlight {
            _ = await inFlight.value
            if lastReportedActive == active, lastReportedInstallationID == installationID {
                return
            }
        } else if lastReportedActive == active, lastReportedInstallationID == installationID {
            return
        }

        let task = Task {
            await perform(active)
        }
        inFlight = task
        let succeeded = await task.value
        inFlight = nil
        guard succeeded else { return }
        lastReportedActive = active
        lastReportedInstallationID = installationID
    }

    func resetSessionState() {
        inFlight?.cancel()
        inFlight = nil
        lastReportedActive = nil
        lastReportedInstallationID = nil
    }
}