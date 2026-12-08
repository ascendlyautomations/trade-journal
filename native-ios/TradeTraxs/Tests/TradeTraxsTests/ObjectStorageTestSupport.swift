import Foundation
@testable import TradeTraxs

enum ObjectStorageTestSupport {
    static func signedURL(
        bucket: String,
        path: String,
        publicURL: URL?
    ) async throws -> URL {
        guard let publicURL else {
            throw AppError.network(.connectivity)
        }
        return publicURL
    }
}