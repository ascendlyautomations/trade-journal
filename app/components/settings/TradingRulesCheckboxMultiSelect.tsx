"use client"

import { useEffect, useId, useRef, useState } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/app/components/ui"
import { SETTINGS_V2_INPUT } from "@/app/components/settings/settingsV2Chrome"

export type TradingRulesMultiSelectOption = {
  value: string
  label: string
}

type Props = {
  options: readonly TradingRulesMultiSelectOption[]
  selected: readonly string[]
  onChange: (next: string[]) => void
  disabled?: boolean
  placeholder?: string
  emptySelectionLabel?: string
  className?: string
  testId?: string
}

function defaultTriggerLabel(
  selected: readonly string[],
  options: readonly TradingRulesMultiSelectOption[],
  emptySelectionLabel: string
): string {
  if (selected.length === 0) return emptySelectionLabel
  const labels = options
    .filter((o) => selected.includes(o.value))
    .map((o) => o.label)
  if (labels.length <= 2) return labels.join(", ")
  return `${labels.slice(0, 2).join(", ")} +${labels.length - 2}`
}

/** Checkbox menu that stays open while toggling options (Trading Rules). */
export default function TradingRulesCheckboxMultiSelect({
  options,
  selected,
  onChange,
  disabled,
  placeholder = "Select…",
  emptySelectionLabel = "None selected",
  className,
  testId,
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

  const triggerText =
    selected.length === 0
      ? placeholder
      : defaultTriggerLabel(selected, options, emptySelectionLabel)

  return (
    <div
      ref={rootRef}
      className={cn("tt-settings-v2-trading-rules-multi-select", className)}
      data-testid={testId}
    >
      <button
        type="button"
        className={cn(
          SETTINGS_V2_INPUT,
          "tt-settings-v2-trading-rules-multi-select__trigger"
        )}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="min-w-0 flex-1 truncate text-left">{triggerText}</span>
        <ChevronDown
          className={cn(
            "tt-settings-v2-trading-rules-multi-select__chevron",
            open && "is-open"
          )}
          aria-hidden
        />
      </button>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-multiselectable
          className="tt-settings-v2-trading-rules-multi-select__menu"
        >
          {options.map((option) => {
            const checked = selected.includes(option.value)
            return (
              <li key={option.value} role="option" aria-selected={checked}>
                <label className="tt-settings-v2-trading-rules-multi-select__option">
                  <input
                    type="checkbox"
                    className="tt-settings-v2-trading-rules-multi-select__checkbox"
                    checked={checked}
                    disabled={disabled}
                    onChange={() => {
                      const next = checked
                        ? selected.filter((v) => v !== option.value)
                        : [...selected, option.value]
                      onChange(next)
                    }}
                  />
                  <span>{option.label}</span>
                </label>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}