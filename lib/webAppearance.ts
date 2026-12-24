import {
  AUTH_ROUTE_PREFIXES,
  MARKETING_EXACT_PATHS,
  ONBOARDING_ROUTE_PREFIXES,
  PRE_CHECKOUT_ROUTE_PREFIXES,
  PUBLIC_LEGAL_EXACT_PATHS,
  isMarketingRoute,
  isPublicLegalRoute,
  isStandaloneFlowRoute,
} from "./authRoutes.ts"
import { applyCssVarsToElement } from "./webAppearance/deriveTokens.ts"
import { clearAppearanceInlineTokens } from "./webAppearance/customInlineCleanup.ts"
import { PRESET_DERIVED_APPEARANCE_VARS } from "./webAppearance/presetDerivedSnapshots.ts"
import {
  ensureDerivedAppearanceVars,
  readWebAppearancePreferences,
  writeWebAppearancePreferencesLocal,
} from "./webAppearance/preferences.ts"
import {
  parseWebAppearanceMode,
  parseWebAppearancePreferences,
  WEB_APPEARANCE_LEGACY_PRESET_ALIASES,
} from "./webAppearance/validate.ts"
import { PRESET_CUSTOM_PALETTES } from "./webAppearance/customPalette.ts"
import { WEB_APPEARANCE_MODES, type WebAppearanceMode } from "./webAppearance/types.ts"

/** Authenticated web appearance. Independent of html[data-theme]. */
export const WEB_APPEARANCES = WEB_APPEARANCE_MODES

export type WebAppearance = WebAppearanceMode

export const DEFAULT_WEB_APPEARANCE: WebAppearance = "dark"

export const WEB_APPEARANCE_STORAGE_KEY = "tt-web-appearance"

export const WEB_APPEARANCE_CHANGE_EVENT = "tt-appearance-change"

const PUBLIC_THEME_COLOR = "#0b1f3a"

const APPEARANCE_THEME_COLOR: Record<Exclude<WebAppearance, "custom">, string> = {
  dark: PRESET_CUSTOM_PALETTES.dark.page,
  light: PRESET_CUSTOM_PALETTES.light.page,
  og: PRESET_CUSTOM_PALETTES.og.page,
  rosewood: PRESET_CUSTOM_PALETTES.rosewood.page,
  evergreen: PRESET_CUSTOM_PALETTES.evergreen.page,
  mocha: PRESET_CUSTOM_PALETTES.mocha.page,
  sandstone: PRESET_CUSTOM_PALETTES.sandstone.page,
}

/** Paths that must never receive the authenticated appearance attribute. */
const APPEARANCE_OPT_OUT_EXACT = [
  ...MARKETING_EXACT_PATHS,
  ...PUBLIC_LEGAL_EXACT_PATHS,
  "/copyright",
  "/download",
] as const

const APPEARANCE_OPT_OUT_PREFIXES = [
  ...AUTH_ROUTE_PREFIXES,
  ...ONBOARDING_ROUTE_PREFIXES,
  ...PRE_CHECKOUT_ROUTE_PREFIXES,
  "/demo",
  "/marketing",
  "/native",
] as const

export function parseWebAppearance(value: string | null | undefined): WebAppearance {
  return parseWebAppearanceMode(value)
}

const AUTHENTICATED_APPEARANCE_FLOW_EXACT = [
  "/banned",
  "/choose-plan",
  "/finish-trial",
] as const

export function shouldApplyWebAppearance(pathname: string | null | undefined): boolean {
  if (!pathname) return false
  if (pathname === "/copyright") return false
  if (
    AUTHENTICATED_APPEARANCE_FLOW_EXACT.includes(
      pathname as (typeof AUTHENTICATED_APPEARANCE_FLOW_EXACT)[number],
    )
  ) {
    return true
  }
  if (isStandaloneFlowRoute(pathname)) return false
  if (isMarketingRoute(pathname)) return false
  if (isPublicLegalRoute(pathname)) return false
  if (pathname === "/demo" || pathname.startsWith("/demo/")) return false
  if (pathname === "/marketing" || pathname.startsWith("/marketing/")) return false
  if (pathname === "/native" || pathname.startsWith("/native/")) return false
  return true
}

/** null removes the attribute (public, auth, onboarding, native). */
export function appearanceForPath(
  pathname: string | null | undefined,
  stored: string | null | undefined,
  options?: { native?: boolean },
): WebAppearance | null {
  if (options?.native) return null
  if (!shouldApplyWebAppearance(pathname)) return null
  return parseWebAppearance(stored)
}

export function readWebAppearance(): WebAppearance {
  return readWebAppearancePreferences().mode
}

function themeColorFor(appearance: WebAppearance | null, pageOverride?: string): string {
  if (!appearance) return PUBLIC_THEME_COLOR
  if (appearance === "custom") return pageOverride ?? APPEARANCE_THEME_COLOR.dark
  return APPEARANCE_THEME_COLOR[appearance]
}

function syncThemeColor(appearance: WebAppearance | null, pageOverride?: string) {
  if (typeof document === "undefined") return
  const meta = document.querySelector('meta[name="theme-color"]')
  if (!meta) return
  meta.setAttribute("content", themeColorFor(appearance, pageOverride))
}

function clearInlineAppearanceTokens(root: HTMLElement) {
  clearAppearanceInlineTokens(root, readWebAppearancePreferences())
}

function applyInlineAppearanceTokens(root: HTMLElement, appearance: WebAppearance) {
  const vars = ensureDerivedAppearanceVars(undefined, { persist: true })
  applyCssVarsToElement(root, vars)
  syncThemeColor(appearance, vars["--tt-page"])
}

