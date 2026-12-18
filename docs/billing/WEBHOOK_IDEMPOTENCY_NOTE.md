# Stripe webhook idempotency (follow-up)

This branch improves **retry signaling** (`500` when profile sync fails) so Stripe retries transient failures.

**Durable idempotency** (dedupe by `event.id` before side effects) still requires a persisted ledger table. No migration was added in this work per scope constraints.

**Recommended follow-up:** `stripe_webhook_events(event_id primary key, processed_at)` with insert-before-handler pattern; return `200` on duplicate `event.id`.