/** Hex color helpers for web appearance derivation (no DOM). */

export type Rgb = { r: number; g: number; b: number }

const HEX3 = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/
const HEX6 = /^#([0-9a-fA-F]{6})$/
const HEX8 = /^#([0-9a-fA-F]{8})$/

export function normalizeHexColor(value: string): string | null {
  const trimmed = value.trim()
  const m3 = HEX3.exec(trimmed)
  if (m3) {
    const [r, g, b] = [m3[1], m3[2], m3[3]].map((c) => c + c)
    return `#${r}${g}${b}`.toLowerCase()
  }
  const m8 = HEX8.exec(trimmed)
  if (m8) return `#${m8[1].toLowerCase()}`
  const m6 = HEX6.exec(trimmed)
  if (m6) return `#${m6[1].toLowerCase()}`
  return null
}

export function parseHexColor(value: string): Rgb | null {
  const hex = normalizeHexColor(value)
  if (!hex) return null
  const body = hex.slice(1)
  const rgbPart = body.length === 8 ? body.slice(0, 6) : body
  const n = Number.parseInt(rgbPart, 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  const to = (n: number) => clamp(n).toString(16).padStart(2, "0")
  return `#${to(r)}${to(g)}${to(b)}`
}

export function mixRgb(a: Rgb, b: Rgb, weightB: number): Rgb {
  const w = Math.max(0, Math.min(1, weightB))
  const wA = 1 - w
  return {
    r: a.r * wA + b.r * w,
    g: a.g * wA + b.g * w,
    b: a.b * wA + b.b * w,
  }
}

export function relativeLuminance({ r, g, b }: Rgb): number {
  const f = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const l1 = relativeLuminance(a)
  const l2 = relativeLuminance(b)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

export function pickOnColor(background: Rgb): string {
  const black = parseHexColor("#041018")!
  const white = parseHexColor("#ffffff")!
  return contrastRatio(background, white) >= contrastRatio(background, black)
    ? "#ffffff"
    : "#041018"
}

export function rgbaFromRgb({ r, g, b }: Rgb, alpha: number): string {
  const a = Math.max(0, Math.min(1, alpha))
  return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)} / ${a})`
}

export function lighten(hex: string, amount: number): string {
  const rgb = parseHexColor(hex)
  if (!rgb) return hex
  const white = { r: 255, g: 255, b: 255 }
  return rgbToHex(mixRgb(rgb, white, amount))
}

export function darken(hex: string, amount: number): string {
  const rgb = parseHexColor(hex)
  if (!rgb) return hex
  const black = { r: 0, g: 0, b: 0 }
  return rgbToHex(mixRgb(rgb, black, amount))
}

export function isLightAppearance(pageHex: string): boolean {
  const rgb = parseHexColor(pageHex)
  if (!rgb) return false
  return relativeLuminance(rgb) > 0.45
}