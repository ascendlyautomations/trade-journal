import Foundation

/// Cross-platform parity fixture decoder (PARITY_FIXTURE_V1).
/// Bundle JSON lives in the web repo at `fixtures/parity/v1/parity-fixture-v1.bundle.json`.
enum ParityFixtureV1 {
    static let formatId = "PARITY_FIXTURE_V1"

    struct Bundle: Decodable {
        let format: String
        let version: Int
        let cases: [Case]

        struct Case: Decodable {
            let id: String
            let title: String
            let tags: [String]
            let trades: [Trade]
        }

        struct Trade: Decodable {
            let id: String
            let accountId: String?
            let direction: String?
            let pnl: Double?
            let entryTime: String?
            let exitTime: String?
            let createdAt: String?

            enum CodingKeys: String, CodingKey {
                case id
                case accountId = "account_id"
                case direction
                case pnl
                case entryTime = "entry_time"
                case exitTime = "exit_time"
                case createdAt = "created_at"
            }
        }
    }

    /// Loads a bundle from a copied JSON resource (unit tests / staging harness).
    static func decodeBundle(data: Data) throws -> Bundle {
        let bundle = try JSONDecoder().decode(Bundle.self, from: data)
        guard bundle.format == formatId, bundle.version == 1 else {
            throw NSError(domain: "ParityFixtureV1", code: 1)
        }
        return bundle
    }
}