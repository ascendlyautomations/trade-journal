"use client"

import type { ReactNode, RefObject } from "react"

type ActivityV2WorkspaceProps = {
  columnRef: RefObject<HTMLDivElement | null>
  isNativeIos: boolean
  prefsEligible: boolean
  prefs: ReactNode
  children: ReactNode
}

/** Option C layout — timeline + optional preferences rail by column width. */
export default function ActivityV2Workspace({
  columnRef,
  isNativeIos,
  prefsEligible,
  prefs,
  children,
}: ActivityV2WorkspaceProps) {
  const prefsHidden = !prefsEligible || isNativeIos || !prefs

  return (
    <div
      ref={columnRef}
      data-tt-activity-column
      className="tt-activity-v2-column tt-activity-v2-column-inner w-full min-w-0"
    >
      <div data-tt-activity-workspace className="tt-activity-v2-workspace">
        <div
          data-tt-activity-main
          className="tt-activity-v2-main tt-activity-v2-stack"
        >
          {children}
        </div>
        {prefs ? (
          <aside
            data-tt-activity-prefs
            className={`tt-activity-v2-prefs${
              prefsHidden ? " tt-activity-v2-prefs--hidden" : ""
            }`}
            aria-hidden={prefsHidden ? true : undefined}
          >
            {prefsHidden ? null : (
              <div className="tt-activity-v2-prefs-card">{prefs}</div>
            )}
          </aside>
        ) : null}
      </div>
    </div>
  )
}