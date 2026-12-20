"use client"

import { PenSquare } from "lucide-react"
import MessagesTradeRoomsLink from "@/app/components/messages/MessagesTradeRoomsLink"

type MobileWebMessagesInboxChromeProps = {
  search: string
  onSearchChange: (value: string) => void
  onCompose: () => void
}

export default function MobileWebMessagesInboxChrome({
  search,
  onSearchChange,
  onCompose,
}: MobileWebMessagesInboxChromeProps) {
  return (
    <div className="shrink-0 space-y-2 px-3 pb-2 pt-1">
      <div className="flex items-center gap-2">
        <MessagesTradeRoomsLink className="tt-v2-btn-secondary h-11 min-h-11 flex-1 justify-center gap-2 px-3 text-sm font-semibold" />
        <button
          type="button"
          onClick={onCompose}
          className="tt-v2-btn-primary inline-flex h-11 min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--tt-radius-md)] px-3"
          aria-label="New message"
        >
          <PenSquare className="h-5 w-5" strokeWidth={2} aria-hidden />
        </button>
      </div>
      <label className="block">
        <span className="sr-only">Search messages</span>
        <input
          type="search"
          enterKeyHint="search"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search messages"
          className="tt-messages-search h-11 w-full rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 text-[15px] text-[color:var(--tt-text)] placeholder:text-[color:var(--tt-text-muted)] focus:outline-none focus:ring-2 focus:ring-[color:var(--tt-ring)]"
        />
      </label>
    </div>
  )
}