# Audit 08 — Cursor Implementation Prompt Template

Use for **one work package at a time**. Do not batch WPs without approval.

---

## Template

```
You are implementing TradeTraxs Web Modernization work package **{WP-ID}** only.

## Required reading (read before editing)
- docs/web-modernization/21-web-v2-implementation-playbook.md (**Stages 1–5**)
- docs/web-modernization/10-web-v2-product-direction.md
- docs/web-modernization/00-protection-rules.md
- docs/web-modernization/08-implementation-work-packages.md (section {WP-ID})
- docs/web-modernization/07-implementation-guardrails.md
- docs/web-modernization/07-protected-dependency-registry.md (if touching data/API)
- Relevant audit findings: {MF-IDs}
- Page preflight doc (create in Stage 1 if missing)

## Prerequisites
{List from work package — verify complete or STOP}

## Scope
{Objective from work package}

## Explicit exclusions
{Exclusions}

## Expected files (Class D/C only unless approved)
{File list}

## Protection
- NEVER modify native-ios/
- NEVER modify supabase/migrations or shared BFF contracts
- STOP if you need Class A/B changes

## Implementation steps
1. Inspect current source files listed above
2. Confirm prerequisites
3. Implement minimal diff for scope only
4. Preserve behavior outside scope
5. Run: npm run build; relevant npm test files
6. Update docs/web-modernization/09-implementation-progress.md for {WP-ID}

## Acceptance criteria
{From work package}

## Report
- Files changed + classification
- Tests run + results
- RTV items still open
- Blockers

STOP after this WP. Do not start {next WP}.
```

---

## Stop conditions (mandatory)

Stop and request approval if:

- Protected infrastructure must change
- `native-ios/` would need edits
- RPC/API contract change needed
- Migration required
- Security issue discovered
- Product decision {PD-ID} unresolved and blocking
- Acceptance criteria cannot be met
- Scope substantially exceeded

---

## Draft WP-000 prompt (documentation / ops — no app code)

```
Work package: WP-000 — Modernization readiness & staging isolation

Read 08-implementation-work-packages.md § WP-000 and 07-security-isolation SEC-ENV-001.

Your task is documentation and verification only:
1. Document staging vs production Supabase project URLs and Vercel env scope (no secret values).
2. Record current git SHA as modernization baseline in 09-implementation-progress.md.
3. Create RTV schedule assigning owners for RTV-01, 02, 03.
4. Do NOT modify application code, flags, or native-ios/.

Acceptance: Written sign-off checklist in docs/web-modernization/ (add section to 09 or short 08-staging-env.md if appropriate).

Update 09-implementation-progress.md: WP-000 → Implemented — verification pending when checklist done.
```