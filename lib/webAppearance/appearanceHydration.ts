import {
  DEFAULT_WEB_APPEARANCE,
  type WebAppearance,
} from "../webAppearance.ts"
import { defaultWebAppearancePreferences } from "./validate.ts"
import type { WebAppearancePreferencesV1 } from "./types.ts"

/** SSR-safe appearance UI state — matches first client paint before localStorage sync. */
export function serverSafeAppearanceUiState(): {
  active: WebAppearance
  customDraft: WebAppearancePreferencesV1
} {
  return {
    active: DEFAULT_WEB_APPEARANCE,
    customDraft: defaultWebAppearancePreferences(),
  }
}