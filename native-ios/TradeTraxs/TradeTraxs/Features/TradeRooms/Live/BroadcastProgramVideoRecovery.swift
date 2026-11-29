import Foundation
import LiveKit

// MARK: - Automatic program video discovery + renderer recovery (viewer / manage stream)

extension RoomBroadcastCoordinator {
    var videoTrackForProgramVideoRecoveryAttach: VideoTrack? {
        guard isProgramVideoRecoveryRendererActive else { return nil }
        return videoTrackForMiniPlayer ?? videoTrack
    }

    func cancelProgramVideoRecovery() {
        programVideoRecoveryTask?.cancel()
        programVideoRecoveryTask = nil
        setProgramVideoRecoveryRendererActive(false)
        setProgramVideoRecoveryCycleActive(false)
        programVideoRecoveryGeneration &+= 1
    }

    func scheduleProgramVideoRecoveryIfNeeded() {
        programVideoRecoveryTask?.cancel()
        programVideoRecoveryTask = nil

        guard shouldScheduleProgramVideoRecovery else { return }
        guard !hasDisplayableProgramVideo else {
            setProgramVideoRecoveryExhausted(false)
            return
        }

        let generation = programVideoRecoveryGeneration
        let roomID = watchSession?.roomID ?? obsHostBarSession?.roomID

        BroadcastProgramVideoDiagnostics.log(
            "recovery.scheduled",
            roomID: roomID,
            detail: recoverySnapshot(for: roomID)
        )

        programVideoRecoveryTask = Task { @MainActor [weak self] in
            await self?.runProgramVideoRecoveryLoop(generation: generation, roomID: roomID)
        }
    }

    /// User-facing retry — no LiveKit disconnect; rediscover track + renderer cycle.
    func retryProgramVideoDisplay() {
        let roomID = watchSession?.roomID
        setProgramVideoRecoveryExhausted(false)
        cancelProgramVideoRecovery()
        BroadcastProgramVideoDiagnostics.log(
            "recovery.manualRetry",
            roomID: roomID,
            detail: recoverySnapshot(for: roomID)
        )
        rediscoverProgramVideoTrackFromLiveKitRoom(reason: "manualRetry")
        scheduleProgramVideoRecoveryIfNeeded()
    }

    func attachExpandedProgramVideoAfterWatchIfNeeded(roomID: RoomID) {
        guard isWatching, watchSession?.roomID == roomID else { return }
        guard shouldAttachExpandedProgramVideoAfterConnection else { return }

        BroadcastProgramVideoDiagnostics.log(
            "presentation.attachAfterWatch",
            roomID: roomID,
            detail: "pres=\(viewerPresentation) manage=\(isObsManageStreamPresented) track=\(videoTrack != nil)"
        )

        if viewerPresentation == .mini {
            return
        }

        if viewerPresentation == .off {
            presentViewer()
            return
        }

        if viewerPresentation == .expanded {
            adoptProgramVideoSurface(.inlineExpanded)
            if videoTrack != nil, !hasDisplayableProgramVideo {
                bumpProgramVideoTrackRevision()
            }
        }
    }

    func noteProgramVideoForegroundRefresh() {
        guard isWatching, connectionState == .connected, let roomID = watchSession?.roomID else { return }
        BroadcastProgramVideoDiagnostics.log(
            "lifecycle.foreground",
            roomID: roomID,
            detail: recoverySnapshot(for: roomID)
        )
        rediscoverProgramVideoTrackFromLiveKitRoom(reason: "foreground")
        attachExpandedProgramVideoAfterWatchIfNeeded(roomID: roomID)
        scheduleProgramVideoRecoveryIfNeeded()
    }

    @MainActor
    private func runProgramVideoRecoveryLoop(generation: UInt, roomID: RoomID?) async {
        defer {
            if !Task.isCancelled {
                programVideoRecoveryTask = nil
            }
        }

        guard await sleepUnlessCancelled(seconds: 3, generation: generation, roomID: roomID, label: "sleep1") else { return }

        guard shouldContinueProgramVideoRecovery(generation: generation) else {
            logRecoveryCancelled(roomID: roomID, reason: "precheck1")
            return
        }

        if !programVideoNeedsRecoveryAttempt {
            BroadcastProgramVideoDiagnostics.log(
                "recovery.outcome",
                roomID: roomID,
                detail: "skipped alreadyDisplayable"
            )
            return
        }

        await performInternalProgramVideoRecovery(attempt: 1, roomID: roomID, generation: generation)

        if hasDisplayableProgramVideo {
            setProgramVideoRecoveryExhausted(false)
            BroadcastProgramVideoDiagnostics.log(
                "recovery.outcome",
                roomID: roomID,
                detail: "success afterAttempt=1"
            )
            cancelProgramVideoRecovery()
            return
        }

        guard shouldContinueProgramVideoRecovery(generation: generation) else {
            logRecoveryCancelled(roomID: roomID, reason: "betweenAttempts")
            return
        }

        guard await sleepUnlessCancelled(seconds: 3, generation: generation, roomID: roomID, label: "sleep2") else { return }

        guard shouldContinueProgramVideoRecovery(generation: generation) else {
            logRecoveryCancelled(roomID: roomID, reason: "precheck2")
            return
        }

        if !programVideoNeedsRecoveryAttempt {
            BroadcastProgramVideoDiagnostics.log(
                "recovery.outcome",
                roomID: roomID,
                detail: "skipped alreadyDisplayable beforeAttempt2"
            )
            return
        }

        await performInternalProgramVideoRecovery(attempt: 2, roomID: roomID, generation: generation)

        if hasDisplayableProgramVideo {
            setProgramVideoRecoveryExhausted(false)
            BroadcastProgramVideoDiagnostics.log(
                "recovery.outcome",
                roomID: roomID,
                detail: "success afterAttempt=2"
            )
        } else {
            setProgramVideoRecoveryExhausted(true)
            BroadcastProgramVideoDiagnostics.log(
                "recovery.outcome",
                roomID: roomID,
                detail: "exhausted attempts=2 \(recoverySnapshot(for: roomID))"
            )
        }
        programVideoRecoveryTask = nil
    }

