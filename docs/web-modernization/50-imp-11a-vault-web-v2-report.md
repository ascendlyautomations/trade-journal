# IMP-11A — Vault Web V2 (Pass 1)

**Status:** Implemented — verification pending (PO visual review)  
**Date:** 2025-12-01  
**Authority:** Native iOS V1.1 Vault (`VaultHomeView`, `VaultHomeViewModel`, `VaultStore`)

---

## 1. Context recovery

| Source | Finding |
|--------|---------|
| Prior agent | Core V2 Vault UI, hydration, and guards were implemented; **no IMP report** or playbook row existed. |
| This continuation | Auth-readiness gate, initial loading state, portaled modal tokens, mobile single-column grid, TS fix for preview batching, docs/playbook/progress, verification. |
| Concurrent agents | Large unrelated diffs on dashboard, messages, trades, etc. **Not modified** for Vault. |

**Execution path (verified in source):**  
`/vault` → `app/(app)/vault/page.tsx` (`data-tt-vault-v2`, `vaultV2Canvas.css`) → `VaultHome` → category chips → folders → `VaultItemGridCard` grid → `resolveVaultItemHref` / `vault.removeFromVault`.

---

## 2. Native functionality inventory (shipped V1.1)

| Capability | Native | Web Pass 1 |
|------------|--------|------------|
| Filters | All, Trades, Clips, Posts, Achievements | Same |
| Folders | Create, rename, delete, select | Same |
| Folder list expand | Show more after 5 | Same (`FOLDER_PREVIEW_COUNT = 5`) |
| List / open item | Row → detail | Grid card → existing routes |
| Save / unsave elsewhere | `VaultStore` | `VaultProvider` (unchanged contracts) |
| Search / sort | **None** | **Not invented** |
| Pull to refresh | Yes | Not added (web: filter change + `homeInvalidated`) |

---

## 3. Pre-IMP web gaps

| Gap | Severity |
|-----|----------|
| `max-w-2xl` narrow column + duplicate H1 | Layout |
| Legacy glass (`border-white/10`, `text-white`) | Appearance |
| Simple list rows only (no previews) | Presentation |
| No unsave on home list | UX |
| No stale-request guard on filter changes | State |
| Possible empty-state flash before load | UX |
| No auth-loading gate | Hydration |

---

## 4. Deliverables (files)

| Path | Role |
|------|------|
| `app/(app)/vault/page.tsx` | V2 shell, canvas import, `AUTH_PAGE_CONTAINER_CLASS` |
| `app/components/vault/vaultV2Canvas.css` | Semantic tokens, grid, portaled `Modal` overrides |
| `app/components/vault/VaultHome.tsx` | Filters, folders, pagination, hydration, unsave |
| `app/components/vault/VaultItemGridCard.tsx` | Bounded media, P&L, unsave control |
| `lib/vault/vaultContentPreview.ts` | Authorized hydration (batch, concurrency 6) |
| `lib/vault/vaultPreviewMediaUrl.ts` | Per-type public URL resolution (IMP-11A.1) |
| `lib/vault/vaultHomeLoadGuard.ts` | Stale list response guard |
| `lib/vault/vaultHomeLoadGuard.test.ts` | Unit test |
| `lib/vault/vaultPreviewMediaUrl.test.ts` | Bucket URL resolution regression |
| `lib/storagePublicUrl.ts` | `reelThumbnailPublicUrl` helper |

**Unchanged (protected):** `VaultProvider.tsx`, `repository.ts`, RPC `rpc_v1_vault_state_batch`, save/unsave mutations, RLS/schemas.

---

## 5. Desktop & mobile layout

- **Desktop:** `max-width: 1200px`; responsive grid **2 → 3 → 4** columns (`640px` / `1024px`).
- **Mobile:** single-column grid below `480px`; native hierarchy preserved (filters → folders → recent).
- **Shell:** Title via `desktopShellPageTitle` (`/vault`); removed duplicate page H1.

---

## 6. Saved-content hydration

| Type | Path | Notes |
|------|------|-------|
| `trade` | `rpc_v1_trade_owner_read` | No direct `trades` table read |
| `feed_post` | `fetchTradeFeedPostById` | Existing feed select |
| `profile_post` | `fetchProfileFeedPostById` | |
| `reel` | `fetchReelFeedPostById` | Thumbnail only — **no video autoplay** |
| `achievement` | `fetchAchievementPostById` | Title/image via `achievementFromPost` |

Unavailable/deleted content → `unavailable` preview; open disabled; **unsave still available**.

---

## 7. Navigation (existing routes)

