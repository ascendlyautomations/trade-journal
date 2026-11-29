import Foundation

/// Trade history loads for the AI attach picker, aligned with ``TradeHistoryViewModel`` (RPC → PostgREST → owner page).
@MainActor
enum AICoachTradePickerHistoryLoader {
    struct PageResult: Sendable {
        var items: [Trade]
        var nextCursor: String?
        var loadPath: String
    }

    static func loadPage(
        profileID: ProfileID,
        query: TradeHistoryQuery,
        cursor: String?,
        limit: Int,
        trades: any TradeRepository,
        rpc: (any RPCClient)?,
        detailCache: DetailPresentationCache?
    ) async throws -> PageResult {
        if let rpc, let detailCache {
            do {
                let applied = try await TradesListBootstrapLoader.load(
                    viewerID: profileID,
                    rpc: rpc,
                    detailCache: detailCache,
                    query: query,
                    limit: limit,
                    cursor: cursor
                )
                let items = applied.summaries.map(TradeSummaryMapper.listMatchTrade)
                #if DEBUG
                AICoachTradePickerTrace.loadSucceeded(path: "trades.history.rpc", count: items.count)
                #endif
                return PageResult(
                    items: items,
                    nextCursor: applied.nextCursor,
                    loadPath: "trades.history.rpc"
                )
            } catch TradesListBootstrapLoader.LoaderError.flagOff,
                TradesListBootstrapLoader.LoaderError.rpcUnavailable
            {
                // Fall through to PostgREST / owner list.
            } catch {
                #if DEBUG
                AICoachTradePickerTrace.loadFailed(operation: "trades.history.rpc", error: error)
                #endif
            }
        }

        do {
            let page = try await trades.tradeHistory(
                ownedBy: profileID,
                query: query,
                page: PageRequest(cursor: cursor, limit: limit)
            )
            #if DEBUG
            AICoachTradePickerTrace.loadSucceeded(path: "trades.history", count: page.items.count)
            #endif
            return PageResult(
                items: page.items,
                nextCursor: page.nextCursor,
                loadPath: "trades.history"
            )
        } catch {
            #if DEBUG
            AICoachTradePickerTrace.loadFailed(operation: "trades.history", error: error)
            #endif
            let accountID: TradingAccountID? = {
                if case .account(let id) = query.filters.account { return id }
                return nil
            }()
            let publicOnly = query.filters.visibility == .public
            let page = try await trades.trades(
                ownedBy: profileID,
                accountID: accountID,
                page: PageRequest(cursor: cursor, limit: limit),
                publicOnly: publicOnly
            )
            let filtered = page.items.filter {
                TradeHistoryLocalMatch.matches($0, query: query, context: .init())
            }
            #if DEBUG
            AICoachTradePickerTrace.loadSucceeded(path: "trades.ownerPage", count: filtered.count)
            #endif
            return PageResult(
                items: filtered,
                nextCursor: page.nextCursor,
                loadPath: "trades.ownerPage"
            )
        }
    }
}