import XCTest
@testable import TradeTraxs

@MainActor
final class TradeAIExperienceTests: XCTestCase {
    func testSuggestedPromptsCoverRequiredIntents() {
        let titles = Set(TradeAISuggestedPrompts.all.map(\.title))
        XCTAssertTrue(titles.contains("Analyze this trade"))
        XCTAssertTrue(titles.contains("Compare to my winning trades"))
        XCTAssertTrue(titles.contains("Compare to my losing trades"))
        XCTAssertTrue(titles.contains("Find my biggest mistakes"))
        XCTAssertTrue(titles.contains("Review my risk management"))
        XCTAssertTrue(titles.contains("Evaluate my execution"))
        XCTAssertTrue(titles.contains("Was this emotional trading?"))
        XCTAssertTrue(titles.contains("Did I follow my trading plan?"))
        XCTAssertTrue(titles.contains("Generate a journal summary"))
        XCTAssertTrue(titles.contains("Give me 3 action items"))
        XCTAssertEqual(TradeAISuggestedPrompts.all.count, 10)
        XCTAssertEqual(TradeAISuggestedPrompts.default.id, "analyze")
    }

    func testAIGeneratedTextNormalizerReplacesEmDashWithComma() {
        let input = "You traded well today — your strongest session was the NY open."
        XCTAssertEqual(
            AIGeneratedTextNormalizer.normalize(input),
            "You traded well today, your strongest session was the NY open."
        )
        XCTAssertEqual(
            AIGeneratedTextNormalizer.normalize("User caption — unchanged scope is server-side"),
            "User caption, unchanged scope is server-side"
        )
        XCTAssertEqual(AIGeneratedTextNormalizer.normalize("–"), "–")
        XCTAssertEqual(AIGeneratedTextNormalizer.normalize("– · 5/10 tags"), "– · 5/10 tags")
    }

    func testEveryPresetHasSpecializedCoachPrompt() {
        for preset in TradeAISuggestedPrompts.all {
            let content = TradeAICoachPrompts.apiContent(for: preset)
            XCTAssertTrue(content.contains("RESPONSE FORMAT"), preset.id)
            XCTAssertTrue(content.contains("SPECIALIZED FOCUS"), preset.id)
            XCTAssertFalse(content.isEmpty, preset.id)
            if preset.id == "mistakes" || preset.id == "actions" {
                XCTAssertTrue(content.contains("## Key Improvements"), preset.id)
                XCTAssertFalse(content.contains("## Verdict"), preset.id)
            } else if preset.id != "journal" {
                XCTAssertTrue(content.contains("## Verdict"), preset.id)
            }
        }

        let custom = TradeAICoachPrompts.apiContentForCustomQuestion("Was my entry early?")
        XCTAssertTrue(custom.contains("Was my entry early?"))
        XCTAssertTrue(custom.contains("250"))
    }

    func testCoachResponseParserExtractsSections() {
        let reply = """
        ## Verdict
        🟢 Strong trade, weak exit.

        ## Biggest Insight
        You left 1R on the table by scaling out early.

        ## Key Improvements
        - Hold to target unless invalidation prints.
        - Size after RR is clear.
        - Journal the exit rule before entry.

        ## Next Trade Focus
        Pre-commit the exit and do not move it mid-trade.
        """
        let sections = TradeAICoachResponseParser.parse(reply)
        XCTAssertEqual(sections?.verdict, "🟢 Strong trade, weak exit.")
        XCTAssertTrue(sections?.biggestInsight?.contains("1R") == true)
        XCTAssertEqual(sections?.keyImprovements.count, 3)
        XCTAssertTrue(sections?.nextTradeFocus?.contains("Pre-commit") == true)
    }

