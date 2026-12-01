# IMP-05B — Psychology Coach Web V2 — Implementation Report

**Date:** 2025-11-30  
**Status:** Implemented — **verification pending (PO visual review)**  
**Route:** `/psychology/coach`

---

## 1. Native functionality inventory (shipped)

| Capability | Native | Web (pre–05B) | Web (05B) |
|------------|--------|---------------|-----------|
| TraxPro gate | ✓ | ✓ `PsychologyProGate` | ✓ V2 appearance |
| Scope filters (account/time) | ✓ pinned bar | Scope in chat header only | ✓ `PsychologyAnalyticsV2ScopeToolbar` |
| Deterministic assessment | ✓ via facts (analytics surface + session) | Overview only on API failure | ✓ `PsychologyCoachV2Assessment` |
| AI follow-up chat | ✓ | ✓ `PsychologyCoachChat` | ✓ V2 bounded layout |
| Suggested starters (6) | ✓ | ✓ | ✓ |
| New conversation | ✓ | ✓ | ✓ |
| Scope lock after reply | ✓ | — | Deferred P2-COACH-002 |
| Conversation inbox/switcher | ✓ | — | Deferred P2-COACH-001 |
| Coach/trade AI switcher | ✓ | — | Out of scope |
| `/api/psychology-coach` | ✓ BFF | ✓ unchanged | ✓ protected |

---

## 2. Existing web gaps

- Narrow `max-w-2xl` layout and legacy glass styling
- Duplicate H1 vs shell top bar
- Deterministic coaching buried (only error fallback)
- No desktop structure distinguishing coach vs analytics
- No related navigation row
- No scope toolbar on coach (native has pinned filters)

---

## 3. Functionality parity achieved (Pass 1)

- Deterministic coach content from existing `PsychologyCoachFacts` (overview, doing well, watch, recommendations, behavioral patterns, data gaps, rules adherence snapshot)
- AI chat workflow unchanged (manual send / starters only, `mode: followUp`)
- Shared hydration pipeline (`usePsychologyAnalyticsScopeHydration`)
- Entitlement via existing `PsychologyProGate`
- Empty/unavailable states with navigation to analytics

**Not in Pass 1 (documented):** conversation history UI, scope lock, separate coach scope prefs, trade attachment cards in threads.

---

## 4. Desktop layout and product direction

```
[Scope toolbar + label]
[Current focus | Scope snapshot stats]
[Doing well | What to watch]  (when hasMinimumData)
[Behavioral patterns]         (from facts.behavioralPatterns)
[Possible actions]
[Ask your coach — bounded chat card]
[Related tools links]
```

Coach emphasizes interpretation and actions; analytics depth remains on `/psychology/analytics`.

---

## 5. Mobile presentation

- Single-column stack; toolbar wraps
- Chat retains max-height scroll; starters full-width touch targets
- Related links wrap

---

## 6. Coaching logic and data integrity

- No changes to `buildPsychologyCoachFacts`, `hydratePsychologySession`, or comparison builders
- Assessment displays `facts.deterministicCoach` and labels correlation vs certainty in copy
- `hasMinimumData` / `dataGaps` respected — no fabricated recommendations
- Chat reset on scope change via `key={facts.factsHash}`

---

## 7. AI generation and entitlement protection

- **No** automatic API calls on render, resize, or appearance change
- Same POST body contract as before (`facts`, `portfolioScope`, `mode: followUp`, messages)
- `/api/psychology-coach` and prompts **not modified**

---

## 8. Shared components reused

| Component | Usage |
|-----------|--------|
| `PsychologyAnalyticsV2ScopeToolbar` | Scope (IMP-05A, read-only import) |
| `usePsychologyAnalyticsScopeHydration` | Data |
| `PsychologyProGate` | Entitlement (`variant="v2"` + CSS alias) |
| `PsychologyCoachChat` | AI thread (`variant="v2"`) |
| `buildPsychologyCoachRequestScope` | API scope |

---

## 9. Appearance corrections

- `psychologyCoachV2Canvas.css` + `[data-tt-psychology-coach-v2]`
- Light Mode white cards, semantic text/borders
- Legacy utility neutralization under coach root
- Toolbar/menu portaling rules duplicated under coach attribute (not analytics attribute)

---

## 10. Tests and build results

| Layer | Result |
|-------|--------|
| ESLint (touched files) | **Pass** |
| `psychologyScopeAccountPickerProps.test.ts` | **Pass** (shared with analytics toolbar) |
| `npm run build` | **Not pass** — pre-existing `ScorecardDisciplineBreakdown` / `ScorecardInsight` TS error (unrelated) |

---

## 11. Authenticated runtime verification

**Not performed** with TraxPro session in this pass. Dev server navigated logged-out — gate/empty only.

PO should verify: assessment updates on filter change, chat sends once per action, starters, three appearances, sidebar states.

---

## 12. Remaining limitations

See backlog P2-COACH-001/002/003, P3-COACH-001.

---

## 13. Lessons learned

1. Coach needed its own `data-tt-*` canvas while reusing analytics toolbar component.
2. `PsychologyProGate variant="v2"` required `.tt-psych-v2-card` alias under coach root.
3. `key={facts.factsHash}` prevents cross-scope conversation bleed without new state store.

---

## 14. Protected-path confirmation

No changes to: iOS, Supabase, `/api/psychology-coach`, AI models/prompts, credits, feature flags, analytics page files (IMP-05A), shell, global palettes.

**Files touched (primary):**

- `app/(app)/psychology/coach/page.tsx`
- `app/components/psychology/psychologyCoachV2Canvas.css`
- `app/components/psychology/PsychologyCoachV2Assessment.tsx`
- `app/components/psychology/PsychologyCoachV2RelatedLinks.tsx`
- `app/components/psychology/PsychologyCoachChat.tsx`
- `docs/web-modernization/21-web-v2-implementation-playbook.md`
- `docs/web-modernization/09-implementation-progress.md`
- `docs/web-modernization/22-web-v2-refinement-backlog.md`