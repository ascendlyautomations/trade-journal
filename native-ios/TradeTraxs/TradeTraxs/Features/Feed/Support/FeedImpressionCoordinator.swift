import Foundation

/// Batched feed impression recording (`rpc_v1_feed_record_impressions`).
@MainActor
final class FeedImpressionCoordinator {
    static let shared = FeedImpressionCoordinator()

    private struct Item: Hashable {
        let contentKind: String
        let contentID: String
        let surface: String
    }

    private var rpc: (any RPCClient)?
    private var boundViewerID: String?
    private var pendingByViewer: [String: Set<Item>] = [:]
    private var debounceFlushTask: Task<Void, Never>?
    private var inFlightFlushByViewer: [String: Task<Bool, Never>] = [:]
    private let maxBatch = 50
    private let debounceNanoseconds: UInt64 = 4_000_000_000

    private struct RecordImpressionsResponse: Decodable {
        var recorded: Int?
        var accepted: Int?
    }

    private init() {}

    /// DEBUG: pending impressions not yet uploaded for this viewer.
    func debugPendingImpressionCount(viewerID: String) -> Int {
        pendingByViewer[viewerID]?.count ?? 0
    }

    func configure(rpc: (any RPCClient)?, viewerID: ProfileID?) {
        self.rpc = rpc
        if let viewerID {
            let raw = viewerID.rawValue
            if boundViewerID != raw {
                boundViewerID = raw
            }
        }
    }

    func clearViewer(_ viewerID: ProfileID) {
        let raw = viewerID.rawValue
        pendingByViewer.removeValue(forKey: raw)
        if boundViewerID == raw {
            boundViewerID = nil
        }
    }

    func resetForSessionBoundary() {
        debounceFlushTask?.cancel()
        debounceFlushTask = nil
        inFlightFlushByViewer.removeAll()
        pendingByViewer.removeAll(keepingCapacity: false)
        boundViewerID = nil
    }

    func trackVisibleContent(kind: String, contentID: String, surface: String = "feed") {
        guard BackendV2FeatureFlags.recordsCreatorContentViews else { return }
        guard let viewerID = boundViewerID else { return }
        let trimmedID = contentID.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedID.isEmpty else { return }
        let item = Item(contentKind: kind, contentID: trimmedID, surface: surface)
        var bucket = pendingByViewer[viewerID, default: []]
        bucket.insert(item)
        pendingByViewer[viewerID] = bucket
        FeedRotatingRankProbe.impressionQualified(kind: kind, contentID: trimmedID)
        scheduleDebouncedFlush(for: viewerID)
    }

    func flushIfNeeded(rpc: (any RPCClient)?, viewerID: ProfileID?) async {
        let client = rpc ?? self.rpc
        guard let viewerID, let client else { return }
        await flushAllPending(rpc: client, viewerID: viewerID)
    }

    /// Awaits in-flight uploads, cancels debounce, and drains qualified pending impressions.
    func flushAllPending(rpc: (any RPCClient)?, viewerID: ProfileID?) async {
        let client = rpc ?? self.rpc
        guard let viewerID, let client else { return }
        debounceFlushTask?.cancel()
        debounceFlushTask = nil
        let raw = viewerID.rawValue
        await awaitInFlightFlush(viewerID: raw)
        await drainPending(viewerID: raw, rpc: client)
        let remaining = pendingByViewer[raw]?.count ?? 0
        FeedRotatingRankProbe.impressionFlushDrained(viewerID: raw, remaining: remaining)
    }

    private func scheduleDebouncedFlush(for viewerID: String) {
        guard debounceFlushTask == nil else { return }
        debounceFlushTask = Task { @MainActor in
            try? await Task.sleep(nanoseconds: debounceNanoseconds)
            guard !Task.isCancelled else {
                self.debounceFlushTask = nil
                return
            }
            let client = self.rpc
            if let client {
                await self.flushAllPending(rpc: client, viewerID: ProfileID(viewerID))
            }
            self.debounceFlushTask = nil
        }
    }

    private func awaitInFlightFlush(viewerID: String) async {
        if let inFlight = inFlightFlushByViewer[viewerID] {
            _ = await inFlight.value
        }
    }

    private func drainPending(viewerID: String, rpc: any RPCClient) async {
        while pendingByViewer[viewerID]?.isEmpty == false {
            if let inFlight = inFlightFlushByViewer[viewerID] {
                _ = await inFlight.value
                continue
            }
            let task = Task { @MainActor () -> Bool in
                await self.uploadPendingBatches(viewerID: viewerID, rpc: rpc)
            }
            inFlightFlushByViewer[viewerID] = task
            let succeeded = await task.value
            inFlightFlushByViewer.removeValue(forKey: viewerID)
            if !succeeded {
                break
            }
        }
    }

  @discardableResult
    private func uploadPendingBatches(viewerID: String, rpc: any RPCClient) async -> Bool {
        guard var pending = pendingByViewer[viewerID], !pending.isEmpty else { return true }

        while !pending.isEmpty {
            let batch = Array(pending.prefix(maxBatch))
            let batchSet = Set(batch)
            pending.subtract(batchSet)

            struct Payload: Encodable {
                var content_kind: String
                var content_id: String
                var surface: String
            }

            let items = batch.map {
                Payload(
                    content_kind: $0.contentKind,
                    content_id: $0.contentID,
                    surface: $0.surface
                )
            }
            struct Args: Encodable { var p_items: [Payload] }
            guard let body = try? JSONEncoder().encode(Args(p_items: items)) else {
                pending.formUnion(batchSet)
                pendingByViewer[viewerID] = pending
                return false
            }

            do {
                let responseData = try await rpc.call(
                    functionName: BackendV2Versioning.RPCName.feedRecordImpressions.rawValue,
                    jsonBody: body
                )
                pendingByViewer[viewerID] = pending
                if let ack = try? JSONDecoder().decode(RecordImpressionsResponse.self, from: responseData) {
                    FeedRotatingRankProbe.impressionRpcAck(
                        viewerID: viewerID,
                        recorded: ack.recorded ?? 0,
                        accepted: ack.accepted ?? batch.count,
                        batchSize: batch.count
                    )
                }
                FeedRotatingRankProbe.impressionUploaded(count: batch.count, viewerID: viewerID)
            } catch {
                pending.formUnion(batchSet)
                pendingByViewer[viewerID] = pending
                FeedRotatingRankProbe.impressionUploadFailed(count: batch.count, error: error)
                return false
            }
        }
        if pending.isEmpty {
            pendingByViewer.removeValue(forKey: viewerID)
        } else {
            pendingByViewer[viewerID] = pending
        }
        return true
    }
}