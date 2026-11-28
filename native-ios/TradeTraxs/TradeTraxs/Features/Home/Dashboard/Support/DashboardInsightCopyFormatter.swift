import Foundation

/// Normalizes dashboard insight prose (client + server) for display without changing analytics.
nonisolated enum DashboardInsightCopyFormatter {
    /// Ensures numeric win-rate values include a `%` before the words "win rate" or after "was"/"drops to".
    static func fixWinRatePercentSymbols(_ text: String) -> String {
        var result = text

        result = result.replacingOccurrences(
            of: #"(?<![%])(\d{1,3})\s+win rate"#,
            with: "$1% win rate",
            options: .regularExpression
        )

        result = result.replacingOccurrences(
            of: #"\bwas (\d{1,3})(?![%])([\s,\.]|$)"#,
            with: "was $1%$2",
            options: .regularExpression
        )

        result = result.replacingOccurrences(
            of: #"\bdrops to (\d{1,3})(?![%])(\s|\.|,|$)"#,
            with: "drops to $1%$2",
            options: .regularExpression
        )

        result = result.replacingOccurrences(
            of: #"\babout (\d{1,3})(?![%])\s+in the next"#,
            with: "about $1% in the next",
            options: .regularExpression
        )

        return result
    }
}