import Foundation
import OSLog

/// Production ``TradeRepository`` backed by Supabase PostgREST / RPC.
nonisolated struct DefaultTradeRepository: TradeRepository {
    private let supabase: SupabaseInfrastructure
    private let cache: CacheStack
    private let session: any SessionProviding

    init(
        supabase: SupabaseInfrastructure,
        cache: CacheStack = .placeholder(),
        session: any SessionProviding
    ) {
        self.supabase = supabase
        self.cache = cache
        self.session = session
    }

    func trade(id: TradeID) async throws -> Trade {
        #if DEBUG
        let ownerStarted = CFAbsoluteTimeGetCurrent()
        await MainActor.run {
            SharedTradeOpenDiagnostics.repositoryFetchStarted(tradeID: id, step: "rpc_v1_trade_owner_read")
        }
        #endif
        if let ownerDto = try await fetchOwnerTradeDTO(id: id.rawValue) {
            #if DEBUG
            let elapsedMs = Int((CFAbsoluteTimeGetCurrent() - ownerStarted) * 1000)
            await MainActor.run {
                SharedTradeOpenDiagnostics.repositoryFetchFinished(
                    tradeID: id,
                    step: "rpc_v1_trade_owner_read",
                    outcome: "hit",
                    elapsedMs: elapsedMs
                )
            }
            #endif
            return try TradeMapper.mapToDomain(ownerDto)
        }
        #if DEBUG
        let ownerElapsedMs = Int((CFAbsoluteTimeGetCurrent() - ownerStarted) * 1000)
        await MainActor.run {
            SharedTradeOpenDiagnostics.repositoryFetchFinished(
                tradeID: id,
                step: "rpc_v1_trade_owner_read",
                outcome: "miss",
                elapsedMs: ownerElapsedMs
            )
            SharedTradeOpenDiagnostics.repositoryFetchStarted(tradeID: id, step: "trades_public_read")
        }
        let publicStarted = CFAbsoluteTimeGetCurrent()
        #endif
        if let dto = try await fetchNonOwnerSocialTradeDTO(id: id.rawValue) {
            #if DEBUG
            let publicElapsedMs = Int((CFAbsoluteTimeGetCurrent() - publicStarted) * 1000)
            await MainActor.run {
                SharedTradeOpenDiagnostics.repositoryFetchFinished(
                    tradeID: id,
                    step: "trades_public_read",
                    outcome: "success",
                    elapsedMs: publicElapsedMs
                )
            }
            #endif
            return try TradeMapper.mapToDomain(dto)
        }
        throw AppError.domain(.notFound(entity: TradeDTO.tradesTable, id: id.rawValue))
    }

    func trades(ids: [TradeID]) async throws -> [Trade] {
        let unique = Array(Set(ids.map(\.rawValue))).filter { !$0.isEmpty }
        guard !unique.isEmpty else { return [] }
        var items: [Trade] = []
        items.reserveCapacity(unique.count)
        let ownedRows = try await fetchOwnerTradeDTOs(ids: unique)
        items.append(contentsOf: Self.mapTradesSkippingFailures(ownedRows))
        let ownedIds = Set(ownedRows.compactMap(\.id))
        var remaining = unique.filter { !ownedIds.contains($0) }
        for chunk in remaining.chunked(into: 80) {
            let rows = try await fetchPublicReadTradeDTOs(ids: chunk)
            items.append(contentsOf: Self.mapTradesSkippingFailures(rows))
            let found = Set(rows.compactMap(\.id))
            remaining.removeAll { found.contains($0) }
        }
        for chunk in remaining.chunked(into: 80) {
            let rows = try await fetchMessageScopedTradeDTOs(ids: chunk)
            items.append(contentsOf: Self.mapTradesSkippingFailures(rows))
        }
        return items
    }

    func trades(
        ownedBy profileID: ProfileID,
        accountID: TradingAccountID?,
        page: PageRequest,
        publicOnly: Bool
    ) async throws -> CursorPage<Trade> {
        let key = Self.ownedTradesFlightKey(
            profileID: profileID,
            accountID: accountID,
            page: page,
            publicOnly: publicOnly
        )
        return try await RepositoryRequestFlight.shared.coalesce(
            key: key,
            resource: "trades.owned"
        ) { [supabase, session] in
            let viewerID = await session.currentUserID
            let isSelf = viewerID?.rawValue == profileID.rawValue
            let relation = (publicOnly || !isSelf)
                ? TradeDTO.tradesPublicReadTable
                : "trades"
            let selectColumns = publicOnly || !isSelf
                ? TradeDTO.publicSocialSelect
                : TradeDTO.profileListSelect

            if !publicOnly, isSelf {
                struct Params: Encodable {
                    var p_trade_ids: [String]?
                    var p_limit: Int?
                }
                let limit = max(page.limit, 1)
                let data = try await supabase.database.rpcData(
                    functionName: "rpc_v1_trades_owner_rows",
                    parametersJSON: try JSONEncoder().encode(
                        Params(p_trade_ids: nil, p_limit: limit)
                    )
                )
                let rows = try Self.decodeOwnerTradeDTOs(from: data)
                let filtered = accountID.map { aid in
                    rows.filter { $0.account_id == aid.rawValue }
                } ?? rows
                let items = Self.mapTradesSkippingFailures(filtered)
                return CursorPage(
                    items: items,
                    nextCursor: SupabaseQuery.nextCreatedAtIDCursor(
                        items: filtered,
                        limit: page.limit,
                        createdAt: { $0.created_at },
                        id: { $0.id }
                    )
                )
            }

            var query = SupabaseQuery.createdAtIDPage(page) + [
                SupabaseQuery.select(selectColumns),
                SupabaseQuery.eq("user_id", profileID.rawValue),
            ]
            if publicOnly {
                // Mirror web Profile: `.eq("is_public", true)`.
                query.append(SupabaseQuery.eq("is_public", "true"))
            }
            if let accountID, isSelf, !publicOnly {
                query.append(SupabaseQuery.eq("account_id", accountID.rawValue))
            }
            let rows: [TradeDTO.Trade] = try await supabase.database.select(
                TradeDTO.Trade.self,
                from: relation,
                query: query
            )
            // Soft-skip malformed rows, never fail the entire Profile list (web soft-empty).
            let items = Self.mapTradesSkippingFailures(rows)
            return CursorPage(
                items: items,
                nextCursor: SupabaseQuery.nextCreatedAtIDCursor(
                    items: rows,
                    limit: page.limit,
                    createdAt: { $0.created_at },
                    id: { $0.id }
                )
            )
        }
    }

    func trades(
        ownedBy profileID: ProfileID,
        accountID: TradingAccountID?,
        entryFrom: Date,
        entryTo: Date,
        limit: Int
    ) async throws -> [Trade] {
        let viewerID = await session.currentUserID
        let isSelf = viewerID?.rawValue == profileID.rawValue
        if isSelf {
            struct Params: Encodable {
                var p_trade_ids: [String]?
                var p_limit: Int?
            }
            let data = try await supabase.database.rpcData(
                functionName: "rpc_v1_trades_owner_rows",
                parametersJSON: try JSONEncoder().encode(Params(p_trade_ids: nil, p_limit: nil))
            )
            var rows = try Self.decodeOwnerTradeDTOs(from: data)
            if let accountID {
                rows = rows.filter { $0.account_id == accountID.rawValue }
            }
            rows = rows.filter { row in
                guard let raw = row.entry_time, let date = ISO8601.date(from: raw) else { return false }
                return date >= entryFrom && date <= entryTo
            }
            rows.sort { ($0.entry_time ?? "") < ($1.entry_time ?? "") }
            if rows.count > limit {
                rows = Array(rows.prefix(limit))
            }
            return Self.mapTradesSkippingFailures(rows)
        }

        let query: [URLQueryItem] = [
            SupabaseQuery.select(TradeDTO.publicSocialSelect),
            SupabaseQuery.eq("user_id", profileID.rawValue),
            URLQueryItem(name: "entry_time", value: "gte.\(ISO8601.string(from: entryFrom))"),
            URLQueryItem(name: "entry_time", value: "lte.\(ISO8601.string(from: entryTo))"),
            URLQueryItem(name: "order", value: "entry_time.asc"),
            URLQueryItem(name: "limit", value: String(limit)),
        ]
        let rows: [TradeDTO.Trade] = try await supabase.database.select(
            TradeDTO.Trade.self,
            from: TradeDTO.tradesPublicReadTable,
            query: query
        )
        return Self.mapTradesSkippingFailures(rows)
    }

    /// Full owner journal via RPC (no `entry_time` window) so backtests with missing entry times still load.
    func backtestLabTrades(ownedBy profileID: ProfileID) async throws -> [Trade] {
        let viewerID = await session.currentUserID
        guard viewerID?.rawValue == profileID.rawValue else {
            return []
        }
        struct Params: Encodable {
            var p_trade_ids: [String]?
            var p_limit: Int?
        }
        let data = try await supabase.database.rpcData(
            functionName: "rpc_v1_trades_owner_rows",
            parametersJSON: try JSONEncoder().encode(Params(p_trade_ids: nil, p_limit: nil))
        )
        let rows = try Self.decodeOwnerTradeDTOs(from: data)
        let items = Self.mapTradesSkippingFailures(rows)
        return items
            .filter(BacktestLabTradeScope.isBacktestTrade)
            .sorted { $0.createdAt > $1.createdAt }
    }

    private func savedOwnerTrade(id: String) async throws -> Trade {
        guard let dto = try await fetchOwnerTradeDTO(id: id) else {
            throw AppError.unknown(message: "Couldn't save trade. Check your connection and try again.")
        }
        return try TradeMapper.mapToDomain(dto)
    }

    private func fetchOwnerTradeDTO(id: String) async throws -> TradeDTO.Trade? {
        struct Params: Encodable { var p_trade_id: String }
        let data = try await supabase.database.rpcData(
            functionName: "rpc_v1_trade_owner_read",
            parametersJSON: try JSONEncoder().encode(Params(p_trade_id: id))
        )
        return try Self.decodeOwnerTradeDTO(from: data)
    }

    /// Public trades first, then message-scoped private shares via `trades` RLS.
    private func fetchNonOwnerSocialTradeDTO(id: String) async throws -> TradeDTO.Trade? {
        if let row = try await fetchPublicReadTradeDTO(id: id) {
            return row
        }
        #if DEBUG
        await MainActor.run {
            SharedTradeOpenDiagnostics.repositoryFetchStarted(
                tradeID: TradeID(id),
                step: "trades_message_scoped"
            )
        }
        let scopedStarted = CFAbsoluteTimeGetCurrent()
        #endif
        let scoped = try await fetchMessageScopedTradeDTO(id: id)
        #if DEBUG
        let scopedElapsedMs = Int((CFAbsoluteTimeGetCurrent() - scopedStarted) * 1000)
        await MainActor.run {
            SharedTradeOpenDiagnostics.repositoryFetchFinished(
                tradeID: TradeID(id),
                step: "trades_message_scoped",
                outcome: scoped == nil ? "miss" : "success",
                elapsedMs: scopedElapsedMs
            )
        }
        #endif
        return scoped
    }

    private func fetchPublicReadTradeDTO(id: String) async throws -> TradeDTO.Trade? {
        let rows = try await fetchPublicReadTradeDTOs(ids: [id])
        return rows.first
    }

    private func fetchPublicReadTradeDTOs(ids: [String]) async throws -> [TradeDTO.Trade] {
        guard !ids.isEmpty else { return [] }
        return try await supabase.database.select(
            TradeDTO.Trade.self,
            from: TradeDTO.tradesPublicReadTable,
            query: [
                SupabaseQuery.select(TradeDTO.publicSocialSelect),
                SupabaseQuery.isIn("id", ids),
            ]
        )
    }

    private func fetchMessageScopedTradeDTO(id: String) async throws -> TradeDTO.Trade? {
        let rows = try await fetchMessageScopedTradeDTOs(ids: [id])
        return rows.first
    }

    private func fetchMessageScopedTradeDTOs(ids: [String]) async throws -> [TradeDTO.Trade] {
        guard !ids.isEmpty else { return [] }
        return try await supabase.database.select(
            TradeDTO.Trade.self,
            from: TradeDTO.tradesTable,
            query: [
                SupabaseQuery.select(TradeDTO.socialScopedSelect),
                SupabaseQuery.isIn("id", ids),
            ]
        )
    }

    private func fetchOwnerTradeDTOs(ids: [String]) async throws -> [TradeDTO.Trade] {
        struct Params: Encodable {
            var p_trade_ids: [String]?
            var p_limit: Int?
        }
        let data = try await supabase.database.rpcData(
            functionName: "rpc_v1_trades_owner_rows",
            parametersJSON: try JSONEncoder().encode(Params(p_trade_ids: ids, p_limit: nil))
        )
        return try Self.decodeOwnerTradeDTOs(from: data)
    }

    private static func decodeOwnerTradeDTO(from data: Data) throws -> TradeDTO.Trade? {
        let trimmed = String(data: data, encoding: .utf8)?
            .trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if trimmed.isEmpty || trimmed == "null" { return nil }
        return try JSONDecoder().decode(TradeDTO.Trade.self, from: data)
    }

    private static func decodeOwnerTradeDTOs(from data: Data) throws -> [TradeDTO.Trade] {
        let trimmed = String(data: data, encoding: .utf8)?
            .trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if trimmed.isEmpty || trimmed == "[]" { return [] }
        return try JSONDecoder().decode([TradeDTO.Trade].self, from: data)
    }

    func tradeHistory(
        ownedBy profileID: ProfileID,
        query: TradeHistoryQuery,
        page: PageRequest
    ) async throws -> CursorPage<Trade> {
        let key = Self.tradeHistoryFlightKey(profileID: profileID, query: query, page: page)
        return try await RepositoryRequestFlight.shared.coalesce(
            key: key,
            resource: "trades.history"
        ) { [supabase] in
            try await Self.fetchTradeHistory(
                profileID: profileID,
                query: query,
                page: page,
                supabase: supabase
            )
        }
    }

    private static func fetchTradeHistory(
        profileID: ProfileID,
        query: TradeHistoryQuery,
        page: PageRequest,
        supabase: SupabaseInfrastructure
    ) async throws -> CursorPage<Trade> {
        TradeMappingTelemetry.beginLoad("trades.history")
        defer { TradeMappingTelemetry.endLoad() }

        let filters = query.filters
        let (orderColumn, ascending): (String, Bool) = {
            switch filters.sort {
            case .newest: return ("created_at", false)
            case .oldest: return ("created_at", true)
            case .highestPnL, .bestWin: return ("pnl", false)
            case .lowestPnL, .worstLoss: return ("pnl", true)
            case .highestRR: return ("rr", false)
            case .lowestRR: return ("rr", true)
            }
        }()

        var items = SupabaseQuery.page(page, orderColumn: orderColumn, ascending: ascending) + [
            SupabaseQuery.select(TradeDTO.historyListSelect),
            SupabaseQuery.eq("user_id", profileID.rawValue),
            // Web journal excludes backtest from the performance/list pipeline.
            URLQueryItem(name: "mode", value: "neq.backtest"),
        ]

        if case .account(let accountID) = filters.account {
            items.append(SupabaseQuery.eq("account_id", accountID.rawValue))
        }

        switch filters.visibility {
        case .any:
            break
        case .public:
            items.append(SupabaseQuery.eq("is_public", "true"))
        case .private:
            items.append(SupabaseQuery.eq("is_public", "false"))
        }

        if filters.pictureOnly {
            items.append(URLQueryItem(name: "image_url", value: "not.is.null"))
        }

        let bounds = filters.createdAtBounds()
        if let start = bounds.start {
            items.append(URLQueryItem(name: "entry_time", value: "gte.\(ISO8601.string(from: start))"))
        }
        if let end = bounds.end {
            items.append(URLQueryItem(name: "entry_time", value: "lt.\(ISO8601.string(from: end))"))
        }

        switch filters.direction {
        case .any:
            break
        case .long:
            // Avoid a second `or=` param (reserved for text search).
            items.append(
                SupabaseQuery.isIn("direction", ["Long", "long", "Buy", "buy", "LONG", "BUY"])
            )
        case .short:
            items.append(
                SupabaseQuery.isIn("direction", ["Short", "short", "Sell", "sell", "SHORT", "SELL"])
            )
        }

        // Result presets + explicit numeric P&L bounds (server-side, not string search).
        switch filters.result {
        case .any:
            break
        case .wins:
            items.append(URLQueryItem(name: "pnl", value: "gt.0"))
        case .losses:
            items.append(URLQueryItem(name: "pnl", value: "lt.0"))
        case .breakeven:
            items.append(URLQueryItem(name: "pnl", value: "eq.0"))
        }
        if let pnlLower = filters.pnlMin {
            items.append(URLQueryItem(name: "pnl", value: "gte.\(Self.pnlQueryValue(pnlLower))"))
        }
        if let pnlUpper = filters.pnlMax {
            items.append(URLQueryItem(name: "pnl", value: "lte.\(Self.pnlQueryValue(pnlUpper))"))
        }
        if let rrLower = filters.rrMin {
            items.append(URLQueryItem(name: "rr", value: "gte.\(Self.pnlQueryValue(rrLower))"))
        }
        if let rrUpper = filters.rrMax {
            items.append(URLQueryItem(name: "rr", value: "lte.\(Self.pnlQueryValue(rrUpper))"))
        }

        if let accountMode = filters.accountMode.tradingAccountMode {
            items.append(
                SupabaseQuery.isIn(
                    "account_type",
                    Self.accountTypeWireValues(for: accountMode)
                )
            )
        }

        if filters.tradingSession != .all {
            items.append(
                SupabaseQuery.eq("session", filters.tradingSession.title)
            )
        }

        let search = query.trimmedSearch
        if !search.isEmpty {
            let escaped = Self.escapeILike(search)
            items.append(
                URLQueryItem(
                    name: "or",
                    value: "(ticker.ilike.*\(escaped)*,notes.ilike.*\(escaped)*,account_name.ilike.*\(escaped)*,strategy.ilike.*\(escaped)*,session.ilike.*\(escaped)*)"
                )
            )
        }

        let rows: [TradeDTO.Trade] = try await supabase.database.select(
            TradeDTO.Trade.self,
            from: "trades",
            query: items
        )
        let mapped = Self.mapTradesSkippingFailures(rows)
        let cursor: String? = {
            guard rows.count >= page.limit, let last = rows.last else { return nil }
            switch filters.sort {
            case .newest, .oldest, .bestWin, .worstLoss:
                return last.created_at
            case .highestPnL, .lowestPnL:
                if let pnl = last.pnl?.decimal {
                    return NSDecimalNumber(decimal: pnl).stringValue
                }
                return last.created_at
            case .highestRR, .lowestRR:
                if let rr = last.rr?.decimal {
                    return NSDecimalNumber(decimal: rr).stringValue
                }
                return last.created_at
            }
        }()
        return CursorPage(items: mapped, nextCursor: cursor)
    }

    private static func accountTypeWireValues(for mode: TradingAccountMode) -> [String] {
        switch mode {
        case .live: return ["live", "Live", "LIVE"]
        case .funded: return ["funded", "Funded", "FUNDED"]
        case .evaluation: return ["eval", "Eval", "EVAL", "evaluation", "Evaluation", "EVALUATION"]
        case .sim: return ["sim", "Sim", "SIM", "replay", "Replay"]
        case .backtest: return ["backtest", "Backtest", "BACKTEST"]
        }
    }

    private static func pnlQueryValue(_ value: Decimal) -> String {
        NSDecimalNumber(decimal: value).stringValue
    }

    private static func escapeILike(_ raw: String) -> String {
        raw
            .replacingOccurrences(of: ",", with: " ")
            .replacingOccurrences(of: "(", with: " ")
            .replacingOccurrences(of: ")", with: " ")
            .replacingOccurrences(of: "*", with: "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }

    func importCSVTrades(
        _ drafts: [TradeDraft],
        isInitialImport: Bool
    ) async throws -> Int {
        guard let userID = await session.currentUserID else {
            throw AppError.domain(.permission(.notAuthenticated))
        }
        guard !drafts.isEmpty else { return 0 }
        // Web `insertCsvTradesWithAccount` / `trades.insert(rows)`, one bulk POST.
        let rows: [TradeDTO.InsertBody] = drafts.map { draft in
            var body = TradeMapper.insertBody(from: draft, userID: userID)
            body.is_public = false
            body.is_initial_import = isInitialImport
            if body.import_source == nil, isInitialImport {
                body.import_source = TradeImportSource.csv.rawValue
            }
            return body
        }
        try await supabase.database.insert(rows, into: "trades")
        return rows.count
    }

    func save(_ draft: TradeDraft) async throws -> Trade {
        if let message = TradePointsAndRealizedRr.validateRealizedRrAgainstTargeted(draft: draft) {
            throw AppError.domain(.tradeValidation(.message(message)))
        }
        if draft.copyTradingPlan != nil {
            guard let source = try await saveCopyTraded(draft).first else {
                throw AppError.unknown(message: "Copy trading group has no linked accounts.")
            }
            return source
        }
        guard let userID = await session.currentUserID else {
            throw AppError.domain(.permission(.notAuthenticated))
        }
        let body = TradeMapper.insertBody(from: draft, userID: userID)
        let tradeID = try await ImageCropWireInsert.insertTradeRow(
            supabase: supabase,
            body: body
        )
        let trade = try await savedOwnerTrade(id: tradeID)
        try await insertPublicPostIfNeeded(draft: draft, trade: trade, userID: userID)
        return trade
    }

    func saveCopyTraded(_ draft: TradeDraft) async throws -> [Trade] {
        guard let plan = draft.copyTradingPlan, !plan.accounts.isEmpty else {
            throw AppError.unknown(message: "Copy trading group has no linked accounts.")
        }
        guard let userID = await session.currentUserID else {
            throw AppError.domain(.permission(.notAuthenticated))
        }
        let profileID = ProfileID(userID.rawValue)
        let ownerAccounts = try await accounts(for: profileID)
        let ownerByID = Dictionary(uniqueKeysWithValues: ownerAccounts.map { ($0.id.rawValue, $0) })
        let orderedAccounts: [TradingAccount] = plan.accounts.compactMap { ownerByID[$0.accountID.rawValue] }
        guard orderedAccounts.count == plan.accounts.count else {
            throw AppError.unknown(message: "Copy trading group has no linked accounts.")
        }
        if let message = await MainActor.run(body: {
            TradeEntryEntitlementGate.validateAccountsForNewTrades(orderedAccounts, profileID: profileID)
        }) {
            throw AppError.domain(.tradeValidation(.message(message)))
        }

        let pnl = draft.realizedPnL?.amount ?? 0
        let stamps = CopyTradingTradeFanout.rows(
            groupID: plan.groupID,
            orderedAccountIDs: plan.accounts.map(\.accountID.rawValue),
            pnl: pnl
        )
        let accountsByID = Dictionary(uniqueKeysWithValues: plan.accounts.map { ($0.accountID.rawValue, $0) })
        var bodies: [TradeDTO.InsertBody] = []
        bodies.reserveCapacity(stamps.count)
        for stamp in stamps {
            guard let account = accountsByID[stamp.accountID] else { continue }
            var memberDraft = draft
            memberDraft.copyTradingPlan = nil
            memberDraft.accountID = account.accountID
            memberDraft.accountName = account.name
            memberDraft.accountSizeLabel = account.sizeLabel
            memberDraft.accountModeLabel = account.modeLabel
            memberDraft.accountCategoryLabel = account.categoryLabel
            memberDraft.ownerAccountNumber = account.accountNumber
            memberDraft.ownerAccountCategory = account.category
            memberDraft.ownerAccountMode = account.mode
            memberDraft.mode = .copyTraded
            var body = TradeMapper.insertBody(from: memberDraft, userID: userID)
            body.trade_mode = stamp.tradeMode
            body.source_account_id = stamp.sourceAccountID
            body.copied_account_ids = stamp.copiedAccountIDs
            body.copy_trading_group_id = stamp.groupID
            bodies.append(body)
        }
        guard !bodies.isEmpty else {
            throw AppError.unknown(message: "Copy trading group has no linked accounts.")
        }

        let tradeIDs = try await ImageCropWireInsert.insertTradeRows(supabase: supabase, bodies: bodies)
        var saved: [Trade] = []
        saved.reserveCapacity(tradeIDs.count)
        for (index, tradeID) in tradeIDs.enumerated() {
            let trade = try await savedOwnerTrade(id: tradeID)
            var memberDraft = draft
            memberDraft.copyTradingPlan = nil
            memberDraft.mode = .copyTraded
            if index < stamps.count, let account = accountsByID[stamps[index].accountID] {
                memberDraft.accountID = account.accountID
            }
            saved.append(trade)
        }
        if draft.visibility == .public, let sourceTrade = saved.first {
            try await insertPublicPostIfNeeded(draft: draft, trade: sourceTrade, userID: userID)
        }
        return saved
    }

    private func insertPublicPostIfNeeded(draft: TradeDraft, trade: Trade, userID: UserID) async throws {
        guard draft.visibility == .public else { return }
        let imageCrop = ContentImagePresentationCodec.encodeJSONValue(draft.imageCrop)
        let post = ImageCropWireInsert.TradePublicPostInsertBody(
            user_id: userID.rawValue,
            trade_id: trade.id.rawValue,
            image_url: draft.imageURL,
            image_crop: imageCrop,
            pnl: draft.realizedPnL.map { NSDecimalNumber(decimal: $0.amount).doubleValue },
            rr: draft.riskReward.map { NSDecimalNumber(decimal: $0).doubleValue },
            caption: draft.publicCaption?.trimmingCharacters(in: .whitespacesAndNewlines) ?? "",
            includeImageCropKey: draft.imageCrop != nil
        )
        do {
            try await ImageCropWireInsert.insertPublicTradePost(
                supabase: supabase,
                body: post
            )
        } catch {
            PostPublishProbe.logFailed(stage: .databaseInsert, error: error)
            AppLog.networking.error(
                "Public trade post insert failed, \(String(describing: error), privacy: .public)"
            )
        }
    }

    func update(_ trade: Trade) async throws -> Trade {
        let body = try TradeMapper.mapToDTO(trade)
        try await supabase.database.update(
            body,
            table: "trades",
            query: [
                SupabaseQuery.eq("id", trade.id.rawValue),
                SupabaseQuery.eq("user_id", trade.ownerProfileID.rawValue),
            ]
        )
        return try await savedOwnerTrade(id: trade.id.rawValue)
    }

    func update(id: TradeID, draft: TradeDraft, previous: Trade) async throws -> Trade {
        guard let userID = await session.currentUserID else {
            throw AppError.domain(.permission(.notAuthenticated))
        }
        if let message = TradePointsAndRealizedRr.validateRealizedRrAgainstTargeted(draft: draft) {
            throw AppError.domain(.tradeValidation(.message(message)))
        }
        let body = TradeMapper.updateBody(from: draft, createdAt: previous.createdAt, previous: previous)
        #if DEBUG
        TradeUpdateDiagnostics.logUpdateAttempt(tradeID: id, body: body)
        #endif
        try await supabase.database.update(
            body,
            table: "trades",
            query: [
                SupabaseQuery.eq("id", id.rawValue),
                SupabaseQuery.eq("user_id", userID.rawValue),
            ]
        )
        // Authoritative read, same select as Trade Detail / list seeds (PATCH representation can omit columns).
        let trade = try await trade(id: id)
        #if DEBUG
        TradeUpdateDiagnostics.logVerifyPersisted(tradeID: id, draft: draft, persisted: trade)
        #endif

        // Web edit: upsert public feed post, or delete when privatized.
        if draft.visibility == .public {
            struct PostUpsertRow: Decodable { var trade_id: String? }
            let imageCrop = ContentImagePresentationCodec.encodeJSONValue(draft.imageCrop)
            let post = ImageCropWireInsert.TradePublicPostInsertBody(
                user_id: userID.rawValue,
                trade_id: trade.id.rawValue,
                image_url: draft.imageURL,
                image_crop: imageCrop,
                pnl: draft.realizedPnL.map { NSDecimalNumber(decimal: $0.amount).doubleValue },
                rr: draft.riskReward.map { NSDecimalNumber(decimal: $0).doubleValue },
                caption: draft.publicCaption?.trimmingCharacters(in: .whitespacesAndNewlines) ?? "",
                includeImageCropKey: draft.imageCrop != nil
            )
            do {
                _ = try await supabase.database.upsert(
                    post,
                    into: "posts",
                    onConflict: "trade_id",
                    returning: PostUpsertRow.self,
                    select: "trade_id"
                )
            } catch {
                if draft.imageCrop != nil,
                   ContentImagePresentationCodec.isMissingImageCropColumnError(error) {
                    PostPublishProbe.logNote(
                        "posts.image_crop column missing during upsert, retrying without image_crop. "
                            + ImageCropWireInsert.migrationHint
                    )
                    var fallback = post
                    fallback.includeImageCropKey = false
                    _ = try await supabase.database.upsert(
                        fallback,
                        into: "posts",
                        onConflict: "trade_id",
                        returning: PostUpsertRow.self,
                        select: "trade_id"
                    )
                } else {
                    PostPublishProbe.logFailed(stage: .databaseInsert, error: error)
                    AppLog.networking.error(
                        "Public trade post upsert failed, \(String(describing: error), privacy: .public)"
                    )
                }
            }
        } else if previous.visibility == .public {
            try? await supabase.database.delete(
                from: "posts",
                query: [SupabaseQuery.eq("trade_id", id.rawValue)]
            )
        }

        return trade
    }

    func delete(id: TradeID) async throws {
        struct TradeMedia: Decodable, Sendable { var image_url: String? }
        struct ReelMedia: Decodable, Sendable {
            var video_url: String?
            var thumbnail_url: String?
        }
        let tradeRows: [TradeMedia]? = try? await supabase.database.select(
            TradeMedia.self,
            from: "trades",
            query: [
                SupabaseQuery.select("image_url"),
                SupabaseQuery.eq("id", id.rawValue),
                URLQueryItem(name: "limit", value: "1"),
            ]
        )
        let reelRows: [ReelMedia]? = try? await supabase.database.select(
            ReelMedia.self,
            from: "reels",
            query: [
                SupabaseQuery.select("video_url,thumbnail_url"),
                SupabaseQuery.eq("trade_id", id.rawValue),
            ]
        )
        struct Params: Encodable { var p_trade_id: String }
        let data = try JSONEncoder().encode(Params(p_trade_id: id.rawValue))
        _ = try await supabase.database.rpcData(
            functionName: "delete_own_trade",
            parametersJSON: data
        )
        var urls: [String?] = [tradeRows?.first?.image_url]
        for reel in reelRows ?? [] {
            urls.append(reel.video_url)
            urls.append(reel.thumbnail_url)
        }
        await OwnedMediaStorageCleanup.removePublicObjects(
            urls: urls,
            storage: supabase.storage
        )
    }

    func images(for tradeID: TradeID) async throws -> [TradeImage] {
        let rows: [TradeDTO.Trade] = try await supabase.database.select(
            TradeDTO.Trade.self,
            from: "trades",
            query: [
                SupabaseQuery.select("id,image_url"),
                SupabaseQuery.eq("id", tradeID.rawValue),
            ]
        )
        guard let url = rows.first?.image_url, !url.isEmpty else { return [] }
        return [
            TradeImage(
                id: TradeImageID(url),
                tradeID: tradeID,
                media: MediaReference(id: url, kind: .image, altText: nil),
                sortOrder: 0
            ),
        ]
    }

    func notes(for tradeID: TradeID) async throws -> [TradeNote] {
        guard let row = try await fetchOwnerTradeDTO(id: tradeID.rawValue) else { return [] }
        guard let note = row.notes, !note.isEmpty else { return [] }
        let created = ISO8601.date(from: row.created_at) ?? Date()
        return [
            TradeNote(
                id: TradeNoteID(tradeID.rawValue),
                tradeID: tradeID,
                body: note,
                createdAt: created,
                updatedAt: created
            ),
        ]
    }

    func statistics(
        for profileID: ProfileID,
        interval: DateIntervalValue
    ) async throws -> TradeStatistics {
        let page = try await trades(
            ownedBy: profileID,
            accountID: nil,
            page: PageRequest(limit: 500),
            publicOnly: false
        )
        let inInterval = page.items.filter {
            $0.entryAt >= interval.start && $0.entryAt <= interval.end
        }
        let wins = inInterval.filter { ($0.realizedPnL?.amount ?? 0) > 0 }.count
        let losses = inInterval.filter { ($0.realizedPnL?.amount ?? 0) < 0 }.count
        let total = inInterval.reduce(Decimal(0)) { $0 + ($1.realizedPnL?.amount ?? 0) }
        let count = inInterval.count
        let average = count > 0 ? total / Decimal(count) : 0
        let winRate = count > 0 ? Decimal(wins) / Decimal(count) : 0
        return TradeStatistics(
            tradeCount: count,
            winCount: wins,
            lossCount: losses,
            totalPnL: Money(amount: total),
            averagePnL: Money(amount: average),
            averageRiskReward: nil,
            winRate: winRate
        )
    }

    /// Mirror web `ACCOUNTS_SELECT` column order/meanings + owner insight columns + `user_id`.
    private static let accountsSelect =
        "id,account_number,name,account_size,mode,category,is_active,can_add_trades,note,consistency,max_drawdown,drawdown_type,drawdown_floor_cap,daily_drawdown,profit_target,winning_days,winning_day_threshold,show_in_account_dropdowns,custom_public_status,payout_drawdown_behavior,account_lifecycle_id,graduated_to_account_id,graduated_from_account_id,user_id"

    func accounts(for profileID: ProfileID) async throws -> [TradingAccount] {
        // Mirror web `loadTradingAccounts` / `ACCOUNTS_SELECT`, `trades.account_id` → `accounts.id`.
        // Do NOT query `user_accounts` (free-plan name registry; different UUIDs).
        // SessionAccountsStore also coalesces; repo flight is a defensive identical-key layer.
        try await RepositoryRequestFlight.shared.coalesce(
            key: "trades.accounts:\(profileID.rawValue)",
            resource: "trades.accounts"
        ) { [supabase] in
            let rows: [TradeDTO.Account] = try await supabase.database.select(
                TradeDTO.Account.self,
                from: "accounts",
                query: [
                    SupabaseQuery.select(Self.accountsSelect),
                    SupabaseQuery.eq("user_id", profileID.rawValue),
                ]
            )
            let mapped = rows.compactMap { dto -> TradingAccount? in
                do {
                    return try TradingAccountMapper.mapToDomain(dto)
                } catch {
                    AppLog.networking.error(
                        "Skipping accounts row, \(String(describing: error), privacy: .public)"
                    )
                    return nil
                }
            }
            TradingAccountOwnerDiagnostics.logLoadSummary(accounts: mapped, source: .restSelect)
            return mapped
        }
    }

    func selectFreePlanTradeAccounts(
        ownerID: ProfileID,
        accountIDs: [TradingAccountID]
    ) async throws {
        struct Params: Encodable {
            var p_account_ids: [String]
        }
        let payload = Params(p_account_ids: accountIDs.map(\.rawValue))
        let data = try JSONEncoder().encode(payload)
        do {
            _ = try await supabase.database.rpcData(
                functionName: "select_free_plan_trade_accounts",
                parametersJSON: data
            )
        } catch {
            throw Self.mapAccountMutationError(error)
        }
        _ = ownerID
    }

    func createAccount(ownerID: ProfileID, draft: TradingAccountDraft) async throws -> TradingAccount {
        if TradingAccountStartingBalancePolicy.requiresStartingBalanceOnCreate(draft),
           let message = TradingAccountStartingBalancePolicy.validationMessage(
               for: draft.sizeDigits,
               context: .standard
           )
        {
            throw AppError.unknown(message: message)
        }
        let name = draft.name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else {
            throw AppError.unknown(message: "Account name is required.")
        }

        // Free-plan create limit is enforced by DB trigger; Pro is unlimited.
        let body = TradingAccountMapper.writeBody(
            ownerID: ownerID,
            draft: draft,
            isActive: true,
            canAddTrades: true
        )
        do {
            let row: TradeDTO.Account = try await supabase.database.insert(
                body,
                into: "accounts",
                returning: TradeDTO.Account.self
            )
            let account = try TradingAccountMapper.mapToDomain(row)
            await Self.syncAccountPurchaseExpense(
                supabase: supabase,
                ownerID: ownerID,
                accountID: account.id,
                draft: draft
            )
            return account
        } catch {
            throw Self.mapAccountMutationError(error)
        }
    }

    func graduateEvalToFunded(
        evalAccountID: TradingAccountID,
        ownerID: ProfileID,
        draft: TradingAccountDraft
    ) async throws -> TradingAccount {
        let name = draft.name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else {
            throw AppError.unknown(message: "Account name is required.")
        }
        let body = TradingAccountMapper.writeBody(ownerID: nil, draft: draft)
        struct GraduatePayload: Encodable {
            var name: String
            var account_size: String?
            var account_number: String?
            var category: String
            var mode: String
            var consistency: Double?
            var max_drawdown: Double?
            var daily_drawdown: Double?
            var profit_target: Double?
            var winning_days: Double?
            var winning_day_threshold: Double?
        }
        struct Params: Encodable {
            var p_eval_account_id: String
            var p_payload: GraduatePayload
        }
        let params = Params(
            p_eval_account_id: evalAccountID.rawValue,
            p_payload: GraduatePayload(
                name: body.name,
                account_size: body.account_size,
                account_number: body.account_number,
                category: body.category,
                mode: "Funded",
                consistency: body.consistency,
                max_drawdown: body.max_drawdown,
                daily_drawdown: body.daily_drawdown,
                profit_target: body.profit_target,
                winning_days: body.winning_days,
                winning_day_threshold: body.winning_day_threshold
            )
        )
        do {
            let data = try JSONEncoder().encode(params)
            let response = try await supabase.database.rpcData(
                functionName: "graduate_eval_to_funded",
                parametersJSON: data
            )
            let row = try JSONDecoder().decode(TradeDTO.Account.self, from: response)
            let account = try TradingAccountMapper.mapToDomain(row)
            await Self.syncAccountPurchaseExpense(
                supabase: supabase,
                ownerID: ownerID,
                accountID: account.id,
                draft: draft
            )
            return account
        } catch {
            throw Self.mapAccountMutationError(error)
        }
    }

    func updateAccount(
        id: TradingAccountID,
        ownerID: ProfileID,
        draft: TradingAccountDraft
    ) async throws -> TradingAccount {
        let name = draft.name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else {
            throw AppError.unknown(message: "Account name is required.")
        }
        if TradingAccountStartingBalancePolicy.requiresStartingBalanceOnSave(draft),
           let message = TradingAccountStartingBalancePolicy.validationMessage(
               for: draft.sizeDigits,
               context: draft.category == .personal || draft.category == .broker ? .liveLedger : .standard
           )
        {
            throw AppError.unknown(message: message)
        }
        let body = TradingAccountMapper.writeBody(ownerID: nil, draft: draft)
        do {
            let row: TradeDTO.Account = try await supabase.database.update(
                body,
                table: "accounts",
                query: [
                    SupabaseQuery.eq("id", id.rawValue),
                    SupabaseQuery.eq("user_id", ownerID.rawValue),
                ],
                returning: TradeDTO.Account.self
            )
            let account = try TradingAccountMapper.mapToDomain(row)
            // Web `syncTradesAfterAccountRename`, keep denormalized trade labels in sync.
            struct TradeLabels: Encodable {
                var account_name: String
                var account_size: String?
            }
            try? await supabase.database.update(
                TradeLabels(
                    account_name: account.name,
                    account_size: {
                        let plain = NumericInputFieldSupport.plainNumericString(from: draft.sizeDigits)
                        return plain.isEmpty ? nil : plain
                    }()
                ),
                table: "trades",
                query: [
                    SupabaseQuery.eq("account_id", id.rawValue),
                    SupabaseQuery.eq("user_id", ownerID.rawValue),
                ]
            )
            await Self.syncAccountPurchaseExpense(
                supabase: supabase,
                ownerID: ownerID,
                accountID: account.id,
                draft: draft
            )
            return account
        } catch {
            throw Self.mapAccountMutationError(error)
        }
    }

    /// Purchase-cost sync must not fail the account save. A later edit retries the same upsert.
    private static func syncAccountPurchaseExpense(
        supabase: SupabaseInfrastructure,
        ownerID: ProfileID,
        accountID: TradingAccountID,
        draft: TradingAccountDraft
    ) async {
        let cost = draft.purchaseCostDigits.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cost.isEmpty else { return }
        do {
            try await PropFirmExpenseRepository(supabase: supabase).syncAccountPurchase(
                userID: ownerID,
                accountID: accountID,
                draft: draft
            )
        } catch {
            Logger(subsystem: "TradeTraxs", category: "PropFirmExpenses")
                .error("Account purchase expense sync failed: \(String(describing: error), privacy: .public)")
        }
    }

    func setAccountActive(id: TradingAccountID, isActive: Bool) async throws {
        struct Body: Encodable { var is_active: Bool }
        let _: TradeDTO.Account = try await supabase.database.update(
            Body(is_active: isActive),
            table: "accounts",
            query: [SupabaseQuery.eq("id", id.rawValue)],
            returning: TradeDTO.Account.self
        )
    }

    func updateAccountNote(id: TradingAccountID, note: String?) async throws {
        struct Body: Encodable { var note: String? }
        let trimmed = note?.trimmingCharacters(in: .whitespacesAndNewlines)
        let _: TradeDTO.Account = try await supabase.database.update(
            Body(note: (trimmed?.isEmpty == false) ? trimmed : nil),
            table: "accounts",
            query: [SupabaseQuery.eq("id", id.rawValue)],
            returning: TradeDTO.Account.self
        )
    }

    private static let drawdownVerifySelect =
        "id,max_drawdown,drawdown_type,drawdown_floor_cap,mode,category"

    private func fetchAccountDrawdownColumns(
        id: TradingAccountID,
        ownerID: ProfileID
    ) async throws -> TradeDTO.Account {
        let rows: [TradeDTO.Account] = try await supabase.database.select(
            TradeDTO.Account.self,
            from: "accounts",
            query: [
                SupabaseQuery.select(Self.drawdownVerifySelect),
                SupabaseQuery.eq("id", id.rawValue),
                SupabaseQuery.eq("user_id", ownerID.rawValue),
            ]
        )
        guard let first = rows.first else {
            throw AppError.domain(.notFound(entity: "accounts", id: id.rawValue))
        }
        return first
    }

    func updateLivePersonalDrawdownConfig(
        id: TradingAccountID,
        ownerID: ProfileID,
        config: LivePersonalDrawdownConfig?
    ) async throws -> TradingAccount {
        let beforeRow = try await fetchAccountDrawdownColumns(id: id, ownerID: ownerID)
        let before = LivePersonalDrawdownPersistenceAudit.ColumnSnapshot.from(beforeRow)

        let body = LivePersonalDrawdownEngine.makeAccountDrawdownPatchBody(config: config)
        let rows: [TradeDTO.Account] = try await supabase.database.updateReturningRows(
            body,
            table: "accounts",
            query: [
                SupabaseQuery.eq("id", id.rawValue),
                SupabaseQuery.eq("user_id", ownerID.rawValue),
            ],
            returning: TradeDTO.Account.self
        )
        guard let row = rows.first else {
            throw AppError.domain(.notFound(entity: "accounts", id: id.rawValue))
        }

        let verifyRow = try await fetchAccountDrawdownColumns(id: id, ownerID: ownerID)
        LivePersonalDrawdownPersistenceAudit.logSavePipeline(
            accountID: id,
            ownerID: ownerID,
            config: config,
            patchBody: body,
            beforeSelect: before,
            updateRowCount: rows.count,
            patchResponse: .from(row),
            verifySelect: .from(verifyRow)
        )
        return try TradingAccountMapper.mapToDomain(row)
    }

    func updateAccountInsightsSettings(
        id: TradingAccountID,
        ownerID: ProfileID,
        showInAccountDropdowns: Bool,
        customPublicStatus: String?
    ) async throws -> TradingAccount {
        let trimmedStatus = customPublicStatus?.trimmingCharacters(in: .whitespacesAndNewlines)
        let resolvedStatus = (trimmedStatus?.isEmpty == false) ? trimmedStatus : nil
        let body = TradeDTO.AccountSettingsBody(
            show_in_account_dropdowns: showInAccountDropdowns,
            custom_public_status: resolvedStatus
        )
        let row: TradeDTO.Account = try await supabase.database.update(
            body,
            table: "accounts",
            query: [
                SupabaseQuery.select(Self.accountsSelect),
                SupabaseQuery.eq("id", id.rawValue),
                SupabaseQuery.eq("user_id", ownerID.rawValue),
            ],
            returning: TradeDTO.Account.self
        )
        RepositoryRequestFlight.shared.invalidate(prefix: "trades.accounts:\(ownerID.rawValue)")
        let mapped = try TradingAccountMapper.mapToDomain(row)
        return mapped.applyingAccountInsightsSettings(
            showInAccountDropdowns: showInAccountDropdowns,
            customPublicStatus: resolvedStatus
        )
    }

    /// Columns the owner can read back. Limits `return=representation` to this list.
    private static let payoutEntryOwnerSelect =
        "id,account_id,user_id,amount,payout_date,note,image_url,created_at,updated_at"

    func payoutEntries(for accountIDs: [TradingAccountID]) async throws -> [AccountPayoutEntry] {
        let unique = Array(Set(accountIDs.map(\.rawValue))).filter { !$0.isEmpty }
        guard !unique.isEmpty else { return [] }
        let rows: [TradeDTO.AccountPayoutEntryRow] = try await supabase.database.select(
            TradeDTO.AccountPayoutEntryRow.self,
            from: "account_payout_entries",
            query: [
                SupabaseQuery.select(Self.payoutEntryOwnerSelect),
                SupabaseQuery.isIn("account_id", unique),
                URLQueryItem(name: "order", value: "payout_date.desc,id.desc"),
            ]
        )
        return rows.compactMap { try? AccountPayoutEntryMapper.mapToDomain($0) }
    }

    func createPayoutEntry(
        ownerID: ProfileID,
        accountID: TradingAccountID,
        draft: AccountPayoutEntryDraft
    ) async throws -> AccountPayoutEntry {
        let body = try AccountPayoutEntryMapper.writeBody(
            ownerID: ownerID,
            accountID: accountID,
            draft: draft
        )
        let row: TradeDTO.AccountPayoutEntryRow = try await supabase.database.insert(
            body,
            into: "account_payout_entries",
            returning: TradeDTO.AccountPayoutEntryRow.self
        )
        return try AccountPayoutEntryMapper.mapToDomain(row)
    }

    func updatePayoutEntry(
        id: AccountPayoutEntryID,
        draft: AccountPayoutEntryDraft,
        image: PayoutEntryImageWrite
    ) async throws -> AccountPayoutEntry {
        let body = try AccountPayoutEntryMapper.updateBody(from: draft, image: image)
        let row: TradeDTO.AccountPayoutEntryRow = try await supabase.database.update(
            body,
            table: "account_payout_entries",
            query: [
                SupabaseQuery.select(Self.payoutEntryOwnerSelect),
                SupabaseQuery.eq("id", id.rawValue),
            ],
            returning: TradeDTO.AccountPayoutEntryRow.self
        )
        return try AccountPayoutEntryMapper.mapToDomain(row)
    }

    func deletePayoutEntry(id: AccountPayoutEntryID) async throws {
        struct Params: Encodable {
            var p_entry_id: String
        }
        do {
            _ = try await supabase.database.rpcData(
                functionName: "delete_account_payout_entry",
                parametersJSON: try JSONEncoder().encode(Params(p_entry_id: id.rawValue))
            )
        } catch {
            CriticalOperationLog.failure(
                "delete_account_payout_entry",
                error: error,
                context: ["entry_id": id.rawValue]
            )
            throw error
        }
    }

    func payoutCycleHistory(for accountIDs: [TradingAccountID]) async throws -> [AccountPayoutCycle] {
        let unique = Array(Set(accountIDs.map(\.rawValue))).filter { !$0.isEmpty }
        guard !unique.isEmpty else { return [] }
        let rows: [AccountPayoutCycleMapper.Row] = try await supabase.database.select(
            AccountPayoutCycleMapper.Row.self,
            from: "account_payout_cycles",
            query: [
                SupabaseQuery.select(AccountPayoutCycleMapper.selectFields),
                SupabaseQuery.isIn("account_id", unique),
                URLQueryItem(name: "order", value: "started_at.desc"),
            ]
        )
        return rows.compactMap { try? AccountPayoutCycleMapper.mapToDomain($0) }
    }

    func recordAccountPayout(
        accountID: TradingAccountID,
        input: RecordAccountPayoutInput
    ) async throws -> RecordAccountPayoutResult {
        struct Body: Encodable {
            var p_account_id: String
            var p_balance_after_payout: Double
            var p_payout_amount: Double
            var p_drawdown_behavior: String
            var p_drawdown_floor_after_payout: Double
            var p_balance_before_payout: Double
            var p_remember_drawdown_behavior: Bool
        }
        let body = Body(
            p_account_id: accountID.rawValue,
            p_balance_after_payout: NSDecimalNumber(decimal: input.balanceAfterPayout).doubleValue,
            p_payout_amount: NSDecimalNumber(decimal: input.payoutAmount).doubleValue,
            p_drawdown_behavior: input.drawdownBehavior.rawValue,
            p_drawdown_floor_after_payout: NSDecimalNumber(decimal: input.drawdownFloorAfterPayout).doubleValue,
            p_balance_before_payout: NSDecimalNumber(decimal: input.balanceBeforePayout).doubleValue,
            p_remember_drawdown_behavior: input.rememberDrawdownBehavior
        )
        let data: Data
        do {
            data = try await supabase.database.rpcData(
                functionName: "record_account_payout",
                parametersJSON: try JSONEncoder().encode(body)
            )
        } catch {
            CriticalOperationLog.failure(
                "record_account_payout",
                error: error,
                context: ["account_id": accountID.rawValue]
            )
            throw error
        }
        let cycleID: String
        if let decoded = try? JSONDecoder().decode(String.self, from: data) {
            cycleID = decoded
        } else if let raw = String(data: data, encoding: .utf8)?
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .trimmingCharacters(in: CharacterSet(charactersIn: "\"")) {
            cycleID = raw
        } else {
            throw AppError.unknown(message: "Payout cycle was not created.")
        }
        var preferences: AccountPayoutPreferences?
        if input.rememberDrawdownBehavior {
            preferences = AccountPayoutPreferences(
                payoutDrawdownBehavior: input.drawdownBehavior,
                rememberPayoutDrawdownBehavior: true
            )
        }
        return RecordAccountPayoutResult(cycleID: cycleID, accountPreferences: preferences)
    }

    func deletePropPayout(
        cycleID: String,
        drawdownBehavior: PayoutDrawdownBehavior
    ) async throws {
        struct Body: Encodable {
            var p_cycle_id: String
            var p_drawdown_behavior: String
        }
        let body = Body(
            p_cycle_id: cycleID,
            p_drawdown_behavior: drawdownBehavior.rawValue
        )
        _ = try await supabase.database.rpcData(
            functionName: "delete_prop_payout",
            parametersJSON: try JSONEncoder().encode(body)
        )
    }

    func profileAccountInsights(for profileID: ProfileID) async throws -> [ProfileAccountInsight] {
        let data = try await supabase.database.rpcData(
            functionName: "rpc_v1_profile_account_insights",
            parametersJSON: try JSONEncoder().encode(["p_identifier": profileID.rawValue])
        )
        return try ProfileAccountInsightMapper.mapAccounts(from: data)
    }

    private static func mapAccountMutationError(_ error: Error) -> Error {
        let text = String(describing: error)
        if text.contains("23505") || text.localizedCaseInsensitiveContains("duplicate") {
            return AppError.unknown(message: "An account with this name already exists.")
        }
        if text.localizedCaseInsensitiveContains("free plan")
            || text.localizedCaseInsensitiveContains("can_add_trades")
        {
            return AppError.unknown(
                message: "Free plan allows up to \(FreeTierPolicy.maxTradeEntryAccounts) trading accounts total. TraxsPro is required for unlimited accounts."
            )
        }
        if let app = error as? AppError { return app }
        return AppError.unknown(message: "Couldn't save account. Check your connection and try again.")
    }

    // MARK: - Request flight keys

    private static func tradeHistoryFlightKey(
        profileID: ProfileID,
        query: TradeHistoryQuery,
        page: PageRequest
    ) -> String {
        let queryKey = query.cacheKey(profileID: profileID)
        let cursor = page.cursor ?? "-"
        return "trades.history:\(queryKey):limit=\(page.limit):cursor=\(cursor)"
    }

    private static func ownedTradesFlightKey(
        profileID: ProfileID,
        accountID: TradingAccountID?,
        page: PageRequest,
        publicOnly: Bool
    ) -> String {
        let cursor = page.cursor ?? "-"
        let account = accountID?.rawValue ?? "-"
        return "trades.owned:\(profileID.rawValue):pub=\(publicOnly):acct=\(account):limit=\(page.limit):cursor=\(cursor)"
    }

    // MARK: - Mapping

    private static func mapTradesSkippingFailures(_ rows: [TradeDTO.Trade]) -> [Trade] {
        rows.compactMap { dto in
            do {
                return try TradeMapper.mapToDomain(dto)
            } catch {
                TradeMappingTelemetry.recordSkippedTrade()
                let id = dto.id ?? "unknown"
                AppLog.networking.error(
                    "Skipping trade \(id, privacy: .public), \(String(describing: error), privacy: .public)"
                )
                return nil
            }
        }
    }
}
