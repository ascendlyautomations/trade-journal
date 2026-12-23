"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import type { LucideIcon } from "lucide-react"
import { CircleDashed, SquarePen, Video, Zap } from "lucide-react"
import Button from "@/app/components/ui/Button"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"
import { useMobileWebSheetDismiss } from "@/lib/useMobileWebSheetDismiss"
import {
  OVERLAY_BACKDROP_SCRIM_CLASS,
  OVERLAY_SHEET_BACKDROP_CLASS,
  OVERLAY_SHEET_HANDLE_CLASS,
  OVERLAY_SHEET_HEADER_BORDER,
  OVERLAY_SHEET_PANEL_CLASS,
  OVERLAY_SHEET_TITLE_CLASS,
} from "@/lib/webAppearance/overlayPresentation"
import { UI_BUTTON_SECONDARY } from "@/lib/uiPrimitiveStyles"

type CreateMenuEntry = {
  id: string
  label: string
  icon: ReactNode
  disabled?: boolean
  badge?: string
  onSelect?: () => void
}

type ProfileCreateMenuProps = {
  onCreateStory: () => void
  onCreatePost: () => void
  onCreateReel: () => void
  onCreateQuickTrade: () => void
  /** Header action button vs empty-state text link */
  variant?: "button" | "link"
  className?: string
  /** Profile Web V2 semantic menu surfaces */
  profileV2?: boolean
  /** Desktop profile header: labeled primary “+ Create” at fixed height. */
  headerAction?: boolean
}

const PROFILE_CREATE_ICON_CLASS = "h-[18px] w-[18px] shrink-0"

function ProfileCreateMenuIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <Icon
      className={PROFILE_CREATE_ICON_CLASS}
      strokeWidth={1.75}
      aria-hidden
    />
  )
}

function MenuOptionsList({
  items,
  onItemAction,
  touch = false,
  profileV2 = false,
}: {
  items: CreateMenuEntry[]
  onItemAction: (item: CreateMenuEntry) => void
  touch?: boolean
  profileV2?: boolean
}) {
  return (
    <ul className="p-1.5" role="menu">
      {items.map((item) => (
        <li key={item.id} role="none">
          <button
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => onItemAction(item)}
            className={
              profileV2
                ? `tt-profile-v2-create-menu-item ${touch ? "min-h-11" : ""}`
                : `flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
                    touch ? "min-h-11" : ""
                  } ${
                    item.disabled
                      ? "cursor-not-allowed text-gray-400"
                      : "text-gray-100 hover:bg-emerald-500/15 hover:text-emerald-100"
                  }`
            }
          >
            <span
              className={
                profileV2
                  ? "tt-profile-v2-create-menu-icon"
                  : "flex shrink-0 items-center justify-center text-[color:var(--tt-text-muted)]"
              }
            >
              {item.icon}
            </span>
            <span className="min-w-0 flex-1 font-medium">{item.label}</span>
            {item.badge ? (
              <span className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                {item.badge}
              </span>
            ) : null}
          </button>
        </li>
      ))}
    </ul>
  )
}

