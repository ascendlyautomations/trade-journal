"use client"

import { useEffect, useId, useRef, useState } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/app/components/ui/cn"
import {
  CREATE_V2_FIELD_CONTROL_CLASS,
  CREATE_V2_PORTAL_MENU_CLASS,
} from "@/lib/createFormUi"

type Option = { value: string; label: string }

type Props = {
  options: readonly Option[]
  selected: readonly string[]
  maxSelected: number
  onChange: (next: string[]) => void
  disabled?: boolean
  placeholder?: string
}

function triggerLabel(
  selected: readonly string[],
  options: readonly Option[],
  maxSelected: number,
  placeholder: string
): string {
  if (selected.length === 0) return placeholder
  const labels = options
    .filter((o) => selected.includes(o.value))
    .map((o) => o.label)
  const preview =
    labels.length <= 2
      ? labels.join(", ")
      : `${labels.slice(0, 2).join(", ")} +${labels.length - 2}`
  return `${preview} (${selected.length}/${maxSelected})`
}

/** Checkbox tag picker — stays open while selecting; enforces max in parent onChange. */
export default function TradeRoomDiscoveryTagsMultiSelect({
  options,
  selected,
  maxSelected,
  onChange,
  disabled,
  placeholder = "Select discovery tags…",
}: Props) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = useId()

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", onPointerDown)
    return () => document.removeEventListener("mousedown", onPointerDown)
  }, [open])

  const text = triggerLabel(selected, options, maxSelected, placeholder)

  return (
    <div ref={rootRef} className="relative w-full min-w-0">
      <button
        type="button"
        className={cn(
          CREATE_V2_FIELD_CONTROL_CLASS,
          "flex w-full min-w-0 items-center justify-between gap-2 text-left"
        )}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="min-w-0 flex-1 truncate">{text}</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-[color:var(--tt-text-muted)] transition-transform",
            open && "rotate-180"
          )}
          aria-hidden
        />
      </button>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-multiselectable
          className={cn(
            "absolute left-0 right-0 z-[80] mt-1 max-h-52 overflow-y-auto rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] py-1 shadow-lg",
            CREATE_V2_PORTAL_MENU_CLASS
          )}
        >
          {options.map((option) => {
            const checked = selected.includes(option.value)
            const atMax = selected.length >= maxSelected && !checked
            return (
              <li key={option.value} role="option" aria-selected={checked}>
                <label
                  className={cn(
                    "flex cursor-pointer items-center gap-2 px-3 py-2 text-sm text-[color:var(--tt-text)] hover:bg-[color:var(--tt-surface-hover)]",
                    atMax && "cursor-not-allowed opacity-50"
                  )}
                >
                  <input
                    type="checkbox"
                    className="shrink-0 rounded border-[color:var(--tt-border)]"
                    checked={checked}
                    disabled={disabled || atMax}
                    onChange={() => {
                      const next = checked
                        ? selected.filter((v) => v !== option.value)
                        : [...selected, option.value]
                      if (next.length > maxSelected) return
                      onChange(next)
                    }}
                  />
                  <span className="min-w-0">{option.label}</span>
                </label>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}