import Foundation
import LiveKit

// MARK: - Automatic OBS program video renderer recovery

extension RoomBroadcastCoordinator {
    /// Track for the hidden recovery attachment (non-nil only during an active recovery beat).
    var videoTrackForObsProgramVideoRecovery: VideoTrack? {
        guard isObsProgramVideoRecoveryRendererActive else { return nil }
        return videoTrackForMiniPlayer ?? videoTrack
    }

    func cancelObsProgramVideoRecovery() {
        obsProgramVideoRecoveryTask?.cancel()
        obsProgramVideoRecoveryTask = nil
        setObsProgramVideoRecoveryRendererActive(false)
        setObsProgramVideoRecoveryCycleActive(false)
        obsProgramVideoRecoveryGeneration &+= 1
    }

    func scheduleObsProgramVideoRecoveryIfNeeded() {
        obsProgramVideoRecoveryTask?.cancel()
        obsProgramVideoRecoveryTask = nil

        guard shouldScheduleObsProgramVideoRecovery else {
            return
        }
        guard !hasDisplayableProgramVideo else {
            return
        }

        let generation = obsProgramVideoRecoveryGeneration
        let roomID = watchSession?.roomID ?? obsHostBarSession?.roomID

        TradeRoomObsPlayerDiagnostics.logRecovery(
            "recovery.scheduled",
            roomID: roomID,
            detail: "displayable=\(hasDisplayableProgramVideo) track=\(videoTrack != nil)"
        )

        obsProgramVideoRecoveryTask = Task { @MainActor [weak self] in
            await self?.runObsProgramVideoRecoveryLoop(generation: generation, roomID: roomID)
        }
    }

    @MainActor
    private func runObsProgramVideoRecoveryLoop(generation: UInt, roomID: RoomID?) async {
        defer {
            if !Task.isCancelled {
                obsProgramVideoRecoveryTask = nil
            }
        }

        do {
            try await Task.sleep(for: .seconds(3))
        } catch {
            TradeRoomObsPlayerDiagnostics.logRecovery(
                "recovery.cancelled",
                roomID: roomID,
                detail: "reason=sleep1"
            )
            return
        }

        guard shouldContinueObsProgramVideoRecovery(generation: generation) else {
            TradeRoomObsPlayerDiagnostics.logRecovery(
                "recovery.cancelled",
                roomID: roomID,
                detail: "reason=precheck1"
            )
            return
        }

        if !obsProgramVideoNeedsRecoveryAttempt {
            TradeRoomObsPlayerDiagnostics.logRecovery(
                "recovery.outcome",
                roomID: roomID,
                detail: "skipped alreadyDisplayable"
            )
            return
        }

        if obsProgramVideoNeedsRecoveryAttempt {
            await performInternalObsProgramVideoRendererRecovery(attempt: 1, roomID: roomID)
        }

        if hasDisplayableProgramVideo {
            TradeRoomObsPlayerDiagnostics.logRecovery(
                "recovery.outcome",
                roomID: roomID,
                detail: "success afterAttempt=1"
            )
            cancelObsProgramVideoRecovery()
            return
        }

        guard shouldContinueObsProgramVideoRecovery(generation: generation) else {
            TradeRoomObsPlayerDiagnostics.logRecovery(
                "recovery.cancelled",
                roomID: roomID,
                detail: "reason=betweenAttempts"
            )
            return
        }

        do {
            try await Task.sleep(for: .seconds(3))
        } catch {
            TradeRoomObsPlayerDiagnostics.logRecovery(
                "recovery.cancelled",
                roomID: roomID,
                detail: "reason=sleep2"
            )
            return
        }

        guard shouldContinueObsProgramVideoRecovery(generation: generation) else {
            TradeRoomObsPlayerDiagnostics.logRecovery(
                "recovery.cancelled",
                roomID: roomID,
                detail: "reason=precheck2"
            )
            return
        }

        if !obsProgramVideoNeedsRecoveryAttempt {
            TradeRoomObsPlayerDiagnostics.logRecovery(
                "recovery.outcome",
                roomID: roomID,
                detail: "skipped alreadyDisplayable beforeAttempt2"
            )
            return
        }

        if obsProgramVideoNeedsRecoveryAttempt {
            await performInternalObsProgramVideoRendererRecovery(attempt: 2, roomID: roomID)
        }

        let outcome = hasDisplayableProgramVideo ? "success afterAttempt=2" : "exhausted attempts=2"
        TradeRoomObsPlayerDiagnostics.logRecovery(
            "recovery.outcome",
            roomID: roomID,
            detail: outcome
        )
        obsProgramVideoRecoveryTask = nil
    }

    @MainActor
    private func performInternalObsProgramVideoRendererRecovery(attempt: Int, roomID: RoomID?) async {
        guard broadcastSourceIsObs else { return }
        guard videoTrack != nil else { return }
        guard obsProgramVideoNeedsRecoveryAttempt else { return }

        TradeRoomObsPlayerDiagnostics.logRecovery(
            "recovery.attempt",
            roomID: roomID,
            detail: "n=\(attempt) pres=\(viewerPresentation) rev=\(programVideoTrackRevision)"
        )
        TradeRoomObsPlayerDiagnostics.logRecoveryPresentationSnapshot("recovery.before", roomID: roomID)

        let restoreExpanded = viewerPresentation == .expanded || isObsManageStreamPresented
        let priorPresentation = viewerPresentation

        setObsProgramVideoRecoveryCycleActive(true)
        setObsProgramVideoRecoveryRendererActive(true)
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

        setObsProgramVideoRecoveryRendererActive(false)
        setObsProgramVideoRecoveryCycleActive(false)
        bumpProgramVideoTrackRevision()

        TradeRoomObsPlayerDiagnostics.logRecovery(
            "recovery.applied",
            roomID: roomID,
            detail: "n=\(attempt) rev=\(programVideoTrackRevision) surface=\(programVideoSurface)"
        )
        TradeRoomObsPlayerDiagnostics.logRecoveryPresentationSnapshot("recovery.after", roomID: roomID)
    }

    private var shouldScheduleObsProgramVideoRecovery: Bool {
        guard broadcastSourceIsObs else { return false }
        guard isWatching, connectionState == .connected else { return false }
        guard showsProgramVideoSurface else { return false }
        guard streamEndedNotice == nil else { return false }
        guard obsLiveForRecovery else { return false }
        return true
    }

    private func shouldContinueObsProgramVideoRecovery(generation: UInt) -> Bool {
        guard generation == obsProgramVideoRecoveryGeneration else { return false }
        guard shouldScheduleObsProgramVideoRecovery else { return false }
        if !isObsManageStreamPresented, viewerPresentation == .off { return false }
        return true
    }

    private var obsProgramVideoNeedsRecoveryAttempt: Bool {
        !hasDisplayableProgramVideo
    }

    private var obsLiveForRecovery: Bool {
        if TradeRoomObsBroadcastController.shared.phase == .livePublic { return true }
        return polledStatus.isLive
    }
}