import Foundation

/// Linked-trade resolution for clips: feed batch prefetch + authoritative clip-detail pipeline.
@MainActor
enum LinkedClipTradeHydration {
    /// Feed bootstrap, prefer network when list summary is light on optional inline metrics (not a visibility gate).
    static func summaryPreferNetworkForFeedMetrics(_ summary: TradeSummary) -> Bool {
        guard summary.exitAt != nil else { return true }
        return summary.realizedRr == nil && summary.points == nil && summary.riskReward == nil
    }

    /// Minimum data to render a linked-trade card (optional RR/points/exit may be omitted in UI).
    static func summaryUsableForClipCard(_ summary: TradeSummary) -> Bool {
        let ticker = summary.symbol.ticker.trimmingCharacters(in: .whitespacesAndNewlines)
        return !ticker.isEmpty || summary.realizedPnL != nil
    }

    static func tradeUsableForClipCard(_ trade: Trade) -> Bool {
        let ticker = trade.symbol.ticker.trimmingCharacters(in: .whitespacesAndNewlines)
        return !ticker.isEmpty || trade.realizedPnL != nil
    }

    static func needsNetworkHydration(
        tradeID: TradeID,
        cache: DetailPresentationCache
    ) -> (needed: Bool, forceNetwork: Bool) {
        if let summary = cache.tradeSummary(id: tradeID) {
            if summaryPreferNetworkForFeedMetrics(summary) {
                return (true, true)
            }
            if summaryUsableForClipCard(summary) {
                return (false, false)
            }
            return (true, true)
        }
        if let trade = cache.trade(id: tradeID) {
            if TradeDetailCompleteness.isAuthoritative(
                cache.tradeAuthority(for: tradeID) ?? .listSeed
            ), tradeUsableForClipCard(trade) {
                return (false, false)
            }
            if tradeUsableForClipCard(trade) {
                return (true, true)
            }
        }
        return (true, false)
    }

    /// Feed / batch paths — does not override authoritative detail rows.
    static func hydrateWhenNeeded(
        reel: Reel,
        embeddedTrade: Trade?,
        cache: DetailPresentationCache,
        repository: any TradeRepository,
        viewerID: ProfileID?
    ) async {
        guard let tradeID = reel.linkedTradeID else { return }
        if LinkedReelTradeVisibility.resolvedTrade(
            reel: reel,
            embeddedTrade: embeddedTrade,
            cache: cache,
            viewerID: viewerID
        ) != nil {
            return
        }

        let (needed, forceNetwork) = needsNetworkHydration(tradeID: tradeID, cache: cache)
        guard needed else { return }

        _ = try? await SessionTradeEntityStore.shared.trades(
            ids: [tradeID],
            detailCache: cache,
            repository: repository,
            forceNetwork: forceNetwork,
            viewerID: viewerID
        )
    }

    /// Clip Detail (all entry points): resolve linked trade via repository; does not depend on list-page cache.
    static func resolveLinkedTradeForClipDetail(
        reel: Reel,
        embeddedTrade: Trade?,
        cache: DetailPresentationCache,
        repository: any TradeRepository,
        viewerID: ProfileID?
    ) async -> Trade? {
        if let trade = LinkedReelTradeVisibility.resolvedTrade(
            reel: reel,
            embeddedTrade: embeddedTrade,
            cache: cache,
            viewerID: viewerID
        ) {
            return trade
        }
        guard let tradeID = reel.linkedTradeID else { return nil }
        do {
            guard let fetched = try await repository.trades(ids: [tradeID]).first(where: { $0.id == tradeID })
            else {
                return nil
            }
            cache.seedAuthoritativeDetail(fetched, authority: .authoritativeNetwork)
            if let viewerID {
                SocialEntityPersistedCacheCoordinator.saveTradeFromListRow(
                    fetched,
                    viewerID: viewerID,
                    source: .sessionTrade
                )
            }
            return LinkedReelTradeVisibility.resolvedTrade(
                reel: reel,
                embeddedTrade: fetched,
                cache: cache,
                viewerID: viewerID
            )
        } catch {
            return LinkedReelTradeVisibility.resolvedTrade(
                reel: reel,
                embeddedTrade: embeddedTrade,
                cache: cache,
                viewerID: viewerID
            )
        }
    }
}