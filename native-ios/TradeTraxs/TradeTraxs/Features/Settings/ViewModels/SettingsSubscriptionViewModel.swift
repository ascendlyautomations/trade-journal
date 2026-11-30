import Foundation
import Observation
import StoreKit
import UIKit

enum SettingsSubscriptionProductsState: Equatable {
    case idle
    case loading
    case loaded([StoreKitTraxProProduct])
    case failed
}

enum SettingsSubscriptionActionState: Equatable {
    case idle
    case purchasing
    case synchronizing
    case restoring
    case pendingApproval
}

@Observable
@MainActor
final class SettingsSubscriptionViewModel {
    private let billing: any BillingRepository
    private let storeKit: any StoreKitSubscriptionServicing
    private let session: any SessionProviding
    private let navigationCoordinator: NavigationCoordinator

    private(set) var status: BillingStatus?
    private(set) var productsState: SettingsSubscriptionProductsState = .idle
    private(set) var actionState: SettingsSubscriptionActionState = .idle
    private(set) var isLoading = false
    private(set) var isRefreshingEntitlements = false
    private(set) var errorMessage: String?
    private(set) var actionMessage: String?
    var selectedProductID: String?

    private var hasLoaded = false
    private var purchaseInFlight = false

    init(
        billing: any BillingRepository,
        storeKit: any StoreKitSubscriptionServicing,
        session: any SessionProviding,
        navigationCoordinator: NavigationCoordinator
    ) {
        self.billing = billing
        self.storeKit = storeKit
        self.session = session
        self.navigationCoordinator = navigationCoordinator
    }

    var planTitle: String {
        guard let status else { return "–" }
        if !IosSubscriptionReleaseConfiguration.iosPaidSubscriptionsEnabled {
            return status.hasTraxProAccess ? MonetizationPlanCopy.proPlanName : "TradeTraxs"
        }
        return status.hasTraxProAccess
            ? MonetizationPlanCopy.proPlanName
            : MonetizationPlanCopy.freePlanName
    }

    var showsReleaseIncludedPlanDetails: Bool {
        !IosSubscriptionReleaseConfiguration.iosPaidSubscriptionsEnabled
            && status?.hasTraxProAccess != true
    }

    var showsProMembership: Bool {
        status?.hasTraxProAccess == true
    }

    var showsFreePlanDetails: Bool {
        SubscriptionPresentationPolicy.showsApplePurchaseOptions(for: status)
    }

    var showsApplePurchaseSection: Bool {
        showsFreePlanDetails && actionState != .pendingApproval
    }

    var showsRestorePurchases: Bool {
        guard IosSubscriptionReleaseConfiguration.iosPaidSubscriptionsEnabled else { return false }
        return showsFreePlanDetails || status?.entitlementSource == .apple
    }

    var showsRedeemOfferCode: Bool {
        IosSubscriptionReleaseConfiguration.iosPaidSubscriptionsEnabled
    }

    var showsManageSubscription: Bool {
        SubscriptionPresentationPolicy.showsAppleManageSubscription(for: status)
    }

    var showsLifetimeGrantedAppreciationMessage: Bool {
        guard let status else { return false }
        let sessionProfile = SessionBootstrapStore.shared.last?.data.session_profile
        return SubscriptionPresentationPolicy.showsLifetimeGrantedAppreciation(
            status: status,
            sessionProfile: sessionProfile
        )
    }

    var membershipSummaryFooter: String {
        guard let status else {
            return "Your plan details appear here when you're signed in."
        }
        return SubscriptionPresentationPolicy.activeSummary(for: status)
    }

    var billingDetail: String? {
        guard let status else { return nil }
        return SubscriptionPresentationPolicy.billingDetail(for: status)
    }

    var renewalDetail: String? {
        guard let status else { return nil }
        return SubscriptionPresentationPolicy.renewalDetail(for: status)
    }

    /// Load StoreKit catalog to resolve ``displayPrice`` for an active App Store subscription.
    var shouldLoadStoreKitProductsForDisplay: Bool {
        guard IosSubscriptionReleaseConfiguration.iosPaidSubscriptionsEnabled else { return false }
        if showsFreePlanDetails { return true }
        return showsActiveAppleBillingDetails
    }

    var showsActiveAppleBillingDetails: Bool {
        status?.entitlementSource == .apple && status?.hasTraxProAccess == true
    }

