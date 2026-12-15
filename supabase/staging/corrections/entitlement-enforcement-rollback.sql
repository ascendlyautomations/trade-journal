-- Rollback staging entitlement enforcement to pre-enable state (no global row).
-- Target project ref: vasclfbyzwlhngbiwiaq

UPDATE public.app_monetization_settings
SET
  entitlement_enforcement_enabled = false,
  updated_at = now()
WHERE id = 1;

-- If the row was created solely for this change and did not exist before:
-- DELETE FROM public.app_monetization_settings WHERE id = 1;