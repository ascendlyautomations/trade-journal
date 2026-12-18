"use client"

import { useEffect, useId, useRef, useState } from "react"
import { MoreHorizontal } from "lucide-react"
import { SETTINGS_V2_BTN_SECONDARY } from "@/app/components/settings/settingsV2Chrome"

export type SettingsV2ActionsMenuItem = {
  id: string
  label: string
  onSelect: () => void
  disabled?: boolean
  tone?: "default" | "destructive" | "success"
}

type Props = {
  items: SettingsV2ActionsMenuItem[]
  ariaLabel: string
}

export default function SettingsV2ActionsMenu({ items, ariaLabel }: Props) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onPointerDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="tt-settings-v2-actions-menu relative shrink-0">
      <button
        type="button"
        className={`${SETTINGS_V2_BTN_SECONDARY} tt-settings-v2-actions-menu__trigger px-2 py-1.5`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={ariaLabel}
        onClick={() => setOpen((value) => !value)}
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden />
      </button>
      {open ? (
        <ul
          id={menuId}
          role="menu"
          className="tt-settings-v2-actions-menu__panel"
        >
          {items.map((item) => (
            <li key={item.id} role="none">
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled}
                className={`tt-settings-v2-actions-menu__item${
                  item.tone === "destructive"
                    ? " tt-settings-v2-actions-menu__item--destructive"
                    : item.tone === "success"
                      ? " tt-settings-v2-actions-menu__item--success"
                      : ""
                }`}
                onClick={() => {
                  setOpen(false)
                  item.onSelect()
                }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}