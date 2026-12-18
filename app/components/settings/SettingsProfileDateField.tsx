"use client"

import { useRef } from "react"
import { Calendar } from "lucide-react"
import {
  canUseProgrammaticShowPicker,
  openNativeDatePicker,
  useDismissNativeTemporalField,
} from "@/app/components/ui/NativeDateInput"
import { SETTINGS_V2_PROFILE_DATE } from "@/app/components/settings/settingsV2Chrome"

type Props = {
  id: string
  value: string
  max?: string
  onChange: (value: string) => void
}

export default function SettingsProfileDateField({ id, value, max, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  useDismissNativeTemporalField(inputRef)

  return (
    <div
      className={SETTINGS_V2_PROFILE_DATE}
      onPointerDown={(e) => {
        if (e.target !== e.currentTarget) return
        const input = inputRef.current
        if (!input) return
        if (canUseProgrammaticShowPicker(input)) {
          e.preventDefault()
          openNativeDatePicker(input)
        } else {
          input.focus()
        }
      }}
    >
      <input
        ref={inputRef}
        id={id}
        type="date"
        value={value}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        className="tt-settings-v2-profile-date__input"
      />
      <button
        type="button"
        className="tt-settings-v2-profile-date__icon-btn"
        aria-label="Choose date"
        onClick={() => {
          const input = inputRef.current
          if (!input) return
          if (canUseProgrammaticShowPicker(input)) {
            openNativeDatePicker(input)
          } else {
            input.focus()
            try {
              input.click()
            } catch {
              // ignore
            }
          }
        }}
      >
        <Calendar className="h-4 w-4" strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  )
}