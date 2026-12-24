"use client"

import CustomSelect from "@/app/components/CustomSelect"
import MobileWebBottomSheet from "@/app/components/mobile/MobileWebBottomSheet"
import { MOBILE_WEB_SECTION_LABEL } from "@/lib/mobileWebDesignStandards"
import { SELECT_FILTER_TRIGGER_CLASS } from "@/lib/accountDropdownStyles"
import type { PsychologyAnalyticsScopePrefs } from "@/lib/psychology/psychologyAnalyticsScopePrefs"

const MODE_OPTIONS = [
  { label: "All modes", value: "all" },
  { label: "Live", value: "live" },
  { label: "Funded", value: "funded" },
  { label: "Eval", value: "eval" },
] as const

type Props = {
  open: boolean
  onClose: () => void
  prefs: PsychologyAnalyticsScopePrefs
  onPrefsChange: (prefs: PsychologyAnalyticsScopePrefs) => void
  timeframeLabel: string
  onOpenTimeframe: () => void
  scopeLabel?: string | null
}

export default function MobileWebPsychologyFilterSheet({
  open,
  onClose,
  prefs,
  onPrefsChange,
  timeframeLabel,
  onOpenTimeframe,
  scopeLabel,
}: Props) {
  return (
    <MobileWebBottomSheet
      open={open}
      onClose={onClose}
      title="Psychology scope"
      titleId="mobile-web-psychology-filter-title"
    >
      <div className="space-y-5">
        <section>
          <h3 className={`mb-2 ${MOBILE_WEB_SECTION_LABEL}`}>Mode</h3>
          <CustomSelect
            value={prefs.accountTypeFilter}
            onChange={(value) =>
              onPrefsChange({ ...prefs, accountTypeFilter: value })
            }
            className="w-full"
            triggerClassName={SELECT_FILTER_TRIGGER_CLASS}
            options={[...MODE_OPTIONS]}
          />
        </section>
        <section>
          <h3 className={`mb-2 ${MOBILE_WEB_SECTION_LABEL}`}>Timeframe</h3>
          <button
            type="button"
            className={`${SELECT_FILTER_TRIGGER_CLASS} tt-mobile-web-hit-y flex w-full items-center justify-between text-left`}
            onClick={() => {
              onClose()
              onOpenTimeframe()
            }}
          >
            <span className="truncate">{timeframeLabel}</span>
          </button>
        </section>
        {scopeLabel ? (
          <p className="text-sm text-[color:var(--tt-text-secondary)]">
            <span className="text-[color:var(--tt-text-muted)]">Scope:</span>{" "}
            <span className="font-medium">{scopeLabel}</span>
          </p>
        ) : null}
      </div>
    </MobileWebBottomSheet>
  )
}