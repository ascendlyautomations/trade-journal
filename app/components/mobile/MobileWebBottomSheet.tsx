"use client"

import { useRef, type ReactNode } from "react"
import { createPortal } from "react-dom"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"
import { useMobileWebSheetDismiss } from "@/lib/useMobileWebSheetDismiss"
import { usePhoneWebDialogFocus } from "@/lib/usePhoneWebDialogFocus"
import { MOBILE_WEB_SHELL_HIDE_DESKTOP } from "@/lib/mobileWebDesignStandards"

export type MobileWebBottomSheetProps = {
  open: boolean
  onClose: () => void
  title: string
  titleId: string
  children: ReactNode
  footer?: ReactNode
  zIndexClass?: string
}

/**
 * Standard phone-web bottom sheet: backdrop, drag handle, sticky header, scroll body, safe-area footer.
 */
export default function MobileWebBottomSheet({
  open,
  onClose,
  title,
  titleId,
  children,
  footer,
  zIndexClass = "z-[10050]",
}: MobileWebBottomSheetProps) {
  useModalScrollLock(open)
  const dialogRef = useRef<HTMLDivElement>(null)
  usePhoneWebDialogFocus(open, dialogRef)
  const sheetDismiss = useMobileWebSheetDismiss(onClose)

  if (!open || typeof document === "undefined") return null

  return createPortal(
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-end justify-center ${MOBILE_WEB_SHELL_HIDE_DESKTOP}`}
      role="presentation"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={dialogRef}
        data-tt-mobile-web-bottom-sheet=""
        className="relative z-10 flex max-h-[min(88svh,640px)] w-full min-w-0 flex-col overflow-hidden rounded-t-2xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] text-[color:var(--tt-text)] shadow-xl pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="shrink-0" {...sheetDismiss}>
          <div
            className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-white/25"
            aria-hidden
          />
          <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3">
            <h2 id={titleId} className="text-base font-semibold">
              {title}
            </h2>
            <ModalCloseButton onClick={onClose} />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 py-4">
          {children}
        </div>
        {footer ? (
          <div className="shrink-0 border-t border-white/10 px-4 py-3">{footer}</div>
        ) : null}
      </div>
    </div>,
    document.body
  )
}