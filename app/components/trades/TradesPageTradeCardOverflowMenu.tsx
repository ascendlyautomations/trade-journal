"use client"

import { useMemo, useRef, type ReactNode } from "react"
import DropdownMenu from "@/app/components/ui/DropdownMenu"
import ShareTradeButton from "@/app/components/ShareTradeButton"
import {
  ChartLine,
  MoreHorizontal,
  Pencil,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react"

type TradesPageTradeCardOverflowMenuProps = {
  trade: any
  shareProfile?: { referral_code?: string | null } | null
  onEdit: (trade: any) => void
  onDelete: (tradeId: string) => void
  onSendClick: (trade: any) => void
  onAnalyze?: (trade: any) => void
  onOpen?: () => void
  triggerClassName?: string
}

function menuRow(icon: ReactNode, label: string) {
  return (
    <span className="inline-flex w-full items-center gap-2">
      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center opacity-80">
        {icon}
      </span>
      <span>{label}</span>
    </span>
  )
}

export default function TradesPageTradeCardOverflowMenu({
  trade,
  shareProfile = null,
  onEdit,
  onDelete,
  onSendClick,
  onAnalyze,
  onOpen,
  triggerClassName = "",
}: TradesPageTradeCardOverflowMenuProps) {
  const shareHostRef = useRef<HTMLDivElement>(null)

  const items = useMemo(
    () => [
      ...(onOpen
        ? [
            {
              id: "open",
              label: menuRow(
                <ChartLine className="h-4 w-4" strokeWidth={2} aria-hidden />,
                "Open Trade"
              ),
              onSelect: onOpen,
            },
          ]
        : []),
      {
        id: "edit",
        label: menuRow(<Pencil className="h-4 w-4" strokeWidth={2} aria-hidden />, "Edit Trade"),
        onSelect: () => onEdit({ ...trade }),
      },
      ...(onAnalyze
        ? [
            {
              id: "analyze",
              label: menuRow(
                <Sparkles className="h-4 w-4" strokeWidth={2} aria-hidden />,
                "Analyze Trade"
              ),
              onSelect: () => onAnalyze(trade),
            },
          ]
        : []),
      {
        id: "share",
        label: menuRow(<Share2 className="h-4 w-4" strokeWidth={2} aria-hidden />, "Share Trade"),
        onSelect: () => {
          const btn = shareHostRef.current?.querySelector("button")
          btn?.click()
        },
      },
      {
        id: "delete",
        label: menuRow(<Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden />, "Delete Trade"),
        variant: "danger" as const,
        onSelect: () => onDelete(String(trade.id ?? "")),
      },
    ],
    [onAnalyze, onDelete, onEdit, onOpen, onSendClick, trade]
  )

  return (
    <>
      <div
        ref={shareHostRef}
        className="fixed h-0 w-0 overflow-hidden opacity-0"
        aria-hidden
      >
        <ShareTradeButton
          trade={trade}
          profile={shareProfile}
          variant="icon"
          onSendClick={() => onSendClick(trade)}
        />
      </div>
      <DropdownMenu
        align="right"
        stopPropagation
        ariaLabel="Trade actions"
        menuClassName="tt-trades-v2-card-overflow-menu"
        trigger={
          <span
            className={`tt-trades-v2-card-overflow-trigger inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-transparent ${triggerClassName}`.trim()}
          >
            <MoreHorizontal
              className="h-5 w-5 text-[color:var(--tt-text-muted)]"
              strokeWidth={2}
              aria-hidden
            />
          </span>
        }
        items={items}
      />
    </>
  )
}