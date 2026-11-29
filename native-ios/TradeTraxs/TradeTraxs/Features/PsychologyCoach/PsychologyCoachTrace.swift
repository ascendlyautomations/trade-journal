import Foundation
import OSLog

/// Privacy-safe Psychology Coach tracing. Filter console for `[PsychologyCoachTrace]`.
#if DEBUG
nonisolated enum PsychologyCoachTrace {
    private static let logger = Logger(
        subsystem: "com.tradetraxs.TradeTraxs",
        category: "PsychologyCoach"
    )

    static func requestStarted(
        mode: String,
        persistCachedOnly: Bool,
        bodyBytes: Int,
        hasConversationID: Bool
    ) {
        log(
            """
            request.started mode=\(mode) persistCachedOnly=\(persistCachedOnly) \
            bodyBytes=\(bodyBytes) hasConversationID=\(hasConversationID)
            """
        )
    }

    static func responseReceived(status: Int, byteCount: Int, contentType: String?) {
        let type = contentType ?? "unknown"
        log("request.response status=\(status) bytes=\(byteCount) contentType=\(type)")
    }

    static func decodeResult(decoded: Bool, category: String, replyLength: Int) {
        log("request.mapped decoded=\(decoded) category=\(category) replyLen=\(replyLength)")
    }

    static func requestFailed(status: Int, byteCount: Int, category: String) {
        log("request.failed status=\(status) bytes=\(byteCount) category=\(category)")
    }

    static func payloadEncodeFacts(byteCount: Int, succeeded: Bool) {
        log("encode.facts bytes=\(byteCount) ok=\(succeeded)")
    }

    static func payloadEncoded(bodyBytes: Int, succeeded: Bool) {
        log("encode.body bytes=\(bodyBytes) ok=\(succeeded)")
    }

    static func conversationCreateStarted(titleLength: Int, factsHashSuffix: String) {
        log("conversation.create.started titleLen=\(titleLength) factsHashSuffix=\(factsHashSuffix)")
    }

    static func conversationCreateResponse(status: Int, byteCount: Int) {
        log("conversation.create.response status=\(status) bytes=\(byteCount)")
    }

    static func conversationCreateCompleted(conversationIdSuffix: String, kind: String) {
        log("conversation.create.completed idSuffix=\(conversationIdSuffix) kind=\(kind)")
    }

    static func sendStale(turnGeneration: UInt64, currentGeneration: UInt64) {
        log("send.stale turnGen=\(turnGeneration) currentGen=\(currentGeneration)")
    }

    static func bootstrapSkipped(reason: String) {
        log("bootstrap.skipped reason=\(reason)")
    }

    static func bootstrapPhase(_ phase: String) {
        log("bootstrap.phase \(phase)")
    }

    static func bootstrapFailed(category: String) {
        log("bootstrap.failed category=\(category)")
    }

    static func conversationHistoryLoaded(
        status: Int,
        byteCount: Int,
        messageCount: Int,
        factsDecoded: Bool
    ) {
        log(
            """
            conversation.history status=\(status) bytes=\(byteCount) decoded=true \
            messages=\(messageCount) factsDecoded=\(factsDecoded)
            """
        )
    }

    static func conversationHistoryDecodeFailed(status: Int, byteCount: Int, errorType: String) {
        log(
            """
            conversation.history status=\(status) bytes=\(byteCount) decoded=false \
            decodeErrorType=\(errorType.prefix(80))
            """
        )
    }

    static func conversationHistoryApplied(
        messageCount: Int,
        factsApplied: Bool,
        scopeHydrated: Bool,
        staleSelection: Bool
    ) {
        log(
            """
            conversation.apply messages=\(messageCount) factsApplied=\(factsApplied) \
            scopeHydrated=\(scopeHydrated) staleSelection=\(staleSelection)
            """
        )
    }

    private static func log(_ message: String) {
        let line = "[PsychologyCoachTrace] \(message)"
        logger.info("\(line, privacy: .public)")
    }
}
#else
nonisolated enum PsychologyCoachTrace {
    static func requestStarted(mode: String, persistCachedOnly: Bool, bodyBytes: Int, hasConversationID: Bool) {}
    static func responseReceived(status: Int, byteCount: Int, contentType: String?) {}
    static func decodeResult(decoded: Bool, category: String, replyLength: Int) {}
    static func requestFailed(status: Int, byteCount: Int, category: String) {}
    static func payloadEncodeFacts(byteCount: Int, succeeded: Bool) {}
    static func payloadEncoded(bodyBytes: Int, succeeded: Bool) {}
    static func conversationCreateStarted(titleLength: Int, factsHashSuffix: String) {}
    static func conversationCreateResponse(status: Int, byteCount: Int) {}
    static func conversationCreateCompleted(conversationIdSuffix: String, kind: String) {}
    static func sendStale(turnGeneration: UInt64, currentGeneration: UInt64) {}
    static func bootstrapSkipped(reason: String) {}
    static func bootstrapPhase(_ phase: String) {}
    static func bootstrapFailed(category: String) {}
    static func conversationHistoryLoaded(
        status: Int,
        byteCount: Int,
        messageCount: Int,
        factsDecoded: Bool
    ) {}
    static func conversationHistoryDecodeFailed(status: Int, byteCount: Int, errorType: String) {}
    static func conversationHistoryApplied(
        messageCount: Int,
        factsApplied: Bool,
        scopeHydrated: Bool,
        staleSelection: Bool
    ) {}
}
#endif