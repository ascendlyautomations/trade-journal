import SwiftUI

struct CSVImportPreviewView: View {
    @Bindable var viewModel: CSVImportViewModel
    let data: DataEnvironment?
    @Environment(\.themeColors) private var colors

    init(viewModel: CSVImportViewModel, data: DataEnvironment) {
        self.viewModel = viewModel
        self.data = data
    }

#if DEBUG
    init(screenshotViewModel viewModel: CSVImportViewModel) {
        self.viewModel = viewModel
        self.data = nil
    }
#endif

    var body: some View {
        if let summary = viewModel.summary {
            TradeImportPreviewContent(
                config: TradeImportPreviewConfig(
                    sourceTitle: "\(summary.format.displayName) CSV detected",
                    sourceDetail: "\(summary.successCount) trades detected · \(summary.failedCount) rows skipped",
                    sourceSystemImage: "checkmark.circle.fill",
                    accessibilityPrefix: "csvImport"
                ),
                summary: summary,
                eligibleAccounts: viewModel.eligibleAccounts,
                selectedAccountID: Binding(
                    get: { viewModel.selectedAccountID },
                    set: { newValue in
                        if let id = newValue {
                            viewModel.selectAccount(id)
                        }
                    }
                ),
                ownerProfileID: viewModel.ownerProfileID,
                importableTrades: viewModel.importableTrades,
                canImport: viewModel.canImport,
                isImporting: viewModel.isImporting,
                reviewTradeID: viewModel.reviewTradeID,
                onManageAccounts: { viewModel.openManageAccounts() },
                onSelectAccount: { viewModel.selectAccount($0) },
                onBeginReview: { viewModel.beginReview($0) },
                onCancelReview: { viewModel.cancelReview() },
                onUpdateTrade: { viewModel.updateTrade($0) },
                onImport: { viewModel.importTrades() },
                csvImportEditData: data,
                csvImportEditDraft: { viewModel.importPreviewDraft(for: $0) },
                csvImportEditScreenshotData: { viewModel.importPreviewScreenshotData(for: $0) },
                onCSVImportEditCommit: { id, draft, screenshot in
                    viewModel.commitImportPreviewEdit(
                        tradeID: id,
                        draft: draft,
                        screenshotData: screenshot
                    )
                },
                csvImportWasManuallyEdited: { viewModel.wasManuallyEdited(tradeID: $0) }
            )
        }
    }
}
