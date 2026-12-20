/** Set before navigating to Settings → Appearance to open the custom editor (web only). */
export const WEB_APPEARANCE_OPEN_CUSTOM_EDITOR_KEY = "tt-open-custom-appearance-editor"

export function requestOpenCustomAppearanceEditor() {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.setItem(WEB_APPEARANCE_OPEN_CUSTOM_EDITOR_KEY, "1")
  } catch {
    /* navigation still works */
  }
}

export function consumeOpenCustomAppearanceEditorRequest(): boolean {
  if (typeof window === "undefined") return false
  try {
    const v = window.sessionStorage.getItem(WEB_APPEARANCE_OPEN_CUSTOM_EDITOR_KEY)
    if (v !== "1") return false
    window.sessionStorage.removeItem(WEB_APPEARANCE_OPEN_CUSTOM_EDITOR_KEY)
    return true
  } catch {
    return false
  }
}