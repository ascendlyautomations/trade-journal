# IMP-09A — Create Ecosystem Web V2 Report

**Date:** 2025-12-01  
**Status:** **Implemented — verification pending (PO visual review)**  
**Scope:** Create hub labels, shared layout, Post / Clip / Achievement / Withdrawal (+ Story shell only)  
**Excluded:** Story text-overlay editor (per IMP boundary) · Add Trade (IMP-03D)

**Doctrine:** [10-web-v2-product-direction](./10-web-v2-product-direction.md) · [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md)

---

## Executive summary

Pass 1 applies a **shared Create V2 shell** (`data-tt-create-v2`, `createV2Canvas.css`, `CreatePageLayout`) across `/create/*` routes. **Mutation and upload pipelines are unchanged.** Appearance, contextual desktop titles, hub menu labels, withdrawal prominence, and bounded layouts are brought in line with Web V2 and native naming. Story **editor code is untouched**; only the surrounding page chrome uses V2 tokens.

---

## Native vs web inventory (summary)

| Workflow | Native (iOS V1.1) | Web (pre-09A) | Pass 1 |
|----------|-------------------|---------------|--------|
| **Post** | Text, image, room share, drafts, publish pipeline | `CreatePostComposer` page + image crop; room share query | **V2 shell**; media picker outline; no new trade-link UI |
| **Clip** | Video pick, caption, trade link, encode/upload pipeline | `ReelComposerModal` page layout | **V2 shell**; bounded upload zone styling |
| **Achievement** | Type picker, conditional fields, image, account link | `AchievementUploadModal` page | **V2 shell**; category logic unchanged |
| **Withdrawal** | Account pick, amount, date, notes, ledger + drawdown | `CreateWithdrawalFlow` | **V2 shell**; prominent amount field; same `createAccountPayoutEntry` |
| **Story** | Overlay editor, serialization | `CreateStoryComposer` | **Shell only** — editor deferred |

### Documented gaps (not invented in this IMP)

| Gap | Class | Notes |
|-----|-------|-------|
| Web **Create Post** trade link picker | B | Native supports trade attach in other flows; web post is wall + image + room share — defer Feed/social IMP |
| **Content drafts** (post/clip) | B | Native `ContentDraft` save/restore; web lacks equivalent |
| Clip trade link on standalone `/create/clip` | B | Still via existing reel composer `tradeId` prop when launched from trade context; standalone page may omit picker — verify RTV |

---

## Global Create menu

- **Labels** aligned: Create Post, Create Clip, Create Achievement, Record Withdrawal, Create Story, Add Trade (unchanged routing).
- **Routes** unchanged: `lib/createRoutes.ts`.
- **Story** entry preserved; no overlay/editor edits.

---

## Shared implementation

| Artifact | Role |
|----------|------|
| `app/components/create/createV2Canvas.css` | Semantic surfaces, Light Mode white inputs, portaled menus, media zones |
| `lib/createFormUi.ts` | Field, list, media picker, portal menu class constants |
| `CreatePageLayout.tsx` | `data-tt-create-v2`, V2 header/back/publish, `max-w-3xl` for non-preview flows, `max-w-[1600px]` when preview column |
| `app/create/layout.tsx` | Imports create V2 CSS |
| `lib/desktopShellPageTitle.ts` | `/create/*` titles for desktop top bar |

Composers (`AchievementUploadModal`, `ReelComposerModal` page mode) render **inside** the layout panel; appearance inherits from scope.

---

## Workflow notes

### Create Post

- Single panel + feed preview column (`CreatePostFeedPreview`).
- `publishProfilePost` pipeline unchanged; upload progress via `useUploadProgress`.
- Media: `tt-create-v2-media-picker` on attach control.

### Create Clip

- Page mode embeds `ReelComposerModal` (`open`, `registerPrimary`).
- Upload/publish: existing reel pipeline + `publishTradeReel` when trade-linked from trade flow.

### Create Achievement

- Page mode embeds `AchievementUploadModal`; category switching and field clearing logic unchanged.
- Prop-firm initials from other pages still use same modal contract.

### Record Withdrawal

- Two-step account pick → form; `createAccountPayoutEntry` + optional live drawdown prompt unchanged.
- **Amount** uses `CREATE_V2_AMOUNT_PROMINENT_CLASS`.
- Success step offers achievement handoff without duplicate ledger writes.

---

## Media upload lifecycle

No changes to storage, buckets, or transcoding. Existing validation, progress overlay, and failure UX retained. Duplicate-submit guards (`creatingPostRef`, `uploadingRef`, etc.) unchanged.

---

## Mutation impact

No new invalidation paths. Existing post/reel/achievement/withdrawal success handlers and cache utilities (`invalidateUserStreaksCache`, `invalidateAccountsCache`, feed/profile navigation) unchanged.

---

## Appearance

- Light: solid white cards/inputs where scoped; `--tt-border-strong` borders.
- Dark / OG: `--tt-surface*` tokens; legacy `text-white` / `bg-white/5` neutralized under `[data-tt-create-v2]`.
- Portaled dropdowns while create page mounted: `body:has([data-tt-create-v2])` rules.

---

## Story boundary

**Not modified:** `StoryEditorCanvas`, `StoryTextOverlayNode`, `StoryEditorPanel`, overlay geometry/serialization. `/create/story` receives V2 **page chrome** only.

---

## Verification

| Check | Result |
|-------|--------|
| `tsc --noEmit` (touched create paths) | **Pass** |
| `eslint` touched TSX | **Pass** on edits; pre-existing `CreateHubMenu` hook lint unchanged |
| `npm run build` | **Not run** |
| Authenticated browser (3 appearances × 4 workflows) | **Not run** |
| Cross-platform create → iOS open | **Not run** |

**PO matrix:** Global + Create menu labels; `/create/post` (preview); `/create/clip` upload; `/create/achievement` type switch; `/create/withdrawal` account list + amount; Light Mode inputs; desktop shell title.

---

## Protected paths

No native iOS, Supabase, storage policies, mutation contracts, financial semantics, or Story editor changes.

---

## Follow-on packages

- **Stories IMP:** overlay editor V2.
- **Feed/social:** Post trade-link picker parity (Messages lessons).
- **Payouts & Expense Tracker:** full page V2 (withdrawal record entry only touched here).

**No commit, push, or deploy.**