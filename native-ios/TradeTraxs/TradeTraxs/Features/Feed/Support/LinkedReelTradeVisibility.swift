import Foundation

/// Resolve whether a clip may show its Linked Trade block (display-only; does not mutate Supabase).
enum LinkedReelTradeVisibility {
    /// Trade for clip linked-trade UI: reel embed, authoritative cache, then feed-style summary (same as ``FeedLinkedContentResolver``).
    static func resolvedTrade(
        reel: Reel,
        embeddedTrade: Trade?,
        cache: DetailPresentationCache,
        viewerID: ProfileID?
    ) -> Trade? {
        guard let tradeID = reel.linkedTradeID else { return nil }

        let resolved: Trade?
        if let embedded = embeddedTrade, embedded.id == tradeID {
            resolved = embedded
        } else if let cached = cache.trade(id: tradeID),
                  LinkedClipTradeHydration.tradeUsableForClipCard(cached)
        {
            resolved = cached
        } else if let summary = cache.tradeSummary(id: tradeID),
                  LinkedClipTradeHydration.summaryUsableForClipCard(summary)
        {
            resolved = TradeSummaryMapper.previewTrade(from: summary)
        } else {
            resolved = nil
        }

        guard let resolved, canViewerSeeLinkedTrade(trade: resolved, reel: reel, viewerID: viewerID) else {
            return nil
        }
        return resolved
    }

    /// Clip author always sees the linked journal row; everyone else requires a public trade.
    static func canViewerSeeLinkedTrade(
        trade: Trade,
        reel: Reel,
        viewerID: ProfileID?
    ) -> Bool {
        if viewerID == reel.authorProfileID { return true }
        return trade.visibility == .public
    }

    /// Drop local clip→trade index only when Supabase cleared `trade_id` (deleted), not when hidden by visibility.
    @discardableResult
    static func reconcileOrphanedReelLink(
        reel: Reel,
        cache: DetailPresentationCache,
        serverTradeLinkRemoved: Bool
    ) -> Reel {
        guard serverTradeLinkRemoved, reel.linkedTradeID != nil else { return reel }
        cache.clearReelTradeLink(reel: reel)
        var unlinked = reel
        unlinked.linkedTradeID = nil
        return unlinked
    }
}