| Type | Destination |
|------|-------------|
| Trade | `/trade/[id]` |
| Feed post | `/feed?post=` |
| Profile post | `/feed?post=` |
| Reel | `/feed?reel=` |
| Achievement | Profile `?achievement=` (fallback `/achievements`) |

---

## 8. Save / unsave synchronization

- List unsave: `vault.removeFromVault` + optimistic row removal + `unsaveInFlightRef` dedupe.
- Provider still invalidates `homeInvalidated` on remove (cross-surface sync).
- `vault.prefetch` after list pages for per-item saved state batch RPC.

---

## 9. Appearance (Pass 1)

- Scoped `[data-tt-vault-v2]` semantic surfaces, chips, cards, P&L `--tt-positive` / `--tt-negative`.
- `body:has([data-tt-vault-v2])` rules for portaled folder `Modal` panels.
- Folder modals: `tt-vault-v2-modal-input`, `tt-vault-v2-modal-danger`.

**Not verified in browser this session:** populated cards in Light / Dark / OG (PO review).

---

## 10. Preventative measures (aligned with prior IMPs)

1. **Auth readiness** — `useUserProfile().loading` gates list load (Explore pattern).
2. **Stale list** — `createVaultHomeLoadGuard` on filter/folder changes.
3. **Stale previews** — Monotonic `previewGenRef` on `items` changes.
4. **Trade hydration** — Owner read RPC only for saved trades.
5. **Initial UX** — Default `phase: "loading"`; no empty flash before first fetch.

---

## 11. Verification

| Check | Result |
|-------|--------|
| ESLint (`app/components/vault/**`, `lib/vault/vaultContentPreview.ts`, `app/(app)/vault/page.tsx`) | **Pass** |
| `lib/vault/vaultHomeLoadGuard.test.ts` | **Pass** |
| `tsc` — Vault files | **Pass** (after `readonly` `mapPool` fix) |
| `npm run build` | **Fail** — unrelated: `PsychologyCoachChat.tsx:274` (`phase === "loading"` type mismatch). **Not introduced by IMP-11A.** |
| Authenticated browser RTV | **Not run** |
| Cross-platform save sync (iOS ↔ web) | **Not run** |

---

## 12. Remaining limitations (Pass 2 / Pass 3)

| Item | Notes |
|------|-------|
| Return scroll / category restore from detail | Not implemented |
| Dedicated vault preview cache / disk parity | Use per-page hydration only |
| Vault bootstrap RPC / session cache cutover | Explicitly out of Pass 1 scope |
| Pull-to-refresh | Optional parity |
| Achievement nav | Uses `achievements` lookup; may need RTV for edge IDs |

---

## 13. Protected-path confirmation

No changes to: native iOS, Supabase migrations/RLS/RPC, feature flags, billing, global appearance palettes, global sidebar/header, or unrelated implementation packages.

---

## 14. Reuse for Feed / Profile / Clips

- `vaultContentPreview` pattern (authorized fetch + `mapPool` concurrency cap).
- `vaultHomeLoadGuard` for any filtered async list.
- `VaultItemGridCard` styling tokens under scoped canvas.
- `vaultPreviewMediaUrl` — map content type → existing `storagePublicUrl` / `postImageSrc` helpers.

---

## 15. IMP-11A.1 — Thumbnail hydration correction

### Root cause

Vault preview hydration returned **raw storage paths** for saved **trades** (and used the wrong bucket helpers for **reels**, **profile posts**, and **achievements**). `VaultItemGridCard` fed those values directly into `<img src>`, which failed outside the `screenshots` bucket. While previews were still loading, cards also showed the **hexagon placeholder**, which looked like a permanent missing thumbnail.

### Correction

| Content type | Resolution (matches Feed / Trades / Profile patterns) |
|--------------|------------------------------------------------------|
| Trade | `tradeScreenshotPublicUrl` on owner-read `image_url` |
| Feed post | `postImageSrc` + `tradeScreenshotPublicUrl` on joined trade |
| Profile post | `profilePostPublicUrl` |
| Clip | `reelThumbnailPublicUrl` (`reels` bucket) |
| Achievement | `achievementImagePublicUrl` |

**Rendering:** `StorageImage` with type-appropriate presets (`trade-thumb`, `feed-thumb`, `reel-thumb`, `achievement-card`), clip **play overlay** (no video autoplay), shimmer while preview pending, hexagon **only** when no media or `onError`.

### Verification (IMP-11A.1)

