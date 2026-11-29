import AVFoundation
import Foundation

/// Single authority for Story auto-advance, image timers, video completion, pause/resume.
@MainActor
final class StoryPlaybackController {
    enum PauseReason: Hashable {
        case hold
        case composer
        case background
        case overlay
    }

    /// Non-owner photo stories auto-advance after this interval.
    static let imageDuration: TimeInterval = 15
    static let videoFallbackDuration: TimeInterval = 45

    private(set) var player: AVPlayer?

    var onAdvance: (() -> Void)?
    var onVideoPixelSize: ((CGSize) -> Void)?
    var onMediaUnavailable: (() -> Void)?
    /// Normalized playback progress for the active slide (0...1).
    var onPlaybackProgress: ((Double) -> Void)?

    /// When false (owner viewing own stories), timers and end-of-media do not auto-advance.
    var autoAdvanceEnabled = true

    private let storage: any ObjectStorageProviding

    private var generation: UInt64 = 0
    private var activeStoryID: StoryID?
    private var isVideo = false

    private var imageElapsed: TimeInterval = 0
    private var imageTimerStartedAt: Date?
    private var imageTimerTask: Task<Void, Never>?
    private var imageProgressTask: Task<Void, Never>?

    private var videoFallbackTask: Task<Void, Never>?
    private var videoProgressObservation: NSKeyValueObservation?
    private var timeObserver: Any?
    private var observedVideoDuration: TimeInterval = 0

    private var endObserver: NSObjectProtocol?

    private var pauseReasons = Set<PauseReason>()

    init(storage: any ObjectStorageProviding) {
        self.storage = storage
    }

    var isPaused: Bool { !pauseReasons.isEmpty }

    func bind(story: Story) {
        stopPlayback()
        generation &+= 1
        let token = generation
        activeStoryID = story.id
        imageElapsed = 0
        imageTimerStartedAt = nil
        isVideo = Self.isVideoStory(story)
        reportProgress(0)

        if isVideo {
            guard let url = MediaURLResolver.url(for: story.media, bucket: .stories, storage: storage) else {
                StoryDebug.log(
                    "playback.video.noURL",
                    "story=\(story.id.rawValue) media=\(String(story.media.id.prefix(80)))"
                )
                onMediaUnavailable?()
                return
            }
            StoryDebug.log("playback.video.bind", "story=\(story.id.rawValue) urlHost=\(url.host ?? "?")")
            startVideo(url: url, storyID: story.id, generation: token)
        } else {
            player = nil
            StoryDebug.log("playback.image.timer", "story=\(story.id.rawValue) auto=\(autoAdvanceEnabled)")
            if autoAdvanceEnabled {
                startImageTimer(generation: token)
                startImageProgressLoop(generation: token)
            }
        }
    }

    func pause(_ reason: PauseReason) {
        let inserted = pauseReasons.insert(reason).inserted
        guard inserted else { return }
        snapshotImageElapsed()
        cancelImageTimer()
        cancelImageProgressLoop()
        cancelVideoFallback()
        removeVideoProgressObservation()
        player?.pause()
    }

    func resume(_ reason: PauseReason) {
        pauseReasons.remove(reason)
        guard pauseReasons.isEmpty else { return }
        guard activeStoryID != nil else { return }
        let token = generation
        if isVideo {
            player?.play()
            startVideoProgressObservationIfNeeded()
        } else if autoAdvanceEnabled {
            startImageTimer(generation: token)
            startImageProgressLoop(generation: token)
        }
    }

    func stopPlayback() {
        generation &+= 1
        cancelImageTimer()
        cancelImageProgressLoop()
        cancelVideoFallback()
        removeVideoProgressObservation()
        removeTimeObserver()
        removeEndObserver()
        player?.pause()
        player = nil
        activeStoryID = nil
        isVideo = false
        imageElapsed = 0
        imageTimerStartedAt = nil
        observedVideoDuration = 0
        pauseReasons.removeAll()
        reportProgress(0)
    }

    // MARK: - Image

    private func startImageTimer(generation: UInt64) {
        guard autoAdvanceEnabled else { return }
        cancelImageTimer()
        let remaining = Self.imageDuration - imageElapsed
        guard remaining > 0.02 else {
            completeIfCurrent(generation: generation)
            return
        }
        imageTimerStartedAt = Date()
        imageTimerTask = Task {
            try? await Task.sleep(nanoseconds: UInt64(remaining * 1_000_000_000))
            guard !Task.isCancelled else { return }
            await MainActor.run {
                guard generation == self.generation, !self.isPaused else { return }
                self.completeIfCurrent(generation: generation)
            }
        }
    }

    private func startImageProgressLoop(generation: UInt64) {
        guard autoAdvanceEnabled else { return }
        cancelImageProgressLoop()
        imageProgressTask = Task {
            while !Task.isCancelled {
                try? await Task.sleep(nanoseconds: 50_000_000)
                guard !Task.isCancelled else { return }
                await MainActor.run {
                    guard generation == self.generation, !self.isVideo, self.autoAdvanceEnabled else { return }
                    self.reportProgress(self.currentImageProgress())
                }
            }
        }
    }

    private func currentImageProgress() -> Double {
        var elapsed = imageElapsed
        if let started = imageTimerStartedAt, !isPaused {
            elapsed += Date().timeIntervalSince(started)
        }
        elapsed = min(max(elapsed, 0), Self.imageDuration)
        guard Self.imageDuration > 0 else { return 0 }
        return elapsed / Self.imageDuration
    }

    private func snapshotImageElapsed() {
        if let started = imageTimerStartedAt {
            imageElapsed += Date().timeIntervalSince(started)
            imageTimerStartedAt = nil
        }
        imageElapsed = min(imageElapsed, Self.imageDuration)
    }

