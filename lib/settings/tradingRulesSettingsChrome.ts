import type { TradingRulesFieldInfoKey } from "@/lib/analytics/tradingRulesFieldInfo"
import {
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_BTN_SECONDARY,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CHIP,
  SETTINGS_V2_EMPTY,
  SETTINGS_V2_ERROR,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_INPUT,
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
    input: v2 ? SETTINGS_V2_INPUT : LEGACY_INPUT,
    buttonSecondary: v2 ? SETTINGS_V2_BTN_SECONDARY : LEGACY_BUTTON,
    buttonPrimary: v2 ? SETTINGS_V2_BTN_PRIMARY : LEGACY_PRIMARY_BTN,
    section: v2 ? `${SETTINGS_V2_CARD} space-y-4 p-5` : LEGACY_SECTION,
    sectionTitle: v2 ? SETTINGS_V2_GROUP_TITLE : LEGACY_SECTION_TITLE,
    saveBar: v2
      ? `${SETTINGS_V2_CARD} flex flex-wrap items-center justify-between gap-3 px-4 py-3`
      : LEGACY_SAVE_BAR,
    lede: v2 ? "tt-settings-v2-section-lede m-0" : LEGACY_LEDE,
    error: v2 ? SETTINGS_V2_ERROR : LEGACY_ERROR,
    loading: v2 ? SETTINGS_V2_EMPTY : LEGACY_LOADING,
    chipBase: v2 ? SETTINGS_V2_CHIP : LEGACY_BUTTON,
    chipSelected: v2
      ? `${SETTINGS_V2_CHIP} border-[var(--tt-accent)] bg-[color-mix(in_srgb,var(--tt-accent)_12%,transparent)] text-[var(--tt-text)]`
      : "rounded-xl border border-blue-400/70 bg-blue-500/15 px-3 py-2 text-left text-sm text-white",
    chipUnselected: v2
      ? SETTINGS_V2_CHIP
      : "rounded-xl border border-white/10 px-3 py-2 text-left text-sm text-gray-200 hover:bg-white/10",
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