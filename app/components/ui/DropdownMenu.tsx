"use client"

import {
  UI_DROPDOWN_ITEM,
  UI_DROPDOWN_ITEM_DANGER,
  UI_DROPDOWN_ITEM_DISABLED,
  UI_DROPDOWN_MENU,
} from "@/lib/uiPrimitiveStyles"
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { createPortal } from "react-dom"
import { cn } from "./cn"

export type DropdownMenuItem = {
  id: string
  label: ReactNode
  disabled?: boolean
  onSelect?: () => void
  variant?: "default" | "danger"
  kind?: "item" | "divider"
}

type DropdownMenuProps = {
  trigger: ReactNode
  items: DropdownMenuItem[]
  align?: "left" | "right"
  disabled?: boolean
  stopPropagation?: boolean
  className?: string
  menuClassName?: string
  /** Classes on the actual menu trigger `<button>` (not the label node). */
  triggerButtonClassName?: string
  /** Names an icon-only trigger. Visible label text is left unchanged. */
  ariaLabel?: string
  /** When set, menu open state is controlled by the parent. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

type MenuPosition = {
  top: number
  left: number
  minWidth: number
}

export default function DropdownMenu({
  trigger,
  items,
  align = "right",
  disabled = false,
  stopPropagation = false,
  className = "",
  menuClassName = "",
  triggerButtonClassName = "",
  ariaLabel,
  open: openControlled,
  onOpenChange,
}: DropdownMenuProps) {
  const [openUncontrolled, setOpenUncontrolled] = useState(false)
  const isControlled = openControlled !== undefined
  const open = isControlled ? openControlled : openUncontrolled
  const setOpen = (next: boolean) => {
    if (!isControlled) setOpenUncontrolled(next)
    onOpenChange?.(next)
  }
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  function updateMenuPosition() {
    const triggerEl = triggerRef.current
    if (!triggerEl) return
    const rect = triggerEl.getBoundingClientRect()
    const minWidth = Math.max(rect.width, 10.5 * 16)
    const left =
      align === "right"
        ? Math.max(8, rect.right - minWidth)
        : Math.min(rect.left, window.innerWidth - minWidth - 8)
    setMenuPosition({
      top: rect.bottom + 4,
      left,
      minWidth,
    })
  }

  useLayoutEffect(() => {
    if (!open || disabled) {
      setMenuPosition(null)
      return
    }
    updateMenuPosition()
    window.addEventListener("resize", updateMenuPosition)
    window.addEventListener("scroll", updateMenuPosition, true)
    return () => {
      window.removeEventListener("resize", updateMenuPosition)
      window.removeEventListener("scroll", updateMenuPosition, true)
    }
  }, [open, disabled, align])

  useEffect(() => {
    if (!open) return

    function handlePointerDown(event: globalThis.MouseEvent) {
      const target = event.target as Node
      if (containerRef.current?.contains(target)) return
      if (menuRef.current?.contains(target)) return
      setOpen(false)
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }

    document.addEventListener("mousedown", handlePointerDown)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("mousedown", handlePointerDown)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [open])

  function handleTriggerClick(event: React.MouseEvent<HTMLButtonElement>) {
    if (stopPropagation) event.stopPropagation()
    if (disabled) return
    setOpen(!open)
  }

  const menu =
    open && menuPosition ? (
      <div
        ref={menuRef}
        role="menu"
        className={cn(UI_DROPDOWN_MENU, menuClassName)}
        style={{
          top: menuPosition.top,
          left: menuPosition.left,
          minWidth: menuPosition.minWidth,
        }}
      >
        {items.map((item) =>
          item.kind === "divider" ? (
            <hr
              key={item.id}
              role="separator"
              className="my-1 border-0 border-t border-[color:var(--tt-border)]"
            />
          ) : (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={(event) => {
                event.stopPropagation()
                if (item.disabled || !item.onSelect) return
                item.onSelect()
                setOpen(false)
              }}
              className={cn(
                item.disabled
                  ? UI_DROPDOWN_ITEM_DISABLED
                  : item.variant === "danger"
                    ? UI_DROPDOWN_ITEM_DANGER
                    : UI_DROPDOWN_ITEM,
                "disabled:opacity-100"
              )}
            >
              {item.label}
            </button>
          )
        )}
      </div>
    ) : null

  return (
    <div ref={containerRef} className={`relative inline-flex ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleTriggerClick}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ariaLabel}
        className={cn(
          "inline-flex items-center justify-center disabled:opacity-50",
          triggerButtonClassName
        )}
      >
        {trigger}
      </button>

      {typeof document !== "undefined" && menu
        ? createPortal(menu, document.body)
        : null}
    </div>
  )
}

/** Reserved for future follow-relationship actions (Mute, Block, etc.). */
export const FOLLOW_RELATIONSHIP_FUTURE_MENU_ITEMS: DropdownMenuItem[] = []
