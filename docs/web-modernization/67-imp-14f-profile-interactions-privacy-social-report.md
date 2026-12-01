# IMP-14F — Profile Web V2 Editing, Privacy and Social Interactions

**Status:** Implemented — **awaiting product owner review** before IMP-14G  
**Date:** 2025-12-01  
**Preserves:** IMP-14B–14E layouts; IMP-14E pinning model (in-tab, dual persistence documented)

---

## 1. Executive summary

| Area | Outcome |
|------|---------|
| **Edit profile** | Unchanged destination `/settings#profile` (IMP-16C authoritative editor) |
| **Share profile** | `lib/profileShare.ts` + desktop/mobile header **Share** with clipboard/share feedback |
| **Follow / Message** | `FollowButton` `variant="profileV2"` semantic classes; existing `followActions` contracts |
| **Create menu** | `profileV2` dropdown tokens under `[data-tt-profile-v2]` |
| **Followers / Following** | `FollowListModal` `presentation="profileV2"` from profile page |
| **Private tabs** | `ProfilePrivateTabMessage` V2 semantic copy/surface |
| **Post overflow** | `galleryV2` posts use `tt-profile-v2-overflow-menu` |
| **Pinning** | **No changes** to IMP-14E behavior or persistence |
| **Backend** | **No** RPC/RLS/schema changes |

---

## 2. Owner / visitor capability matrix (web — source verified)

| Viewer state | Header actions | Tab content | Follow | Message | Moderation |
|--------------|----------------|-------------|--------|---------|------------|
| Owner | Edit, Share, Create, Insights (flag) | Full when public data | — | — | — |
| Auth + can view | Share, Follow, Message | Galleries per existing gates | Yes | Yes (DM ensure) | Report/Block overflow |
| Auth + private, not following | Share, Follow (request), Message* | Private tab message | Request | *existing DM rules | Report/Block |
| Auth + requested | Share, Requested, Message* | Private until accepted | Cancel request | * | Report/Block |
| Unauthenticated | — (no follow row) | Public metadata only | — | — | — |
| Blocked / unavailable | Existing bootstrap gates | No unauthorized fetch | — | — | — |

*Message still calls `ensureDmConversation` — privacy/block enforced server-side (unchanged).

---

## 3. Pinning compatibility (IMP-14E preserved)

| Type | Model | 14F change |
|------|-------|------------|
| Trades | `trades.is_pinned` column | **None** |
| Posts | `profile_posts.is_pinned` | **None** (V2 overflow styling only) |
| Achievements | `profile_pinned_content` + RPC | **None** |
| Clips | Unsupported | **None** |
| Showcase limit | **3 global** (RPC) vs per-row trade/post pins | **Documented** — not unified |

---

## 4. Files

| File | Change |
|------|--------|
| `lib/profileShare.ts` + test | Canonical public URL + share/clipboard |
| `profileV2Interactions.css` | Menus, modals, private state, follow buttons |
| `ProfilePrivateTabMessage.tsx` | V2 |
| `ProfileHeader.tsx` | Share, Create V2, Follow V2 |
| `FollowButton.tsx` | `variant="profileV2"` |
| `ProfileCreateMenu.tsx` | `profileV2` |
| `FollowListModal.tsx` | `presentation="profileV2"` |
| `ProfilePostCard.tsx` | V2 overflow menu |
| `MobileWebProfileHeader.tsx` | Share via page callback |
| `app/profile/[id]/page.tsx` | `handleShareProfile`, modal presentation |

---

## 5. Verification

| Check | Result |
|-------|--------|
| `profileShare.test.ts` | **Passed** |
| `profilePinnedContent.test.ts` (14E regression) | **Passed** |
| `profileBootstrap.profile.test.ts` (14B–14F regression) | **Passed** (25 tests) |
| Turbopack compile | **Passed** (prior runs) |
| Full `tsc` | **Blocked** — Import page (out of scope) |
| ESLint (touched) | **Pre-existing** `react-hooks/set-state-in-effect` in `ProfileCreateMenu` (not introduced 14F) |
| Browser RTV (follow, block, share, appearances, portaled menus) | **Not performed** |

---

## 6. Pass 3 / gaps

