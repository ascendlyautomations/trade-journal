-- Rollback broker Phase 3 connection grants (restore pre-phase3 client table privileges).

grant select, insert, update, delete on table public.broker_integration_connections to authenticated;