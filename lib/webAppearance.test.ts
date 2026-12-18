import assert from "node:assert/strict"
import test from "node:test"
import vm from "node:vm"
import {
  appearanceForPath,
  parseWebAppearance,
  shouldApplyWebAppearance,
  webAppearanceBootScript,
} from "./webAppearance.ts"

test("default appearance is dark", () => {
  assert.equal(parseWebAppearance(null), "dark")
  assert.equal(parseWebAppearance(undefined), "dark")
  assert.equal(parseWebAppearance(""), "dark")
  assert.equal(appearanceForPath("/dashboard", null), "dark")
})

test("stored light, OG, and custom are preserved", () => {
  assert.equal(parseWebAppearance("light"), "light")
  assert.equal(parseWebAppearance("og"), "og")
  assert.equal(parseWebAppearance("custom"), "custom")
  assert.equal(appearanceForPath("/trades", "light"), "light")
  assert.equal(appearanceForPath("/settings", "og"), "og")
})

test("invalid preference falls back to dark", () => {
  assert.equal(parseWebAppearance("tradetraxs"), "dark")
  assert.equal(parseWebAppearance("LIGHT"), "dark")
  assert.equal(parseWebAppearance("legacy"), "dark")
  assert.equal(appearanceForPath("/feed", "nope"), "dark")
})

test("public, auth, and onboarding paths do not take an appearance", () => {
  for (const path of [
    "/",
    "/faq",
    "/pricing",
    "/about",
    "/login",
    "/login/forgot",
    "/reset-password",
    "/onboarding",
    "/privacy",
    "/terms",
    "/affiliate",
    "/contact",
    "/copyright",
    "/native",
    "/download",
    "/demo",
  ]) {
    assert.equal(shouldApplyWebAppearance(path), false, path)
    assert.equal(appearanceForPath(path, "light"), null, path)
  }
})

test("standalone checkout flows keep a stored appearance", () => {
  for (const path of ["/choose-plan", "/finish-trial", "/banned"]) {
    assert.equal(shouldApplyWebAppearance(path), true, path)
    assert.equal(appearanceForPath(path, "light"), "light", path)
    assert.equal(appearanceForPath(path, "custom"), "custom", path)
  }
})

test("authenticated routes keep a stored appearance", () => {
  for (const path of [
    "/dashboard",
    "/trades",
    "/feed",
    "/messages",
    "/profile/abc",
    "/settings",
    "/affiliate/dashboard",
    "/calendar",
  ]) {
    assert.equal(shouldApplyWebAppearance(path), true, path)
  }
})

test("native shell never receives an appearance", () => {
  assert.equal(appearanceForPath("/dashboard", "light", { native: true }), null)
  assert.equal(appearanceForPath("/dashboard", "og", { native: true }), null)
})

function runBoot(
  pathname: string,
  stored: string | null,
  native = false,
  storage?: Record<string, string>,
) {
  const attrs = new Map<string, string>()
  const styles = new Map<string, string>()
  const meta = {
    content: "#0b1f3a",
    setAttribute(key: string, value: string) {
      if (key === "content") this.content = value
    },
  }
  const store = new Map<string, string>()
  if (stored != null) store.set("tt-web-appearance", stored)
  if (storage) {
    for (const [k, v] of Object.entries(storage)) store.set(k, v)
  }
  const context = {
    document: {
      documentElement: {
        classList: {
          contains: (name: string) => native && (name === "tt-native" || name === "tt-native-ios"),
        },
        setAttribute: (key: string, value: string) => attrs.set(key, value),
        removeAttribute: (key: string) => attrs.delete(key),
        getAttribute: (key: string) => attrs.get(key) ?? null,
        style: {
          colorScheme: "",
          setProperty: (key: string, value: string) => styles.set(key, value),
          getPropertyValue: (key: string) => styles.get(key) ?? "",
        },
      },
      querySelector: () => meta,
    },
    location: { pathname },
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value)
      },
    },
  }
  vm.createContext(context)
  vm.runInContext(webAppearanceBootScript(), context)
  return {
    appearance: context.document.documentElement.getAttribute("data-tt-appearance"),
    themeColor: meta.content,
    styles,
  }
}

test("pre-hydration boot paints dark by default on authenticated routes", () => {
  const result = runBoot("/dashboard", null)
  assert.equal(result.appearance, "dark")
  assert.equal(result.themeColor, "#0d1117")
})

test("pre-hydration boot paints a stored light or OG preference", () => {
  assert.equal(runBoot("/trades", "light").appearance, "light")
  assert.equal(runBoot("/feed", "og").appearance, "og")
  assert.equal(runBoot("/messages", "light").themeColor, "#f6f8fa")
})

test("pre-hydration boot ignores an invalid preference", () => {
  assert.equal(runBoot("/profile/1", "legacy").appearance, "dark")
})

test("pre-hydration boot leaves public and auth pages unthemed", () => {
  assert.equal(runBoot("/", "light").appearance, null)
  assert.equal(runBoot("/login", "og").appearance, null)
  assert.equal(runBoot("/onboarding", "light").appearance, null)
  assert.equal(runBoot("/", "dark").themeColor, "#0b1f3a")
})

test("pre-hydration boot paints stored appearance on checkout and banned flows", () => {
  assert.equal(runBoot("/finish-trial", "light").appearance, "light")
  assert.equal(runBoot("/choose-plan", "og").appearance, "og")
  assert.equal(runBoot("/banned", "dark").appearance, "dark")
})

test("pre-hydration boot skips the native shell", () => {
  assert.equal(runBoot("/dashboard", "light", true).appearance, null)
})

test("pre-hydration boot bootstraps custom from prefs when derived cache is missing", () => {
  const prefs = JSON.stringify({
    version: 1,
    mode: "custom",
    custom: {
      basePreset: "dark",
      tokens: {
        page: "#b6cce2",
        surface: "#e5d1d1",
        accent: "#000000",
        text: "#ff0000",
        textSecondary: "#006aff",
        border: "#006eff",
        positive: "#058f38",
        negative: "#ff0000",
      },
    },
    activeSavedPresetId: null,
  })
  const result = runBoot("/dashboard", "custom", false, {
    "tt-web-appearance-prefs": prefs,
  })
  assert.equal(result.appearance, "custom")
  assert.equal(result.styles.get("--tt-page"), "#b6cce2")
  assert.equal(result.styles.get("--tt-positive"), "#058f38")
  assert.equal(result.themeColor, "#b6cce2")
})

test("appearance switching is a stored value change", () => {
  assert.equal(appearanceForPath("/settings", "dark"), "dark")
  assert.equal(appearanceForPath("/settings", "light"), "light")
  assert.equal(appearanceForPath("/settings", "og"), "og")
  assert.equal(appearanceForPath("/settings", "custom"), "custom")
  assert.equal(appearanceForPath("/settings", "dark"), "dark")
})