    func testCoachResponseParserMapsLegacyHeadings() {
        let legacy = """
        ## Summary
        You exited early on a valid continuation.

        ## Strengths
        - Defined risk before entry.

        ## Areas for Improvement
        - Hold to invalidation unless structure breaks.

        ## Recommendations
        - Pre-commit exit rules.
        """
        let sections = TradeAICoachResponseParser.parse(legacy)
        XCTAssertTrue(sections?.biggestInsight?.contains("continuation") == true)
        XCTAssertEqual(sections?.strengths.count, 1)
        XCTAssertGreaterThanOrEqual(sections?.keyImprovements.count ?? 0, 2)
    }

    func testMapperBuildsBFFTradePayload() {
        let trade = makeTrade()
        let context = TradeAIMapper.makeContext(
            trade: trade,
            notes: [
                TradeNote(
                    id: TradeNoteID("n1"),
                    tradeID: trade.id,
                    body: "Held through news",
                    createdAt: trade.createdAt,
                    updatedAt: trade.updatedAt
                ),
            ]
        )
        XCTAssertEqual(context.tradeID, trade.id)
        XCTAssertEqual(context.tradePayload.id, trade.id.rawValue)
        XCTAssertEqual(context.tradePayload.ticker, "MNQ")
        XCTAssertEqual(context.tradePayload.direction, "Long")
        XCTAssertEqual(context.tradePayload.notes, "Held through news")
        XCTAssertEqual(context.journalNotes, ["Held through news"])
        XCTAssertEqual(context.mediaAttachments.first?.kind, .screenshot)
    }

    func testAnalyzeHTTPFailureKeepsUserMessageAndDoesNotPersist() async {
        let trade = makeTrade()
        let repo = MockAIRepository(
            reply: "We couldn't complete the analysis right now. Please try again in a moment.",
            shouldPersist: false
        )
        let vm = TradeAISectionViewModel(tradeID: trade.id, ai: repo)
        vm.updateContext(trade: trade, notes: [])
        vm.selectedPrompt = TradeAISuggestedPrompts.default
        await vm.analyzeSelected()

        XCTAssertEqual(repo.analyzeCallCount, 1)
        XCTAssertEqual(vm.messages.count, 2)
        XCTAssertEqual(vm.messages.first?.role, .user)
        XCTAssertEqual(vm.messages.first?.content, "Analyze this trade")
        XCTAssertEqual(vm.messages.last?.role, .assistant)
        XCTAssertTrue(vm.messages.last?.content.contains("couldn't complete") == true)
        XCTAssertNil(vm.errorMessage)
        XCTAssertNil(vm.persistErrorMessage)
        XCTAssertFalse(vm.isAnalyzing)
        XCTAssertEqual(repo.persistedBatches.count, 0)
    }

    func testAnalyzeTransportFailureKeepsUserMessage() async {
        let trade = makeTrade()
        let repo = MockAIRepository(
            reply: "unused",
            analyzeError: AppError.transport(.connectivity)
        )
        let vm = TradeAISectionViewModel(tradeID: trade.id, ai: repo)
        vm.updateContext(trade: trade, notes: [])
        vm.selectedPrompt = TradeAISuggestedPrompts.default
        await vm.analyzeSelected()

        XCTAssertEqual(vm.messages.count, 1)
        XCTAssertEqual(vm.messages.first?.role, .user)
        XCTAssertEqual(vm.messages.first?.content, "Analyze this trade")
        XCTAssertNotNil(vm.errorMessage)
        XCTAssertFalse(vm.errorMessage?.contains("NetworkError") == true)
        XCTAssertFalse(vm.isAnalyzing)
        XCTAssertEqual(repo.persistedBatches.count, 0)
    }

    func testAnalyzeTradeHTTPMappingSurfacesBackendReplyWithoutPersisting() {
        let body = Data(
            "{\"error\":\"Analysis failed. Please try again.\",\"reply\":\"We couldn't complete the analysis right now. Please try again in a moment.\"}".utf8
        )
        let mapped = TradeAIAnalyzeHTTPMapping.map(statusCode: 500, data: body)
        XCTAssertFalse(mapped.shouldPersist)
        XCTAssertTrue(mapped.reply.contains("couldn't complete"))
        XCTAssertEqual(
            TradeAIAnalyzeHTTPMapping.failureCategory(
                statusCode: 500,
                data: body,
                decoded: try? JSONDecoder().decode(AnalyzeTradeBFFResponse.self, from: body)
            ),
            "server"
        )
    }

