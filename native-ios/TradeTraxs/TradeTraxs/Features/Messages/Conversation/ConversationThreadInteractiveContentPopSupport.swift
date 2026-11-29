import SwiftUI
import UIKit
#if DEBUG
import OSLog
#endif

// MARK: - Conversation thread interactive content pop (iOS 26+)
//
// `UINavigationController.interactiveContentPopGestureRecognizer` is installed on the
// navigation controller and pops when the user pans horizontally (leading → trailing) in
// the content area — complementing the legacy edge `interactivePopGestureRecognizer`.
//
// Compatible with `ExperienceChevronOnlyBackNavigationChrome`: chrome still targets the edge
// recognizer via `NavigationInteractivePopEdgeEnabler`; this configures only the content
// recognizer (separate delegate, no scroll `panGestureRecognizer.delegate` changes).
//
// iOS 18–25: No-op; edge + 10% delegate behavior is unchanged.

extension View {
    /// DMs, group threads, and Trade Rooms: content-area swipe-back on iOS 26+, restricted to
    /// the leading 10% and predominantly rightward pans. Older OS versions are unaffected.
    func conversationThreadInteractiveContentPopIfAvailable() -> some View {
        background(ConversationThreadInteractiveContentPopEnabler().equatable())
    }
}

private struct ConversationThreadInteractiveContentPopEnabler: UIViewControllerRepresentable, Equatable {
    static func == (_: Self, _: Self) -> Bool { true }

    func makeUIViewController(context: Context) -> ConversationThreadInteractiveContentPopController {
        ConversationThreadInteractiveContentPopController()
    }

    func updateUIViewController(_ uiViewController: ConversationThreadInteractiveContentPopController, context: Context) {}
}

private final class ConversationThreadInteractiveContentPopController: UIViewController {
    /// Type-erased storage so this controller compiles on iOS 18+ (`ConversationThreadContentPopGestureDelegate` is iOS 26+).
    private var contentPopDelegateStorage: AnyObject?
    private var savedContentPopEnabled: Bool?
    private var savedContentPopDelegate: (any UIGestureRecognizerDelegate)?
    private var wiredScrollViewIDs = Set<ObjectIdentifier>()

    @available(iOS 26.0, *)
    private func contentPopGestureDelegate() -> ConversationThreadContentPopGestureDelegate {
        if let existing = contentPopDelegateStorage as? ConversationThreadContentPopGestureDelegate {
            return existing
        }
        let created = ConversationThreadContentPopGestureDelegate()
        contentPopDelegateStorage = created
        return created
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.isUserInteractionEnabled = false
        view.backgroundColor = .clear
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        if #available(iOS 26.0, *) {
            installContentPopIfNeeded()
        }
    }

    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        if #available(iOS 26.0, *) {
            restoreContentPopIfNeeded()
        }
    }

    @available(iOS 26.0, *)
    private func installContentPopIfNeeded() {
        guard let navigationController else { return }
        guard let contentPop = navigationController.interactiveContentPopGestureRecognizer else { return }

        if savedContentPopEnabled == nil {
            savedContentPopEnabled = contentPop.isEnabled
            savedContentPopDelegate = contentPop.delegate
        }

        let delegate = contentPopGestureDelegate()
        delegate.navigationController = navigationController
        contentPop.isEnabled = navigationController.viewControllers.count > 1
        contentPop.delegate = delegate

        coordinateMessageScrollViews(on: navigationController, contentPop: contentPop)

        #if DEBUG
        ConversationThreadContentPopDiagnostics.logInstalled(
            popEnabled: contentPop.isEnabled,
            wiredScrollCount: wiredScrollViewIDs.count
        )
        #endif
    }

    @available(iOS 26.0, *)
    private func restoreContentPopIfNeeded() {
        guard let navigationController,
              let contentPop = navigationController.interactiveContentPopGestureRecognizer
        else { return }

        if let savedContentPopEnabled {
            contentPop.isEnabled = savedContentPopEnabled
        }
        contentPop.delegate = savedContentPopDelegate

        savedContentPopEnabled = nil
        savedContentPopDelegate = nil
        contentPopDelegateStorage = nil
        wiredScrollViewIDs.removeAll()

        #if DEBUG
        ConversationThreadContentPopDiagnostics.logRestored(
            popEnabled: contentPop.isEnabled
        )
        #endif
    }

    /// Defers the message list pan until the content pop fails — does not replace the pan delegate.
    @available(iOS 26.0, *)
    private func coordinateMessageScrollViews(
        on navigationController: UINavigationController,
        contentPop: UIGestureRecognizer
    ) {
        guard let hostView = navigationController.topViewController?.view else { return }
        var scrollViews: [UIScrollView] = []
        collectScrollViews(in: hostView, into: &scrollViews, budget: 48)

        for scrollView in scrollViews {
            let identifier = ObjectIdentifier(scrollView)
            guard wiredScrollViewIDs.contains(identifier) == false else { continue }
            let pan = scrollView.panGestureRecognizer
            guard pan.isEnabled, pan !== contentPop else { continue }
            pan.require(toFail: contentPop)
            wiredScrollViewIDs.insert(identifier)
        }
    }

    private func collectScrollViews(in root: UIView, into list: inout [UIScrollView], budget: Int) {
        guard budget > 0 else { return }
        if let scrollView = root as? UIScrollView {
            list.append(scrollView)
        }
        var remaining = budget - 1
        for subview in root.subviews where remaining > 0 {
            collectScrollViews(in: subview, into: &list, budget: remaining)
            remaining -= 1
        }
    }
}

