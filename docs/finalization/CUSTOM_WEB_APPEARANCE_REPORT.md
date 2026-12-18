# Custom web appearance (TradeTraxs V2)

Web-only. Presets **Dark**, **Light**, and **TradeTraxs OG** unchanged. Native iOS untouched.

## Existing theme mappings (editable subset)

Authoritative presets live in `app/web-v2-appearance.css` (`html[data-tt-appearance="…"]`). Custom editing exposes eight hex tokens per preset defaults in `lib/webAppearance/customPalette.ts`:

| Token key | Dark | Light | OG |
|-----------|------|-------|-----|
| page | `#0a0e13` | `#f4f6f8` | `#0b1628` |
| surface | `#151b22` | `#ffffff` | `#0f2744` |
| accent | `#4ec4e0` | `#0891b2` | `#3b82f6` |
| text | `#eef1f4` | `#111827` | `#edf2f7` |
| textSecondary | `#b4bfcc` | `#1f2937` | `#bccde0` |
| border | `#2a3441` | `#d8dee6` | `#314868` |
| positive | `#3ddc97` | `#15803d` | `#4ade80` |
| negative | `#ff7b72` | `#dc2626` | `#f87171` |

Derived at runtime (not user-edited): surfaces (nested/raised/hover), text tertiary/muted, accent hover/pressed, on-accent (contrast-picked), P/L soft fills, chart series/grid/tooltip, rings, shadows, and Tailwind bridge vars (`--background`, `--accent`, …). Categorical analytics colors inherit from `basePreset` (`lib/webAppearance/presetInheritedTokens.ts`).

## Runtime & UI

| Piece | Role |
|-------|------|
| `lib/webAppearance.ts` | Mode on `html[data-tt-appearance]`; boot script; custom inline CSS vars |
| `lib/webAppearance/deriveTokens.ts` | Palette → full `--tt-*` + semantic bridge |
| `lib/webAppearance/validate.ts` | Allowlist modes, presets, hex tokens (no arbitrary CSS) |
| `app/components/AppearanceSettingsSection.tsx` | Fourth **Custom** option |
| `app/components/CustomAppearanceEditor.tsx` | Pickers, Save / Cancel / Reset to preset |
| `app/components/WebV2AppearancePreview.tsx` | Representative preview (nav, cards, chart, buttons, trades) |
| `app/dev/web-v2-design-system/WebV2DesignPreview.tsx` | Dev page; still embeds settings + full design samples |
| `WebAppearancePreferencesSync` | Pull `profiles.web_appearance_preferences` after auth |

**Prior persistence:** only `localStorage` key `tt-web-appearance` (mode). **Now:** `tt-web-appearance-prefs` (full JSON) + `tt-web-appearance-custom-derived` (boot cache) + Supabase per account.

Switching presets updates `mode` only; `custom.tokens` stay in prefs until **Load preset colors** or **Reset to preset**.

Invalid / missing cloud or local data → `parseWebAppearancePreferences` falls back to dark preset defaults.

## Persistence

**Migration (not applied to production):** `supabase/migrations/20261218120000_profiles_web_appearance_preferences.sql`

- Column: `profiles.web_appearance_preferences` `jsonb` nullable
- Trigger: `profiles_validate_web_appearance_preferences` — `version === 1`, mode ∈ {dark, light, og, custom}, `custom.basePreset` ∈ presets, exactly eight hex token keys
- RLS: existing owner UPDATE on `profiles` (column not in privileged billing blocklist)
- Rollback: `supabase/migrations/rollback/20261218120000_profiles_web_appearance_preferences.rollback.sql`

**Staging validation:** Migration `20261218120000` applied on staging (`vasclfbyzwlhngbiwiaq`) via Supabase MCP; column + validation trigger confirmed. Re-save Custom colors in Settings to verify cloud sync (PostgREST schema cache refreshes after migration apply).

## Validation results (local)

```bash
node --test lib/webAppearance.test.ts lib/webAppearance/validate.test.ts
```

- Invalid preference strings → dark
- Non-hex `page` in JSON → replaced with preset default
- Custom accent vs on-accent contrast ≥ 4.5 in default dark palette test

## Token usage in codebase

- **Shared:** `var(--tt-*)`, semantic Tailwind bridge, `.tt-v2-*` in `web-v2-appearance.css`, `lib/categoricalAppearance.ts`, `lib/dashboardSessionBuckets.ts`
- **Hard-coded:** marketing/auth shells, some legacy `authenticatedAppearance.css` islands (unchanged by this feature)