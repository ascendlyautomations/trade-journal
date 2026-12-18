import type { TradingRulesFieldInfoKey } from "@/lib/analytics/tradingRulesFieldInfo"
import {
  SETTINGS_V2_BODY,
  SETTINGS_V2_BODY_MUTED,
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_CALLOUT,
  SETTINGS_V2_CALLOUT_WARNING,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD,
  SETTINGS_V2_CARD_PAD_COMPACT,
  SETTINGS_V2_CHIP,
  SETTINGS_V2_EMPTY,
  SETTINGS_V2_ERROR,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_HELP,
  SETTINGS_V2_INPUT,
  SETTINGS_V2_LIST_ROW_SUB,
  SETTINGS_V2_PROFILE_CARD,
  SETTINGS_V2_PROFILE_COLUMNS,
  SETTINGS_V2_PROFILE_COLUMNS_FLUSH,
  SETTINGS_V2_PROFILE_FOOTER,
  SETTINGS_V2_PROFILE_FORM,
  SETTINGS_V2_PROFILE_INLINE_ACTIONS,
  SETTINGS_V2_PROFILE_INPUT,
  SETTINGS_V2_PROFILE_PANEL_SECTION,
  SETTINGS_V2_PROFILE_SECTION_HEADING,
  SETTINGS_V2_TOGGLE_STACK,
} from "@/app/components/settings/settingsV2Chrome"

export type TradingRulesPresentation = "legacy" | "settings-v2"

const LEGACY_INPUT =
  "w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white outline-none focus:border-blue-400/60"
const LEGACY_BUTTON =
  "rounded-lg border border-white/10 px-3 py-1.5 text-xs text-gray-200 hover:bg-white/10 disabled:opacity-40"
const LEGACY_PRIMARY_BTN =
  "rounded-lg border border-blue-400/50 bg-blue-500/20 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-500/30 disabled:opacity-40"
const LEGACY_SECTION = "space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5"
const LEGACY_SECTION_TITLE = "text-sm font-semibold text-blue-100"
const LEGACY_SAVE_BAR =
  "flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/30 px-4 py-3"
const LEGACY_LEDE = "text-sm leading-6 text-gray-300"
const LEGACY_ERROR =
  "rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200"
const LEGACY_LOADING = "text-sm text-gray-400"