@available(iOS 26.0, *)
private final class ConversationThreadContentPopGestureDelegate: NSObject, UIGestureRecognizerDelegate {
    weak var navigationController: UINavigationController?

    func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
        guard (navigationController?.viewControllers.count ?? 0) > 1 else {
            #if DEBUG
            ConversationThreadContentPopDiagnostics.logShouldBegin(
                result: false,
                reason: "singleVC"
            )
            #endif
            return false
        }
        guard let window = navigationController?.view?.window ?? gestureRecognizer.view?.window else {
            #if DEBUG
            ConversationThreadContentPopDiagnostics.logShouldBegin(result: false, reason: "noWindow")
            #endif
            return false
        }

        let locationInWindow = gestureRecognizer.location(in: window)
        let width = window.bounds.width
        let leadingMax = NavigationInteractivePopEdgeSupport.leadingBackZoneMaxX(containerWidth: width)

        guard NavigationInteractivePopEdgeSupport.beginsInLeadingBackZone(
            globalX: locationInWindow.x,
            containerWidth: width
        ) else {
            #if DEBUG
            ConversationThreadContentPopDiagnostics.logShouldBegin(
                result: false,
                reason: "outsideLeadingZone",
                windowX: locationInWindow.x,
                leadingMax: leadingMax
            )
            #endif
            return false
        }

        if let pan = gestureRecognizer as? UIPanGestureRecognizer {
            let velocity = pan.velocity(in: window)
            let vx = velocity.x
            let vy = velocity.y
            if vx != 0 || vy != 0 {
                let horizontalRightDominant = vx > 0 && abs(vx) > abs(vy)
                #if DEBUG
                ConversationThreadContentPopDiagnostics.logShouldBegin(
                    result: horizontalRightDominant,
                    reason: horizontalRightDominant ? "horizontal-right" : "notHorizontalRight",
                    windowX: locationInWindow.x,
                    leadingMax: leadingMax,
                    vx: vx,
                    vy: vy
                )
                #endif
                return horizontalRightDominant
            }
        }

        #if DEBUG
        ConversationThreadContentPopDiagnostics.logShouldBegin(
            result: true,
            reason: "leadingZoneAmbiguousVelocity",
            windowX: locationInWindow.x,
            leadingMax: leadingMax
        )
        #endif
        return true
    }
}

#if DEBUG
@available(iOS 26.0, *)
@MainActor
private enum ConversationThreadContentPopDiagnostics {
    static let log = Logger(subsystem: Bundle.main.bundleIdentifier ?? "TradeTraxs", category: "ConversationThreadContentPop")

    static func logInstalled(popEnabled: Bool, wiredScrollCount: Int) {
        log.debug("install popEnabled=\(popEnabled, privacy: .public) wiredScrolls=\(wiredScrollCount, privacy: .public)")
    }

    static func logRestored(popEnabled: Bool) {
        log.debug("restore popEnabled=\(popEnabled, privacy: .public)")
    }

    static func logShouldBegin(
        result: Bool,
        reason: String,
        windowX: CGFloat? = nil,
        leadingMax: CGFloat? = nil,
        vx: CGFloat? = nil,
        vy: CGFloat? = nil
    ) {
        log.debug(
            """
            contentPop shouldBegin=\(result, privacy: .public) \
            reason=\(reason, privacy: .public) \
            windowX=\(windowX.map { String(describing: $0) } ?? "-", privacy: .public) \
            leadingMax=\(leadingMax.map { String(describing: $0) } ?? "-", privacy: .public) \
            vx=\(vx.map { String(describing: $0) } ?? "-", privacy: .public) \
            vy=\(vy.map { String(describing: $0) } ?? "-", privacy: .public)
            """
        )
    }
}
#endif