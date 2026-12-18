import { SkeletonMessagesPage } from "@/app/components/ui/skeletons"

/**
 * Messages route loading — renders inside `MessagesShell` thread column (desktop)
 * or inbox flow; matches pane padding and appearance tokens.
 */
export default function MessagesV2LoadingShell() {
  return (
    <div
      className="flex min-h-0 flex-1 flex-col px-6 pb-6 pt-0 text-[color:var(--tt-text)] max-md:px-0 max-md:pb-0"
      aria-busy="true"
      aria-label="Loading messages"
    >
      <SkeletonMessagesPage />
    </div>
  )
}