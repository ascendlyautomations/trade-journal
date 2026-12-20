import type { Metadata } from "next"
import { MESSAGES_PAGE_METADATA } from "@/lib/seoAppPages"

export const metadata: Metadata = MESSAGES_PAGE_METADATA

export default function MessagesPage() {
  return (
    <div className="hidden h-full min-h-0 flex-1 items-center justify-center px-6 lg:flex">
      <div className="tt-messages-v2-empty-pane max-w-md px-8 py-8 text-center">
        <p className="text-base font-semibold text-[color:var(--tt-text)]">
          Select a conversation
        </p>
        <p className="mt-2 text-sm text-[color:var(--tt-text-secondary)]">
          Choose a direct message or group chat from the inbox, or browse Trade
          Rooms at the top of the list.
        </p>
      </div>
    </div>
  )
}