    var activeEntitledStoreProduct: StoreKitTraxProProduct? {
        guard let productID = status?.appleProductID,
              case .loaded(let products) = productsState
        else { return nil }
        return products.first { $0.id == productID }
    }

    var activePlanStoreKitPrice: String? {
        activeEntitledStoreProduct?.displayPrice
    }

    var activePlanBillingIntervalLabel: String? {
        guard let status else { return nil }
        if let product = activeEntitledStoreProduct {
            let interval = product.billingInterval
                ?? status.billingInterval
                ?? status.appleProductID.flatMap(TraxProProductConfiguration.billingInterval(for:))
            if let interval {
                return SubscriptionPresentationPolicy.billingIntervalDisplay(interval)
            }
        }
        return SubscriptionPresentationPolicy.planBillingIntervalLabel(for: status)
    }

    var selectedProduct: StoreKitTraxProProduct? {
        guard case .loaded(let products) = productsState else { return nil }
        if let selectedProductID,
           let match = products.first(where: { $0.id == selectedProductID }) {
            return match
        }
        return products.first
    }

    var subscribeButtonTitle: String {
        upgradePrimaryButtonTitle
    }

    var upgradeHeroTitle: String {
        guard let product = selectedProduct, product.hasEligibleIntroductoryOffer,
              let offer = product.introductoryOfferSummary?.trimmingCharacters(in: .whitespacesAndNewlines),
              !offer.isEmpty
        else {
            return MonetizationPlanCopy.proPlanName
        }
        return "Try \(MonetizationPlanCopy.proPlanName) — \(offer)"
    }

    var upgradePrimaryButtonTitle: String {
        guard let product = selectedProduct else { return "Upgrade to \(MonetizationPlanCopy.proPlanName)" }
        if product.hasEligibleIntroductoryOffer,
           let offer = product.introductoryOfferSummary?.trimmingCharacters(in: .whitespacesAndNewlines),
           !offer.isEmpty
        {
            return Self.startIntroductoryOfferButtonTitle(from: offer)
        }
        return "Upgrade to \(MonetizationPlanCopy.proPlanName)"
    }

    /// CTA when StoreKit reports intro eligibility; uses ``StoreKitTraxProProduct/introductoryOfferSummary``.
    private static func startIntroductoryOfferButtonTitle(from offerSummary: String) -> String {
        let lowered = offerSummary.lowercased()
        if lowered.contains("free trial") {
            return "Start \(offerSummary)"
        }
        return "Start with \(offerSummary)"
    }

    var upgradePostTrialFootnote: String? {
        guard let product = selectedProduct, product.hasEligibleIntroductoryOffer else { return nil }
        let interval = product.subscriptionPeriodLabel.lowercased()
        return "Then \(product.displayPrice)/\(interval). Cancel anytime."
    }

    var isPrimaryActionDisabled: Bool {
        purchaseInFlight
            || actionState == .purchasing
            || actionState == .synchronizing
            || actionState == .restoring
            || selectedProduct == nil
            || productsState == .loading
    }

    let traxProFeatureHighlights: [String] = ProUpgradeMarketing.benefitLines

    func loadIfNeeded() {
        guard !hasLoaded else { return }
        hasLoaded = true
        if let cached = SessionBillingEntitlementStore.shared.status {
            status = cached
        }
        logSubscriptionScreen()
        Task { await refreshAll() }
    }

    func applyForegroundEntitlementRefresh(_ refreshed: BillingStatus) {
        status = refreshed
        errorMessage = nil
        // A failed Plan load leaves StoreKit idle. A later entitlement update must start it,
        // or the purchase section stays on "Loading plans…" with no request in flight.
        guard shouldLoadStoreKitProductsForDisplay else { return }
        switch productsState {
        case .loaded, .loading:
            return
        case .idle, .failed:
            Task { await loadProductsIfNeeded(force: false) }
        }
    }

    func refresh() async {
        await refreshAll()
    }

    func retryLoadProducts() {
        Task { await loadProductsIfNeeded(force: true) }
    }

    func selectProduct(_ productID: String) {
        selectedProductID = productID
    }

