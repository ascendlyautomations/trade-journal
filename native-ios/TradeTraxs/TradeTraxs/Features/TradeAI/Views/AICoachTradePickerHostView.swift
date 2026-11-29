import SwiftUI

/// Binds ``AICoachTradePickerStore`` so trade list / loading state updates reach SwiftUI.
struct AICoachTradePickerHostView: View {
    @Bindable var store: AICoachTradePickerStore
    let imagePipeline: any ImagePipeline
    var title: String = "Attach Trade"
    var allowsMultipleSelection: Bool = true
    var disabledTradeIDs: Set<TradeID> = []
    var maximumNewSelections: Int?
    var onSelect: (Trade) -> Void
    var onSelectMultiple: (([Trade]) -> Void)?
    var onClose: () -> Void

    var body: some View {
        TradePickerView(
            trades: [],
            imagePipeline: imagePipeline,
            isLoading: false,
            title: title,
            emptyTitle: "No matching trades",
            emptyMessage: store.emptyStateMessage,
            allowsMultipleSelection: allowsMultipleSelection,
            disabledTradeIDs: disabledTradeIDs,
            maximumNewSelections: maximumNewSelections,
            pickerStore: store,
            onSelect: onSelect,
            onSelectMultiple: onSelectMultiple,
            onClose: onClose
        )
        .task {
            await store.prepareForPresentation()
        }
    }
}

/// AI coach trade attachment sheet (observable store wrapper).
struct AICoachTradeAttachSheet: View {
    @Bindable var store: AICoachTradePickerStore
    let imagePipeline: any ImagePipeline
    var disabledTradeIDs: Set<TradeID> = []
    let onAttach: ([Trade]) -> Void
    let onClose: () -> Void

    var body: some View {
        NavigationStack {
            AICoachTradePickerHostView(
                store: store,
                imagePipeline: imagePipeline,
                disabledTradeIDs: disabledTradeIDs,
                maximumNewSelections: AICoachTradeAttachmentLimits.remainingSelectableSlots(
                    alreadyStaged: disabledTradeIDs.count
                ),
                onSelect: { _ in },
                onSelectMultiple: onAttach,
                onClose: onClose
            )
        }
        .experienceSheetChrome()
    }
}

/// Single-select trade picker when switching to Individual Trade AI.
struct AICoachPrimaryTradeSelectSheet: View {
    @Bindable var store: AICoachTradePickerStore
    let imagePipeline: any ImagePipeline
    var disabledTradeIDs: Set<TradeID> = []
    let onSelect: (Trade) -> Void
    let onClose: () -> Void

    var body: some View {
        NavigationStack {
            AICoachTradePickerHostView(
                store: store,
                imagePipeline: imagePipeline,
                title: "Select Trade",
                allowsMultipleSelection: false,
                disabledTradeIDs: disabledTradeIDs,
                onSelect: { trade in
                    onSelect(trade)
                    onClose()
                },
                onSelectMultiple: nil,
                onClose: onClose
            )
        }
        .experienceSheetChrome()
    }
}