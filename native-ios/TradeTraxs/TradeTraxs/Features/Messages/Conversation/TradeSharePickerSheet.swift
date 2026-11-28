import SwiftUI

/// Presents the viewer's trades for sharing into a DM or Trade Room (web trade picker).
struct TradeSharePickerSheet: View {
    let trades: [Trade]
    let imagePipeline: any ImagePipeline
    var isLoading: Bool
    var pickerStore: AICoachTradePickerStore?
    var title: String = "Send Trade"
    var allowsMultipleSelection: Bool = false
    var disabledTradeIDs: Set<TradeID> = []
    var maximumNewSelections: Int? = nil
    var onSelect: (Trade) -> Void
    var onSelectMultiple: (([Trade]) -> Void)? = nil
    var onClose: () -> Void

    var body: some View {
        NavigationStack {
            TradePickerView(
                trades: trades,
                imagePipeline: imagePipeline,
                isLoading: isLoading,
                title: title,
                emptyTitle: "No trades to share",
                emptyMessage: "Log a trade first, then share it here.",
                allowsMultipleSelection: allowsMultipleSelection,
                disabledTradeIDs: disabledTradeIDs,
                maximumNewSelections: maximumNewSelections,
                pickerStore: pickerStore,
                onSelect: onSelect,
                onSelectMultiple: onSelectMultiple,
                onClose: onClose
            )
        }
        .experienceSheetChrome()
    }
}

extension TradeSharePickerSheet {
    /// Multi-select picker for AI coach composers (Individual, General, Psychology).
    static func aiCoachMultiAttach(
        store: AICoachTradePickerStore,
        imagePipeline: any ImagePipeline,
        alreadyStagedIDs: Set<TradeID>,
        onAttach: @escaping ([Trade]) -> Void,
        onClose: @escaping () -> Void
    ) -> TradeSharePickerSheet {
        TradeSharePickerSheet(
            trades: [],
            imagePipeline: imagePipeline,
            isLoading: false,
            pickerStore: store,
            title: "Attach Trade",
            allowsMultipleSelection: true,
            disabledTradeIDs: alreadyStagedIDs,
            maximumNewSelections: AICoachTradeAttachmentLimits.remainingSelectableSlots(
                alreadyStaged: alreadyStagedIDs.count
            ),
            onSelect: { _ in },
            onSelectMultiple: onAttach,
            onClose: onClose
        )
    }
}