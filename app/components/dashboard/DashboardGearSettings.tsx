"use client"

import type { Dispatch, SetStateAction } from "react"
import type { GearDraftState } from "./dashboardGearTypes"
import {
  DASHBOARD_GEAR_SECTION_TITLE,
  finalizeDrawdownLimitInput,
  formatDrawdownLimitForDisplay,
  sanitizeDrawdownLimitInput,
} from "./dashboardGearUtils"
import { DASHBOARD_MOBILE_GEAR_BTN_CLASS } from "./dashboardHeaderMobileUi"
import ActionButton from "@/app/components/ui/ActionButton"
import { Settings } from "lucide-react"
import { dashV2BtnGhost } from "@/app/components/dashboard/v2/dashboardV2Styles"

export type DashboardGearSettingsProps = {
  presentation?: "legacy" | "v2"
  showControls: boolean
  onToggleShowControls: () => void
  gearDraft: GearDraftState | null
  setGearDraft: Dispatch<SetStateAction<GearDraftState | null>>
  ddInputFocused: boolean
  setDdInputFocused: (focused: boolean) => void
  savingGearSettings: boolean
  hasUser: boolean
  onSaveGear: () => void
  onCancelGear: () => void
  /**
   * When true, render preferences form only (no gear button / popup).
   * Used by the native Dashboard filter sheet.
   */
  embedded?: boolean
}

export function DashboardEquityDrawdownFields({
  gearDraft,
  setGearDraft,
  ddInputFocused,
  setDdInputFocused,
  hasUser,
  livePersonalDrawdown,
  inputId = "dashboard-max-dd",
}: {
  gearDraft: GearDraftState | null
  setGearDraft: Dispatch<SetStateAction<GearDraftState | null>>
  ddInputFocused: boolean
  setDdInputFocused: (focused: boolean) => void
  hasUser: boolean
  livePersonalDrawdown: boolean
  inputId?: string
}) {
  if (!gearDraft) {
    return <p className="text-xs text-gray-400">Loading…</p>
  }

  return (
    <div className="rounded-lg border border-white/10 bg-black/25 p-3">
      <p className={DASHBOARD_GEAR_SECTION_TITLE}>Drawdown floor</p>
      <p className="mt-1 text-[11px] leading-snug text-gray-400">
        {livePersonalDrawdown
          ? "Personal drawdown for this Live account (informational floor on the equity curve). Leave blank to clear."
          : "Profile-wide max drawdown reference when no single Live account is selected. Leave blank for no limit."}
      </p>
      {livePersonalDrawdown ? (
        <div className="mt-2 flex gap-2">
          {(["fixed", "trailing"] as const).map((type) => (
            <button
              key={type}
              type="button"
              disabled={!hasUser}
              onClick={() =>
                setGearDraft((d) => (d ? { ...d, liveDrawdownType: type } : d))
              }
              className={`flex-1 rounded-lg border px-2 py-2 text-xs font-medium capitalize transition disabled:opacity-50 ${
                gearDraft.liveDrawdownType === type
                  ? "border-blue-400/60 bg-blue-500/20 text-blue-100"
                  : "border-white/10 bg-black/20 text-gray-300 hover:bg-white/5"
              }`}
            >
              {type === "fixed" ? "Fixed" : "Trailing"}
            </button>
          ))}
        </div>
      ) : null}
      <label htmlFor={inputId} className="sr-only">
        Max drawdown limit
      </label>
      <input
        id={inputId}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="$0"
        disabled={!hasUser}
        value={formatDrawdownLimitForDisplay(
          gearDraft.drawdownLimit,
          ddInputFocused
        )}
        onFocus={() => setDdInputFocused(true)}
        onBlur={() => {
          setDdInputFocused(false)
          setGearDraft((d) =>
            d
              ? {
                  ...d,
                  drawdownLimit: finalizeDrawdownLimitInput(d.drawdownLimit),
                }
              : d
          )
        }}
        onChange={(e) => {
          const next = sanitizeDrawdownLimitInput(e.target.value)
          setGearDraft((d) => (d ? { ...d, drawdownLimit: next } : d))
        }}
        className="mt-2 w-full rounded-lg border border-white/10 bg-[#020617] px-3 py-2 text-sm text-white tabular-nums placeholder:text-gray-400 focus:border-blue-400/50 focus:outline-none focus:ring-1 focus:ring-blue-400/40 disabled:opacity-50"
      />
    </div>
  )
}

