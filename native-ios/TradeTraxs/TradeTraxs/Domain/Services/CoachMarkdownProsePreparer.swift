import Foundation

/// Mirrors `lib/normalizeCoachMarkdownProse.ts` for coach assistant replies at display time
/// (idempotent; safe for stored history and live turns).
nonisolated enum CoachMarkdownProsePreparer {
    static func prepare(_ text: String) -> String {
        guard !text.isEmpty else { return text }

        var s = text.replacingOccurrences(of: "\r\n", with: "\n")

        if let regex = try? NSRegularExpression(pattern: "(^|\\n)(#{1,6})([^\\s#\\n])") {
            let range = NSRange(s.startIndex..<s.endIndex, in: s)
            s = regex.stringByReplacingMatches(in: s, range: range, withTemplate: "$1$2 $3")
        }

        if let regex = try? NSRegularExpression(
            pattern: "(#{1,6}\\s+)(\\S+?)(For|One|The|When|If|In|On|At|Your|This|That)(?=\\s)"
        ) {
            let range = NSRange(s.startIndex..<s.endIndex, in: s)
            s = regex.stringByReplacingMatches(in: s, range: range, withTemplate: "$1$2\n\n$3")
        }

        if let regex = try? NSRegularExpression(pattern: "\\n{3,}") {
            let range = NSRange(s.startIndex..<s.endIndex, in: s)
            s = regex.stringByReplacingMatches(in: s, range: range, withTemplate: "\n\n")
        }

        if let regex = try? NSRegularExpression(pattern: "([^\\n])\\n(#{1,6} )") {
            let range = NSRange(s.startIndex..<s.endIndex, in: s)
            s = regex.stringByReplacingMatches(in: s, range: range, withTemplate: "$1\n\n$2")
        }

        if let regex = try? NSRegularExpression(pattern: "([.!?])\\n(\\s*[-*] )") {
            let range = NSRange(s.startIndex..<s.endIndex, in: s)
            s = regex.stringByReplacingMatches(in: s, range: range, withTemplate: "$1\n\n$2")
        }

        if let regex = try? NSRegularExpression(pattern: "([.!?])\\n(\\s*\\d+\\. )") {
            let range = NSRange(s.startIndex..<s.endIndex, in: s)
            s = regex.stringByReplacingMatches(in: s, range: range, withTemplate: "$1\n\n$2")
        }

        if let regex = try? NSRegularExpression(pattern: "(?<![\\d$])\\.([A-Z])") {
            let range = NSRange(s.startIndex..<s.endIndex, in: s)
            s = regex.stringByReplacingMatches(in: s, range: range, withTemplate: ". $1")
        }

        if let regex = try? NSRegularExpression(pattern: "([a-z]),([A-Za-z])") {
            let range = NSRange(s.startIndex..<s.endIndex, in: s)
            s = regex.stringByReplacingMatches(in: s, range: range, withTemplate: "$1, $2")
        }

        if let regex = try? NSRegularExpression(pattern: "([!?])([A-Za-z])") {
            let range = NSRange(s.startIndex..<s.endIndex, in: s)
            s = regex.stringByReplacingMatches(in: s, range: range, withTemplate: "$1 $2")
        }

        s = Self.splitDenseParagraphsIfNeeded(s)
        s = Self.tidyCoachDisplayNumbers(s)

        return s.replacingOccurrences(of: #"\n+$"#, with: "", options: .regularExpression)
    }

    private static func tidyCoachDisplayNumbers(_ text: String) -> String {
        var s = text
        if let regex = try? NSRegularExpression(pattern: #"(?<![\d$])(\d+\.\d{4,})(?=%)"#) {
            s = Self.replaceFirstCapture(in: s, regex: regex, transform: Self.formatDisplayNumber)
        }
        if let regex = try? NSRegularExpression(pattern: #"(?<!\$)\$(\d+\.\d{3,})\b"#) {
            s = Self.replaceFirstCapture(in: s, regex: regex, transform: Self.formatDisplayNumber)
        }
        return Self.replaceColonPairs(in: s)
    }

    private static func replaceColonPairs(in text: String) -> String {
        guard let regex = try? NSRegularExpression(pattern: #"(\d+\.\d{4,}):(\d+)"#) else { return text }
        var output = text
        let ns = output as NSString
        let matches = regex.matches(in: output, range: NSRange(location: 0, length: ns.length))
        for match in matches.reversed() {
            guard match.numberOfRanges >= 3,
                  let leftRange = Range(match.range(at: 1), in: output),
                  let rightRange = Range(match.range(at: 2), in: output),
                  let full = Range(match.range, in: output)
            else { continue }
            let left = Self.formatDisplayNumber(String(output[leftRange]))
            let right = String(output[rightRange])
            output.replaceSubrange(full, with: "\(left):\(right)")
        }
        return output
    }

    private static func replaceFirstCapture(
        in text: String,
        regex: NSRegularExpression,
        transform: (String) -> String
    ) -> String {
        var output = text
        let ns = output as NSString
        let matches = regex.matches(in: output, range: NSRange(location: 0, length: ns.length))
        for match in matches.reversed() {
            guard match.numberOfRanges >= 2,
                  let capture = Range(match.range(at: 1), in: output)
            else { continue }
            let raw = String(output[capture])
            output.replaceSubrange(capture, with: transform(raw))
        }
        return output
    }

    private static func formatDisplayNumber(_ raw: String) -> String {
        guard let value = Double(raw), value.isFinite else { return raw }
        let rounded = (value * 100).rounded() / 100
        if rounded.truncatingRemainder(dividingBy: 1) == 0 {
            return String(Int(rounded))
        }
        var text = String(format: "%.2f", rounded)
        while text.last == "0" { text.removeLast() }
        if text.last == "." { text.removeLast() }
        return text
    }

    private static func splitDenseParagraphsIfNeeded(_ text: String) -> String {
        guard !text.contains("\n\n") else { return text }
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard trimmed.count >= 320 else { return text }

        let pattern = #"(?<=[.!?])\s+(?=[A-Z0-9*#])"#
        guard let regex = try? NSRegularExpression(pattern: pattern) else { return text }
        let ns = trimmed as NSString
        let full = NSRange(location: 0, length: ns.length)
        var parts: [String] = []
        var last = 0
        regex.enumerateMatches(in: trimmed, options: [], range: full) { match, _, _ in
            guard let match else { return }
            let splitAt = match.range.location
            if splitAt > last {
                parts.append(ns.substring(with: NSRange(location: last, length: splitAt - last)))
            }
            last = splitAt + match.range.length
        }
        if last < ns.length {
            parts.append(ns.substring(from: last))
        }
        parts = parts.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }
        guard parts.count >= 4 else { return text }

        var chunks: [String] = []
        var index = 0
        while index < parts.count {
            let end = min(index + 2, parts.count)
            chunks.append(parts[index..<end].joined(separator: " "))
            index += 2
        }
        return chunks.joined(separator: "\n\n")
    }
}