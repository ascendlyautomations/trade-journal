import SwiftUI

// MARK: - Shared gate helpers

@MainActor
enum AICoachRouteGateSupport {
    static func restrictsAccess() -> Bool {
        AICoachAccessGate.isRestricted
    }

    static func presentLockedGateOnAppear(
        coach: AICoachKind,
        didPresent: inout Bool
    ) {
        guard restrictsAccess() else {
            didPresent = false
            return
        }
        guard !didPresent else { return }
        didPresent = true
        AICoachAccessGate.presentLockedGate(coach: coach)
    }

    static func entitlementGateBackground() -> some View {
        Color.clear
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .experienceScreenBackground()
    }
}

// MARK: - General Trade AI

struct GeneralTradeAICoachHomeRouteView: View {
    let data: DataEnvironment
    let navigationCoordinator: NavigationCoordinator
    var initialConversationID: AIConversationID?

    @State private var entitlementGateRevision = 0
    @State private var didPresentLockedGate = false

    private var restrictsAccess: Bool {
        _ = entitlementGateRevision
        return AICoachRouteGateSupport.restrictsAccess()
    }

    var body: some View {
        Group {
            if restrictsAccess {
                AICoachRouteGateSupport.entitlementGateBackground()
            } else {
                GeneralTradeAICoachView(
                    data: data,
                    navigationCoordinator: navigationCoordinator,
                    initialConversationID: initialConversationID
                )
            }
        }
        .onAppear {
            AICoachRouteGateSupport.presentLockedGateOnAppear(
                coach: .generalTrade,
                didPresent: &didPresentLockedGate
            )
        }
        .onChange(of: restrictsAccess) { _, restricted in
            if restricted {
                AICoachRouteGateSupport.presentLockedGateOnAppear(
                    coach: .generalTrade,
                    didPresent: &didPresentLockedGate
                )
            } else {
                didPresentLockedGate = false
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .billingEntitlementsDidRefresh)) { _ in
            entitlementGateRevision += 1
        }
        .onReceive(NotificationCenter.default.publisher(for: .monetizationConfigurationDidChange)) { _ in
            entitlementGateRevision += 1
        }
    }
}

// MARK: - Individual Trade AI hub

struct IndividualTradeAICoachHomeRouteView: View {
    let data: DataEnvironment
    let navigationCoordinator: NavigationCoordinator

    @State private var entitlementGateRevision = 0
    @State private var didPresentLockedGate = false

    private var restrictsAccess: Bool {
        _ = entitlementGateRevision
        return AICoachRouteGateSupport.restrictsAccess()
    }

    var body: some View {
        Group {
            if restrictsAccess {
                AICoachRouteGateSupport.entitlementGateBackground()
            } else {
                IndividualTradeAICoachView(
                    data: data,
                    navigationCoordinator: navigationCoordinator
                )
            }
        }
        .onAppear {
            AICoachRouteGateSupport.presentLockedGateOnAppear(
                coach: .individualTrade,
                didPresent: &didPresentLockedGate
            )
        }
        .onChange(of: restrictsAccess) { _, restricted in
            if restricted {
                AICoachRouteGateSupport.presentLockedGateOnAppear(
                    coach: .individualTrade,
                    didPresent: &didPresentLockedGate
                )
            } else {
                didPresentLockedGate = false
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .billingEntitlementsDidRefresh)) { _ in
            entitlementGateRevision += 1
        }
        .onReceive(NotificationCenter.default.publisher(for: .monetizationConfigurationDidChange)) { _ in
            entitlementGateRevision += 1
        }
    }
}

// MARK: - Individual trade conversation thread

struct TradeAIConversationHomeRouteView: View {
    let tradeID: TradeID
    let conversationID: AIConversationID?
    let data: DataEnvironment
    let navigationCoordinator: NavigationCoordinator

    @State private var entitlementGateRevision = 0
    @State private var didPresentLockedGate = false

    private var restrictsAccess: Bool {
        _ = entitlementGateRevision
        return AICoachRouteGateSupport.restrictsAccess()
    }

    var body: some View {
        Group {
            if restrictsAccess {
                AICoachRouteGateSupport.entitlementGateBackground()
            } else {
                TradeAIConversationHostView(
                    tradeID: tradeID,
                    conversationID: conversationID,
                    data: data,
                    navigationCoordinator: navigationCoordinator
                )
            }
        }
        .onAppear {
            AICoachRouteGateSupport.presentLockedGateOnAppear(
                coach: .individualTrade,
                didPresent: &didPresentLockedGate
            )
        }
        .onChange(of: restrictsAccess) { _, restricted in
            if restricted {
                AICoachRouteGateSupport.presentLockedGateOnAppear(
                    coach: .individualTrade,
                    didPresent: &didPresentLockedGate
                )
            } else {
                didPresentLockedGate = false
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .billingEntitlementsDidRefresh)) { _ in
            entitlementGateRevision += 1
        }
        .onReceive(NotificationCenter.default.publisher(for: .monetizationConfigurationDidChange)) { _ in
            entitlementGateRevision += 1
        }
    }
}