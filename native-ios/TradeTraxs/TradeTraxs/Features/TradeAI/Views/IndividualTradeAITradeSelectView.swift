import SwiftUI

/// Push destination: pick a trade to open (or resume) Individual Trade AI.
struct IndividualTradeAITradeSelectView: View {
    @Bindable var store: AICoachTradePickerStore
    let imagePipeline: any ImagePipeline
    let onSelect: (Trade) -> Void

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        TradePickerView(
            trades: [],
            imagePipeline: imagePipeline,
            isLoading: false,
            title: "Select Trade",
            emptyTitle: "No trades yet",
            emptyMessage: "Log a trade in your journal, then come back to analyze it with Trade AI.",
            allowsMultipleSelection: false,
            disabledTradeIDs: [],
            pickerStore: store,
            showsScopeBar: true,
            onSelect: onSelect,
            onSelectMultiple: nil,
            onClose: { dismiss() }
        )
        .task {
            await store.prepareForPresentation()
        }
        .accessibilityIdentifier("individualTradeAI.tradeSelect")
    }
}