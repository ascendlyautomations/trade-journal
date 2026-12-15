-- Phase 3 — Broker credential access hardening (connections table client grants).

-- P3-F2: broker_integration_connections is service-role / BFF only (RLS has no permissive policies).
-- Revoke table privileges so client roles cannot read credentials_ciphertext even if RLS drifts.
revoke all on table public.broker_integration_connections from anon, authenticated;

-- Column-level deny when table SELECT is re-granted without RLS review.
revoke select (credentials_ciphertext) on table public.broker_integration_connections from anon, authenticated;

comment on column public.broker_integration_connections.credentials_ciphertext is
  'AES-GCM encrypted tokens (Tradovate). No anon/authenticated table or column SELECT.';