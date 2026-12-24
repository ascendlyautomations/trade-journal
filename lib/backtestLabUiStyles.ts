import {
  ACCOUNT_DROPDOWN_V2_FILTER_TRIGGER_CLASS,
  SELECT_MENU_CLASS,
} from "@/lib/accountDropdownStyles"

/** Shared Backtest Lab filter control classes (paired with backtestLabTheme.css). */

export const BACKTEST_LAB_FILTER_CONTROL_CLASS = "backtest-lab-filter-control"

export const BACKTEST_LAB_FILTER_LABEL_TRUNCATE_CLASS =
  "min-w-0 flex-1 truncate text-left"

export const BACKTEST_LAB_DATE_FIELD_CLASS =
  "backtest-lab-date-field tt-date-field--compact w-full min-w-0 border-0 bg-transparent p-0 shadow-none"

/** Toolbar + filter modal fields — universal V2 appearance tokens. */
export const BACKTEST_LAB_V2_DIALOG_DATE_CLASS =
  "tt-v2-input tt-mobile-web-hit-y flex h-10 w-full min-w-0 items-center rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] px-3 text-sm text-[color:var(--tt-text)]"

export const BACKTEST_LAB_V2_DIALOG_SELECT_TRIGGER =
  "tt-v2-input tt-mobile-web-hit-y flex h-10 w-full min-w-0 cursor-pointer items-center justify-between rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] px-3 text-left text-sm text-[color:var(--tt-text)] hover:bg-[color:var(--tt-surface-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tt-ring)]"

export const BACKTEST_LAB_SELECT_TRIGGER_CLASS = `${BACKTEST_LAB_FILTER_CONTROL_CLASS} flex min-w-0 cursor-pointer items-center justify-between`

export const BACKTEST_LAB_SELECT_MENU_CLASS = `backtest-lab-select-menu ${SELECT_MENU_CLASS}`

/** Mobile collapsible / legacy backtest-lab themed controls. */
export const BACKTEST_LAB_SELECT_PROPS = {
  className: "w-full min-w-0",
  triggerClassName: BACKTEST_LAB_SELECT_TRIGGER_CLASS,
  triggerLabelClassName: BACKTEST_LAB_FILTER_LABEL_TRUNCATE_CLASS,
  menuClassName: BACKTEST_LAB_SELECT_MENU_CLASS,
} as const

export const BACKTEST_LAB_TOOLBAR_ACCOUNT_SELECT_PROPS = {
  className: "h-full w-full min-h-0",
  triggerClassName: `${ACCOUNT_DROPDOWN_V2_FILTER_TRIGGER_CLASS} tt-backtest-v2-toolbar-account-trigger tt-mobile-web-hit-y h-full w-full min-h-0`,
  triggerLabelClassName: BACKTEST_LAB_FILTER_LABEL_TRUNCATE_CLASS,
  menuClassName: BACKTEST_LAB_SELECT_MENU_CLASS,
} as const

export const BACKTEST_LAB_DIALOG_SELECT_PROPS = {
  className: "w-full min-w-0",
  triggerClassName: BACKTEST_LAB_V2_DIALOG_SELECT_TRIGGER,
  triggerLabelClassName: BACKTEST_LAB_FILTER_LABEL_TRUNCATE_CLASS,
  menuClassName: BACKTEST_LAB_SELECT_MENU_CLASS,
} as const