    func purchaseSelectedPlan() async {
        guard IosSubscriptionReleaseConfiguration.iosPaidSubscriptionsEnabled else { return }
        guard !purchaseInFlight else { return }
        guard let product = selectedProduct else {
            errorMessage = "Choose a \(MonetizationPlanCopy.proPlanName) plan to continue."
            return
        }

        purchaseInFlight = true
        actionState = .purchasing
        actionMessage = nil
        errorMessage = nil

        let userID = await session.currentUserID
        let appAccountToken = userID.flatMap { UUID(uuidString: $0.rawValue) }
        let outcome = await storeKit.purchase(productID: product.id, appAccountToken: appAccountToken)
        switch outcome {
        case .success:
            actionState = .synchronizing
            actionMessage = "Confirming your \(MonetizationPlanCopy.proPlanName) access…"
            await reconcileEntitlements()
            if status?.hasTraxProAccess == true {
                actionMessage = "\(MonetizationPlanCopy.proPlanName) is now active on your account."
                errorMessage = nil
                ProUpgradeCoordinator.shared.completePurchaseIfPro(active: true)
            } else {
                errorMessage = "Purchase received. \(MonetizationPlanCopy.proPlanName) will unlock once verification completes."
            }
        case .userCancelled:
            actionMessage = nil
        case .pending:
            actionState = .pendingApproval
            actionMessage = "Your purchase is pending approval."
        case .unverified:
            errorMessage = "We couldn't verify that purchase. \(MonetizationPlanCopy.proPlanName) was not unlocked."
        case .failed(let message):
            errorMessage = ProEntitlementResponseSanitizer.sanitizedOrNeutral(message)
        }

        actionState = actionState == .pendingApproval ? .pendingApproval : .idle
        purchaseInFlight = false
    }

    func restorePurchases() async {
        guard IosSubscriptionReleaseConfiguration.iosPaidSubscriptionsEnabled else { return }
        guard actionState == .idle else { return }
        actionState = .restoring
        actionMessage = "Restoring purchases…"
        errorMessage = nil

        do {
            let restored = try await storeKit.restorePurchases()
            actionState = .synchronizing
            await reconcileEntitlements()
            if status?.hasTraxProAccess == true {
                actionMessage = "\(MonetizationPlanCopy.proPlanName) access restored."
                ProUpgradeCoordinator.shared.completePurchaseIfPro(active: true)
            } else if restored {
                actionMessage = "Purchase found. \(MonetizationPlanCopy.proPlanName) will unlock once verification completes."
            } else {
                actionMessage = "No App Store subscription was found for this Apple ID."
            }
        } catch {
            errorMessage = "Couldn't restore purchases. Check your connection and try again."
            actionMessage = nil
        }

        actionState = .idle
    }

    func redeemCreatorAccessCode(_ rawCode: String) async {
        guard IosSubscriptionReleaseConfiguration.iosCreatorPromoRedemptionEnabled else { return }
        guard actionState == .idle else { return }
        errorMessage = nil
        actionMessage = nil
        actionState = .synchronizing
        actionMessage = "Redeeming creator access…"
        do {
            try await billing.redeemCreatorAccessCode(rawCode)
            await reconcileEntitlements()
            if status?.hasTraxProAccess == true {
                actionMessage = "Complimentary Pro access is now active on your account."
                ProUpgradeCoordinator.shared.completePurchaseIfPro(active: true)
            } else {
                errorMessage = "Redemption succeeded but \(MonetizationPlanCopy.proPlanName) is not active yet. Try again in a moment."
            }
        } catch {
            errorMessage = ProEntitlementResponseSanitizer.sanitizedOrNeutral(
                UserFacingError.message(for: error)
            )
            actionMessage = nil
        }
        actionState = .idle
    }

    func redeemOfferCode() async {
        guard IosSubscriptionReleaseConfiguration.iosPaidSubscriptionsEnabled else { return }
        guard actionState == .idle else { return }
        errorMessage = nil
        actionMessage = nil

        await storeKit.startTransactionListenerIfNeeded()

        do {
            try await storeKit.presentOfferCodeRedemption()
        } catch {
            errorMessage = "Couldn't open offer code redemption."
            return
        }

        let hadProBefore = status?.hasTraxProAccess == true
        actionState = .synchronizing
        if !hadProBefore {
            actionMessage = "Confirming your \(MonetizationPlanCopy.proPlanName) access…"
        }
        await reconcileEntitlements()
        if status?.hasTraxProAccess == true, !hadProBefore {
            actionMessage = "\(MonetizationPlanCopy.proPlanName) is now active on your account."
        } else if !hadProBefore {
            actionMessage = nil
        }
        actionState = .idle
    }

