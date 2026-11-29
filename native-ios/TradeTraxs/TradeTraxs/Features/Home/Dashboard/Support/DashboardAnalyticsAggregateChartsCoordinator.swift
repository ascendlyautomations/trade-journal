import Foundation

/// All-accounts chart fetch coalescing + selection-scoped apply.
@MainActor
enum DashboardAnalyticsAggregateChartsCoordinator {
    private static var selectionToken: UInt64 = 0
    private static var inFlight = false

    static func bumpSelection() -> UInt64 {
        selectionToken &+= 1
        inFlight = false
        return selectionToken
    }

    static func currentSelectionToken() -> UInt64 {
        selectionToken
    }

    static func loadIfNeeded(
        selectionToken token: UInt64,
        revision: Int64,
        viewerID: ProfileID,
        rpc: any RPCClient
    ) async -> Bool {
        let store = DashboardAnalyticsAggregateChartsStore.shared
        guard DashboardPremiumChartsRemotePolicy.mayFetchPremiumChartsRemotely(profileID: viewerID) else {
            if token == selectionToken {
                store.markFailed(revision: revision, nonRetryable: true)
            }
            return false
        }
        if store.availability(revision: revision).isLoaded,
           let cached = store.charts(revision: revision),
           DashboardAnalyticsChartsSupport.chartsReadyForPresentation(cached)
        {
            return token == selectionToken
        }

        store.markLoading(revision: revision)
        inFlight = true

        do {
            _ = try await DashboardAnalyticsAggregateChartsLoader.loadCoalesced(
                revision: revision,
                rpc: rpc,
                viewerID: viewerID
            )
        } catch {
            if token == selectionToken, inFlight {
                if !TraxsProPreviewSupport.isAnyPreviewActive {
                    _ = ProLimitPresentation.presentUpgradeIfProGate(error)
                }
                let nonRetryable = DashboardAnalyticsChartsFailurePolicy.shouldNotRetry(error)
                store.markFailed(revision: revision, nonRetryable: nonRetryable)
            }
            return false
        }

        guard token == selectionToken else { return false }
        guard inFlight else { return false }
        return store.availability(revision: revision).isLoaded
    }
}