export default function ProfileCreateMenu({
  onCreateStory,
  onCreatePost,
  onCreateReel,
  onCreateQuickTrade,
  variant = "button",
  className,
  profileV2 = false,
  headerAction = false,
}: ProfileCreateMenuProps) {
  const [open, setOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [mounted, setMounted] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  const close = useCallback(() => setOpen(false), [])
  const sheetDismiss = useMobileWebSheetDismiss(close)

  // Extend this array to add future content types (Journal, Achievement, Live Stream, etc.)
  const menuItems: CreateMenuEntry[] = [
    {
      id: "story",
      label: "Story",
      icon: <ProfileCreateMenuIcon icon={CircleDashed} />,
      onSelect: onCreateStory,
    },
    {
      id: "post",
      label: "Post",
      icon: <ProfileCreateMenuIcon icon={SquarePen} />,
      onSelect: onCreatePost,
    },
    {
      id: "reel",
      label: "Clip",
      icon: <ProfileCreateMenuIcon icon={Video} />,
      onSelect: onCreateReel,
    },
    {
      id: "quick-trade",
      label: "Quick Trade",
      icon: <ProfileCreateMenuIcon icon={Zap} />,
      onSelect: onCreateQuickTrade,
    },
  ]

  const handleItemAction = useCallback(
    (item: CreateMenuEntry) => {
      if (item.disabled || !item.onSelect) return
      close()
      item.onSelect()
    },
    [close]
  )

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    const mq = window.matchMedia("(max-width: 1023px)")
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, close])

  useModalScrollLock(open && isMobile)

  useEffect(() => {
    if (!open || isMobile) return
    function onPointerDown(e: MouseEvent | TouchEvent) {
      const root = rootRef.current
      if (!root) return
      if (!root.contains(e.target as Node)) close()
    }
    document.addEventListener("mousedown", onPointerDown)
    document.addEventListener("touchstart", onPointerDown)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      document.removeEventListener("touchstart", onPointerDown)
    }
  }, [open, isMobile, close])

  const trigger =
    variant === "button" ? (
      <Button
        type="button"
        variant="primary"
        size="md"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Create"
        className={
          className ??
          (headerAction
            ? "tt-profile-v2-owner-create-btn"
            : "h-9 w-9 shrink-0 p-0 text-base leading-none sm:h-auto sm:w-auto sm:px-4 sm:py-1.5 sm:text-sm sm:leading-normal")
        }
      >
        {headerAction ? (
          "+ Create"
        ) : (
          <>
            <span className="sm:hidden" aria-hidden>
              +
            </span>
            <span className="hidden sm:inline">+ Create</span>
          </>
        )}
      </Button>
    ) : (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={
          className ?? "text-sm font-medium text-blue-300 hover:text-blue-200"
        }
      >
        Create →
      </button>
    )

  const sheet = open && isMobile && mounted
    ? createPortal(
        <div
          className={`${OVERLAY_SHEET_BACKDROP_CLASS} md:hidden`}
          role="presentation"
          onClick={close}
        >
          <div className={OVERLAY_BACKDROP_SCRIM_CLASS} aria-hidden />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Create content"
            className={`${OVERLAY_SHEET_PANEL_CLASS} absolute inset-x-0 bottom-0`}
            onClick={(e) => e.stopPropagation()}
          >
            <div {...sheetDismiss}>
            <div className={OVERLAY_SHEET_HANDLE_CLASS} aria-hidden />
            <div className={`${OVERLAY_SHEET_HEADER_BORDER} flex-col items-start gap-0.5 px-4 py-3`}>
              <h2 className={OVERLAY_SHEET_TITLE_CLASS}>Create</h2>
              <p className="mt-0.5 text-xs text-[color:var(--tt-text-secondary)]">
                Share content with your followers
              </p>
            </div>
            </div>
            <MenuOptionsList
              items={menuItems}
              onItemAction={handleItemAction}
              touch
              profileV2={profileV2}
            />
            <div className="border-t border-[color:var(--tt-border)] p-3">
              <button
                type="button"
                onClick={close}
                className={`${UI_BUTTON_SECONDARY} min-h-11 w-full px-4 py-2.5 text-sm font-medium`}
              >
                Cancel
              </button>
            </div>
            <div className="h-[max(0.75rem,var(--safe-area-bottom))]" />
          </div>
        </div>,
        document.body
      )
    : null

  return (
    <div
      ref={rootRef}
      className={
        variant === "button" ? "relative shrink-0 sm:flex-none" : "inline-flex"
      }
    >
      {trigger}

      {open && !isMobile ? (
        <div
          role="menu"
          aria-label="Create content"
          className={
            profileV2
              ? "tt-profile-v2-create-menu absolute right-0 top-full z-50 mt-2 w-56"
              : "tt-pres-overlay-popover absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] shadow-[var(--tt-shadow-elevated)]"
          }
        >
          <div
            className={
              profileV2
                ? "tt-profile-v2-create-menu-header"
                : "border-b border-white/10 px-3 py-2"
            }
          >
            <p
              className={
                profileV2 ? "" : "text-xs font-semibold uppercase tracking-wide text-gray-400"
              }
            >
              Create
            </p>
          </div>
          <MenuOptionsList
            items={menuItems}
            onItemAction={handleItemAction}
            profileV2={profileV2}
          />
        </div>
      ) : null}

      {sheet}
    </div>
  )
}
