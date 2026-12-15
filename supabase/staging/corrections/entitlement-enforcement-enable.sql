-- Staging-only: enable entitlement enforcement without paywalls.
-- Target project ref: vasclfbyzwlhngbiwiaq
-- Rollback: entitlement-enforcement-rollback.sql

INSERT INTO public.app_monetization_settings (
  id,
  ios_paywall_enabled,
  web_paywall_enabled,
  entitlement_enforcement_enabled,
  launch_access_mode,
  updated_at
)
VALUES (1, false, false, true, 'none', now())
ON CONFLICT (id) DO UPDATE SET
  entitlement_enforcement_enabled = true,
  ios_paywall_enabled = false,
  web_paywall_enabled = false,
  updated_at = now();