    func testAnalyzeTradeHTTPMappingPersistsSuccessfulReply() {
        let body = Data(
            "{\"result\":\"Verdict: Hold the plan.\",\"reply\":\"Verdict: Hold the plan.\"}".utf8
        )
        let mapped = TradeAIAnalyzeHTTPMapping.map(statusCode: 200, data: body)
        XCTAssertTrue(mapped.shouldPersist)
        XCTAssertTrue(mapped.reply.contains("Hold the plan"))
    }

    func testAnalyzeTradeHTTPMappingRejectsHTMLAndJSONBlobCopy() {
        let html = Data("<!DOCTYPE html><html><body>error</body></html>".utf8)
        let htmlMapped = TradeAIAnalyzeHTTPMapping.map(statusCode: 502, data: html)
        XCTAssertFalse(htmlMapped.shouldPersist)
        XCTAssertFalse(htmlMapped.reply.lowercased().contains("<!doctype"))
        XCTAssertEqual(
            TradeAIAnalyzeHTTPMapping.failureCategory(statusCode: 502, data: html, decoded: nil),
            "html"
        )

        let rawJSON = Data("{\"unexpected\":true}".utf8)
        let jsonMapped = TradeAIAnalyzeHTTPMapping.map(statusCode: 500, data: rawJSON)
        XCTAssertFalse(jsonMapped.shouldPersist)
        XCTAssertFalse(jsonMapped.reply.hasPrefix("{"))
        XCTAssertEqual(jsonMapped.reply, "We couldn't complete the analysis. Please try again.")
    }

    func testAnalyzeTradeHTTPMappingUsesProCopyFor403() {
        let body = Data("{\"error\":\"Pro required\",\"reply\":\"AI Analyst is a Pro feature.\"}".utf8)
        let mapped = TradeAIAnalyzeHTTPMapping.map(statusCode: 403, data: body)
        XCTAssertFalse(mapped.shouldPersist)
        XCTAssertEqual(mapped.reply, TraxProFeatureMessaging.featureRequired)
    }

    func testPersistenceFailureKeepsAnalysisVisible() async {
        let trade = makeTrade()
        let repo = MockAIRepository(reply: coachReply, persistShouldFail: true)
        let vm = TradeAISectionViewModel(tradeID: trade.id, ai: repo)
        vm.updateContext(trade: trade, notes: [])
        vm.selectedPrompt = TradeAISuggestedPrompts.default
        await vm.analyzeSelected()
        XCTAssertEqual(vm.messages.count, 2)
        XCTAssertNotNil(vm.persistErrorMessage)
        XCTAssertEqual(repo.persistedBatches.count, 0)
    }

    func testAnalyzeSelectedUsesSpecializedPromptAndPersists() async {
        let trade = makeTrade()
        let repo = MockAIRepository(reply: coachReply)
        let vm = TradeAISectionViewModel(tradeID: trade.id, ai: repo)
        vm.updateContext(trade: trade, notes: [])
        vm.selectedPrompt = TradeAISuggestedPrompts.all.first { $0.id == "risk" }!
        await vm.analyzeSelected()

        XCTAssertEqual(repo.analyzeCallCount, 1)
        XCTAssertEqual(vm.messages.first?.content, "Review my risk management")
        XCTAssertEqual(vm.messages.first?.promptKey, "risk")
        XCTAssertEqual(vm.messages.last?.role, .assistant)
        XCTAssertTrue(vm.draft.isEmpty)

        let apiUser = repo.lastRequest?.messages.first { $0.role == .user }
        XCTAssertTrue(apiUser?.content.contains("SPECIALIZED FOCUS") == true)
        XCTAssertTrue(apiUser?.content.contains("risk management") == true)
        XCTAssertEqual(repo.persistedBatches.count, 1)
        XCTAssertEqual(repo.persistedBatches.first?.count, 2)
    }

