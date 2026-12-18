"use client"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { useContextualTour } from "@/lib/contextualTour/ContextualTourProvider"
import ContextualTourScrim from "./ContextualTourScrim"
import "./contextualTour.css"

export default function ContextualTourInviteOverlay() {
  const tour = useContextualTour()
  const [mounted, setMounted] = useState(false)
  const [viewport, setViewport] = useState({ width: 0, height: 0 })

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!tour.showInvite) return
    const sync = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight })
    }
    sync()
    window.addEventListener("resize", sync)
    return () => window.removeEventListener("resize", sync)
  }, [tour.showInvite])

  if (!mounted || !tour.showInvite) return null

  return createPortal(
  <>
    <ContextualTourScrim hole={null} viewport={viewport} />
    <div
      data-tt-contextual-tour-popover
      role="region"
      aria-label="App walkthrough invitation"
      aria-labelledby="tt-contextual-tour-invite-title"
      aria-describedby="tt-contextual-tour-invite-body"
      className="pointer-events-auto fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-[10075] w-[min(100%-2rem,32rem)] -translate-x-1/2 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2"
    >
      <div data-tt-contextual-tour-card className="rounded-2xl p-5 sm:p-6">
        <p
          data-tt-tour-muted
          className="mb-1 text-xs font-medium uppercase tracking-wide"
        >
          Welcome to TradeTraxs
        </p>
        <h2
          id="tt-contextual-tour-invite-title"
          data-tt-tour-title
          className="text-lg font-semibold leading-snug sm:text-xl"
        >
          Want a quick tour of the app?
        </h2>
        <p
          id="tt-contextual-tour-invite-body"
          data-tt-tour-body
          className="mt-2 text-sm leading-relaxed"
        >
          In a few minutes we&apos;ll highlight accounts and analytics, your
          journal, the social feed, trade rooms, and settings. Replay anytime
          from Help or Settings.
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            data-tt-tour-secondary
            className="rounded-xl border px-4 py-2.5 text-sm font-medium transition hover:bg-[var(--tt-surface-hover)]"
            onClick={tour.declineInvite}
          >
            Explore on my own
          </button>
          <button
            type="button"
            data-tt-tour-primary
            className="rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:min-w-[9.5rem]"
            onClick={tour.acceptInvite}
          >
            Start walkthrough
          </button>
        </div>
      </div>
    </div>
  </>,
    document.body
  )
}