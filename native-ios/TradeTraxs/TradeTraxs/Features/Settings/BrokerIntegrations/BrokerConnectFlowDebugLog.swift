import Foundation
import OSLog

/// Staged Tradovate connect flow tracing (provider pick → environment → OAuth → session).
#if DEBUG
nonisolated enum BrokerConnectFlowDebugLog {
    private static let log = Logger(subsystem: AppLog.subsystem, category: "BrokerConnectFlow")

    static func stage(_ stage: String, source: String, detail: String? = nil) {
        if let detail, !detail.isEmpty {
            log.info(
                "[BrokerConnectFlow] stage=\(stage, privacy: .public) source=\(source, privacy: .public) detail=\(detail, privacy: .public)"
            )
        } else {
            log.info("[BrokerConnectFlow] stage=\(stage, privacy: .public) source=\(source, privacy: .public)")
        }
    }

    static func environmentPickerVisibility(_ isPresented: Bool, source: String) {
        log.info(
            "[BrokerConnectFlow] stage=environmentPicker.visible source=\(source, privacy: .public) presented=\(isPresented, privacy: .public)"
        )
    }
}
#else
nonisolated enum BrokerConnectFlowDebugLog {
    static func stage(_ stage: String, source: String, detail: String? = nil) {}
    static func environmentPickerVisibility(_ isPresented: Bool, source: String) {}
}
#endif