| Check | Result |
|-------|--------|
| ESLint — `VaultItemGridCard`, `vaultPreviewMediaUrl`, `vaultContentPreview` | **Pass** |
| `vaultPreviewMediaUrl.test.ts` + `vaultHomeLoadGuard.test.ts` | **Pass** (5 tests) |
| `tsc` — vault paths | **Pass** |
| Authenticated populated Vault RTV | **Not run** (PO review) |

---

## 16. IMP-11A.2 — Classification & thumbnail root-cause correction

### Why IMP-11A.1 did not fix runtime

1. **Wrong problem framing** — Bucket URL helpers were correct for Feed-equivalent fields, but many saved trade **feed posts** (e.g. @jayketrades MNQ) expose screenshots on `posts.image_url` while the nested `trades` join may omit `image_url` for non-owners. IMP-11A.1 did not add the authorized **`trades_public_read`** fallback already used for shared trade cards (`resolveSharedTradeRowForViewer`).
2. **Misleading classification** — Vault stored ref remains `feed_post` (correct for mutations), but UI always labeled **`Post`** while rendering trade stats (P&L, LONG, R:R), matching PO confusion.
3. **Rendering gap** — `StorageImage` can render **nothing** on failure while `imageUrl` was set; trade grid cards did not use the Feed **`TradeScreenshotImage`** path with `fallbackToOriginal`.

### Root cause (confirmed in code)

| Layer | Issue |
|-------|--------|
| Hydration | No `trades_public_read` fallback when `posts.image_url` / join `trades.image_url` empty |
| Classification | `subline: "Post"` hardcoded for all `feed_post` rows |
| Linked content | Attached reel / linked trade not surfaced on cards |
| Viewer context | Preview batch did not pass **viewer user id** into shared-trade resolution |

### Correction

| Area | Change |
|------|--------|
| `lib/vault/vaultContentPresentation.ts` | Presentation model (`trade_post`, linked badges, play overlay) + `buildVaultFeedPostPresentation` with `resolveSharedTradeRowForViewer` media fallback + attached-reel thumbnail fallback |
| `lib/vault/vaultContentPreview.ts` | Rich `VaultContentPreview`; passes `viewerUserId` into hydration |
| `VaultHome` | `hydrateVaultContentPreviews(..., user?.id)` |
| `VaultItemGridCard` | Uses `ready.subline`, linked badges, `TradeScreenshotImage` for trade/trade_post, play overlay from presentation |
| `TradeScreenshotImage` | Optional `onError` for Vault media failure → placeholder |

**Vault ref identity unchanged** — still `feed_post` + post id for save/unsave; filter “Posts” still includes trade feed posts (native parity).

### Classification rules (web presentation)

| Stored `content_type` | Discriminator | Card subline | Stats |
|----------------------|---------------|--------------|-------|
| `feed_post` | trade join / `trade_id` / post `pnl` | **Trade** | P&L, direction, R:R |
| `feed_post` | otherwise | Post | — |
| `feed_post` | `trades.reels` embed | + **Linked clip** badge | — |
| `reel` | resolvable `trade_id` | Clip + **Linked trade** badge | — |
| `trade` | — | Trade | owner RPC row |
| `profile_post` | — | Post | — |
| `achievement` | — | Achievement | — |

### Media selection order (`feed_post`)

1. `posts.image_url` → `postImageSrc` (Feed parity)
2. Joined trade `image_url` → `tradeScreenshotPublicUrl`
3. **`resolveSharedTradeRowForViewer(trade_id)`** → `image_url`
4. Attached reel `thumbnail_url` → `reelThumbnailPublicUrl`

### Verification (IMP-11A.2)

| Check | Result |
|-------|--------|
| ESLint — vault presentation + card + `TradeScreenshotImage` | **Pass** |
| Unit/contract tests (`vaultContentPresentation.test.ts`, `vaultPreviewMediaUrl.test.ts`, `vaultHomeLoadGuard.test.ts`) | **Pass** (8 tests) |
| `tsc` — vault paths | **Pass** |
| Authenticated Vault RTV (MNQ card, linked clip/trade, 3 appearances) | **Not run** — PO steps below |

**PO verification steps:** Hard-refresh `/vault`; confirm @jayketrades MNQ card shows **Trade** (not Post), screenshot thumbnail, P&L row; save a trade with attached clip → **Linked clip** badge; save trade-linked clip → **Linked trade** badge + play icon; confirm unsave and open still work.

### Preventative measures (Feed / Profile / Clips)

- Reuse **`resolveSharedTradeRowForViewer`** whenever hydrating another user’s trade media outside owner RPC.
- Separate **stored vault ref** from **presentation kind** — never change `content_type` for UI fixes.
- Grid media: prefer **`TradeScreenshotImage`** for trade screenshots; wire **`onError`** → hexagon placeholder.