import type { WebAppearancePreset } from "./types.ts"

/**
 * Tokens not derived from the user palette — copied from `web-v2-appearance.css`
 * categorical + onboarding accents so custom mode keeps analytics readability.
 */
export function inheritedTokensForPreset(preset: WebAppearancePreset): Record<string, string> {
  if (preset === "light") {
    return {
      "--tt-onboarding-badge-fg": "#166534",
      "--tt-onboarding-badge-bg": "#dcfce7",
      "--tt-onboarding-badge-border": "#86efac",
      "--tt-onboarding-badge-bg-hover": "#bbf7d0",
      "--tt-onboarding-badge-bg-active": "#bbf7d0",
      "--tt-cat-long": "#047857",
      "--tt-cat-long-label": "#065f46",
      "--tt-cat-long-soft": "rgb(4 120 87 / 0.12)",
      "--tt-cat-short": "#0369a1",
      "--tt-cat-short-label": "#075985",
      "--tt-cat-short-soft": "rgb(3 105 161 / 0.12)",
      "--tt-cat-neutral": "#64748b",
      "--tt-cat-neutral-label": "#475569",
      "--tt-cat-session-ny-am": "#047857",
      "--tt-cat-session-ny-am-label": "#065f46",
      "--tt-cat-session-ny-lunch": "#059669",
      "--tt-cat-session-ny-lunch-label": "#047857",
      "--tt-cat-session-ny-pm": "#10b981",
      "--tt-cat-session-ny-pm-label": "#065f46",
      "--tt-cat-session-london": "#1d4ed8",
      "--tt-cat-session-london-label": "#1e40af",
      "--tt-cat-session-asia": "#6d28d9",
      "--tt-cat-session-asia-label": "#5b21b6",
      "--tt-cat-session-after": "#475569",
      "--tt-cat-session-after-label": "#334155",
      "--tt-chart-series-secondary": "#7c3aed",
      "--tt-chart-heatmap-mix-floor": "0.34",
      "--tt-surface-blur-bridge": "0px",
    }
  }
  if (preset === "og") {
    return {
      "--tt-cat-long": "#4ade80",
      "--tt-cat-long-label": "#86efac",
      "--tt-cat-long-soft": "rgb(74 222 128 / 0.18)",
      "--tt-cat-short": "#38bdf8",
      "--tt-cat-short-label": "#7dd3fc",
      "--tt-cat-short-soft": "rgb(56 189 248 / 0.18)",
      "--tt-cat-neutral": "#94a3b8",
      "--tt-cat-neutral-label": "#cbd5e1",
      "--tt-cat-session-ny-am": "#4ade80",
      "--tt-cat-session-ny-am-label": "#86efac",
      "--tt-cat-session-ny-lunch": "#34d399",
      "--tt-cat-session-ny-lunch-label": "#6ee7b7",
      "--tt-cat-session-ny-pm": "#10b981",
      "--tt-cat-session-ny-pm-label": "#34d399",
      "--tt-cat-session-london": "#60a5fa",
      "--tt-cat-session-london-label": "#93c5fd",
      "--tt-cat-session-asia": "#c4b5fd",
      "--tt-cat-session-asia-label": "#ddd6fe",
      "--tt-cat-session-after": "#94a3b8",
      "--tt-cat-session-after-label": "#cbd5e1",
      "--tt-chart-series-secondary": "#2dd4bf",
      "--tt-chart-heatmap-mix-floor": "0.3",
      "--tt-surface-blur-bridge": "8px",
    }
  }
  return {
    "--tt-cat-long": "#34d399",
    "--tt-cat-long-label": "#6ee7b7",
    "--tt-cat-long-soft": "rgb(52 211 153 / 0.16)",
    "--tt-cat-short": "#38bdf8",
    "--tt-cat-short-label": "#7dd3fc",
    "--tt-cat-short-soft": "rgb(56 189 248 / 0.16)",
    "--tt-cat-neutral": "#94a3b8",
    "--tt-cat-neutral-label": "#cbd5e1",
    "--tt-cat-session-ny-am": "#34d399",
    "--tt-cat-session-ny-am-label": "#6ee7b7",
    "--tt-cat-session-ny-lunch": "#10b981",
    "--tt-cat-session-ny-lunch-label": "#6ee7b7",
    "--tt-cat-session-ny-pm": "#059669",
    "--tt-cat-session-ny-pm-label": "#34d399",
    "--tt-cat-session-london": "#60a5fa",
    "--tt-cat-session-london-label": "#93c5fd",
    "--tt-cat-session-asia": "#c084fc",
    "--tt-cat-session-asia-label": "#d8b4fe",
    "--tt-cat-session-after": "#94a3b8",
    "--tt-cat-session-after-label": "#cbd5e1",
    "--tt-chart-series-secondary": "#a78bfa",
    "--tt-chart-heatmap-mix-floor": "0.28",
    "--tt-surface-blur-bridge": "10px",
  }
}