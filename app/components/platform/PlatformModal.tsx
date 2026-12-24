"use client"

import "@/app/components/social/socialDetailModal.css"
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
  DETAIL_MODAL_MEDIA_SLOT_CLASS,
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
  /** Caption and content-specific details under media in the left column (desktop). */
  splitMediaDetails?: ReactNode
  /** Like / comment / share / vault — rendered under media when split layout has media. */
  splitMediaActions?: ReactNode
  splitPanel?: ReactNode
  /** Hides the stacked mobile media slot when comments are focused. */
  suppressMobileSplitMedia?: boolean
  zIndexClass?: string
  backdropClassName?: string
  /** Web modal header only. Native fullscreen chrome ignores this. */
  headerAccessory?: ReactNode
  /**
   * `closeOnly`: floating close control, no title bar (social detail popups).
   * `titled`: legacy titled header row.
   */
  headerVariant?: "titled" | "closeOnly" | "none"
}

function buildDetailBody({
  layout,
  splitMedia,
  splitMediaDetails,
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
  | "splitMediaDetails"
  | "splitMediaActions"
  | "splitPanel"
  | "suppressMobileSplitMedia"
  | "children"
  | "details"
  | "comments"
>) {
  if (layout === "split" && splitPanel != null) {
    return (
      <div className="tt-social-detail-modal-body flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row md:items-stretch">
        {splitMedia ? (
          <div className="tt-social-detail-modal-left hidden min-h-0 md:flex md:min-h-0 md:min-w-0 md:flex-1 md:flex-col md:overflow-hidden md:border-r md:border-[color:var(--tt-border)]">
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <div className={DETAIL_MODAL_MEDIA_COLUMN_STACK_CLASS}>
                <div className={DETAIL_MODAL_MEDIA_SLOT_CLASS}>{splitMedia}</div>
                {splitMediaDetails}
              </div>
            </div>
            {splitMediaActions ? (
              <div className={DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS}>
                {splitMediaActions}
              </div>
            ) : null}
          </div>
        ) : null}
        <div className="tt-social-detail-modal-panel flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden md:max-h-[var(--tt-social-detail-modal-max-h)]">
          {splitMedia && !suppressMobileSplitMedia ? (
            <div className="flex shrink-0 flex-col gap-0 md:hidden">
              {splitMedia}
              {splitMediaDetails}
              {splitMediaActions ? (
                <div className={DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS}>
                  {splitMediaActions}
                </div>
              ) : null}
            </div>
          ) : null}
          {!splitMedia && splitMediaDetails ? (
            <div className="shrink-0 border-b border-[color:var(--tt-border)] md:hidden">
              {splitMediaDetails}
            </div>
          ) : null}
          {!splitMedia && splitMediaActions ? (
            <div className={`md:hidden ${DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS}`}>
              {splitMediaActions}
            </div>
          ) : null}
          {!splitMedia && splitMediaDetails ? (
            <div className="hidden shrink-0 md:block">{splitMediaDetails}</div>
          ) : null}
          {!splitMedia && splitMediaActions ? (
            <div className={`hidden md:block ${DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS}`}>
              {splitMediaActions}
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
      <div className="tt-social-detail-modal-body flex min-h-0 flex-1 flex-col overflow-hidden">
        {children}
      </div>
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
  splitMediaDetails,
  splitMediaActions,
  splitPanel,
  suppressMobileSplitMedia = false,
  zIndexClass = DETAIL_MODAL_Z_INDEX_CLASS,
  backdropClassName = `bg-overlay ${UI_THEME_BACKDROP}`,
  headerAccessory,
  headerVariant = "titled",
}: PlatformModalProps) {
  useModalScrollLock(true)
  useStackedModalEscape(true, onClose)
  const stopPropagation = useCallback((e: MouseEvent) => {
    e.stopPropagation()
  }, [])

  const dialogWidthClass =
    layout === "split"
      ? "w-full max-w-[min(1100px,calc(100vw-1.5rem))]"
      : "max-w-2xl"

  const body = buildDetailBody({
    layout,
    splitMedia,
    splitMediaDetails,
    splitMediaActions,
    splitPanel,
    suppressMobileSplitMedia,
    children,
    details,
    comments,
  })

  return (
    <div
      className={`fixed inset-x-0 bottom-0 ${NAVBAR_HEIGHT_CLASS} flex flex-col items-stretch justify-end overflow-y-auto p-3 pb-[max(0.75rem,var(--safe-area-bottom))] sm:p-4 sm:pb-[max(1rem,var(--safe-area-bottom))] md:justify-center ${backdropClassName} ${zIndexClass}`}
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        className={`tt-pres-overlay-panel tt-social-detail-modal relative mx-auto flex h-auto w-full max-h-[var(--tt-social-detail-modal-max-h)] min-h-0 flex-col overflow-hidden ${MODAL_PANEL_SHELL_CLASS} ${dialogWidthClass}${
          layout === "split" ? " tt-social-detail-modal--split" : ""
        }`}
        style={{
          ["--tt-social-detail-modal-max-h" as string]:
            "min(90dvh, calc(100dvh - var(--app-header-offset) - var(--safe-area-bottom) - 1.25rem))",
          ["--tt-social-detail-modal-min-h" as string]: "clamp(22rem, 52vh, 36rem)",
        }}
        onClick={stopPropagation}
      >
        {headerVariant === "closeOnly" ? (
          <div className="pointer-events-none absolute right-3 top-3 z-20 flex items-center gap-2 sm:right-4 sm:top-4">
            {headerAccessory ? (
              <div className="pointer-events-auto">{headerAccessory}</div>
            ) : null}
            <ModalCloseButton
              onClick={onClose}
              className="pointer-events-auto shrink-0"
            />
          </div>
        ) : headerVariant === "none" ? null : (
          <header className={MODAL_HEADER_CLASS}>
            <p className="min-w-0 truncate text-sm font-semibold text-[color:var(--tt-text)]">
              {title || "\u00a0"}
            </p>
            {headerAccessory}
            <ModalCloseButton onClick={onClose} />
          </header>
        )}

        <div
          className={`flex min-h-0 flex-1 flex-col overflow-hidden${
            layout === "split"
              ? headerVariant === "none"
                ? " p-3 md:p-4"
                : " p-3 pt-12 md:p-4 md:pt-4"
              : ""
          }`}
        >
          {body}
        </div>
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
    const variant = props.headerVariant ?? "titled"
    const closeOnly = variant === "closeOnly" || variant === "none"
    const nativeHeaderVariant: "titled" | "closeOnly" =
      variant === "titled" ? "titled" : "closeOnly"
    return (
      <NativeIosPlatformModal
        open
        onClose={props.onClose}
        ariaLabel={props.ariaLabel}
        title={closeOnly ? undefined : props.title}
        headerVariant={nativeHeaderVariant}
        headerAccessory={props.headerAccessory}
        zIndexClass={props.zIndexClass ?? DETAIL_MODAL_Z_INDEX_CLASS}
      >
        {body}
      </NativeIosPlatformModal>
    )
  }

  return <WebDetailModalShell {...props} />
}
