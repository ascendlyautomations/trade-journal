/** Trade Rooms V2 — member rows, tag chips, and section list (semantic tokens). */

export const TRADE_ROOM_V2_MEMBER_ROW_CLASS =
  "flex items-center gap-3 rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-2"

export const TRADE_ROOM_V2_TAG_CHIP_BASE =
  "rounded-full border px-2 py-0.5 text-[11px] font-medium transition disabled:opacity-50"

export const TRADE_ROOM_V2_TAG_CHIP_INACTIVE_CLASS = `${TRADE_ROOM_V2_TAG_CHIP_BASE} border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-text-muted)] hover:bg-[color:var(--tt-surface-hover)]`

export const TRADE_ROOM_V2_TAG_CHIP_ACTIVE_CLASS = `${TRADE_ROOM_V2_TAG_CHIP_BASE} tt-dash-selected border-transparent`

export const TRADE_ROOM_V2_SECTION_LIST_ROW_CLASS =
  "mb-1 flex min-h-[40px] w-full items-center rounded-lg border px-3 py-2 text-left text-sm transition"

export const TRADE_ROOM_V2_SECTION_LIST_ROW_SELECTED_CLASS = `${TRADE_ROOM_V2_SECTION_LIST_ROW_CLASS} tt-dash-selected font-medium`

export const TRADE_ROOM_V2_SECTION_LIST_ROW_IDLE_CLASS = `${TRADE_ROOM_V2_SECTION_LIST_ROW_CLASS} border-transparent text-[color:var(--tt-text-secondary)] hover:bg-[color:var(--tt-surface-hover)]`