export function applyWebAppearanceForPath(pathname: string | null | undefined) {
  if (typeof document === "undefined") return
  const root = document.documentElement
  const native =
    root.classList.contains("tt-native") || root.classList.contains("tt-native-ios")
  if (native) {
    root.removeAttribute("data-tt-appearance")
    clearInlineAppearanceTokens(root)
    syncThemeColor(null)
    return
  }
  if (!pathname) return
  const next = appearanceForPath(pathname, readWebAppearance())
  clearInlineAppearanceTokens(root)
  if (next == null) {
    root.removeAttribute("data-tt-appearance")
    syncThemeColor(null)
    return
  }
  root.setAttribute("data-tt-appearance", next)
  applyInlineAppearanceTokens(root, next)
}

export function writeWebAppearance(value: WebAppearance) {
  if (typeof window === "undefined") return
  const prefs = readWebAppearancePreferences()
  const next = parseWebAppearancePreferences({ ...prefs, mode: value })
  writeWebAppearancePreferencesLocal(next, { userInitiated: true })
  applyWebAppearanceForPath(window.location.pathname)
  window.dispatchEvent(new Event(WEB_APPEARANCE_CHANGE_EVENT))
  void import("./webAppearance/cloudPersist.ts").then((mod) =>
    mod.queueWebAppearancePreferencesCloudSync(next),
  )
}

export {
  readWebAppearancePreferences,
  writeWebAppearancePreferencesLocal,
} from "./webAppearance/preferences.ts"
export type { WebAppearancePreferencesV1 } from "./webAppearance/types.ts"

/**
 * Blocking boot script. Runs before the authenticated shell paints.
 * Default is dark. Public, auth, onboarding, and native shells are left alone.
 */
export function webAppearanceBootScript(): string {
  const exact = JSON.stringify(APPEARANCE_OPT_OUT_EXACT)
  const prefixes = JSON.stringify(APPEARANCE_OPT_OUT_PREFIXES)
  const flowExact = JSON.stringify(AUTHENTICATED_APPEARANCE_FLOW_EXACT)
  const key = JSON.stringify(WEB_APPEARANCE_STORAGE_KEY)
  const derivedKey = JSON.stringify("tt-web-appearance-derived")
  const legacyDerivedKey = JSON.stringify("tt-web-appearance-custom-derived")
  const prefsKey = JSON.stringify("tt-web-appearance-prefs")
  const presetVars = JSON.stringify(PRESET_DERIVED_APPEARANCE_VARS)
  const modes = JSON.stringify(WEB_APPEARANCE_MODES)
  const legacyModes = JSON.stringify(WEB_APPEARANCE_LEGACY_PRESET_ALIASES)
  return `(function(){try{var root=document.documentElement;if(root.classList.contains("tt-native")||root.classList.contains("tt-native-ios"))return;var path=location.pathname||"/";var exact=${exact};var prefixes=${prefixes};var flowExact=${flowExact};var PRESETS=${presetVars};var MODES=${modes};var LEGACY=${legacyModes};function optedOut(p){if(flowExact.indexOf(p)!==-1)return false;if(exact.indexOf(p)!==-1)return true;for(var i=0;i<prefixes.length;i++){var pre=prefixes[i];if(p===pre||p.indexOf(pre+"/")===0)return true;}return false;}function applyAppearanceVars(vars){var ok=vars&&vars["--tt-page"]&&vars["--tt-text"];if(!ok)return false;for(var k in vars){if(!Object.prototype.hasOwnProperty.call(vars,k))continue;if(k==="colorScheme")root.style.colorScheme=vars[k]==="light"?"light":"dark";else root.style.setProperty(k,vars[k]);}if(meta&&vars["--tt-page"])meta.setAttribute("content",vars["--tt-page"]);return true;}var meta=document.querySelector('meta[name="theme-color"]');if(optedOut(path)){root.removeAttribute("data-tt-appearance");if(meta)meta.setAttribute("content","${PUBLIC_THEME_COLOR}");return;}var raw=null;try{raw=localStorage.getItem(${key});}catch(e){}var mode=LEGACY[raw]||raw;var next=MODES.indexOf(mode)!==-1?mode:"dark";root.setAttribute("data-tt-appearance",next);try{var applied=false;var dj=localStorage.getItem(${derivedKey})||localStorage.getItem(${legacyDerivedKey});if(dj){var cached=JSON.parse(dj);applied=applyAppearanceVars(cached);}if(!applied&&next!=="custom"&&PRESETS[next]){applied=applyAppearanceVars(PRESETS[next]);}if(!applied&&next==="custom"){var pr=localStorage.getItem(${prefsKey});if(pr){var p=JSON.parse(pr);if(p&&p.mode==="custom"&&p.custom&&p.custom.tokens){var t=p.custom.tokens;var bootstrap={"--tt-page":t.page,"--tt-surface":t.surface,"--tt-accent":t.accent,"--tt-accent-secondary":t.accentSecondary||t.accent,"--tt-text":t.text,"--tt-text-secondary":t.textSecondary,"--tt-border":t.border,"--tt-positive":t.positive,"--tt-negative":t.negative,"--foreground":t.text,"--background":t.page,"--card":t.surface,"colorScheme":"light"};applyAppearanceVars(bootstrap);}}}}catch(e){}if(!meta)return;if(!meta.getAttribute("content")||meta.getAttribute("content")==="${PUBLIC_THEME_COLOR}"){var fallback=next!=="custom"&&PRESETS[next]&&PRESETS[next]["--tt-page"]?PRESETS[next]["--tt-page"]:"${APPEARANCE_THEME_COLOR.dark}";meta.setAttribute("content",fallback);}}catch(e){}})();`
}