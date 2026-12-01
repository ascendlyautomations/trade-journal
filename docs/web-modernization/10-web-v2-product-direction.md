# TradeTraxs Web V2 — Product & Design Direction

**Effective:** 2025-11-30  
**Status:** **Authoritative** for all implementation phases after IMP-01 unless explicitly superseded by product  
**Supersedes:** Incremental “restyle Web V1 in place” assumptions in Audit 05/08 ordering narratives (engineering findings remain valid; **presentation goals do not**)

---

## 1. What Web V2 is

**TradeTraxs Web V2** is a **complete visual and user experience redesign**, not an incremental restyling of Web V1.

The outcome must read as a **professional, cohesive, modern trading journal and social platform** — **not** a visually updated version of the old website.

---

## 2. Authoritative references

| Reference | Role in Web V2 |
|-----------|----------------|
| **Native iOS V1.1** (`native-ios/` — **read-only**) | **Product authority:** feature availability, information hierarchy, section ordering, metric importance, functionality, and user workflows |
| **Web V1** (`app/`, `lib/` — presentation) | **Engineering reference:** routes, hooks, data entry points, entitlements, edge cases — **not** a visual or product design constraint |
| **Shared backend** (Supabase, BFF, RPCs, RLS) | **Contract authority** — unchanged without coordinated programs; see [00-protection-rules](./00-protection-rules.md) |

---

## 3. Creative mandate (presentation layer)

For **Class D** presentation work (and safe Class C UI boundaries), teams have **broad creative freedom** to redesign:

- Layouts and page structure  
- Components and composition  
- Navigation patterns (within approved shell decisions, e.g. **PD-NAV**)  
- Typography, color, surfaces, and motion  
- Charts and data visualization **presentation**  
- Responsive behavior and presentation-layer architecture  

**Do not preserve legacy web presentation merely because it already exists.**

Reuse **behavior and contracts** (auth, billing, broker flows, Realtime subscriptions, mutation handlers). Do **not** treat legacy DOM structure, CSS organization, or overflow menus as requirements.

---

## 4. Platform-specific layout intent

| Surface | Intent |
|---------|--------|
| **Desktop web** | Intentionally **use available screen width** (multi-column, side panels, density) while respecting **iOS V1.1 information priorities** — what matters first, what is secondary, what is drill-down |
| **Mobile web** | **Closely follow** the refined **native iOS** experience (tabs, sheets, headers, list/detail patterns) — adapted to web constraints, not to old mobile-web chrome |

Desktop-first shell work (IMP-01) establishes chrome; **page interiors are redesigned per IMP** under this document.

---

## 5. Mandatory preflight before any page redesign

Before redesigning **any** authenticated (or scoped public) page:

1. **Inspect the iOS V1.1 counterpart in read-only mode** — SwiftUI views, view models, section builders, navigation destinations, empty/loading/error states, and Pro gating as implemented on the reference iOS version.  
2. **Document** (in the implementation report or a short IMP appendix):  
   - Section order and headings  
   - Primary vs secondary metrics  
   - Required actions and entry points  
   - States users must reach (filters, account scope, date scope, etc.)  
3. **Map** web routes and hooks to the same functional requirements — **without** copying Web V1 layout.  
4. **Confirm** the diff stays within [00-protection-rules](./00-protection-rules.md) and [07-implementation-guardrails](./07-implementation-guardrails.md).

No page IMP may be marked **Verified** without evidence that iOS hierarchy was reviewed.

---

## 6. Hard constraints (unchanged)

- **Never modify** `native-ios/`.  
- **Never** break shared API/BFF contracts, auth, billing, broker integrations, LiveKit business logic, RLS, or production data paths without explicit programs.  
- **Do not** enable or change Backend V2 feature flags as a shortcut for UI work unless required for **correctness or security** (deferred per UI-first roadmap — see [08-implementation-roadmap](./08-implementation-roadmap.md) §4a).  

---

## 7. Relationship to IMP-01 (application shell)

IMP-01 delivered **global chrome** (collapsible desktop sidebar, top bar, tokens) and reused **route inventory** from Web V1 for **navigation completeness** during transition.

That is an **enabling shell**, not the final information architecture for every surface. **IMP-02+** page work must follow **this document** and iOS V1.1 hierarchy even when it **replaces** Web V1 section order, density, and components inside the shell.

---

## 8. Success criteria (program level)

Web V2 is successful when:

- A product owner can compare each major flow to **iOS V1.1** and agree on **parity of meaning** (not pixel parity).  
- Desktop layouts feel **purpose-built for trading workflows**, not stretched mobile layouts.  
- Mobile web feels **native-aligned**, not legacy hamburger + glass panels.  
- Light, dark, and OG remain **coherent** under the consolidated `--tt-*` system.  
- No regression in security, entitlements, or shared backend behavior.

---

## 9. Three-pass modernization strategy (approved 2025-11-30)

| Pass | Focus |
|------|--------|
| **Pass 1** | Redesign, layouts, appearance system, native **feature** parity or documented deferrals, fix significant functionality |
| **Pass 2** | Cross-page consistency, spacing, dimensions, motion, responsive polish |
| **Pass 3** | Numeric RTV, data-path modernization, caching/RT, release gates |

Minor visual imperfections may defer to Pass 2; **broken functionality** must be fixed or classified in the audit backlog. See [22-web-v2-refinement-backlog](./22-web-v2-refinement-backlog.md).

**Pass 1 exit:** Page substantially improved, essential features work, no unaccepted **A** blockers — **not** pixel-perfect approval.

---

## 10. Required process for every page IMP

**Canonical workflow:** [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md) (Stages 1–5 + checklists).

Summary:

1. Component-level native preflight (not title-level parity).
2. Layout planning with **content width** after sidebar.
3. Implementation with [11-web-v2-design-system](./11-web-v2-design-system.md) tokens.
4. Build, lint, tests, **authenticated** browser verification when available.
5. Classify remaining findings (A–D); update progress tracker and refinement backlog.

Desktop layout may differ from iOS; information **priority** must align unless product approves otherwise.

**Supersedes:** §9 “obtain product visual approval before the next page” as a **hard gate** — replaced by Pass 1 exit criteria above. Major product departures still require PO approval.

---

## 11. Dashboard Pass 1 status

- **Audit:** [19-imp-02g-dashboard-final-audit](./19-imp-02g-dashboard-final-audit.md)  
- **Retrospective:** [20-dashboard-implementation-retrospective](./20-dashboard-implementation-retrospective.md)  
- **Recommendation:** Proceed to **IMP-03 (Trades)**; address P1-DASH-001/003 in backlog when convenient.

---

## Cross-links

- Protection: [00-protection-rules](./00-protection-rules.md)  
- Playbook: [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md)  
- iOS feature matrix: [02-ios-web-parity](./02-ios-web-parity.md)  
- Implementation order: [08-implementation-roadmap](./08-implementation-roadmap.md) §4a  
- Progress: [09-implementation-progress](./09-implementation-progress.md)