    func testAnalyzeTappedUsesCustomQuestionWhenFilled() async {
        let trade = makeTrade()
        let repo = MockAIRepository(reply: coachReply)
        let vm = TradeAISectionViewModel(tradeID: trade.id, ai: repo)
        vm.updateContext(trade: trade, notes: [])
        vm.draft = "Was my entry early?"
        await vm.analyzeTapped()

        XCTAssertEqual(repo.analyzeCallCount, 1)
        XCTAssertEqual(vm.messages.first?.content, "Was my entry early?")
        XCTAssertEqual(vm.messages.first?.promptKey, "custom")
        XCTAssertTrue(vm.draft.isEmpty)
    }

    func testAnalyzeTappedUsesSelectedPresetWhenCustomBlank() async {
        let trade = makeTrade()
        let repo = MockAIRepository(reply: coachReply)
        let vm = TradeAISectionViewModel(tradeID: trade.id, ai: repo)
        vm.updateContext(trade: trade, notes: [])
        vm.selectedPrompt = TradeAISuggestedPrompts.all.first { $0.id == "risk" }!
        await vm.analyzeTapped()

        XCTAssertEqual(repo.analyzeCallCount, 1)
        XCTAssertEqual(vm.messages.first?.content, "Review my risk management")
        XCTAssertEqual(vm.messages.first?.promptKey, "risk")
    }

    func testCustomQuestionStillSendsWithOpenCoachPrompt() async {
        let trade = makeTrade()
        let repo = MockAIRepository(reply: "**Solid** setup.\n\n1. Hold plan\n2. Size down")
        let vm = TradeAISectionViewModel(tradeID: trade.id, ai: repo)
        vm.updateContext(trade: trade, notes: [])
        vm.draft = "Was my entry early?"
        await vm.send()

        XCTAssertEqual(repo.analyzeCallCount, 1)
        XCTAssertEqual(vm.messages.first?.content, "Was my entry early?")
        XCTAssertEqual(vm.messages.first?.promptKey, "custom")
        let apiUser = repo.lastRequest?.messages.first { $0.role == .user }
        XCTAssertTrue(apiUser?.content.contains("Was my entry early?") == true)
        XCTAssertTrue(apiUser?.content.contains("trading coach") == true)
    }

    func testLoadHistoryDoesNotRegenerate() async {
        let trade = makeTrade()
        let history = [
            TradeAIMessage(role: .user, content: "Find my biggest mistakes", promptKey: "mistakes"),
            TradeAIMessage(role: .assistant, content: coachReply),
        ]
        let repo = MockAIRepository(reply: "SHOULD NOT CALL", history: history)
        let vm = TradeAISectionViewModel(tradeID: trade.id, ai: repo)
        vm.updateContext(trade: trade, notes: [])

        await vm.loadHistoryIfNeeded()
        await vm.loadHistoryIfNeeded()

        XCTAssertEqual(repo.loadCallCount, 1)
        XCTAssertEqual(repo.analyzeCallCount, 0)
        XCTAssertEqual(vm.messages.count, 2)
        XCTAssertEqual(vm.messages.first?.content, "Find my biggest mistakes")
    }

    func testNewPromptAppendsWithoutOverwritingHistory() async {
        let trade = makeTrade()
        let history = [
            TradeAIMessage(role: .user, content: "Find my biggest mistakes", promptKey: "mistakes"),
            TradeAIMessage(role: .assistant, content: coachReply),
        ]
        let repo = MockAIRepository(reply: "Fresh reply", history: history)
        let vm = TradeAISectionViewModel(tradeID: trade.id, ai: repo)
        vm.updateContext(trade: trade, notes: [])
        await vm.loadHistoryIfNeeded()

        vm.selectedPrompt = TradeAISuggestedPrompts.all.first { $0.id == "execution" }!
        await vm.analyzeSelected()

        XCTAssertEqual(vm.messages.count, 4)
        XCTAssertEqual(vm.messages[0].content, "Find my biggest mistakes")
        XCTAssertEqual(vm.messages[2].content, "Evaluate my execution")
        XCTAssertEqual(vm.messages[3].content, "Fresh reply")
        XCTAssertEqual(repo.analyzeCallCount, 1)
        XCTAssertEqual(repo.persistedBatches.count, 1)
    }

