#if canImport(UIKit)
import SwiftUI
import UIKit

/// UIKit touch host for dashboard bar-column charts inside a vertical scroll view.
/// Long-press (0.2s, stationary-friendly) activates inspect; tap navigates; scroll pan runs simultaneously.
struct DashboardBarColumnPlotGestureHost: UIViewRepresentable {
    let columnCount: Int
    @Binding var inspectLocationX: CGFloat?
    let onQuickTap: (Int) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(columnCount: columnCount, inspectLocationX: $inspectLocationX, onQuickTap: onQuickTap)
    }

    func makeUIView(context: Context) -> UIView {
        let view = UIView(frame: .zero)
        view.backgroundColor = .clear
        view.isOpaque = false
        context.coordinator.install(on: view)
        return view
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        context.coordinator.columnCount = columnCount
        context.coordinator.inspectLocationX = $inspectLocationX
        context.coordinator.onQuickTap = onQuickTap
    }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        var columnCount: Int
        var inspectLocationX: Binding<CGFloat?>
        var onQuickTap: (Int) -> Void

        private weak var hostView: UIView?
        private weak var scrollPan: UIGestureRecognizer?
        private var longPress: UILongPressGestureRecognizer?
        private var tap: UITapGestureRecognizer?
        private var inspectEngaged = false
        private var suppressTapUntil: Date?

        init(columnCount: Int, inspectLocationX: Binding<CGFloat?>, onQuickTap: @escaping (Int) -> Void) {
            self.columnCount = columnCount
            self.inspectLocationX = inspectLocationX
            self.onQuickTap = onQuickTap
        }

        func install(on view: UIView) {
            hostView = view

            if longPress == nil {
                let long = UILongPressGestureRecognizer(target: self, action: #selector(handleLongPress(_:)))
                long.minimumPressDuration = 0.2
                long.allowableMovement = 18
                long.delaysTouchesBegan = false
                long.cancelsTouchesInView = false
                long.delegate = self
                view.addGestureRecognizer(long)
                longPress = long

                let tapRecognizer = UITapGestureRecognizer(target: self, action: #selector(handleTap(_:)))
                tapRecognizer.cancelsTouchesInView = false
                tapRecognizer.delaysTouchesBegan = false
                tapRecognizer.delegate = self
                tapRecognizer.require(toFail: long)
                view.addGestureRecognizer(tapRecognizer)
                tap = tapRecognizer
            }

            resolveScrollPanRecognizer()
        }

        private func resolveScrollPanRecognizer() {
            guard scrollPan == nil, let view = hostView else { return }
            DispatchQueue.main.async { [weak self] in
                guard let self, let view = self.hostView else { return }
                self.scrollPan = Self.findScrollViewPan(from: view)
            }
        }

        private static func findScrollViewPan(from view: UIView) -> UIGestureRecognizer? {
            var current: UIView? = view
            while let node = current {
                if let scroll = node as? UIScrollView {
                    return scroll.panGestureRecognizer
                }
                current = node.superview
            }
            return nil
        }

        @objc private func handleLongPress(_ recognizer: UILongPressGestureRecognizer) {
            let width = recognizer.view?.bounds.width ?? 0
            guard width > 0, columnCount > 0 else { return }
            let location = recognizer.location(in: recognizer.view)

            switch recognizer.state {
            case .began:
                inspectEngaged = true
                ExperienceHaptics.play(.impactLight)
                inspectLocationX.wrappedValue = location.x
            case .changed:
                guard inspectEngaged else { return }
                inspectLocationX.wrappedValue = location.x
            case .ended, .cancelled, .failed:
                let wasInspecting = inspectEngaged
                inspectEngaged = false
                inspectLocationX.wrappedValue = nil
                if wasInspecting {
                    suppressTapUntil = Date().addingTimeInterval(0.2)
                }
            default:
                break
            }
        }

        @objc private func handleTap(_ recognizer: UITapGestureRecognizer) {
            guard recognizer.state == .ended else { return }
            guard !inspectEngaged else { return }
            if let suppressTapUntil, Date() < suppressTapUntil { return }
            let width = recognizer.view?.bounds.width ?? 0
            guard width > 0, columnCount > 0 else { return }
            let location = recognizer.location(in: recognizer.view)
            let index = DashboardBarColumnInteraction.columnIndex(
                at: location.x,
                count: columnCount,
                width: width
            )
            guard index >= 0, index < columnCount else { return }
            ExperienceHaptics.play(.selection)
            onQuickTap(index)
        }

        func gestureRecognizer(
            _ gestureRecognizer: UIGestureRecognizer,
            shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer
        ) -> Bool {
            if let scrollPan, other === scrollPan { return true }
            if other.view is UIScrollView { return true }
            if other is UIPanGestureRecognizer, other.view is UIScrollView { return true }
            return false
        }

        func gestureRecognizer(
            _ gestureRecognizer: UIGestureRecognizer,
            shouldBeRequiredToFailBy other: UIGestureRecognizer
        ) -> Bool {
            if gestureRecognizer === longPress || gestureRecognizer === tap {
                if let scrollPan, other === scrollPan { return false }
            }
            return false
        }
    }
}
#endif