export function tradingRulesChrome(presentation: TradingRulesPresentation) {
  const v2 = presentation === "settings-v2"
  return {
    input: v2 ? `${SETTINGS_V2_INPUT} ${SETTINGS_V2_PROFILE_INPUT}` : LEGACY_INPUT,
    buttonSecondary: v2 ? `${SETTINGS_V2_BTN_SECONDARY} px-3 py-1.5 text-xs` : LEGACY_BUTTON,
    buttonPrimary: v2 ? `${SETTINGS_V2_BTN_PRIMARY} px-3 py-2 text-sm` : LEGACY_PRIMARY_BTN,
    outerShell: v2
      ? `${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD_COMPACT} ${SETTINGS_V2_PROFILE_CARD} ${SETTINGS_V2_PROFILE_FORM}`
      : "",
    section: v2 ? "tt-settings-v2-trading-rules-section min-w-0" : LEGACY_SECTION,
    panelSection: v2 ? SETTINGS_V2_PROFILE_PANEL_SECTION : "",
    sectionTitle: v2 ? SETTINGS_V2_PROFILE_SECTION_HEADING : LEGACY_SECTION_TITLE,
    sectionFields: v2 ? "tt-settings-v2-trading-rules-fields" : "space-y-4",
    columns: v2
      ? `${SETTINGS_V2_PROFILE_COLUMNS} ${SETTINGS_V2_PROFILE_COLUMNS_FLUSH}`
      : "",
    numGrid: v2 ? "tt-settings-v2-trading-rules-num-grid" : "",
    saveBar: v2
      ? `${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD} flex flex-wrap items-center justify-between gap-3`
      : LEGACY_SAVE_BAR,
    saveFooter: v2 ? SETTINGS_V2_PROFILE_FOOTER : LEGACY_SAVE_BAR,
    saveFooterActions: v2 ? SETTINGS_V2_PROFILE_INLINE_ACTIONS : "flex flex-wrap gap-2",
    saveBarMessage: v2 ? SETTINGS_V2_BODY_MUTED : "text-sm text-gray-300",
    lede: v2 ? "sr-only" : LEGACY_LEDE,
    inputCompact: v2 ? `${SETTINGS_V2_INPUT} ${SETTINGS_V2_PROFILE_INPUT}` : "",
    toggleStack: v2 ? SETTINGS_V2_TOGGLE_STACK : "",
    error: v2 ? SETTINGS_V2_ERROR : LEGACY_ERROR,
    inlineError: v2
      ? `${SETTINGS_V2_HELP} tt-settings-v2-help--warn`
      : "block text-xs text-red-300",
    unitLabel: v2 ? `text-xs ${SETTINGS_V2_BODY_MUTED}` : "text-xs text-gray-400",
    bodyMuted: v2 ? SETTINGS_V2_BODY_MUTED : "text-xs leading-5 text-gray-400",
    body: v2 ? SETTINGS_V2_BODY : "text-sm text-gray-300",
    chipDescription: v2 ? `block text-xs ${SETTINGS_V2_BODY_MUTED}` : "block text-xs text-gray-400",
    checkboxRow: v2
      ? `flex items-center gap-2 text-sm ${SETTINGS_V2_BODY}`
      : "flex items-center gap-2 text-sm text-gray-200",
    templatePending: v2
      ? `${SETTINGS_V2_CALLOUT} ${SETTINGS_V2_CALLOUT_WARNING} space-y-3`
      : "space-y-3 rounded-lg border border-amber-400/30 bg-amber-400/5 p-3",
    templatePendingTitle: v2
      ? `text-sm font-semibold ${SETTINGS_V2_BODY}`
      : "text-sm font-semibold text-amber-100",
    templatePendingFoot: v2
      ? `text-[10px] ${SETTINGS_V2_BODY_MUTED}`
      : "text-[10px] text-gray-500",
    loading: v2 ? SETTINGS_V2_EMPTY : LEGACY_LOADING,
    chipBase: v2 ? SETTINGS_V2_CHIP : LEGACY_BUTTON,
    chipSelected: v2
      ? `${SETTINGS_V2_CHIP} border-[var(--tt-accent)] bg-[color-mix(in_srgb,var(--tt-accent)_12%,transparent)] text-[var(--tt-text)]`
      : "rounded-xl border border-blue-400/70 bg-blue-500/15 px-3 py-2 text-left text-sm text-white",
    chipUnselected: v2
      ? `${SETTINGS_V2_CHIP} text-left`
      : "rounded-xl border border-white/10 px-3 py-2 text-left text-sm text-gray-200 hover:bg-white/10",
    listRowSub: v2 ? SETTINGS_V2_LIST_ROW_SUB : "text-xs text-gray-400",
    sessionChipSelected: v2
      ? `${SETTINGS_V2_CHIP} border-[var(--tt-accent)] bg-[color-mix(in_srgb,var(--tt-accent)_12%,transparent)] text-[var(--tt-text)]`
      : "rounded-full border border-blue-400/70 bg-blue-500/15 px-3 py-1.5 text-sm text-white",
    sessionChipUnselected: v2
      ? `${SETTINGS_V2_CHIP} rounded-full`
      : "rounded-full border border-white/10 px-3 py-1.5 text-sm text-gray-200",
    stack: v2 ? "space-y-5" : "space-y-6",
  }
}

export type RulesFieldProps = {
  presentation: TradingRulesPresentation
  label: string
  description: string
  infoKey?: TradingRulesFieldInfoKey
  children: import("react").ReactNode
}