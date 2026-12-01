"use client"

import { useEffect, useRef, useState } from "react"
import { MessageSquarePlus, Plus, Users } from "lucide-react"
import { cn } from "@/app/components/ui/cn"

type MessagesInboxComposeControlProps = {
  onNewChat: () => void
  onNewGroup: () => void
  className?: string
}

export default function MessagesInboxComposeControl({
  onNewChat,
  onNewGroup,
  className,
}: MessagesInboxComposeControlProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onPointerDown(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onPointerDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className={cn("relative shrink-0", className)}>
      <button
        type="button"
        aria-label="New conversation"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className="tt-messages-v2-compose-trigger inline-flex h-[var(--tt-control-height,2.5rem)] w-[var(--tt-control-height,2.5rem)] items-center justify-center rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-text)] hover:bg-[color:var(--tt-surface-hover)]"
      >
        <Plus className="h-5 w-5" strokeWidth={2.25} aria-hidden />
      </button>
      {open ? (
        <div
          role="menu"
          className="tt-messages-v2-portaled-menu absolute right-0 top-[calc(100%+0.375rem)] z-[10070] min-w-[11.5rem] overflow-hidden rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] py-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-[color:var(--tt-text)] hover:bg-[color:var(--tt-surface-hover)]"
            onClick={() => {
              setOpen(false)
              onNewChat()
            }}
          >
            <MessageSquarePlus className="h-4 w-4 shrink-0 text-[color:var(--tt-text-secondary)]" aria-hidden />
            New Chat
          </button>
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-[color:var(--tt-text)] hover:bg-[color:var(--tt-surface-hover)]"
            onClick={() => {
              setOpen(false)
              onNewGroup()
            }}
          >
            <Users className="h-4 w-4 shrink-0 text-[color:var(--tt-text-secondary)]" aria-hidden />
            New Group
          </button>
        </div>
      ) : null}
    </div>
  )
}