"use client"

import type { ReactNode, MouseEvent } from "react"
import { cn } from "@/app/components/ui/cn"

type Props = {
  open: boolean
  onClose: () => void
  children: ReactNode
  className?: string
  panelClassName?: string
  /** When true, backdrop click does not close. */
  closeDisabled?: boolean
  ariaLabel?: string
}

export default function TradeRoomV2ModalShell({
  open,
  onClose,
  children,
  className,
  panelClassName,
  closeDisabled = false,
  ariaLabel = "Dialog",
}: Props) {
  if (!open) return null

  return (
    <div
      className={cn(
        "tt-trade-rooms-v2-modal-backdrop fixed inset-0 z-[10050] flex items-center justify-center p-4",
        className
      )}
      onClick={() => {
        if (closeDisabled) return
        onClose()
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        className={cn(
          "tt-trade-rooms-v2-portaled-dialog tt-trade-rooms-v2-modal-panel flex max-h-[min(85svh,560px)] w-full max-w-[400px] flex-col overflow-hidden",
          panelClassName
        )}
        onClick={(e: MouseEvent) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}