    func manageSubscription() async {
        guard let scene = UIApplication.shared.connectedScenes
            .compactMap({ $0 as? UIWindowScene })
            .first(where: { $0.activationState == .foregroundActive })
            ?? UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first
        else {
            errorMessage = "Subscription management is unavailable right now."
            return
        }

        do {
            try await AppStore.showManageSubscriptions(in: scene)
        } catch {
            errorMessage = "Couldn't open subscription management."
        }
    }

    func openSubscriptionFromUpgradeSheet() {
        navigationCoordinator.open(.settingsStack([.home, .subscription]))
    }

    private func refreshAll() async {
        let blocking = status == nil
        if blocking {
            isLoading = true
        } else {
            isRefreshingEntitlements = true
        }
        defer {
            isLoading = false
            isRefreshingEntitlements = false
        }

        guard let userID = await session.currentUserID else {
            errorMessage = "Sign in to view your plan."
            BillingEntitlementFailureLog.log(stage: "plan", category: "signedOut", httpStatus: "none")
            return
        }

        await reconcileEntitlements(profileID: ProfileID(userID.rawValue))
        logSubscriptionScreen()
        // Decide from the entitlement just returned. The pre-refresh status is nil on
        // the reviewer's failure screen, and using it skips StoreKit after Retry succeeds.
        let shouldLoadProducts = shouldLoadStoreKitProductsForDisplay
        logProductLoadStarted(shouldLoadProducts)
        if shouldLoadProducts {
            await loadProductsIfNeeded(force: false)
        }
        logRenderedPlans()
    }

    private func reconcileEntitlements(profileID: ProfileID? = nil) async {
        guard let userID = await session.currentUserID else { return }
        let profile = profileID ?? ProfileID(userID.rawValue)

        do {
            if IosSubscriptionReleaseConfiguration.iosPaidSubscriptionsEnabled {
                try? await storeKit.syncVerifiedTransactionsToServer()
            }
            let refreshed = try await billing.refreshEntitlements(for: profile)
            guard await session.currentUserID?.rawValue == profile.rawValue else { return }
            status = refreshed
            SessionBillingEntitlementStore.shared.apply(refreshed)
            errorMessage = nil
        } catch {
            if userID.rawValue.hasPrefix("dev.") {
                status = BillingStatus(
                    profileID: profile,
                    plan: .free,
                    lifecycle: .none,
                    isProEntitled: false,
                    dailyTradeLimit: nil,
                    dailyPostLimit: nil,
                    dailyMessageLimit: nil,
                    maxTradeEntryAccounts: FreeTierPolicy.maxTradeEntryAccounts
                )
                errorMessage = nil
            } else if status == nil {
                errorMessage = UserFacingError.message(for: error)
                BillingEntitlementFailureLog.logPlanStageIfNeeded(error)
            }
        }
    }

    private func loadProductsIfNeeded(force: Bool) async {
        guard IosSubscriptionReleaseConfiguration.iosPaidSubscriptionsEnabled else {
            productsState = .idle
            return
        }
        if !force, case .loaded = productsState { return }
        productsState = .loading
        do {
            let products = try await storeKit.loadProducts()
            productsState = products.isEmpty ? .failed : .loaded(products)
            if selectedProductID == nil {
                selectedProductID = products.first?.id
            }
        } catch {
            productsState = .failed
        }
    }

    private func logSubscriptionScreen() {
        #if DEBUG
        let source = status?.entitlementSource.rawValue ?? "unavailable"
        let isPro = status?.hasTraxProAccess == true
        print(
            """
            [Subscription]
            screenAppeared=true
            effectivePaywall=\(IosSubscriptionReleaseConfiguration.iosPaywallEnabled)
            entitlementSource=\(source)
            isPro=\(isPro)
            shouldOfferApplePurchase=\(showsFreePlanDetails)
            """
        )
        #endif
    }

    private func logProductLoadStarted(_ started: Bool) {
        #if DEBUG
        print(
            """
            [Subscription]
            loadStarted=\(started)
            """
        )
        #endif
    }

    private func logRenderedPlans() {
        #if DEBUG
        let rendered: [String]
        if showsApplePurchaseSection, case .loaded(let products) = productsState {
            rendered = products.map(\.id)
        } else {
            rendered = []
        }
        print(
            """
            [Subscription]
            renderedPlans=\(rendered)
            """
        )
        #endif
    }
}
