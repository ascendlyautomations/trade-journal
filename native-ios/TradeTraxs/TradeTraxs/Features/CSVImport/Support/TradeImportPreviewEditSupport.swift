import Foundation

struct TradeImportPreviewCommit: Sendable {
    var draft: TradeDraft
    var screenshotData: Data?
}

struct ImportPreviewEditCallbacks {
    var onCommit: (TradeImportPreviewCommit) -> Void
}