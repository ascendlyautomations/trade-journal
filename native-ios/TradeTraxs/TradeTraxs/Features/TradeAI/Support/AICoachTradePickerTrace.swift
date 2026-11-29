import Foundation
import OSLog

/// Privacy-safe AI coach trade picker tracing, filter console for `[AICoachTradePicker]`.
nonisolated enum AICoachTradePickerTrace {
    private static let logger = Logger(
        subsystem: "com.tradetraxs.TradeTraxs",
        category: "AICoachTradePicker"
    )

    static func loadSucceeded(path: String, count: Int) {
        log("load.succeeded path=\(path) count=\(count)")
    }

    static func loadFailed(operation: String, error: Error) {
        let summary = String(describing: error).prefix(200)
        log("load.failed operation=\(operation) error=\(summary)")
    }

    static func profileUnavailable(reason: String) {
        log("profile.unavailable reason=\(reason)")
    }

    private static func log(_ message: String) {
        #if DEBUG
        logger.debug("[AICoachTradePicker] \(message, privacy: .public)")
        #endif
    }
}