    @MainActor
    private func performInternalProgramVideoRecovery(attempt: Int, roomID: RoomID?, generation: UInt) async {
        guard shouldContinueProgramVideoRecovery(generation: generation) else { return }
        guard programVideoNeedsRecoveryAttempt else { return }

        rediscoverProgramVideoTrackFromLiveKitRoom(reason: "attempt=\(attempt)")

        BroadcastProgramVideoDiagnostics.log(
            "recovery.attempt",
            roomID: roomID,
            detail: "n=\(attempt) obs=\(broadcastSourceIsObs) \(recoverySnapshot(for: roomID))"
        )
        BroadcastProgramVideoDiagnostics.logPresentationSnapshot("recovery.before", roomID: roomID)

        guard videoTrack != nil || attempt == 2 else {
            BroadcastProgramVideoDiagnostics.log(
                "recovery.deferRenderer",
                roomID: roomID,
                detail: "n=\(attempt) noTrackAfterRediscover"
            )
            return
        }

        guard videoTrack != nil else { return }

        let restoreExpanded = viewerPresentation == .expanded || isObsManageStreamPresented
        let priorPresentation = viewerPresentation

        setProgramVideoRecoveryCycleActive(true)
        setProgramVideoRecoveryRendererActive(true)
        resetProgramVideoRenderStateForRecovery()

        minimizeViewer()
        bumpProgramVideoTrackRevision()

        await Task.yield()
        try? await Task.sleep(for: .milliseconds(120))

        if restoreExpanded || priorPresentation == .expanded {
            presentViewer()
        } else if priorPresentation == .mini {
            adoptProgramVideoSurface(.floatingMini)
        }

        setProgramVideoRecoveryRendererActive(false)
        setProgramVideoRecoveryCycleActive(false)
        bumpProgramVideoTrackRevision()

        BroadcastProgramVideoDiagnostics.log(
            "recovery.applied",
            roomID: roomID,
            detail: "n=\(attempt) \(recoverySnapshot(for: roomID))"
        )
        BroadcastProgramVideoDiagnostics.logPresentationSnapshot("recovery.after", roomID: roomID)
    }

    private func sleepUnlessCancelled(
        seconds: TimeInterval,
        generation: UInt,
        roomID: RoomID?,
        label: String
    ) async -> Bool {
        do {
            try await Task.sleep(for: .seconds(seconds))
        } catch {
            logRecoveryCancelled(roomID: roomID, reason: label)
            return false
        }
        guard generation == programVideoRecoveryGeneration else {
            logRecoveryCancelled(roomID: roomID, reason: "generation-\(label)")
            return false
        }
        return true
    }

    private func logRecoveryCancelled(roomID: RoomID?, reason: String) {
        BroadcastProgramVideoDiagnostics.log(
            "recovery.cancelled",
            roomID: roomID,
            detail: "reason=\(reason)"
        )
    }

    private var shouldAttachExpandedProgramVideoAfterConnection: Bool {
        expandProgramVideoAfterWatchConnection
            || isObsManageStreamPresented
            || viewerPresentation == .expanded
    }

    private var shouldScheduleProgramVideoRecovery: Bool {
        guard isWatching, connectionState == .connected else { return false }
        guard showsProgramVideoSurface else { return false }
        guard streamEndedNotice == nil else { return false }
        guard polledStatus.isLive || isWatching else { return false }
        return true
    }

    private func shouldContinueProgramVideoRecovery(generation: UInt) -> Bool {
        guard generation == programVideoRecoveryGeneration else { return false }
        guard shouldScheduleProgramVideoRecovery else { return false }
        if !isObsManageStreamPresented, viewerPresentation == .off { return false }
        return true
    }

    private var programVideoNeedsRecoveryAttempt: Bool {
        !hasDisplayableProgramVideo
    }

    func recoverySnapshot(for roomID: RoomID?) -> String {
        let expandedTrack = videoTrackForExpandedViewer != nil
        return """
        pres=\(viewerPresentation) manage=\(isObsManageStreamPresented) \
        displayable=\(hasDisplayableProgramVideo) track=\(videoTrack != nil) expandedAttach=\(expandedTrack) \
        exhausted=\(programVideoRecoveryExhausted) rev=\(programVideoTrackRevision) \
        surface=\(programVideoSurface) surfEpoch=\(programVideoSurfaceEpoch) \
        renderedEpoch=\(debugProgramVideoRenderedSurfaceEpoch.map(String.init) ?? "nil")
        """
    }
}