function PreferencesForm({
  gearDraft,
  setGearDraft,
  ddInputFocused,
  setDdInputFocused,
  savingGearSettings,
  hasUser,
  onSaveGear,
  onCancelGear,
  inputId = "dashboard-max-dd",
  livePersonalDrawdown = false,
  formPresentation = "legacy",
}: {
  gearDraft: GearDraftState | null
  setGearDraft: Dispatch<SetStateAction<GearDraftState | null>>
  ddInputFocused: boolean
  setDdInputFocused: (focused: boolean) => void
  savingGearSettings: boolean
  hasUser: boolean
  onSaveGear: () => void
  onCancelGear: () => void
  inputId?: string
  livePersonalDrawdown?: boolean
  formPresentation?: "legacy" | "v2"
}) {
  const v2 = formPresentation === "v2"
  const sectionBox = v2
    ? "mb-3 space-y-2 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-3"
    : "mb-3 space-y-2 rounded-lg border border-white/10 bg-black/25 p-3"
  const labelClass = v2
    ? "flex cursor-pointer items-center justify-between gap-2 text-sm text-[color:var(--tt-text-secondary)]"
    : "flex cursor-pointer items-center justify-between gap-2 text-sm text-gray-200"
  const footerBorder = v2
    ? "mt-1 border-t border-[color:var(--tt-border)] pt-3"
    : "mt-1 border-t border-white/10 pt-3"
  const cancelBtn = v2
    ? "flex-1 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] py-2.5 text-sm font-medium text-[color:var(--tt-text-secondary)] transition hover:bg-[color:var(--tt-surface-hover)] disabled:opacity-50"
    : "flex-1 rounded-lg border border-white/15 bg-white/5 py-2.5 text-sm font-medium text-gray-200 transition hover:bg-white/10 disabled:opacity-50"
  const hintClass = v2
    ? "mt-2 text-center text-[10px] text-[color:var(--tt-text-muted)]"
    : "mt-2 text-center text-[10px] text-gray-400"

  if (!gearDraft) {
    return (
      <p
        className={
          v2
            ? "text-xs text-[color:var(--tt-text-muted)]"
            : "text-xs text-gray-400"
        }
      >
        Loading…
      </p>
    )
  }

  return (
    <>
      <div className={sectionBox}>
        <p className={DASHBOARD_GEAR_SECTION_TITLE}>Display</p>
        <label className={labelClass}>
          <span>Performance charts</span>
          <input
            type="checkbox"
            className="accent-blue-500"
            checked={gearDraft.showEquity && gearDraft.showDrawdown}
            onChange={(e) => {
              const on = e.target.checked
              setGearDraft((d) =>
                d ? { ...d, showEquity: on, showDrawdown: on } : d
              )
            }}
          />
        </label>
        <label className={labelClass}>
          <span>Insights overview</span>
          <input
            type="checkbox"
            className="accent-blue-500"
            checked={gearDraft.showInsights}
            onChange={() =>
              setGearDraft((d) =>
                d ? { ...d, showInsights: !d.showInsights } : d
              )
            }
          />
        </label>
        <label className={labelClass}>
          <span>Session chart</span>
          <input
            type="checkbox"
            className="accent-blue-500"
            checked={gearDraft.showSessions}
            onChange={() =>
              setGearDraft((d) =>
                d ? { ...d, showSessions: !d.showSessions } : d
              )
            }
          />
        </label>
        <label className={labelClass}>
          <span>Setups & behavior tips</span>
          <input
            type="checkbox"
            className="accent-blue-500"
            checked={
              gearDraft.showBestSetup &&
              gearDraft.showWorstSetup &&
              gearDraft.showWarnings
            }
            onChange={(e) => {
              const on = e.target.checked
              setGearDraft((d) =>
                d
                  ? {
                      ...d,
                      showBestSetup: on,
                      showWorstSetup: on,
                      showWarnings: on,
                    }
                  : d
              )
            }}
          />
        </label>
      </div>

      <DashboardEquityDrawdownFields
        gearDraft={gearDraft}
        setGearDraft={setGearDraft}
        ddInputFocused={ddInputFocused}
        setDdInputFocused={setDdInputFocused}
        hasUser={hasUser}
        livePersonalDrawdown={livePersonalDrawdown}
        inputId={inputId}
      />

      <div className={footerBorder}>
        <div className="flex gap-2">
          <ActionButton
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onSaveGear()
            }}
            disabled={!hasUser}
            syncing={savingGearSettings}
            syncingLabel="Saving…"
            className="flex-1 rounded-lg bg-blue-500 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-blue-500"
          >
            Save
          </ActionButton>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onCancelGear()
            }}
            disabled={savingGearSettings}
            className={cancelBtn}
          >
            Cancel
          </button>
        </div>
        <p className={hintClass}>
          Save applies defaults, display options, and your drawdown limit.
        </p>
      </div>
    </>
  )
}