    private func cancelImageTimer() {
        snapshotImageElapsed()
        imageTimerTask?.cancel()
        imageTimerTask = nil
    }

    private func cancelImageProgressLoop() {
        imageProgressTask?.cancel()
        imageProgressTask = nil
    }

    // MARK: - Video

    private func startVideo(url: URL, storyID: StoryID, generation: UInt64) {
        removeEndObserver()
        removeVideoProgressObservation()
        removeTimeObserver()
        player?.pause()
        player = nil

        let item = AVPlayerItem(url: url)
        let newPlayer = AVPlayer(playerItem: item)
        newPlayer.actionAtItemEnd = .pause
        player = newPlayer
        #if DEBUG
        MediaEgressTracker.installVideoAccessLog(
            on: item,
            mediaID: storyID.rawValue,
            surface: "stories"
        )
        #endif

        endObserver = NotificationCenter.default.addObserver(
            forName: .AVPlayerItemDidPlayToEndTime,
            object: item,
            queue: .main
        ) { [weak self] _ in
            Task { @MainActor [weak self] in
                guard let self,
                      generation == self.generation,
                      storyID == self.activeStoryID
                else { return }
                self.cancelVideoFallback()
                self.reportProgress(1)
                guard self.autoAdvanceEnabled else { return }
                self.completeIfCurrent(generation: generation)
            }
        }

        videoProgressObservation = item.observe(\.duration, options: [.new]) { [weak self] item, _ in
            Task { @MainActor [weak self] in
                guard let self, generation == self.generation, storyID == self.activeStoryID else { return }
                let seconds = item.duration.seconds
                guard seconds.isFinite, seconds > 0 else { return }
                self.observedVideoDuration = seconds
                self.installTimeObserverIfNeeded(on: newPlayer, duration: seconds, generation: generation)
            }
        }

        Task {
            await waitForPlayableItem(item)
            guard generation == self.generation, storyID == self.activeStoryID else { return }
            if item.status == .failed {
                StoryDebug.log(
                    "playback.video.failed",
                    "story=\(storyID.rawValue) error=\(item.error?.localizedDescription ?? "unknown")"
                )
                onMediaUnavailable?()
                return
            }
            let size = item.presentationSize
            if size.width > 1, size.height > 1 {
                onVideoPixelSize?(size)
            }
            let seconds = item.duration.seconds
            if seconds.isFinite, seconds > 0 {
                observedVideoDuration = seconds
                installTimeObserverIfNeeded(on: newPlayer, duration: seconds, generation: generation)
            } else if autoAdvanceEnabled {
                scheduleVideoFallback(generation: generation, duration: Self.videoFallbackDuration)
            }
            if !isPaused {
                newPlayer.play()
            }
        }
    }

    private func installTimeObserverIfNeeded(on player: AVPlayer, duration: TimeInterval, generation: UInt64) {
        guard timeObserver == nil, duration > 0 else { return }
        let interval = CMTime(seconds: 0.05, preferredTimescale: 600)
        timeObserver = player.addPeriodicTimeObserver(forInterval: interval, queue: .main) { [weak self] time in
            Task { @MainActor [weak self] in
                guard let self,
                      generation == self.generation,
                      self.isVideo,
                      duration > 0
                else { return }
                let progress = min(max(time.seconds / duration, 0), 1)
                self.reportProgress(progress)
            }
        }
    }

    private func startVideoProgressObservationIfNeeded() {
        guard let player, observedVideoDuration > 0 else { return }
        installTimeObserverIfNeeded(on: player, duration: observedVideoDuration, generation: generation)
    }

    private func removeVideoProgressObservation() {
        videoProgressObservation?.invalidate()
        videoProgressObservation = nil
    }

    private func removeTimeObserver() {
        if let timeObserver, let player {
            player.removeTimeObserver(timeObserver)
        }
        timeObserver = nil
    }

    private func waitForPlayableItem(_ item: AVPlayerItem) async {
        for _ in 0..<40 {
            if item.status == .readyToPlay { return }
            if item.status == .failed { return }
            try? await Task.sleep(nanoseconds: 50_000_000)
        }
    }

    private func scheduleVideoFallback(generation: UInt64, duration: TimeInterval) {
        guard autoAdvanceEnabled else { return }
        cancelVideoFallback()
        videoFallbackTask = Task {
            try? await Task.sleep(nanoseconds: UInt64(duration * 1_000_000_000))
            guard !Task.isCancelled else { return }
            await MainActor.run {
                guard generation == self.generation, !self.isPaused else { return }
                self.completeIfCurrent(generation: generation)
            }
        }
    }

    private func cancelVideoFallback() {
        videoFallbackTask?.cancel()
        videoFallbackTask = nil
    }

    private func removeEndObserver() {
        if let endObserver {
            NotificationCenter.default.removeObserver(endObserver)
        }
        endObserver = nil
    }

    // MARK: - Completion

    private func completeIfCurrent(generation: UInt64) {
        guard autoAdvanceEnabled, generation == self.generation, activeStoryID != nil, !isPaused else { return }
        onAdvance?()
    }

    private func reportProgress(_ value: Double) {
        let clamped = min(max(value, 0), 1)
        onPlaybackProgress?(clamped)
    }

    // MARK: - Media kind

    static func isVideoStory(_ story: Story) -> Bool {
        if story.media.kind == .video { return true }
        let path = story.media.id.lowercased()
        for ext in [".mp4", ".mov", ".m4v", ".webm"] where path.hasSuffix(ext) {
            return true
        }
        return false
    }
}