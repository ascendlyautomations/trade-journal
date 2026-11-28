import Foundation

/// Shared limits for AI coach composer trade attachments (all three coaches).
nonisolated enum AICoachTradeAttachmentLimits {
    static let maxTradesPerMessage = 10

    static func remainingSelectableSlots(alreadyStaged: Int) -> Int {
        max(0, maxTradesPerMessage - max(0, alreadyStaged))
    }
}