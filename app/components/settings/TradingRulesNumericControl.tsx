"use client"

import { RotateCcw } from "lucide-react"
import type { TradingRulesPresentation } from "@/lib/settings/tradingRulesSettingsChrome"
import { tradingRulesChrome } from "@/lib/settings/tradingRulesSettingsChrome"

type Props = {
  presentation: TradingRulesPresentation
  unit: string
  value: string
  disabled?: boolean
  resetDisabled?: boolean
  resetLabel: string
  inputMode?: "decimal" | "numeric"
  onValueChange: (next: string) => void
  onBlur: () => void
  onReset: () => void
  error?: string | null
}

export default function TradingRulesNumericControl({
  presentation,
  unit,
  value,
  disabled,
  resetDisabled,
  resetLabel,
  inputMode = "decimal",
  onValueChange,
  onBlur,
  onReset,
  error,
}: Props) {
  const chrome = tradingRulesChrome(presentation)
  const v2 = presentation === "settings-v2"

  if (!v2) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <input
          className={chrome.input}
          style={{ maxWidth: 180 }}
          inputMode={inputMode}
          value={value}
          disabled={disabled}
          onChange={(event) => onValueChange(event.target.value)}
          onBlur={onBlur}
        />
        <span className={chrome.unitLabel}>{unit}</span>
        <button
          type="button"
          className={chrome.buttonSecondary}
          disabled={resetDisabled}
          onClick={onReset}
        >
          Reset
        </button>
        {error ? <span className={chrome.inlineError}>{error}</span> : null}
      </div>
    )
  }

  return (
    <div className="tt-settings-v2-trading-rules-value-row">
      <div className="tt-settings-v2-trading-rules-input-affix">
        <input
          className={chrome.input}
          inputMode={inputMode}
          value={value}
          disabled={disabled}
          onChange={(event) => onValueChange(event.target.value)}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
        />
        <span className="tt-settings-v2-trading-rules-input-affix__unit" aria-hidden>
          {unit}
        </span>
      </div>
      <button
        type="button"
        className="tt-settings-v2-icon-btn"
        disabled={resetDisabled}
        title={resetLabel}
        aria-label={resetLabel}
        onClick={onReset}
      >
        <RotateCcw className="size-4" strokeWidth={2} aria-hidden />
      </button>
      {error ? <span className={`${chrome.inlineError} tt-settings-v2-trading-rules-value-row__error`}>{error}</span> : null}
    </div>
  )
}