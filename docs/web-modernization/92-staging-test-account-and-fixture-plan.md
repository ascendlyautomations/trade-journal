# Staging Test Account & Fixture Plan

**Package:** WP-000 · **Date:** 2025-12-02  
**Status:** **Proposal only** — no accounts or data created in WP-000  
**Prerequisite:** Verified non-production Supabase + side-effect gates ([90](./90-wp-000-staging-isolation-report.md))

---

## Principles

- **Synthetic** financial amounts; no copying production user rows.
- Email domain suggestion: `rtv-staging+{role}@tradetraxs.test` (or operator-owned sink domain).
- Passwords stored in **PO secure vault**, not git.
- Cleanup: dedicated staging project reset via `backup-staging-snapshot.sh` + restore, or truncate fixture namespace.

---

## Minimum account matrix

| ID | Role | Entitlement | Profile | Used for |
|----|------|-------------|---------|----------|
| FIX-01 | New free user | Free | Private default | Expense gate, explore blocks, onboarding |
| FIX-02 | Active TraxsPro | Pro active | Public | Full journal + expense + AI |
| FIX-03 | Trial Pro | Trial | Public | Trial banners, coach |
| FIX-04 | Expired Pro | Expired | Public | IMP-18B entitlement matrix [83](./83-entitlement-sample-preview-assessment.md) |
| FIX-05 | Second social user | Free/Pro | Public | DMs, feed engagement, visitor trade detail |
| FIX-06 | Trade Room owner | Pro | Public | Rooms, voice, broadcast prep |
| FIX-07 | Room moderator | Pro | — | Moderation actions |
| FIX-08 | Room member | Free/Pro | — | Join/voice receive |

**Sharing:** FIX-02 primary data owner; FIX-05 for cross-user; FIX-06–08 can share one Pro pool if room tests serialized.

---

## Trading accounts (synthetic)

| ID | Type | Purpose |
|----|------|---------|
| ACC-LIVE-01 | Live funded | Dashboard, withdrawals live ledger |
| ACC-EVAL-01 | Prop eval | Prop payout classification |
| ACC-FUNDED-01 | Prop funded | Cycle payouts, expense assignment |
| ACC-COPY-01 / ACC-COPY-02 | Copy group | Copy-trading scope MF-001 |

No broker OAuth connections in initial fixture — manual trades only unless broker **sandbox** approved.

---

## Representative data (create after approval)

| Domain | Minimal set | Notes |
|--------|-------------|-------|
| Trades | 12–20 across 3 session days + timezone edge | MF-001 day bucket |
| Payouts | 3 ledger + 1 unmatched achievement candidate | Dedup RTV |
| Expenses | 6 categories + 1 recurring series | IMP-18B |
| Achievements | 2 unlocked | Progression |
| Feed | 2 posts, 1 clip, 1 story | Social read-only |
| Messages | 1 DM thread, 1 group | Unread badge |
| Vault | 3 mixed items | Hydration |

---

## MF-001 deterministic fixtures (staging-only)

Map to [84](./84-consolidated-financial-correctness-inventory.md) scenarios MF1-01 … MF1-10:

| Scenario | Fixture hook |
|----------|--------------|
| MF1-01 | Trade on FIX-02 with `rr`, points, P&L known |
| MF1-02 | Trade entry 23:55 / exit 00:10 America/New_York |
| MF1-03 | Two payouts same week ACC-FUNDED-01 |
| MF1-04 | Achievement without ledger row |
| MF1-05 | Achievement + cycle row same prop payout |
| MF1-06–07 | Expenses spanning tax year boundary |
| MF1-08 | Payout assignment firm name |
| MF1-09 | Dashboard tile after payout SM (post-gate) |
| MF1-10 | Trade detail comparison placeholder |

Record **expected** numbers in a secure RTV spreadsheet — not in git.

---

## Creation procedure (separate authorization)

1. Confirm WP-000 isolation sign-off.
2. Ops: staging Supabase Auth — disable outbound email or use sink.
3. Eng: script or Supabase SQL seed **only on staging ref** (new package).
4. PO: create accounts FIX-01…08 via staging sign-up UI or Admin API.
5. Eng: insert synthetic trades/payouts/expenses via app UI on staging host **or** approved seed script.
6. Verify RLS: FIX-05 cannot read FIX-02 private trades.

## Cleanup procedure

1. Snapshot staging (`backup-staging-snapshot.sh`) before large RTV waves.
2. After RTV: truncate fixture tables or restore snapshot.
3. Rotate staging passwords if shared with contractors.

---

## Blocked until

- Supabase project isolation proven ([90](./90-wp-000-staging-isolation-report.md)).
- PO authorizes fixture creation package.
- Stripe/broker/LiveKit classification **≠ C** for planned tests.