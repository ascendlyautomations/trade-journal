# IMP-15H — Feed Web V2: Story Creation & Editing

**Status:** Implemented — **verification pending (product owner review)**  
**Date:** 2025-12-01  
**Depends on:** [IMP-15G](./69-imp-15g-feed-stories-carousel-viewer-report.md) (viewer, overlay render path)

---

## Summary

Modernized the **authoritative web Story editor** (`StoryEditorPanel` / `useStoryEditorState`) with Feed V2 creation chrome, **video story publish** with persisted overlays, **photo bake + empty overlays** (native parity), discard confirmation for local drafts, and unified entry points (feed carousel, profile, `/create/story`). **No** schema, RPC, RLS, storage policy, or IMP-15G viewer changes.

---

## Native / web creation parity matrix

| Capability | Native iOS V1.1 | Web (after 15H) | Notes |
|------------|-----------------|-----------------|-------|
| Image stories | Bake text to JPEG | Bake via `prepareStoryUploadFile` | DB `text_overlays` empty |
| Video stories | Upload + `text_overlays` | `publishStory` mp4 + overlays | 10s duration cap |
| Text-only (no media) | No | No | Unchanged |
| Media replace | Yes | Yes | Shared file inputs |
| Image pan/zoom | Yes | `StoryEditorCanvas` | Normalized offsets |
| Multiple text overlays | Yes | Yes | UUID ids |
| Colors / alignment / background | Yes | `StoryTextEditingChrome` | Preset + custom RGBA |
| Drag / pinch / rotate overlays | Yes | `StoryTextOverlayNode` | Scoped touch |
| Photo overlay persistence | Baked only | Baked only | Matches iOS comment on records |
| Video overlay persistence | JSON | `serializeStoryTextOverlays` | Viewer 15G |
| Upload progress | Global upload | `runUpload` + `publishStory` | Monotonic % |
| Server drafts (`ContentDraft`) | Yes | **Deferred** | No web draft repo |
| Post-publication edit | No | No | Out of scope |
| Text-only publish | No | No | |

---

## Entry points (single editor)

| Entry | Opens |
|-------|--------|
| Feed Stories bar / own ring | `StoryComposeModal` → `StoryEditorPanel` |
| Profile story upload inputs | Same modal on owner profile |
| `/create/story` | `CreateStoryComposer` + `StoryCreateWorkspace` |
| Global Create hub | `/create/story` route (unchanged) |

---

## Desktop / mobile presentation

- `StoryCreateWorkspace` + `[data-tt-story-create-v2]` — header, bounded canvas, optional desktop side panel.
- Feed compose: large modal (`max-w-4xl`), Share Story / Cancel, discard confirm.
- Create page: two-column editor + tips panel at `lg+`; mobile single column (existing touch chrome).

---

## Publishing

1. `prepareStoryForPublish` — image → baked file, overlays `[]`; video → source file + serialized overlays.
2. `publishStory` — validates via `validateStorySourceFile`, storage upload, `stories.insert` with optional `text_overlays`.
3. Post-success: existing `reloadActiveStories` / `loadProfileStories` (no new store).

---

## Draft ownership

- State: `useStoryEditorState` in modal/page only.
- Dirty: `storyEditorHasUnsavedDraft`.
- Confirm: `ConfirmModal` on feed compose close when dirty.
- No `localStorage` / server draft persistence.

---

## Protected dependencies

**Not modified:** migrations, RLS, RPC, overlay json schema, ranking, IMP-15G viewer/clips playback, native iOS, feature flags.

**Extended (client-only):** `publishStory` insert payload and video upload path using existing bucket + table.

---

## Verification

| Layer | Result |
|-------|--------|
| Unit tests | **Pass** — 15 tests (`npx tsx --test` story + editor libs); test imports use `.ts` suffix where strip-types requires |
| TypeScript | Feed `FeedStoriesBar` + story editor paths **clean** on `tsc` |
| Production build | Compile **pass**; full `tsc` blocked by unrelated Import page (out of scope) |
| ESLint / browser RTV | **Not run** |

---

## Remaining blockers / deferrals

| ID | Item | Pass |
|----|------|------|
| IMP-15H-RTV-01 | Authenticated cross-appearance editor + publish | Pass 2 |
| P3-Feed-004 | iOS `ContentDraft` parity on web | Pass 3 |
| IMP-15H-01 | Font metric pixel parity (photo bake) | P2 |

---

**STOP** before IMP-15I.

*End of IMP-15H*