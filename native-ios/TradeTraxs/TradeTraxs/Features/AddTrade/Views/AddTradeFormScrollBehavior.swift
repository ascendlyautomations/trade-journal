import SwiftUI
import UIKit

extension View {
    /// Add / Edit Trade and CSV review forms — reduces keyboard vs scroll conflicts without altering global form chrome.
    func addTradeFormScrollBehavior() -> some View {
        scrollDismissesKeyboard(.automatic)
            .scrollBounceBehavior(.basedOnSize, axes: .vertical)
            .background {
                AddTradeFormScrollTouchInstaller()
                    .frame(width: 0, height: 0)
                    .accessibilityHidden(true)
            }
    }
}

/// Lets the enclosing form list claim vertical drags sooner when the pan starts on a text field.
/// Does **not** assign ``UIScrollView/panGestureRecognizer``'s delegate (unsafe with SwiftUI forms).
private struct AddTradeFormScrollTouchInstaller: UIViewRepresentable {
    func makeUIView(context: Context) -> AddTradeFormScrollTouchInstallerView {
        let view = AddTradeFormScrollTouchInstallerView()
        view.isUserInteractionEnabled = false
        view.backgroundColor = .clear
        return view
    }

    func updateUIView(_ view: AddTradeFormScrollTouchInstallerView, context: Context) {
        view.scheduleApply()
    }
}

private final class AddTradeFormScrollTouchInstallerView: UIView {
    private weak var observedList: UICollectionView?
    private var applyScheduled = false

    override func didMoveToWindow() {
        super.didMoveToWindow()
        if window == nil {
            observedList = nil
        } else {
            scheduleApply()
        }
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        scheduleApply()
    }

    func scheduleApply() {
        guard window != nil, !applyScheduled else { return }
        applyScheduled = true
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.applyScheduled = false
            self.apply()
        }
    }

    private func apply() {
        guard let list = nearestList() else { return }
        guard list !== observedList else { return }
        observedList = list
        list.delaysContentTouches = false
        list.canCancelContentTouches = true
        list.keyboardDismissMode = .onDrag
    }

    private func nearestList() -> UICollectionView? {
        var ancestor: UIView? = superview
        var depth = 0
        while let current = ancestor, depth < 10 {
            if let list = firstCollectionView(in: current, excluding: self) {
                return list
            }
            ancestor = current.superview
            depth += 1
        }
        return nil
    }

    private func firstCollectionView(in root: UIView, excluding: UIView) -> UICollectionView? {
        var queue: [UIView] = root.subviews.filter { $0 !== excluding && !$0.isDescendant(of: excluding) }
        var index = 0
        while index < queue.count, index < 64 {
            let view = queue[index]
            index += 1
            if let list = view as? UICollectionView {
                return list
            }
            queue.append(contentsOf: view.subviews)
        }
        return nil
    }
}