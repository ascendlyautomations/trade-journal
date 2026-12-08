import Foundation

/// Fail-closed pairing of Supabase project and BFF origin per build lane.
nonisolated enum ClientEnvironmentPolicy {
    static let productionSupabaseProjectRef = "fobudrkniacatvilbofw"
    static let stagingSupabaseProjectRef = "vasclfbyzwlhngbiwiaq"

    enum Violation: Error, CustomStringConvertible {
        case supabaseNotConfigured
        case apiBaseNotConfigured
        case debugUsesProductionSupabase
        case debugUsesProductionBFF
        case releaseUsesStagingSupabase
        case releaseUsesNonProductionBFF

        var description: String {
            switch self {
            case .supabaseNotConfigured:
                return "Supabase URL and anon key are required."
            case .apiBaseNotConfigured:
                return "API_BASE_URL is required for Debug development (staging BFF on your Mac LAN)."
            case .debugUsesProductionSupabase:
                return "Debug builds must use staging Supabase (\(stagingSupabaseProjectRef)), not production."
            case .debugUsesProductionBFF:
                return "Debug builds must use a local/LAN staging BFF, not www.tradetraxs.com."
            case .releaseUsesStagingSupabase:
                return "Release builds must not use staging Supabase (\(stagingSupabaseProjectRef))."
            case .releaseUsesNonProductionBFF:
                return "Release builds must use the production BFF (https://www.tradetraxs.com)."
            }
        }
    }

    static func projectRef(from supabaseURL: URL?) -> String? {
        guard let host = supabaseURL?.host?.lowercased() else { return nil }
        let prefix = host.split(separator: ".").first.map(String.init)
        return prefix?.count ?? 0 >= 10 ? prefix : nil
    }

    static func validate(_ configuration: AppConfiguration) throws {
        guard configuration.isSupabaseConfigured else {
            throw Violation.supabaseNotConfigured
        }
        let ref = projectRef(from: configuration.supabaseURL)

        switch configuration.buildConfiguration {
        case .debug, .staging:
            guard ref == stagingSupabaseProjectRef else {
                throw Violation.debugUsesProductionSupabase
            }
            guard let apiBase = configuration.apiBaseURL else {
                throw Violation.apiBaseNotConfigured
            }
            guard !isProductionBFF(apiBase) else {
                throw Violation.debugUsesProductionBFF
            }
            guard isLocalOrLanBFF(apiBase) else {
                throw Violation.debugUsesProductionBFF
            }
        case .production:
            guard ref == productionSupabaseProjectRef else {
                throw Violation.releaseUsesStagingSupabase
            }
            guard let apiBase = configuration.apiBaseURL, isProductionBFF(apiBase) else {
                throw Violation.releaseUsesNonProductionBFF
            }
        }
    }

    private static func isProductionBFF(_ url: URL) -> Bool {
        normalizedOrigin(url) == normalizedOrigin(AppConfiguration.productionBFFBaseURL)
    }

    static func isLocalOrLanBFF(_ url: URL) -> Bool {
        guard let host = url.host?.lowercased() else { return false }
        if host == "localhost" || host == "127.0.0.1" { return true }
        if host.hasSuffix(".local") { return true }
        if host.hasPrefix("192.168.") || host.hasPrefix("10.") { return true }
        if host.hasPrefix("172.") {
            let parts = host.split(separator: ".")
            if parts.count >= 2, let second = Int(parts[1]), second >= 16, second <= 31 { return true }
        }
        return false
    }

    private static func normalizedOrigin(_ url: URL) -> String {
        var components = URLComponents(url: url, resolvingAgainstBaseURL: false)
        components?.path = ""
        components?.query = nil
        components?.fragment = nil
        return (components?.string ?? url.absoluteString)
            .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
    }
}