- Unify pinning persistence (column vs showcase table)  
- IMP-14D RTV backlog items (calendar mobile redirect, stats eager load)  
- Portaled trade/post detail modal contrast (P2-PR-004)  
- Native pin reorder on web  
- Cross-surface engagement reconciliation (IMP-15F)

---

## 7. Owner and visitor actions (presentation)

| Action | Owner | Visitor | Notes |
|--------|-------|---------|-------|
| Edit profile | `/settings#profile` | — | IMP-16C editor; cache propagation unchanged |
| Share profile | V2 button + `sharePublicProfile` | Same | Public URL only; no internal IDs in share text |
| Profile insights | Existing flag gate | — | Unchanged |
| Create (story/post/reel/quick trade) | `ProfileCreateMenu` `profileV2` | — | Mobile sheet styling deferred P3-PR-004 |
| Follow / Following / Requested | — | `FollowButton` `profileV2` | Same mutations as legacy; desktop + mobile |
| Message | — | `onMessage` → DM ensure | No messaging backend changes |
| Followers / Following lists | Modal `profileV2` | Same when visible | Pagination/search unchanged |
| Report / Block | `ProfileVisitorModerationMenu` | Unchanged behavior | No moderation contract changes |
| Content overflow (posts) | V2 menu shell | Owner-only actions gated as before | Trades/clips menus: P2-PR-008 |

---

## 8. Profile editing integration

- **No duplicate store** — profile page still reads bootstrap/session caches; Settings save path from IMP-16C remains authoritative.
- **Propagation** — not re-wired in 14F; existing post-save invalidation for sidebar avatar, header, and feed author identity assumed intact from 16C (source verified, no new hooks).

---

## 9. Engagement and Vault

- Profile gallery engagement continues to use existing card/detail handlers and IMP-15F contracts.
- **No new engagement store** or per-card follow hydration added in 14F.
- **Gap (Pass 3):** cross-surface like/save count reconciliation after profile overflow actions — unchanged from pre-14F.

---

## 10. Privacy and financial information

- No change to public projection helpers or tab fetch gates.
- Private tab message is presentation-only; unauthorized bodies are not loaded for gated tabs (existing logic).
- Financial fields still use existing displayability helpers (no zero substitution for hidden P&amp;L).

---

## 11. State ownership (unchanged)

| Concern | Owner |
|---------|--------|
| Profile identity / bootstrap | `profileBootstrap` + page loaders |
| Follow / request sets | Page-level `followingIds` / `requestedIds` + follow mutations |
| Pinning | Column pins (trades/posts) vs `profile_pinned_content` (achievements) — dual model |
| Engagement | Shared feed/post engagement modules |
| Feature flag | `backendV2.profile` remains **OFF** |

---

## 12. Protected dependency confirmation

| Protected area | Touched? |
|----------------|----------|
| Supabase migrations / RLS / RPC | **No** |
| Follow persistence contracts | **No** |
| Messaging architecture | **No** |
| Moderation semantics | **No** |
| Pinning persistence / RPC | **No** |
| Engagement / Vault architecture | **No** |
| Global appearance palettes | **No** |
| Native iOS | **No** |
| IMP-14B–14E layouts | **Preserved** |
| IMP-16C settings profile editor | **Preserved** |
| IMP-15F feed engagement | **Preserved** |

---

## 13. Protected paths

No changes to Settings save contracts, follow/messaging RLS, moderation mutations, engagement/Vault stores, or IMP-14B–14E gallery layouts.

---

## 14. Remaining blockers (before 14G)

1. Authenticated browser RTV (all themes, sidebar modes, mobile web).
2. Trade/clip contextual menu V2 parity (P2-PR-008).
3. Full production `tsc` blocked by unrelated Import page error (out of scope).
4. ESLint pre-existing `ProfileCreateMenu` mount effect warning (not introduced in 14F).

---

**No commit, push, or deploy.** Stop for PO review before **IMP-14G**.

*Docs updated:* `21-web-v2-implementation-playbook.md`, `09-implementation-progress.md`, `08-master-findings-register.md`, `22-web-v2-refinement-backlog.md`.

*End of IMP-14F*