"use client"

import { memo, useEffect, useRef } from "react"

type StoryVideoMediaProps = {
  src: string
  mediaKey: string
  /** When false, playback is paused and pending play() is invalidated. */
  isActive: boolean
  className?: string
}

function StoryVideoMedia({
  src,
  mediaKey,
  isActive,
  className,
}: StoryVideoMediaProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const playGeneration = useRef(0)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (!isActive) {
      playGeneration.current += 1
      video.pause()
      return
    }

    const generation = ++playGeneration.current
    video.muted = true
    const attempt = video.play()
    if (attempt) {
      void attempt.catch(() => {
        if (generation === playGeneration.current) {
          video.pause()
        }
      })
    }

    return () => {
      playGeneration.current += 1
      video.pause()
    }
  }, [isActive, mediaKey, src])

  useEffect(() => {
    function onVisibility() {
      const video = videoRef.current
      if (!video) return
      if (document.hidden) {
        playGeneration.current += 1
        video.pause()
      } else if (isActive) {
        const generation = ++playGeneration.current
        void video.play().catch(() => {
          if (generation === playGeneration.current) video.pause()
        })
      }
    }
    document.addEventListener("visibilitychange", onVisibility)
    return () => document.removeEventListener("visibilitychange", onVisibility)
  }, [isActive])

  return (
    <video
      ref={videoRef}
      key={mediaKey}
      src={src}
      className={className}
      playsInline
      muted
      autoPlay
      controls={false}
      preload="metadata"
    />
  )
}

export default memo(StoryVideoMedia)