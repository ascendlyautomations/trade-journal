import Foundation
import OSLog

nonisolated struct DefaultAchievementRepository: AchievementRepository {
    private let supabase: SupabaseInfrastructure
    private let cache: CacheStack

    /// Web multi-column order: featured → achieved_at → sort_order.
    private static let profileOrder =
        "is_featured.desc,achieved_at.desc.nullslast,sort_order.asc.nullslast"

    init(supabase: SupabaseInfrastructure, cache: CacheStack = .placeholder()) {
        self.supabase = supabase
        self.cache = cache
    }

    func achievements(
        for profileID: ProfileID,
        page: PageRequest,
        publicOnly: Bool
    ) async throws -> CursorPage<Achievement> {
        // Web Profile loads the full list (no range). Use a high ceiling for parity.
        let limit = max(page.limit, 500)
        let cursor = page.cursor ?? "-"
        let key = "achievements.list:\(profileID.rawValue):pub=\(publicOnly):limit=\(limit):cursor=\(cursor)"
        return try await RepositoryRequestFlight.shared.coalesce(
            key: key,
            resource: "achievements.list"
        ) { [supabase] in
            var query: [URLQueryItem] = [
                SupabaseQuery.select(publicOnly ? AchievementDTO.publicSelect : AchievementDTO.ownerSelect),
                SupabaseQuery.eq("user_id", profileID.rawValue),
                URLQueryItem(name: "order", value: Self.profileOrder),
                URLQueryItem(name: "limit", value: String(limit)),
            ]
            if publicOnly {
                query.append(SupabaseQuery.eq("is_public", "true"))
            }
            if let pageCursor = page.cursor, !pageCursor.isEmpty {
                query.append(URLQueryItem(name: "achieved_at", value: "lt.\(pageCursor)"))
            }

            let rows: [AchievementDTO.Achievement] = try await supabase.database.select(
                AchievementDTO.Achievement.self,
                from: "achievements",
                query: query
            )
            let items = rows.compactMap { dto -> Achievement? in
                do {
                    return try Self.mapAchievement(dto)
                } catch {
                    AppLog.networking.error(
                        "Skipping achievement \(dto.id ?? "unknown", privacy: .public), \(String(describing: error), privacy: .public)"
                    )
                    return nil
                }
            }
            return CursorPage(
                items: items,
                nextCursor: SupabaseQuery.nextCursor(items: rows, limit: limit) { $0.achieved_at }
            )
        }
    }

    func achievement(id: AchievementID) async throws -> Achievement {
        do {
            return try await fetchAchievementRow(id: id)
        } catch {
            // Push / deep links often pass `achievement_posts.id` (web feed parity).
            if let resolved = try? await resolveAchievement(fromPostID: id.rawValue) {
                return resolved
            }
            throw error
        }
    }

    func achievementFeedPostCreatedAt(for achievementID: AchievementID) async throws -> Date? {
        struct Row: Codable, Sendable {
            var created_at: String?
        }

        let key = achievementID.rawValue.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !key.isEmpty else { return nil }

        if let row: Row = try? await supabase.database.selectOne(
            Row.self,
            from: "achievement_posts",
            query: [
                SupabaseQuery.select("created_at"),
                SupabaseQuery.eq("id", key),
            ]
        ),
            let date = ISO8601.date(from: row.created_at ?? "")
        {
            return date
        }

        let rows: [Row] = (try? await supabase.database.select(
            Row.self,
            from: "achievement_posts",
            query: [
                SupabaseQuery.select("created_at"),
                SupabaseQuery.eq("achievement_id", key),
                URLQueryItem(name: "order", value: "created_at.desc"),
                URLQueryItem(name: "limit", value: "1"),
            ]
        )) ?? []

        guard let raw = rows.first?.created_at,
              let date = ISO8601.date(from: raw)
        else {
            return nil
        }
        return date
    }

    private func fetchAchievementRow(id: AchievementID) async throws -> Achievement {
        let dto: AchievementDTO.Achievement = try await supabase.database.selectOne(
            AchievementDTO.Achievement.self,
            from: "achievements",
            query: [
                SupabaseQuery.select(AchievementDTO.ownerSelect),
                SupabaseQuery.eq("id", id.rawValue),
            ]
        )
        return try Self.mapAchievement(dto)
    }

    private func resolveAchievement(fromPostID postID: String) async throws -> Achievement? {
        struct PostRow: Codable, Sendable {
            var achievement_id: String?
        }
        let row: PostRow = try await supabase.database.selectOne(
            PostRow.self,
            from: "achievement_posts",
            query: [
                SupabaseQuery.select("achievement_id"),
                SupabaseQuery.eq("id", postID),
            ]
        )
        guard let achievementID = row.achievement_id?
            .trimmingCharacters(in: .whitespacesAndNewlines),
            !achievementID.isEmpty
        else {
            return nil
        }
        return try await fetchAchievementRow(id: AchievementID(achievementID))
    }

    func delete(id: AchievementID) async throws {
        struct Row: Codable, Sendable {
            var image_url: String?
            var user_id: String?
        }
        let row: Row? = try? await supabase.database.selectOne(
            Row.self,
            from: "achievements",
            query: [
                SupabaseQuery.select("image_url,user_id"),
                SupabaseQuery.eq("id", id.rawValue),
            ]
        )
        try await supabase.database.delete(
            from: "achievements",
            query: [SupabaseQuery.eq("id", id.rawValue)]
        )
        await OwnedMediaStorageCleanup.removePublicObjects(
            urls: [row?.image_url],
            storage: supabase.storage
        )
        if let userID = row?.user_id?.trimmingCharacters(in: .whitespacesAndNewlines), !userID.isEmpty {
            RepositoryRequestFlight.shared.invalidate(prefix: "achievements.list:\(userID)")
        }
    }

    func save(_ achievement: Achievement, metadata: JSONValue?) async throws -> Achievement {
        let kind = achievement.kind.rawValue
        let imageCrop = achievement.image?.imagePresentation
        let resolvedMetadata = metadata ?? .object([:])
        let body = AchievementInsertBody(
            user_id: achievement.ownerProfileID.rawValue,
            achievement_type: kind,
            title: achievement.title.trimmingCharacters(in: .whitespacesAndNewlines),
            description: {
                let t = achievement.description?.trimmingCharacters(in: .whitespacesAndNewlines)
                return (t?.isEmpty == false) ? t : nil
            }(),
            badge_key: kind,
            category: Self.category(for: achievement.kind),
            value_numeric: achievement.value.map { NSDecimalNumber(decimal: $0.amount).doubleValue },
            value_text: achievement.valueText,
            currency: achievement.value?.currencyCode ?? (achievement.value == nil ? nil : "USD"),
            account_id: achievement.accountID?.rawValue,
            firm: achievement.firm,
            image_url: achievement.image?.id,
            image_crop: ContentImagePresentationCodec.encodeJSONValue(imageCrop),
            achieved_at: ISO8601.string(from: achievement.achievedAt),
            is_public: achievement.isPublic,
            is_featured: achievement.isFeatured,
            metadata: resolvedMetadata,
            includeImageCropKey: imageCrop != nil
        )
        let dto = try await ImageCropWireInsert.insertAchievement(
            supabase: supabase,
            body: body
        )
        return (try? Self.mapAchievement(dto)) ?? achievement
    }

    func withdrawalAchievementLinks(for profileID: ProfileID) async throws -> [WithdrawalAchievementLinkRow] {
        struct Row: Codable, Sendable {
            var id: String?
            var metadata: JSONValue?
        }
        let rows: [Row] = try await supabase.database.select(
            Row.self,
            from: "achievements",
            query: [
                SupabaseQuery.select("id,metadata"),
                SupabaseQuery.eq("user_id", profileID.rawValue),
                URLQueryItem(name: "achievement_type", value: "in.(prop_firm_payout,live_trading_payout)"),
            ]
        )
        return rows.compactMap { row -> WithdrawalAchievementLinkRow? in
            guard let id = row.id?.trimmingCharacters(in: .whitespacesAndNewlines),
                  !id.isEmpty,
                  let source = WithdrawalAchievementLinkage.source(from: row.metadata)
            else { return nil }
            switch source {
            case .ledgerEntry(let entryID):
                return WithdrawalAchievementLinkRow(
                    achievementID: AchievementID(id),
                    ledgerEntryID: entryID,
                    payoutCycleID: nil
                )
            case .payoutCycle(let cycleID):
                return WithdrawalAchievementLinkRow(
                    achievementID: AchievementID(id),
                    ledgerEntryID: nil,
                    payoutCycleID: cycleID
                )
            }
        }
    }

    // MARK: - Mapping (web achievement_type → Domain)

    private static func mapAchievement(_ dto: AchievementDTO.Achievement) throws -> Achievement {
        guard let id = dto.id, !id.isEmpty else { throw MappingError.missingField("id") }
        guard let owner = dto.user_id, !owner.isEmpty else { throw MappingError.missingField("user_id") }

        let kind = canonicalKind(dto.achievement_type)
        let title = dto.title?.trimmingCharacters(in: .whitespacesAndNewlines)
        let resolvedTitle = (title?.isEmpty == false) ? title! : defaultTitle(for: kind)

        let currency = dto.currency?.trimmingCharacters(in: .whitespacesAndNewlines)
        let amount = DecimalParser.parseFlexible(dto.value_numeric)
        let value = amount.map { Money(amount: $0, currencyCode: (currency?.isEmpty == false) ? currency! : "USD") }

        let imageURL = dto.image_url?.trimmingCharacters(in: .whitespacesAndNewlines)
        let achievedAt =
            ISO8601.date(from: dto.achieved_at)
            ?? ISO8601.date(from: dto.created_at)
            ?? Date()

        let accountID = dto.account_id.map { TradingAccountID($0) }
        let sanitizedFirm = AchievementDetailPresentation.sanitizedStoredFirm(
            raw: dto.firm,
            accountID: accountID,
            linkedAccountName: dto.account_name,
            kind: kind
        )

        return Achievement(
            id: AchievementID(id),
            ownerProfileID: ProfileID(owner),
            kind: kind,
            title: resolvedTitle,
            description: dto.description,
            tier: AchievementTier(rawValue: (dto.tier ?? "").lowercased()) ?? .bronze,
            value: value,
            valueText: dto.value_text,
            firm: sanitizedFirm,
            accountID: accountID,
            image: ContentImagePresentation.mediaReference(url: imageURL, crop: dto.image_crop),
            isPublic: dto.is_public ?? true,
            isFeatured: dto.is_featured ?? false,
            sortOrder: dto.sort_order ?? 0,
            achievedAt: achievedAt
        )
    }

    /// Mirrors web `canonicalAchievementType`.
    private static func canonicalKind(_ raw: String?) -> AchievementKind {
        let t = (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        switch t {
        case "prop_firm_payout":
            return .propFirmPayout
        case "live_trading_payout", "payout":
            return .liveTradingPayout
        case "passed_eval", "passed_evals":
            return .passedEvaluation
        case "milestone", "milestones":
            return .milestone
        default:
            if t.contains("payout") { return .liveTradingPayout }
            return .milestone
        }
    }

    private static func defaultTitle(for kind: AchievementKind) -> String {
        switch kind {
        case .propFirmPayout: return "Prop Firm Payout"
        case .liveTradingPayout: return "Live Trading Payout"
        case .passedEvaluation: return "Passed Eval"
        case .milestone: return "Milestone"
        }
    }

    /// Web `categoryFromType`.
    private static func category(for kind: AchievementKind) -> String {
        switch kind {
        case .propFirmPayout: return "prop_firm_payouts"
        case .liveTradingPayout: return "live_trading_payouts"
        case .passedEvaluation: return "passed_evals"
        case .milestone: return "milestones"
        }
    }
}
