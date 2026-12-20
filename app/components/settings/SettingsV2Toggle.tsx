"use client"

type SettingsV2ToggleProps = {
  label: string
  description?: string
  checked: boolean
  disabled?: boolean
  onChange: (next: boolean) => void
  /** Privacy panel immediate on/off; default switch control */
  variant?: "switch" | "button"
  buttonBusyLabel?: string
  /** Denser row (e.g. Trading Rules clusters) */
  compact?: boolean
  /** Visually hide label when a parent field supplies it */
  hideLabel?: boolean
}

export default function SettingsV2Toggle({
  label,
  description,
  checked,
  disabled,
  onChange,
  variant = "switch",
  buttonBusyLabel,
  compact = false,
  hideLabel = false,
}: SettingsV2ToggleProps) {
  if (variant === "button") {
    return (
      <div className="flex flex-col gap-3 rounded-[var(--tt-radius-md,0.75rem)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="tt-settings-v2-toggle-label">{label}</p>
          {description ? (
            <p className="tt-settings-v2-toggle-desc">{description}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => onChange(!checked)}
          disabled={disabled}
          aria-pressed={checked}
          className="tt-settings-v2-btn-secondary shrink-0 px-5 disabled:opacity-50"
        >
          {disabled && buttonBusyLabel ? buttonBusyLabel : checked ? "On" : "Off"}
        </button>
      </div>
    )
  }

  return (
    <div
      className={`tt-settings-v2-toggle-row${compact ? " tt-settings-v2-toggle-row--compact" : ""}${disabled ? " opacity-45" : ""}`}
    >
      <div className={`min-w-0 flex-1${hideLabel ? " sr-only" : ""}`}>
        <p className="tt-settings-v2-toggle-label">{label}</p>
        {description ? (
          <p className="tt-settings-v2-toggle-desc">{description}</p>
        ) : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="tt-settings-v2-switch"
      >
        <span className="tt-settings-v2-switch-thumb" aria-hidden />
      </button>
    </div>
  )
}