    func testContextExtensionPointsExistWithoutUICoupling() {
        var context = TradeAIMapper.makeContext(trade: makeTrade())
        context.accountStatisticsSummary = "Win rate 54%"
        context.strategyHistorySummary = "ORB last 20"
        context.previousTradesSummary = "3 winners this week"
        context.linkedClipIDs = [ReelID("clip-1")]
        XCTAssertNotNil(context.accountStatisticsSummary)
        XCTAssertEqual(context.linkedClipIDs.count, 1)
    }

    func testTradeAIMessageInsertPayloadIsJSONArray() throws {
        let rows = TradeAIMessagePersistence.makeInsertRows(
            messages: [
                TradeAIMessage(role: .user, content: "Analyze this trade", promptKey: "analyze"),
                TradeAIMessage(role: .assistant, content: "## Verdict\n🟡 Good\n\n## Key Improvements\n- Hold plan"),
            ],
            tradeID: TradeID("11111111-1111-4111-8111-111111111111"),
            userID: UserID("22222222-2222-4222-8222-222222222222")
        )
        let data = try TradeAIMessagePersistence.encodeInsertPayload(rows)
        let top = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [[String: Any]])
        XCTAssertEqual(top.count, 2)
        XCTAssertEqual(top[0]["role"] as? String, "user")
        XCTAssertEqual(top[1]["role"] as? String, "assistant")
    }

    func testSupabaseJSONEncodingRejectsStringTopLevel() {
        let scalarJSON = Data("\"not-a-document\"".utf8)
        XCTAssertThrowsError(try SupabaseJSONEncoding.assertPostgRESTBody(scalarJSON)) { error in
            guard case SupabaseJSONEncoding.Error.invalidTopLevelType(let kind) = error else {
                return XCTFail("Expected invalidTopLevelType, got \(error)")
            }
            XCTAssertEqual(kind, "String")
        }
    }

    func testAppConfigurationResolvesBFFBaseURLForAnalyzeTrade() throws {
        let withSecret = AppConfiguration.make(
            for: .debug,
            secrets: SecretsLoader.Values(
                supabaseURL: URL(string: "https://example.supabase.co"),
                supabaseAnonKey: "anon",
                apiBaseURL: URL(string: "https://www.tradetraxs.com")
            )
        )
        XCTAssertEqual(withSecret.apiBaseURL?.absoluteString, "https://www.tradetraxs.com")

        let debugFallback = AppConfiguration.make(
            for: .debug,
            secrets: SecretsLoader.Values(
                supabaseURL: URL(string: "https://example.supabase.co"),
                supabaseAnonKey: "anon",
                apiBaseURL: nil
            )
        )
        XCTAssertEqual(debugFallback.apiBaseURL, AppConfiguration.productionBFFBaseURL)

        let productionFallback = AppConfiguration.make(
            for: .production,
            secrets: SecretsLoader.Values(
                supabaseURL: URL(string: "https://example.supabase.co"),
                supabaseAnonKey: "anon",
                apiBaseURL: nil
            )
        )
        XCTAssertEqual(productionFallback.apiBaseURL, AppConfiguration.productionBFFBaseURL)
        XCTAssertEqual(productionFallback.apiBaseURL, AppConfiguration.defaultBFFBaseURL)

        let env = EnvironmentConfiguration.make(for: .debug, appConfiguration: debugFallback)
        XCTAssertEqual(
            env.bffBaseURL?.absoluteString,
            "https://www.tradetraxs.com"
        )
        let builder = RequestBuilder(configuration: NetworkConfiguration.make(environment: env))
        let analyze = try builder.makeRequest(
            endpoint: Endpoint(host: .bff, path: "/api/analyze-trade", method: .post),
            body: Data("{}".utf8)
        )
        XCTAssertEqual(
            analyze.url.absoluteString,
            "https://www.tradetraxs.com/api/analyze-trade"
        )
        XCTAssertEqual(analyze.headers["Content-Type"], "application/json")
        XCTAssertFalse(analyze.acceptsNonSuccessStatusCodes)

        let pushRegister = try builder.makeRequest(
            endpoint: Endpoint(host: .bff, path: "/api/push/register", method: .post),
            body: Data("{}".utf8)
        )
        XCTAssertEqual(
            pushRegister.url.absoluteString,
            "https://www.tradetraxs.com/api/push/register"
        )

        let productionEnv = EnvironmentConfiguration.make(
            for: .production,
            appConfiguration: productionFallback
        )
        let productionBuilder = RequestBuilder(
            configuration: NetworkConfiguration.make(environment: productionEnv)
        )
        let productionPush = try productionBuilder.makeRequest(
            endpoint: Endpoint(host: .bff, path: "/api/push/register", method: .post),
            body: Data("{}".utf8)
        )
        XCTAssertEqual(
            productionPush.url.absoluteString,
            "https://www.tradetraxs.com/api/push/register"
        )
    }

    func testMissingBFFConfigurationShowsFriendlyCopy() {
        let mapped = UserFacingError.map(
            NetworkError.validation(statusCode: nil, message: "Base URL for bff is not configured")
        )
        XCTAssertFalse(mapped.message.contains("NetworkError"))
        XCTAssertFalse(mapped.message.contains("error 3"))
        XCTAssertTrue(mapped.message.localizedCaseInsensitiveContains("available"))
    }

    private var coachReply: String {
        """
        ## Verdict
        🟡 Good idea, poor execution.

        ## Biggest Insight
        Risk was fine; management was not.

        ## Key Improvements
        - Hold to plan
        - Size after RR
        - Journal exit first

        ## Next Trade Focus
        Pre-commit the exit before you click buy.
        """
    }

    private func makeTrade() -> Trade {
        Trade(
            id: TradeID("00000000-0000-4000-8000-000000000701"),
            ownerProfileID: ProfileID("00000000-0000-4000-8000-000000000702"),
            accountID: nil,
            symbol: Symbol(ticker: "MNQ"),
            side: .long,
            mode: .live,
            quantity: 2,
            entryPrice: Decimal(string: "21450"),
            exitPrice: Decimal(string: "21480"),
            entryAt: Date(timeIntervalSince1970: 1_700_000_000),
            exitAt: Date(timeIntervalSince1970: 1_700_000_300),
            realizedPnL: Money(amount: 300, currencyCode: "USD"),
            riskReward: Decimal(string: "2.5"),
            points: Decimal(string: "30"),
            sessionLabel: "NY",
            visibility: .private,
            publicCaption: "ORB continuation",
            thumbnail: MediaReference(id: "trades/shot.png", kind: .image, altText: nil),
            notePreview: nil,
            strategy: "ORB",
            createdAt: Date(timeIntervalSince1970: 1_700_000_000),
            updatedAt: Date(timeIntervalSince1970: 1_700_000_300)
        )
    }
}

