# I2-003 — Database correction package (preparation only)

**Status:** Awaiting product-owner approval. **Do not execute** on staging or production until approved.

**Worktree:** `trade-journal-phase2-integration` · **Branch:** `phase2/backend-integration` · **Checkpoint:** `09ec0a2f`

## Apply order

| Order | File | Class | Issue |
|------:|------|-------|-------|
| 1 | `A01-staging-trades-column-grants-reconcile.sql` | **Staging-only** | P1-PROP-001 prerequisite / column boundary |
| 2 | `A02-staging-trades-public-read-grants.sql` | **Staging-only** | P1-PROF-001 |
| 3 | `B01-p1-room-001-room-bootstrap-message-row.sql` | **Shared** (promote to `supabase/migrations/` after approval) | P1-ROOM-001 |
| 4 | `B02-p1-prop-001-prop-firm-bootstrap-owner-definer.sql` | **Shared** | P1-PROP-001 |
| 5 | `A03-p2-rt-001-conversation-member-preferences-realtime.sql` | **Staging-only** (publication; safe on prod if missing) | P2-RT-001 |
| 6 | `staging-bootstrap-008-function-execute-hardening.sql` | **Staging-only** (already at `supabase/staging/bootstrap/008_…`) | P2-001 closure |
| — | Forward migrations per [98-proposed-staging-forward-migration-manifest.md](../../../docs/web-modernization/98-proposed-staging-forward-migration-manifest.md) | **C — separate PO batch** | Feed / insights / coach / pin column |

## Verification (post-approval)

```bash
TRADETRAXS_ENV=staging npm run staging:wp000e-verify
TRADETRAXS_ENV=staging npm run staging:i2-003-verify
TRADETRAXS_ENV=staging node supabase/staging/scripts/e2-001-verify.mjs
TRADETRAXS_ENV=staging node supabase/staging/scripts/s2-batch2-verify.mjs
TRADETRAXS_ENV=staging npm run verify:c2-staging-auth
TRADETRAXS_ENV=staging npm run verify:c2-room-message-row
```

## Rollback

Each SQL file ends with commented rollback / containment SQL. **Do not** roll back P1-ROOM-001 to a definition without room read authorization.