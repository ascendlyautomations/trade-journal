"use client"

import { useCallback, type MouseEvent, type ReactNode } from "react"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import {
  DETAIL_MODAL_Z_INDEX_CLASS,
  MODAL_HEADER_CLASS,
  MODAL_PANEL_SHELL_CLASS,
  useModalScrollLock,
  useStackedModalEscape,
} from "@/app/components/ui/modalLayout"
import { UI_THEME_BACKDROP } from "@/lib/uiPrimitiveStyles"
import { usePlatformPresentation } from "./usePlatformPresentation"
import NativeIosPlatformModal from "./native/NativeIosPlatformModal"
import {
  DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS,
  DETAIL_MODAL_MEDIA_COLUMN_STACK_CLASS,
} from "@/app/components/ui/detailModalEngagement"

/** Matches fixed app chrome: navbar + safe-area-top (+ demo banner when active). */
export const NAVBAR_HEIGHT_CLASS = "top-[var(--app-header-offset)]"
export const NAVBAR_HEIGHT_REM = "4rem"

/**
 * Standard form-modal overlay: anchored below the fixed navbar on all breakpoints.
 * Web only — native uses fullscreen PlatformModal chrome.
 */
export const MODAL_FIXED_BELOW_NAVBAR_CLASS =
  "fixed inset-x-0 bottom-0 top-[var(--app-header-offset)] flex items-start justify-center overflow-y-auto"

/** @deprecated Use MODAL_FIXED_BELOW_NAVBAR_CLASS */
export const MODAL_OVERLAY_BELOW_NAVBAR_CLASS = MODAL_FIXED_BELOW_NAVBAR_CLASS

/** @deprecated Pass belowNavbar to Modal instead */
export const MODAL_COMPONENT_BELOW_NAVBAR_CLASS = MODAL_FIXED_BELOW_NAVBAR_CLASS

export type PlatformModalProps = {
  ariaLabel: string
  onClose: () => void
  title?: string
  /** Non-scrolling post/trade details (image, meta, actions). */
  details?: ReactNode
  /** Comments region; should use an internal list scroll pane. */
  comments?: ReactNode
  /** Full custom body (e.g. TradeCard with internal scroll split). */
  children?: ReactNode
  /**
   * `split`: wider dialog + two-column body on md+ (media left, panel right).
   * Mobile remains stacked via `splitMedia` placed above `splitPanel`.
   */
  layout?: "default" | "split"
  splitMedia?: ReactNode
  /** Like / comment / share / vault — rendered under media when split layout has media. */
  splitMediaActions?: ReactNode
  splitPanel?: ReactNode
  /** Hides the stacked mobile media slot when comments are focused. */
  suppressMobileSplitMedia?: boolean
  zIndexClass?: string
  backdropClassName?: string
  /** Web modal header only. Native fullscreen chrome ignores this. */
  headerAccessory?: ReactNode
}

function buildDetailBody({
  layout,
  splitMedia,
  splitMediaActions,
  splitPanel,
  suppressMobileSplitMedia,
  children,
  details,
  comments,
}: Pick<
  PlatformModalProps,
  | "layout"
  | "splitMedia"
  | "splitMediaActions"
  | "splitPanel"
  | "suppressMobileSplitMedia"
  | "children"
  | "details"
  | "comments"
>) {
  if (layout === "split" && splitPanel != null) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        {splitMedia ? (
          <div className="hidden md:min-h-0 md:flex-1 md:flex-col md:overflow-y-auto md:border-r md:border-white/10 md:flex">
            <div className={DETAIL_MODAL_MEDIA_COLUMN_STACK_CLASS}>
              {splitMedia}
              {splitMediaActions ? (
                <div className={DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS}>
                  {splitMediaActions}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:w-[400px] md:shrink-0 lg:w-[420px]">
          {splitMedia && !suppressMobileSplitMedia ? (
            <div className="flex shrink-0 flex-col gap-0 md:hidden">
              {splitMedia}
              {splitMediaActions ? (
                <div className={DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS}>
                  {splitMediaActions}
                </div>
              ) : null}
            </div>
          ) : null}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {splitPanel}
          </div>
        </div>
      </div>
    )
  }
  if (children) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    )
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {details ? <div className="shrink-0 overflow-hidden">{details}</div> : null}
      {comments ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden border-t border-white/10">
          {comments}
        </div>
      ) : null}
    </div>
  )
}

function WebDetailModalShell({
  ariaLabel,
  onClose,
  title,
  details,
  comments,
  children,
  layout = "default",
  splitMedia,
  splitMediaActions,
  splitPanel,
  suppressMobileSplitMedia = false,
  zIndexClass = DETAIL_MODAL_Z_INDEX_CLASS,
  backdropClassName = `bg-overlay ${UI_THEME_BACKDROP}`,
  headerAccessory,
}: PlatformModalProps) {
  useModalScrollLock(true)
  useStackedModalEscape(true, onClose)
  const stopPropagation = useCallback((e: MouseEvent) => {
    e.stopPropagation()
  }, [])

  const dialogWidthClass =
    layout === "split" ? "max-w-2xl md:max-w-[760px]" : "max-w-2xl"

  const body = buildDetailBody({
    layout,
    splitMedia,
    splitMediaActions,
    splitPanel,
    suppressMobileSplitMedia,
    children,
    details,
    comments,
  })

  return (
    <div
      className={`fixed inset-x-0 bottom-0 ${NAVBAR_HEIGHT_CLASS} flex flex-col overflow-hidden p-3 pb-[max(0.75rem,var(--safe-area-bottom))] sm:p-4 sm:pb-[max(1rem,var(--safe-area-bottom))] ${backdropClassName} ${zIndexClass}`}
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        className={`tt-pres-overlay-panel mx-auto flex min-h-0 w-full flex-1 flex-col overflow-hidden ${MODAL_PANEL_SHELL_CLASS} ${dialogWidthClass}`}
        style={{
          maxHeight:
            "calc(100dvh - var(--app-header-offset) - var(--safe-area-bottom) - 1.5rem)",
        }}
        onClick={stopPropagation}
      >
        <header className={MODAL_HEADER_CLASS}>
          <p className="min-w-0 truncate text-sm font-semibold text-[color:var(--tt-text)]">
            {title || "\u00a0"}
          </p>
          {headerAccessory}
          <ModalCloseButton onClick={onClose} />
        </header>

        {body}
      </div>
    </div>
  )
}

/**
 * Content-heavy popup presentation.
 * Native iOS: fullscreen (no navbar offset). Web: existing DetailModalShell card.
 */
export default function PlatformModal(props: PlatformModalProps) {
  const { isNativeIos } = usePlatformPresentation()
  const body = buildDetailBody(props)

  if (isNativeIos) {
    return (
      <NativeIosPlatformModal
        open
        onClose={props.onClose}
        ariaLabel={props.ariaLabel}
        title={props.title}
        zIndexClass={props.zIndexClass ?? DETAIL_MODAL_Z_INDEX_CLASS}
      >
        {body}
      </NativeIosPlatformModal>
    )
  }

  return <WebDetailModalShell {...props} />
}