private final class MockAIRepository: AIRepository, @unchecked Sendable {
    var reply: String
    var history: [TradeAIMessage]
    var persistShouldFail: Bool
    var shouldPersist: Bool
    var analyzeError: Error?
    private(set) var analyzeCallCount = 0
    private(set) var loadCallCount = 0
    private(set) var lastRequest: TradeAIAnalyzeRequest?
    private(set) var persistedBatches: [[TradeAIMessage]] = []

    init(
        reply: String,
        history: [TradeAIMessage] = [],
        persistShouldFail: Bool = false,
        shouldPersist: Bool = true,
        analyzeError: Error? = nil
    ) {
        self.reply = reply
        self.history = history
        self.persistShouldFail = persistShouldFail
        self.shouldPersist = shouldPersist
        self.analyzeError = analyzeError
    }

    func analyzeTrade(_ request: TradeAIAnalyzeRequest) async throws -> TradeAIAnalyzeResponse {
        analyzeCallCount += 1
        lastRequest = request
        if let analyzeError { throw analyzeError }
        return TradeAIAnalyzeResponse(reply: reply, shouldPersist: shouldPersist)
    }

    func loadConversation(tradeID: TradeID) async throws -> [TradeAIMessage] {
        loadCallCount += 1
        return history
    }

    func persistMessages(_ messages: [TradeAIMessage], tradeID: TradeID) async throws {
        if persistShouldFail {
            throw AppError.unknown(message: "persist failed")
        }
        persistedBatches.append(messages)
    }

