#if DEBUG
import Foundation

/// DEBUG diagnostics for rotating feed rank + impressions.
nonisolated enum FeedRotatingRankProbe {
    static func impressionQualified(kind: String, contentID: String) {
        print("[FeedRotating] impression.qualified kind=\(kind) postId=\(contentID)")
    }

    static func tradeImpressionVisibility(
        contentKind: String,
        postID: String,
        visibleHeightPt: Double,
        visibleFraction: Double,
        qualifiesForDwell: Bool
    ) {
        let pct = String(format: "%.1f", visibleFraction * 100)
        let height = String(format: "%.0f", visibleHeightPt)
        print(
            "[FeedRotating] impression.trade.visibility kind=\(contentKind) postId=\(postID) " +
                "visibleHeightPt=\(height) visiblePct=\(pct) qualifiesForDwell=\(qualifiesForDwell)"
        )
    }

    static func tradeImpressionDwellQualified(
        contentKind: String,
        postID: String,
        visibleHeightPt: Double,
        visibleFraction: Double
    ) {
        let pct = String(format: "%.1f", visibleFraction * 100)
        let height = String(format: "%.0f", visibleHeightPt)
        print(
            "[FeedRotating] impression.trade.dwellQualified kind=\(contentKind) postId=\(postID) " +
                "visibleHeightPt=\(height) visiblePct=\(pct)"
        )
    }

    static func impressionRpcAck(
        viewerID: String,
        recorded: Int,
        accepted: Int,
        batchSize: Int
    ) {
        print(
            "[FeedRotating] impression.rpcAck viewer=\(viewerID) batchSize=\(batchSize) " +
                "recorded=\(recorded) accepted=\(accepted)"
        )
    }

    static func impressionFlushCompletedBeforeRank(
        viewerID: String,
        scope: String,
        filter: String,
        forceNew: Bool,
        remainingPending: Int
    ) {
        print(
            "[FeedRotating] impression.flushBeforeRank viewer=\(viewerID) scope=\(scope) " +
                "filter=\(filter) forceNew=\(forceNew) remainingPending=\(remainingPending)"
        )
    }

    static func rankBootstrapTradePostOrder(
        scope: String,
        filter: String,
        sessionID: String?,
        postIDs: [String]
    ) {
        let sessionLabel = sessionID ?? "nil"
        let joined = postIDs.isEmpty ? "(none)" : postIDs.joined(separator: ",")
        print(
            "[FeedRotating] rank.tradePostOrder scope=\(scope) filter=\(filter) " +
                "session=\(sessionLabel) count=\(postIDs.count) order=[\(joined)]"
        )
    }

    static func impressionUploaded(count: Int, viewerID: String) {
        print("[FeedRotating] impression.uploaded count=\(count) viewer=\(viewerID)")
    }

    static func impressionUploadFailed(count: Int, error: Error) {
        print("[FeedRotating] impression.uploadFailed count=\(count) error=\(error)")
    }

    static func impressionFlushDrained(viewerID: String, remaining: Int) {
        print("[FeedRotating] impression.flushDrained viewer=\(viewerID) remaining=\(remaining)")
    }

    static func rankSessionBegan(
        scope: String,
        filter: String,
        sessionID: String,
        forceNew: Bool = false,
        rankFrozenAt: String? = nil
    ) {
        let frozen = rankFrozenAt.map { " frozenAt=\($0)" } ?? ""
        print(
            "[FeedRotating] rank.session scope=\(scope) filter=\(filter) " +
                "session=\(sessionID) forceNew=\(forceNew)\(frozen)"
        )
    }

    static func rankBootstrapScheduled(
        scope: String,
        filter: String,
        sessionID: String,
        rankFrozenAt: String,
        rankCursor: String?,
        scanCursor: String?,
        forceNew: Bool
    ) {
        let rankCursorLabel = rankCursor ?? "nil"
        let scanLabel = scanCursor ?? "nil"
        print(
            "[FeedRotating] rank.bootstrap scope=\(scope) filter=\(filter) " +
                "session=\(sessionID) frozenAt=\(rankFrozenAt) " +
                "rankCursor=\(rankCursorLabel) scanCursor=\(scanLabel) forceNew=\(forceNew)"
        )
    }

    static func rankBootstrapCompleted(
        scope: String,
        filter: String,
        sessionID: String?,
        itemCount: Int
    ) {
        let sessionLabel = sessionID ?? "nil"
        print(
            "[FeedRotating] rank.bootstrapDone scope=\(scope) filter=\(filter) " +
                "session=\(sessionLabel) items=\(itemCount)"
        )
    }

    static func v2Fallback(reason: String) {
        print("[FeedRotating] rank.v1Fallback reason=\(reason)")
    }
}
#else
import Foundation

nonisolated enum FeedRotatingRankProbe {
    static func impressionQualified(kind: String, contentID: String) {}
    static func tradeImpressionVisibility(
        contentKind: String,
        postID: String,
        visibleHeightPt: Double,
        visibleFraction: Double,
        qualifiesForDwell: Bool
    ) {}
    static func tradeImpressionDwellQualified(
        contentKind: String,
        postID: String,
        visibleHeightPt: Double,
        visibleFraction: Double
    ) {}
    static func impressionRpcAck(viewerID: String, recorded: Int, accepted: Int, batchSize: Int) {}
    static func impressionFlushCompletedBeforeRank(
        viewerID: String,
        scope: String,
        filter: String,
        forceNew: Bool,
        remainingPending: Int
    ) {}
    static func rankBootstrapTradePostOrder(
        scope: String,
        filter: String,
        sessionID: String?,
        postIDs: [String]
    ) {}
    static func impressionUploaded(count: Int, viewerID: String) {}
    static func impressionUploadFailed(count: Int, error: Error) {}
    static func impressionFlushDrained(viewerID: String, remaining: Int) {}
    static func rankSessionBegan(
        scope: String,
        filter: String,
        sessionID: String,
        forceNew: Bool,
        rankFrozenAt: String?
    ) {}
    static func rankBootstrapScheduled(
        scope: String,
        filter: String,
        sessionID: String,
        rankFrozenAt: String,
        rankCursor: String?,
        scanCursor: String?,
        forceNew: Bool
    ) {}
    static func rankBootstrapCompleted(
        scope: String,
        filter: String,
        sessionID: String?,
        itemCount: Int
    ) {}
    static func v2Fallback(reason: String) {}
}
#endif