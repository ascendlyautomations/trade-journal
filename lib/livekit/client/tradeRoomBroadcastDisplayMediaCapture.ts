/**
 * Display-media capture helpers — keep TradeTraxs focused after tab/window pick when supported.
 * @see https://developer.mozilla.org/en-US/docs/Web/API/CaptureController/setFocusBehavior
 */

/** DOM CaptureController (not in all TS lib versions). */
interface CaptureController {
  setFocusBehavior(
    behavior: "focus-captured-surface" | "no-focus-change"
  ): void
}

export type BrowserDisplayMediaConstraints = DisplayMediaStreamOptions & {
  selfBrowserSurface?: "include" | "exclude"
  surfaceSwitching?: "include" | "exclude"
  /** Spec extension; forwarded to getDisplayMedia where supported. */
  controller?: CaptureController
}

type CaptureControllerCtor = new () => CaptureController

function getCaptureControllerCtor(): CaptureControllerCtor | null {
  if (typeof globalThis === "undefined") return null
  const ctor = (globalThis as unknown as { CaptureController?: CaptureControllerCtor })
    .CaptureController
  return ctor ?? null
}

/** True when {@link applyDisplayCaptureNoFocusChange} can attach a CaptureController. */
export function displayCaptureNoFocusChangeSupported(): boolean {
  const Ctor = getCaptureControllerCtor()
  if (!Ctor) return false
  try {
    const controller = new Ctor()
    return typeof controller.setFocusBehavior === "function"
  } catch {
    return false
  }
}

/**
 * Returns a copy of display-capture options with `controller.setFocusBehavior("no-focus-change")`
 * when the browser supports it; otherwise returns the input unchanged.
 */
export function applyDisplayCaptureNoFocusChange(
  options: BrowserDisplayMediaConstraints
): BrowserDisplayMediaConstraints {
  if (options.controller) return options
  const Ctor = getCaptureControllerCtor()
  if (!Ctor) return options
  try {
    const controller = new Ctor()
    if (typeof controller.setFocusBehavior !== "function") return options
    controller.setFocusBehavior("no-focus-change")
    return { ...options, controller }
  } catch {
    return options
  }
}

export async function getBrowserDisplayMedia(
  options: BrowserDisplayMediaConstraints
): Promise<MediaStream> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia) {
    return Promise.reject(
      new DOMException("getDisplayMedia is not available.", "NotSupportedError")
    )
  }
  return navigator.mediaDevices.getDisplayMedia(
    applyDisplayCaptureNoFocusChange(options)
  )
}