    func analyzeTradeTurn(_ request: TradeAITradeTurnRequest) async throws -> TradeAITurnResponse {
        analyzeCallCount += 1
        if let analyzeError { throw analyzeError }
        let response = TradeAITurnResponse(
            reply: reply,
            conversationID: AIConversationID(UUID().uuidString),
            userMessageID: request.userMessage.id,
            assistantMessageID: UUID().uuidString,
            shouldPersist: shouldPersist && !persistShouldFail,
            persistError: persistShouldFail ? "persist failed" : nil,
            backendCode: nil
        )
        if response.shouldPersist {
            persistedBatches.append([request.userMessage, TradeAIMessage(role: .assistant, content: reply)])
        }
        return response
    }

    func analyzePortfolioTurn(_ request: TradeAIPortfolioTurnRequest) async throws -> TradeAITurnResponse {
        try await analyzeTradeTurn(
            TradeAITradeTurnRequest(
                tradeID: TradeID(UUID().uuidString),
                conversationID: request.conversationID,
                userMessage: request.userMessage,
                apiMessages: request.apiMessages
            )
        )
    }

    func persistTurn(_ request: TradeAIPersistTurnRequest) async throws {
        if persistShouldFail { throw AppError.unknown(message: "persist failed") }
        persistedBatches.append([request.userMessage, request.assistantMessage])
    }

    func uploadAICoachAttachment(_ request: TradeAIUploadAttachmentRequest) async throws -> TradeAIAttachment {
        TradeAIAttachment(url: "https://example.invalid/test.jpg", storagePath: "draft/test.jpg")
    }

    func createGeneralTradeConversation(
        _ request: TradeAICreateConversationRequest
    ) async throws -> TradeAICreateConversationResponse {
        TradeAICreateConversationResponse(
            conversationID: AIConversationID(UUID().uuidString),
            kind: "general_trade"
        )
    }

    func createPsychologyConversation(
        _ request: PsychologyAICreateConversationRequest
    ) async throws -> TradeAICreateConversationResponse {
        TradeAICreateConversationResponse(
            conversationID: AIConversationID(UUID().uuidString),
            kind: "psychology"
        )
    }

    func loadConversationMessages(conversationID: AIConversationID) async throws -> (TradeAIConversationMeta, [TradeAIMessage]) {
        (TradeAIConversationMeta(portfolioScope: nil, id: conversationID, kind: "trade", tradeID: nil, title: nil, psychologyFactsSnapshot: nil), history)
    }

    func loadConversationInbox(limit: Int) async throws -> [TradeAIConversationInboxItem] { [] }

    func renameAICoachConversation(id: AIConversationID, title: String) async throws {}

    func deleteAICoachConversation(id: AIConversationID) async throws {}

    func explainPsychologyCoach(_ request: PsychologyCoachAIRequest) async throws -> PsychologyCoachAIResponse {
        PsychologyCoachAIResponse(reply: reply)
    }

    func analyzeGeneralTrading(_ request: GeneralTradeAIRequest) async throws -> GeneralTradeAIResponse {
        GeneralTradeAIResponse(reply: reply)
    }

    func extractScreenshotTrades(_ request: ScreenshotAIExtractRequest) async throws -> ScreenshotAIExtractResponse {
        throw AppError.notImplemented(feature: "extractScreenshotTrades")
    }
}
