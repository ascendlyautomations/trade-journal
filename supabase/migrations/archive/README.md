# Archived migrations

SQL in this folder is **not** applied by the normal Supabase migration runner (`supabase/migrations/*.sql` only).

## `20261129020000_feed_copy_trade_rotating_rank.sql`

- **Status:** Abandoned (not for production).
- **Repo history:** Never committed to `main`; was workspace-only and never shipped.
- **Reason:** Rotating-rank investigation for **standalone** trade posts does not depend on copy-trade batch dedupe on the server. Client visibility/rank ordering fixes proceed separately.
- **If partially applied on a dev DB:** Drop helpers created by this file (`_feed_copy_trade_*`, `_v2_feed_candidate_effective_impressed_at`, `_patch_feed_v2_copy_trade_rank`) and reinstall v2 from `20261126003000` / `20261126010000` if `rpc_v2_feed_bootstrap` was patched.

Do not move files back into `supabase/migrations/` without a new review and explicit approval.