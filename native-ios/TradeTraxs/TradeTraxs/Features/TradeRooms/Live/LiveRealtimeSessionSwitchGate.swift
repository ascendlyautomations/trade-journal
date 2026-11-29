import Foundation
import Observation

@Observable
@MainActor
final class LiveRealtimeSessionSwitchGate {
    static let shared = LiveRealtimeSessionSwitchGate()

    private(set) var prompt: LiveRealtimeSessionSwitchPrompt?
    private(set) var isSwitching = false
    private(set) var pendingIntent: LiveRealtimeSessionIntent?

    var showsPrompt: Bool { prompt != nil }

    private var pendingContinuation: CheckedContinuation<Bool, Never>?

    private init() {}

    /// Returns whether the requested connection may proceed (`true`) or was cancelled (`false`).
    func awaitProceed(for intent: LiveRealtimeSessionIntent) async -> Bool {
        guard LiveRealtimeSessionGuard.requiresLeaveConfirmation(for: intent) else {
            return true
        }
        if showsPrompt || isSwitching {
            return false
        }
        pendingIntent = intent
        #if DEBUG
        LiveRealtimeSessionGuard.logPendingSwitchConfirmation(requested: intent)
        #endif
        prompt = LiveRealtimeSessionGuard.promptModel(for: intent)
        return await withCheckedContinuation { continuation in
            pendingContinuation = continuation
        }
    }

    func confirmLeaveAndJoin() {
        let continuation = pendingContinuation
        let intent = pendingIntent
        pendingContinuation = nil
        pendingIntent = nil
        prompt = nil
        #if DEBUG
        print("[LiveRealtimeSession] gate confirmLeaveAndJoin intent=\(intent?.debugLabel ?? "nil")")
        #endif
        Task { @MainActor in
            isSwitching = true
            await LiveRealtimeSessionGuard.disconnectActiveSessions(resuming: intent)
            isSwitching = false
            continuation?.resume(returning: true)
        }
    }

    func cancelPendingSwitch() {
        let continuation = pendingContinuation
        pendingContinuation = nil
        pendingIntent = nil
        prompt = nil
        #if DEBUG
        print("[LiveRealtimeSession] gate cancelPendingSwitch")
        #endif
        continuation?.resume(returning: false)
    }
}

#if DEBUG
extension LiveRealtimeSessionIntent {
    fileprivate var debugLabel: String {
        switch self {
        case .voice(let id): return "voice:\(id.rawValue)"
        case .streamViewer(let id): return "viewer:\(id.rawValue)"
        case .streamHost(let id): return "host:\(id.rawValue)"
        }
    }
}
#endif