export default function DashboardGearSettings({
  presentation = "legacy",
  showControls,
  onToggleShowControls,
  gearDraft,
  setGearDraft,
  ddInputFocused,
  setDdInputFocused,
  savingGearSettings,
  hasUser,
  onSaveGear,
  onCancelGear,
  embedded = false,
}: DashboardGearSettingsProps) {
  if (embedded) {
    return (
      <div className="dashboard-controls">
        <p className="mb-3 border-b border-white/10 pb-2 text-sm font-semibold text-white">
          Dashboard preferences
        </p>
        <PreferencesForm
          gearDraft={gearDraft}
          setGearDraft={setGearDraft}
          ddInputFocused={ddInputFocused}
          setDdInputFocused={setDdInputFocused}
          savingGearSettings={savingGearSettings}
          hasUser={hasUser}
          onSaveGear={onSaveGear}
          onCancelGear={onCancelGear}
          inputId="dashboard-max-dd-native"
          livePersonalDrawdown={gearDraft?.livePersonalDrawdown ?? false}
        />
      </div>
    )
  }

  const isV2 = presentation === "v2"

  return (
    <div className="relative z-[100] shrink-0 dashboard-controls">
      <button
        type="button"
        onClick={onToggleShowControls}
        className={isV2 ? dashV2BtnGhost : DASHBOARD_MOBILE_GEAR_BTN_CLASS}
        aria-label="Dashboard settings"
        aria-expanded={showControls}
      >
        {isV2 ? (
          <>
            <Settings className="h-4 w-4 shrink-0" aria-hidden />
            <span>Settings</span>
          </>
        ) : (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        )}
      </button>

      {showControls ? (
        <div
          className={
            isV2
              ? "tt-dash-v2-gear-panel absolute right-0 top-full z-[100] mt-2 w-[min(22.5rem,calc(100vw-1.5rem))] max-h-[min(85vh,36rem)] overflow-y-auto rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-4 shadow-[var(--tt-shadow-elevated)]"
              : "tt-pres-overlay-popover absolute right-0 top-full z-[100] mt-2 w-[min(22rem,calc(100vw-1.5rem))] max-h-[min(85vh,36rem)] overflow-y-auto rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-4 shadow-[var(--tt-shadow-elevated)]"
          }
        >
          <p
            className={
              isV2
                ? "mb-3 border-b border-[color:var(--tt-border)] pb-2 text-sm font-semibold text-[color:var(--tt-text)]"
                : "mb-3 border-b border-[color:var(--tt-border)] pb-2 text-sm font-semibold text-[color:var(--tt-text)]"
            }
          >
            Dashboard preferences
          </p>
          <PreferencesForm
            gearDraft={gearDraft}
            setGearDraft={setGearDraft}
            ddInputFocused={ddInputFocused}
            setDdInputFocused={setDdInputFocused}
            savingGearSettings={savingGearSettings}
            hasUser={hasUser}
            onSaveGear={onSaveGear}
            onCancelGear={onCancelGear}
            formPresentation={isV2 ? "v2" : "legacy"}
            livePersonalDrawdown={gearDraft?.livePersonalDrawdown ?? false}
          />
        </div>
      ) : null}
    </div>
  )
}
