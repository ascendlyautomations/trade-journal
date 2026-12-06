UPDATE public.profiles SET username = 'wp000e_primary_pro', name = 'WP-000E Primary Pro', is_pro = true, subscription_status = 'active', is_private = false, onboarding_completed = true, signup_flow_source = 'standard_email' WHERE id = 'b9da7b2d-6085-4b26-879d-22dda178aa7b'::uuid;
UPDATE public.profiles SET username = 'wp000e_secondary_pro', name = 'WP-000E Secondary Pro', is_pro = true, subscription_status = 'active', is_private = false, onboarding_completed = true, signup_flow_source = 'standard_email' WHERE id = 'bc760fd3-6cf1-493c-8b5c-e7d953928d8c'::uuid;
UPDATE public.profiles SET username = 'wp000e_free', name = 'WP-000E Free', is_pro = false, subscription_status = null, is_private = false, onboarding_completed = true, signup_flow_source = 'standard_email' WHERE id = '4f4d2e88-f59b-412c-80b1-fe8899859fd2'::uuid;
UPDATE public.profiles SET username = 'wp000e_trial', name = 'WP-000E Trial', is_pro = false, subscription_status = 'trialing', trial_end = '2026-12-11T04:52:50.622Z', is_private = false, onboarding_completed = true, signup_flow_source = 'standard_email' WHERE id = 'dcfbb05b-12ea-4160-8fef-83976f08078b'::uuid;
UPDATE public.profiles SET username = 'wp000e_expired', name = 'WP-000E Expired', is_pro = false, subscription_status = 'canceled', trial_end = '2026-11-20T04:52:50.622Z', is_private = false, onboarding_completed = true, signup_flow_source = 'standard_email' WHERE id = '924d4d68-c904-4c30-861a-923223c01c71'::uuid;
UPDATE public.profiles SET username = 'wp000e_private', name = 'WP-000E Private', is_pro = true, subscription_status = 'active', is_private = true, onboarding_completed = true, signup_flow_source = 'standard_email' WHERE id = '3acddcb5-735f-41f1-8176-1ec51663ef2b'::uuid;
UPDATE public.profiles SET username = 'wp000e_new', name = 'WP-000E New', is_pro = false, is_private = true, onboarding_completed = false, signup_flow_source = 'standard_email' WHERE id = '7f2fac57-5e98-42a0-8b16-cfa3b29da43b'::uuid;
UPDATE public.profiles SET username = 'wp000e_showcase', name = 'WP-000E Showcase', is_pro = true, subscription_status = 'active', is_private = false, onboarding_completed = true, bio = '[wp000e:v1] staging showcase', signup_flow_source = 'standard_email' WHERE id = '85b22fcb-e077-4532-8614-2ee4f7f3fd18'::uuid;
-- WP-000E primary journal apply (namespace wp000e:v1)
BEGIN;
DO $$
DECLARE
  uid uuid := 'b9da7b2d-6085-4b26-879d-22dda178aa7b'::uuid;
BEGIN
  INSERT INTO public.copy_trading_groups (id, user_id, name, updated_at)
  VALUES ('2d2dbdeb-d995-49d6-86ab-2d9dcf42d08e'::uuid, uid, 'WP-000E Copy Group', now())
  ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name
  WHERE copy_trading_groups.user_id = uid;

  INSERT INTO public.accounts (
    id, user_id, name, category, mode, account_size, can_add_trades, is_active,
    show_in_account_dropdowns, profit_target, max_drawdown, daily_drawdown,
    drawdown_type, winning_day_threshold, payout_drawdown_behavior, note
  ) VALUES
  ('2bd343e1-ea2f-45ea-807c-315f04a54cb9'::uuid, uid, 'WP-000E Apex Eval', 'Prop Firm', 'Eval', '50000', true, true, true, 3000, 2500, 1200, 'end_of_day_trailing', 150, null, '[wp000e:v1] eval'),
  ('99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, uid, 'WP-000E Apex Funded', 'Prop Firm', 'Funded', '50000', true, true, true, null, 2500, 1200, 'end_of_day_trailing', 150, 'keep_trailing', '[wp000e:v1] funded'),
  ('d40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, uid, 'WP-000E Personal Live', 'Personal', 'Live', '25000', true, true, true, null, null, null, null, null, null, '[wp000e:v1] live'),
  ('56d79437-a002-4188-89c0-ba979f0e5782'::uuid, uid, 'WP-000E Copy A', 'Personal', 'Live', '10000', true, true, true, null, null, null, null, null, null, '[wp000e:v1] copy-a'),
  ('3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, uid, 'WP-000E Copy B', 'Personal', 'Live', '10000', true, true, true, null, null, null, null, null, null, '[wp000e:v1] copy-b')
  ON CONFLICT (id) DO UPDATE SET note = EXCLUDED.note WHERE accounts.user_id = uid;

  INSERT INTO public.copy_trading_group_accounts (id, group_id, account_id, user_id, sort_order)
  VALUES
  ('0c9704e6-beaf-4c38-8510-30d68c6b18db'::uuid, '2d2dbdeb-d995-49d6-86ab-2d9dcf42d08e'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, uid, 0),
  ('09d01ee1-174c-412a-87d9-2dc23d0f0cc2'::uuid, '2d2dbdeb-d995-49d6-86ab-2d9dcf42d08e'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, uid, 1)
  ON CONFLICT (id) DO NOTHING;

  CREATE TEMP TABLE _wp000e_trades (
    id uuid, account_id uuid, trade_date date, entry_time timestamptz, exit_time timestamptz,
    ticker text, direction text, contracts int, entry_price numeric, exit_price numeric,
    pnl numeric, rr numeric, max_rr_reached numeric, realized_rr numeric, points numeric,
    session text, strategy text, notes text, emotion text, market_condition text,
    psychology_notes text, full_tp boolean, early_exit boolean, is_public boolean,
    import_fingerprint text
  ) ON COMMIT DROP;
  INSERT INTO _wp000e_trades VALUES
('03e00f67-5438-4e54-8f2e-be9969f32534'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-09-01'::date, '2025-09-01T13:15:00Z'::timestamptz, '2025-09-01T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22851, 22863, 250.5, 1.81, 2.21, 1.81, 9.86, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 1', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, true, 'wp000e:v1:primary:trade:1'),
('df1aa19e-aba1-43ac-8d9b-77be52638b26'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-09-02'::date, '2025-09-02T13:15:00Z'::timestamptz, '2025-09-02T14:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22852, 22864, 374.48, 3.4, 3.8, 3.4, 8.53, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 2', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, true, 'wp000e:v1:primary:trade:2'),
('ff0eb739-c041-4658-88b0-fc11b9fed4f6'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-09-03'::date, '2025-09-03T13:15:00Z'::timestamptz, '2025-09-03T14:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22853, 22865, 264.19, 3.49, 3.89, 3.49, 9.92, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 3', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, true, 'wp000e:v1:primary:trade:3'),
('626706e6-748f-4b40-85c3-23447c19adb7'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-09-03'::date, '2025-09-03T14:15:00Z'::timestamptz, '2025-09-03T15:05:00Z'::timestamptz, 'MNQ', 'Long', 2, 22854, 22866, 272.86, 1.12, 1.52, 1.12, 8.85, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 4', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, true, 'wp000e:v1:primary:trade:4'),
('1dedc89b-c33a-4586-86d2-b6afcb8571c8'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-09-04'::date, '2025-09-04T13:15:00Z'::timestamptz, '2025-09-04T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22855, 22867, 168.85, 2.35, 2.75, 2.35, 10.54, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 5', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, true, 'wp000e:v1:primary:trade:5'),
('e2acb5b7-0ef2-4342-8115-e9701a7735fe'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-09-05'::date, '2025-09-05T13:15:00Z'::timestamptz, '2025-09-05T14:05:00Z'::timestamptz, 'NQ', 'Long', 1, 22856, 22847, -369.72, -1.39, -1.59, -1.39, -5.78, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 6', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, true, 'wp000e:v1:primary:trade:6'),
('2cc92034-1615-440e-8f92-da55c0ff84da'::uuid, '2bd343e1-ea2f-45ea-807c-315f04a54cb9'::uuid, '2025-09-08'::date, '2025-09-08T13:15:00Z'::timestamptz, '2025-09-08T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22857, 22869, 280.11, 2.11, 2.51, 2.11, 11.44, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 7', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, true, 'wp000e:v1:primary:trade:7'),
('27ac0943-4f14-44c3-86f8-e100667c8c74'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-09-09'::date, '2025-09-09T13:15:00Z'::timestamptz, '2025-09-09T14:05:00Z'::timestamptz, 'MNQ', 'Long', 2, 22858, 22849, -372.63, -0.83, -1.03, -0.83, -3.42, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 8', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, true, 'wp000e:v1:primary:trade:8'),
('1ea385d2-2eef-4e87-8b8c-08c5677859d2'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-09-09'::date, '2025-09-09T14:15:00Z'::timestamptz, '2025-09-09T15:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22859, 22850, -416.01, -0.99, -1.19, -0.99, -5.05, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 9', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, true, 'wp000e:v1:primary:trade:9'),
('5cf7af99-9bd4-4273-8b14-6950b1f82103'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-09-10'::date, '2025-09-10T13:15:00Z'::timestamptz, '2025-09-10T14:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22860, 22872, 93.61, 1.22, 1.62, 1.22, 11.45, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 10', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, true, 'wp000e:v1:primary:trade:10'),
('e919dfb3-fdcb-4f4d-8ab4-5ae1b0be792a'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-09-11'::date, '2025-09-11T13:15:00Z'::timestamptz, '2025-09-11T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22861, 22852, -162.93, -1.39, -1.59, -1.39, -3.02, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 11', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, true, true, 'wp000e:v1:primary:trade:11'),
('10f885d2-03d4-4f1d-8e8c-27cb4b179467'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-09-12'::date, '2025-09-12T13:15:00Z'::timestamptz, '2025-09-12T14:05:00Z'::timestamptz, 'NQ', 'Long', 2, 22862, 22853, -177.75, -0.67, -0.87, -0.67, -3.33, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 12', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, true, 'wp000e:v1:primary:trade:12'),
('ae0288e3-8c2c-474c-8151-d4a559cfe9d3'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-09-12'::date, '2025-09-12T14:15:00Z'::timestamptz, '2025-09-12T15:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22863, 22854, -363.2, -0.8, -1, -0.8, -5.01, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 13', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, true, false, 'wp000e:v1:primary:trade:13'),
('6a87b71e-b479-4864-86fe-a90eac44362f'::uuid, '2bd343e1-ea2f-45ea-807c-315f04a54cb9'::uuid, '2025-09-15'::date, '2025-09-15T13:15:00Z'::timestamptz, '2025-09-15T14:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22864, 22876, 208.64, 2.37, 2.77, 2.37, 10.45, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 14', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:14'),
('b0973fc4-3bf0-44e5-8096-cd61c26335d0'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-09-15'::date, '2025-09-15T14:15:00Z'::timestamptz, '2025-09-15T15:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22865, 22856, -336.87, -1.18, -1.38, -1.18, -4.15, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 15', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:15'),
('f9ac4966-60b9-48ca-8c53-079cb84293a3'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-09-16'::date, '2025-09-16T13:15:00Z'::timestamptz, '2025-09-16T14:05:00Z'::timestamptz, 'MNQ', 'Long', 2, 22866, 22857, -191.08, -1.06, -1.26, -1.06, -3.86, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 16', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, true, false, 'wp000e:v1:primary:trade:16'),
('793f2ce1-7c50-48ef-8ef9-d8d1516ede5b'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-09-17'::date, '2025-09-17T13:15:00Z'::timestamptz, '2025-09-17T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22867, 22879, 473.26, 3.14, 3.54, 3.14, 9.15, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 17', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:17'),
('26d876f7-5f29-46fb-8c47-45fa961b09ed'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-09-18'::date, '2025-09-18T13:15:00Z'::timestamptz, '2025-09-18T14:05:00Z'::timestamptz, 'NQ', 'Long', 1, 22868, 22880, 459.55, 2.15, 2.55, 2.15, 9.51, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 18', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:18'),
('c59336fa-c7b1-4ade-8db1-95e398436483'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-09-18'::date, '2025-09-18T14:15:00Z'::timestamptz, '2025-09-18T15:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22869, 22860, -319.09, -1.34, -1.54, -1.34, -3.77, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 19', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:19'),
('362ba87b-e28f-4e6a-8e3c-ef5c3dae5cea'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-09-19'::date, '2025-09-19T13:15:00Z'::timestamptz, '2025-09-19T14:05:00Z'::timestamptz, 'MNQ', 'Long', 2, 22870, 22882, 421.49, 1.74, 2.14, 1.74, 9.03, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 20', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:20'),
('64937787-48f4-40f1-8874-361b51f7893c'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-09-22'::date, '2025-09-22T13:15:00Z'::timestamptz, '2025-09-22T14:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22871, 22883, 332.29, 3.47, 3.87, 3.47, 8.66, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 21', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:21'),
('6ceb34f8-2dd9-409a-837d-b6c1958a9910'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-09-23'::date, '2025-09-23T13:15:00Z'::timestamptz, '2025-09-23T14:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22872, 22884, 436.27, 3.08, 3.48, 3.08, 9.79, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 22', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, true, 'wp000e:v1:primary:trade:22'),
('ff1ba510-9f06-4c85-8b88-41b2c8af6d22'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-09-24'::date, '2025-09-24T13:15:00Z'::timestamptz, '2025-09-24T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22873, 22885, 293.19, 1.28, 1.68, 1.28, 8.67, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 23', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:23'),
('ff8fac52-cd60-4d99-872d-fecc0809c1be'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-09-24'::date, '2025-09-24T14:15:00Z'::timestamptz, '2025-09-24T15:05:00Z'::timestamptz, 'NQ', 'Long', 2, 22874, 22886, 419.01, 3.36, 3.76, 3.36, 10.18, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 24', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:24'),
('e889cb6c-34ac-4840-8950-569550cafbe7'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-09-25'::date, '2025-09-25T13:15:00Z'::timestamptz, '2025-09-25T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22875, 22887, 315.77, 1.68, 2.08, 1.68, 10.35, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 25', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:25'),
('030e2a20-dcfe-4620-8d56-1207440c6e19'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-09-26'::date, '2025-09-26T13:15:00Z'::timestamptz, '2025-09-26T14:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22876, 22888, 456.45, 1.03, 1.43, 1.03, 10.17, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 26', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:26'),
('2d9388db-360b-4448-89f8-72b751ca3df6'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-09-29'::date, '2025-09-29T13:15:00Z'::timestamptz, '2025-09-29T14:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22877, 22868, -139.62, -1.27, -1.47, -1.27, -4.15, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 27', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, true, false, 'wp000e:v1:primary:trade:27'),
('7235d1b6-ef57-4116-818a-d2191ed0d030'::uuid, '2bd343e1-ea2f-45ea-807c-315f04a54cb9'::uuid, '2025-09-30'::date, '2025-09-30T13:15:00Z'::timestamptz, '2025-09-30T14:05:00Z'::timestamptz, 'MNQ', 'Long', 2, 22878, 22869, -111.13, -0.57, -0.77, -0.57, -2.81, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 28', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:28'),
('0a542542-14be-4e4b-8571-0953744e416b'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-09-30'::date, '2025-09-30T14:15:00Z'::timestamptz, '2025-09-30T15:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22879, 22870, -307.33, -0.96, -1.16, -0.96, -5.03, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 29', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:29'),
('ed910e37-adeb-4b45-8f13-c59400e2d653'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-10-01'::date, '2025-10-01T13:15:00Z'::timestamptz, '2025-10-01T14:05:00Z'::timestamptz, 'NQ', 'Long', 1, 22880, 22892, 427.07, 1.07, 1.47, 1.07, 8.84, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 30', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:30'),
('31b8730e-b76a-46b2-8340-72a543be2068'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-10-02'::date, '2025-10-02T13:15:00Z'::timestamptz, '2025-10-02T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22881, 22872, -191.7, -1.03, -1.23, -1.03, -2.79, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 31', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, true, false, 'wp000e:v1:primary:trade:31'),
('0afcbb6c-06db-4b7c-8127-9c839bfa8d59'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-10-03'::date, '2025-10-03T13:15:00Z'::timestamptz, '2025-10-03T14:05:00Z'::timestamptz, 'MNQ', 'Long', 2, 22882, 22873, -93.59, -1.22, -1.42, -1.22, -5.41, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 32', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:32'),
('66d00d4c-6efc-4859-812c-dbab0fb0f930'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-10-03'::date, '2025-10-03T14:15:00Z'::timestamptz, '2025-10-03T15:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22883, 22895, 470.03, 1.45, 1.85, 1.45, 10.5, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 33', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, true, 'wp000e:v1:primary:trade:33'),
('12a44e91-0f4b-4882-8018-7d2311dffd29'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-10-06'::date, '2025-10-06T13:15:00Z'::timestamptz, '2025-10-06T14:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22884, 22875, -119.63, -0.64, -0.84, -0.64, -4.41, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 34', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:34'),
('0509c9c8-f67f-47c7-8127-924d1a3b4410'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-10-06'::date, '2025-10-06T14:15:00Z'::timestamptz, '2025-10-06T15:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22885, 22897, 277.39, 1.02, 1.42, 1.02, 10.81, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 35', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:35'),
('b5f716de-4b09-4558-804d-6f56e17239d1'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-10-07'::date, '2025-10-07T13:15:00Z'::timestamptz, '2025-10-07T14:05:00Z'::timestamptz, 'NQ', 'Long', 2, 22886, 22898, 355.01, 3.21, 3.61, 3.21, 11.68, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 36', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:36'),
('db29ff8c-6227-4150-8db5-b9114fcccd1e'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-10-08'::date, '2025-10-08T13:15:00Z'::timestamptz, '2025-10-08T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22887, 22899, 120.53, 2.03, 2.43, 2.03, 8.03, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 37', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:37'),
('33200956-775e-4fd6-8dfe-bd94cfaea097'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-10-09'::date, '2025-10-09T13:15:00Z'::timestamptz, '2025-10-09T14:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22888, 22879, -401.37, -1.29, -1.49, -1.29, -5.23, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 38', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:38'),
('3d5404e1-9b14-40b0-8b59-2b3f8bc9fdb6'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-10-09'::date, '2025-10-09T14:15:00Z'::timestamptz, '2025-10-09T15:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22889, 22880, -189.1, -0.72, -0.92, -0.72, -4.58, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 39', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:39'),
('fa43d1bd-bc3f-4bd2-85c1-ad073de30e92'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-10-10'::date, '2025-10-10T13:15:00Z'::timestamptz, '2025-10-10T14:05:00Z'::timestamptz, 'MNQ', 'Long', 2, 22890, 22902, 420.52, 1.48, 1.88, 1.48, 11.24, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 40', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:40'),
('974d29c8-0ae8-400e-829c-f2c916306e95'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-10-13'::date, '2025-10-13T13:15:00Z'::timestamptz, '2025-10-13T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22891, 22882, -272.53, -0.61, -0.81, -0.61, -3.67, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 41', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, true, false, 'wp000e:v1:primary:trade:41'),
('a44718fd-5bd8-4ea2-8f7c-32a2fdf92a20'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-10-14'::date, '2025-10-14T13:15:00Z'::timestamptz, '2025-10-14T14:05:00Z'::timestamptz, 'NQ', 'Long', 1, 22892, 22883, -173.14, -1.04, -1.24, -1.04, -3.67, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 42', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:42'),
('77fe1590-41dc-4f3f-8eaf-ec0becd69df6'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-10-15'::date, '2025-10-15T13:15:00Z'::timestamptz, '2025-10-15T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22893, 22884, -96.22, -1.06, -1.26, -1.06, -3.83, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 43', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:43'),
('498e9f70-aa99-4d24-849f-3fcde144b116'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-10-15'::date, '2025-10-15T14:15:00Z'::timestamptz, '2025-10-15T15:05:00Z'::timestamptz, 'MNQ', 'Long', 2, 22894, 22885, -330.01, -1.2, -1.4, -1.2, -5.13, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 44', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, true, true, 'wp000e:v1:primary:trade:44'),
('5ae56f69-251b-4d64-8758-105ecae14196'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-10-16'::date, '2025-10-16T13:15:00Z'::timestamptz, '2025-10-16T14:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22895, 22886, -274.43, -1.09, -1.29, -1.09, -2.23, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 45', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:45'),
('81e16733-b6f5-43bf-8d5d-68736af8bdf4'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-10-17'::date, '2025-10-17T13:15:00Z'::timestamptz, '2025-10-17T14:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22896, 22908, 458.51, 1.71, 2.11, 1.71, 9.24, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 46', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:46'),
('04c5e5fd-15ec-42b4-8143-52d7615274af'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-10-20'::date, '2025-10-20T13:15:00Z'::timestamptz, '2025-10-20T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22897, 22909, 183.72, 2.7, 3.1, 2.7, 8.74, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 47', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:47'),
('9de49fe5-5c1d-4338-8b8b-6221a45cb3e8'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-10-21'::date, '2025-10-21T13:15:00Z'::timestamptz, '2025-10-21T14:05:00Z'::timestamptz, 'NQ', 'Long', 2, 22898, 22910, 458.55, 2.41, 2.81, 2.41, 11.01, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 48', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:48'),
('1ccc4d51-e17c-4db6-809b-016ae50d3518'::uuid, '2bd343e1-ea2f-45ea-807c-315f04a54cb9'::uuid, '2025-10-21'::date, '2025-10-21T14:15:00Z'::timestamptz, '2025-10-21T15:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22899, 22911, 113.18, 3.05, 3.45, 3.05, 8.55, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 49', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:49'),
('70dab6a4-4095-4220-834d-e82ca3e5750c'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-10-22'::date, '2025-10-22T13:15:00Z'::timestamptz, '2025-10-22T14:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22900, 22891, -216.82, -0.91, -1.11, -0.91, -2.1, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 50', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:50'),
('9b62d08d-c119-4260-8b92-39a90a232984'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-10-23'::date, '2025-10-23T13:15:00Z'::timestamptz, '2025-10-23T14:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22901, 22913, 99.37, 1.74, 2.14, 1.74, 10.68, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 51', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:51'),
('dc2c64a0-3473-4ad0-8e74-1475eca52fb4'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-10-24'::date, '2025-10-24T13:15:00Z'::timestamptz, '2025-10-24T14:05:00Z'::timestamptz, 'MNQ', 'Long', 2, 22902, 22914, 152.36, 2.1, 2.5, 2.1, 10.02, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 52', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:52'),
('3bf23d90-85e4-4d53-8b0d-67248e2820e2'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-10-24'::date, '2025-10-24T14:15:00Z'::timestamptz, '2025-10-24T15:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22903, 22894, -260.13, -0.83, -1.03, -0.83, -5.31, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 53', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, true, false, 'wp000e:v1:primary:trade:53'),
('8ab8dbbb-4875-431f-8977-d9d9935f7fc1'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-10-27'::date, '2025-10-27T13:15:00Z'::timestamptz, '2025-10-27T14:05:00Z'::timestamptz, 'NQ', 'Long', 1, 22904, 22895, -213.61, -0.88, -1.08, -0.88, -4.56, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 54', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:54'),
('9773e90b-18fa-43d3-840f-25495c63c841'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-10-27'::date, '2025-10-27T14:15:00Z'::timestamptz, '2025-10-27T15:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22905, 22917, 477.24, 2.38, 2.78, 2.38, 11.28, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 55', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, true, 'wp000e:v1:primary:trade:55'),
('9709844b-a2b2-4529-8290-3d79781a8324'::uuid, '2bd343e1-ea2f-45ea-807c-315f04a54cb9'::uuid, '2025-10-28'::date, '2025-10-28T13:15:00Z'::timestamptz, '2025-10-28T14:05:00Z'::timestamptz, 'MNQ', 'Long', 2, 22906, 22918, 106.59, 2.27, 2.67, 2.27, 9.94, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 56', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:56'),
('c9023b6c-e1a5-4bc8-8d25-c6e8118bfa9c'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-10-29'::date, '2025-10-29T13:15:00Z'::timestamptz, '2025-10-29T14:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22907, 22898, -308.4, -1.32, -1.52, -1.32, -5.43, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 57', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:57'),
('d37b0305-6630-485b-8e83-af8e0e3fe9b5'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-10-30'::date, '2025-10-30T13:15:00Z'::timestamptz, '2025-10-30T14:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22908, 22899, -90.14, -0.55, -0.75, -0.55, -4.61, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 58', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:58'),
('3649c4e6-7e09-4f7b-8c43-c6d8f16fab1b'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-10-30'::date, '2025-10-30T14:15:00Z'::timestamptz, '2025-10-30T15:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22909, 22900, -273.55, -1.46, -1.66, -1.46, -2.52, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 59', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:59'),
('61e4280a-b891-450f-880e-190b18abc9f2'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-10-31'::date, '2025-10-31T13:15:00Z'::timestamptz, '2025-10-31T14:05:00Z'::timestamptz, 'NQ', 'Long', 2, 22910, 22922, 373.96, 1.16, 1.56, 1.16, 10.23, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 60', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:60'),
('b9dccf84-306b-4048-8e8f-64a4d9fe1e6d'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-11-03'::date, '2025-11-03T13:15:00Z'::timestamptz, '2025-11-03T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22911, 22923, 344.6, 3.11, 3.51, 3.11, 10.74, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 61', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:61'),
('853ea9c2-8564-43db-8dfc-03fe51210f9d'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-11-03'::date, '2025-11-03T14:15:00Z'::timestamptz, '2025-11-03T15:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22912, 22924, 359.54, 1.22, 1.62, 1.22, 8.94, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 62', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:62'),
('2bec0fe8-de95-4723-8f14-89bf5e1c6339'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-11-04'::date, '2025-11-04T13:15:00Z'::timestamptz, '2025-11-04T14:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22913, 22925, 469.94, 3.01, 3.41, 3.01, 11.25, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 63', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:63'),
('5ae87200-88bc-4d90-87a6-b54201f12f53'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-11-05'::date, '2025-11-05T13:15:00Z'::timestamptz, '2025-11-05T14:05:00Z'::timestamptz, 'MNQ', 'Long', 2, 22914, 22926, 391.27, 1.91, 2.31, 1.91, 11.57, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 64', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:64'),
('7aad46bb-04d1-4e4c-855f-82215d76eac6'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-11-06'::date, '2025-11-06T13:15:00Z'::timestamptz, '2025-11-06T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22915, 22927, 418.28, 3.01, 3.41, 3.01, 11.54, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 65', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:65'),
('48c83d30-f6e2-402a-89ef-b0d35845d6cf'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-11-06'::date, '2025-11-06T14:15:00Z'::timestamptz, '2025-11-06T15:05:00Z'::timestamptz, 'NQ', 'Long', 1, 22916, 22907, -140.43, -0.67, -0.87, -0.67, -4.29, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 66', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, true, 'wp000e:v1:primary:trade:66'),
('487aac50-879b-4a79-872b-23b88afb88a8'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-11-07'::date, '2025-11-07T13:15:00Z'::timestamptz, '2025-11-07T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22917, 22908, -123, -1.39, -1.59, -1.39, -4.39, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 67', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:67'),
('dfa213e2-3a09-4137-8246-f1f3b0960105'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-11-10'::date, '2025-11-10T13:15:00Z'::timestamptz, '2025-11-10T14:05:00Z'::timestamptz, 'MNQ', 'Long', 2, 22918, 22930, 126.95, 1.6, 2, 1.6, 11.75, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 68', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:68'),
('eeab3426-d167-4de5-86df-c9826b0c079a'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-11-11'::date, '2025-11-11T13:15:00Z'::timestamptz, '2025-11-11T14:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22919, 22910, -408.53, -1.06, -1.26, -1.06, -3.06, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 69', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:69'),
('8125509d-e2ec-4acc-83dc-8bdcfd4c0663'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-11-12'::date, '2025-11-12T13:15:00Z'::timestamptz, '2025-11-12T14:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22920, 22932, 171.57, 1.47, 1.87, 1.47, 9.03, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 70', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:70'),
('7b6844ba-4b85-4e0a-8961-58be12ecc1e1'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-11-12'::date, '2025-11-12T14:15:00Z'::timestamptz, '2025-11-12T15:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22921, 22912, -189.91, -0.85, -1.05, -0.85, -2.19, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 71', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:71'),
('73da64ed-c460-4edd-8ce4-114e4e1c87c1'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-11-13'::date, '2025-11-13T13:15:00Z'::timestamptz, '2025-11-13T14:05:00Z'::timestamptz, 'NQ', 'Long', 2, 22922, 22934, 210.56, 1.42, 1.82, 1.42, 8.4, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 72', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:72'),
('7d7c953c-baff-4c9e-8fb1-d3bf9c6370a8'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-11-14'::date, '2025-11-14T13:15:00Z'::timestamptz, '2025-11-14T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22923, 22935, 216.18, 1.02, 1.42, 1.02, 11.87, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 73', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:73'),
('0cc41052-6b82-4179-8b08-30779af14ff7'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-11-17'::date, '2025-11-17T13:15:00Z'::timestamptz, '2025-11-17T14:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22924, 22915, -203.39, -0.62, -0.82, -0.62, -5.26, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 74', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:74'),
('9657c4c4-dd4e-4407-8abf-70e1075407c0'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-11-18'::date, '2025-11-18T13:15:00Z'::timestamptz, '2025-11-18T14:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22925, 22937, 197.9, 2.71, 3.11, 2.71, 8.29, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 75', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:75'),
('9e26d74b-e514-4e25-8f9e-62180c8bd908'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-11-18'::date, '2025-11-18T14:15:00Z'::timestamptz, '2025-11-18T15:05:00Z'::timestamptz, 'MNQ', 'Long', 2, 22926, 22917, -388.86, -1.35, -1.55, -1.35, -5.57, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 76', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:76'),
('ad207436-3461-4408-8533-ad46dc247102'::uuid, '2bd343e1-ea2f-45ea-807c-315f04a54cb9'::uuid, '2025-11-19'::date, '2025-11-19T13:15:00Z'::timestamptz, '2025-11-19T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22927, 22939, 109.89, 2.86, 3.26, 2.86, 9.23, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 77', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, true, 'wp000e:v1:primary:trade:77'),
('79fbe6d5-2d05-44d3-8d92-6cf259699ed9'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-11-20'::date, '2025-11-20T13:15:00Z'::timestamptz, '2025-11-20T14:05:00Z'::timestamptz, 'NQ', 'Long', 1, 22928, 22940, 274.92, 2.36, 2.76, 2.36, 9.1, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 78', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:78'),
('9b2cfc66-db15-40e0-89a3-d60dfa112a5f'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-11-21'::date, '2025-11-21T13:15:00Z'::timestamptz, '2025-11-21T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22929, 22920, -105.35, -1.04, -1.24, -1.04, -5.37, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 79', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:79'),
('fed09283-d2a1-4e16-8689-4a2052d1ec74'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-11-21'::date, '2025-11-21T14:15:00Z'::timestamptz, '2025-11-21T15:05:00Z'::timestamptz, 'MNQ', 'Long', 2, 22930, 22921, -197.24, -1.03, -1.23, -1.03, -5.7, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 80', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:80'),
('973ff9e2-aef2-4088-8d8d-a5ab36edceaa'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-11-24'::date, '2025-11-24T13:15:00Z'::timestamptz, '2025-11-24T14:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22931, 22943, 424.81, 1.96, 2.36, 1.96, 8.71, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 81', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:81'),
('e7fef799-d01b-44a1-8afb-b8ca04081087'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-11-24'::date, '2025-11-24T14:15:00Z'::timestamptz, '2025-11-24T15:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22932, 22944, 448.22, 2.67, 3.07, 2.67, 9.61, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 82', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:82'),
('bc899d2c-85ac-471f-8533-f093ad3c64ac'::uuid, '3b483120-3300-4ad1-8300-e6320bc75d13'::uuid, '2025-11-25'::date, '2025-11-25T13:15:00Z'::timestamptz, '2025-11-25T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22933, 22945, 148.83, 1.71, 2.11, 1.71, 10.63, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 83', 'Focused', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:83'),
('2b994cbd-4811-4702-8d12-e4805b6b0286'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-11-26'::date, '2025-11-26T13:15:00Z'::timestamptz, '2025-11-26T14:05:00Z'::timestamptz, 'NQ', 'Long', 2, 22934, 22925, -113.66, -0.74, -0.94, -0.74, -5.73, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 84', 'Frustrated', 'Trending', '[wp000e:v1] psychology tag', false, false, false, 'wp000e:v1:primary:trade:84'),
('42b580d6-45f2-47a5-87e9-ac1e6422d4e5'::uuid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, '2025-11-27'::date, '2025-11-27T13:15:00Z'::timestamptz, '2025-11-27T14:05:00Z'::timestamptz, 'MNQ', 'Short', 1, 22935, 22947, 478.14, 3.38, 3.78, 3.38, 10.57, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 85', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:85'),
('1a17b674-bd78-4f8a-892c-ef4c0b3fe6f7'::uuid, '56d79437-a002-4188-89c0-ba979f0e5782'::uuid, '2025-11-27'::date, '2025-11-27T14:15:00Z'::timestamptz, '2025-11-27T15:05:00Z'::timestamptz, 'MNQ', 'Long', 1, 22936, 22948, 483.22, 3.22, 3.62, 3.22, 8, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 86', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:86'),
('5c71ecab-08dc-4f57-81be-59f61e930784'::uuid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, '2025-11-28'::date, '2025-11-28T13:15:00Z'::timestamptz, '2025-11-28T14:05:00Z'::timestamptz, 'NQ', 'Short', 1, 22937, 22949, 122.46, 2.66, 3.06, 2.66, 10.4, 'New York', 'WP-000E Opening Range', '[wp000e:v1] synthetic trade 87', 'Focused', 'Trending', '[wp000e:v1] psychology tag', true, false, false, 'wp000e:v1:primary:trade:87');

  INSERT INTO public.trades (
    id, user_id, account_id, account_name, account_size, account_type, account_category,
    mode, trade_mode, ticker, direction, contracts, entry_price, exit_price,
    entry_time, exit_time, trade_date, date, pnl, rr, max_rr_reached, realized_rr, points,
    session, strategy, notes, confidence, emotion, followed_plan,
    market_condition, psychology_notes, execution_rating,
    duration_seconds, duration_text, is_public, image_display_mode, reviewed,
    is_initial_import, import_source, import_fingerprint, created_at,
    full_tp, early_exit
  )
  SELECT
    s.id, uid, s.account_id, a.name, a.account_size, a.category, a.category,
    a.mode, a.mode, s.ticker, s.direction, s.contracts, s.entry_price, s.exit_price,
    s.entry_time, s.exit_time, s.trade_date, s.trade_date, s.pnl, s.rr, s.max_rr_reached, s.realized_rr, s.points,
    s.session, s.strategy, s.notes, 7, s.emotion, true,
    s.market_condition, s.psychology_notes, 4,
    3000, '50m', s.is_public, 'fit', true,
    false, 'manual', s.import_fingerprint, s.entry_time,
    s.full_tp, s.early_exit
  FROM _wp000e_trades s
  JOIN public.accounts a ON a.id = s.account_id AND a.user_id = uid
  WHERE NOT EXISTS (
    SELECT 1 FROM public.trades t WHERE t.user_id = uid AND t.import_fingerprint = s.import_fingerprint
  );

  INSERT INTO public.account_payout_cycles (
    id, user_id, account_id, payout_amount, started_at, ended_at,
    balance_before_payout, balance_after_payout, cycle_start_balance, cycle_number, note
  )
  VALUES
  ('6900d2bd-f3f9-46cb-81da-976ad5ace78b'::uuid, uid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, 1200, '2025-10-15T16:00:00Z', '2025-10-15T16:30:00Z', 52000, 50800, 50000, 1, '[wp000e:v1:payouts] funded cycle 1'),
  ('9fb6b737-308e-4efc-8cd0-d4cb1453b1bf'::uuid, uid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, 900, '2025-11-10T16:00:00Z', '2025-11-10T16:30:00Z', 51200, 50300, 50000, 2, '[wp000e:v1:payouts] funded cycle 2')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.account_payout_entries (
    id, user_id, account_id, amount, payout_date, note
  )
  VALUES
  ('1b284a9c-62ba-476d-85df-b7cd4c0f770a'::uuid, uid, 'd40e85a8-5a4d-4865-8bfa-72647059a576'::uuid, 650, '2025-11-01', '[wp000e:v1:payouts] live withdrawal')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.prop_firm_expenses (
    id, user_id, account_id, prop_firm_name, expense_type, tracker_kind, source,
    cost_per_account, quantity, date_paid, recurrence, notes
  )
  VALUES
  ('bad95a53-1863-4d40-8db8-9c5667d196bb'::uuid, uid, '2bd343e1-ea2f-45ea-807c-315f04a54cb9'::uuid, 'Apex', 'evaluation_purchase', 'prop_firm', 'manual', 167, 1, '2025-09-02', null, '[wp000e:v1] eval fee'),
  ('215f57b9-8fa4-4410-8b37-ad5d07a4195d'::uuid, uid, '99b488f6-d42f-4698-873a-7bd985eb5f0a'::uuid, 'Apex', 'reset_fee', 'prop_firm', 'manual', 85, 1, '2025-10-01', null, '[wp000e:v1] reset'),
  ('58433122-5bbc-47cd-887a-5fd1f9001ccb'::uuid, uid, null, 'Apex', 'subscription_renewal', 'prop_firm', 'manual', 49, 1, '2025-09-15', 'monthly', '[wp000e:v1] recurring data')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.achievements (
    id, user_id, achievement_type, category, title, description, achieved_at,
    value_numeric, is_public, metadata
  )
  VALUES
  ('e7001aca-111b-405d-89e3-9b9af1e3d12e'::uuid, uid, 'pnl_milestone', 'trading', 'WP-000E Milestone', 'Synthetic staging milestone', '2025-10-20T16:00:00Z', 1000, true, jsonb_build_object('seed','wp000e:v1','key','milestone_1'))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profile_posts (id, user_id, content, created_at)
  VALUES
  ('6e443447-5f43-4f69-8703-61b750e6afd8'::uuid, uid, '[wp000e:v1] Primary profile post — staging fixture', '2025-10-12T18:00:00Z')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.posts (id, user_id, trade_id, pnl, rr, caption, created_at)
  SELECT '197341ae-40d4-4464-8211-c11a132f06ca'::uuid, uid, t.id, t.pnl, t.rr, '[wp000e:v1] Public trade post', t.entry_time::timestamp
  FROM public.trades t
  WHERE t.user_id = uid AND t.import_fingerprint = 'wp000e:v1:primary:trade:2'
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.vault_items (id, user_id, content_type, content_id, created_at)
  SELECT
    'a033c8a5-fc92-4e34-8ac1-add4075a6d45'::uuid,
    uid,
    'trade',
    t.id,
    now()
  FROM public.trades t
  WHERE t.user_id = uid AND t.import_fingerprint = 'wp000e:v1:primary:trade:3'
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.ai_coach_conversations (
    id, user_id, kind, title, last_message_at, updated_at, last_message_preview
  )
  VALUES (
    '12ac04f8-1f66-4884-8893-41168118a89d'::uuid, uid, 'general_trade', 'WP-000E Analyst thread',
    '2025-11-01T12:00:00Z', '2025-11-01T12:00:00Z', '[wp000e:v1] Analyst preview'
  )
  ON CONFLICT (id) DO NOTHING;
END $$;
COMMIT;

-- WP-000E social fixtures (wp000e:v1)
BEGIN;
SET LOCAL session_replication_role = replica;
INSERT INTO public.followers (follower_id, following_id)
VALUES
  ('bc760fd3-6cf1-493c-8b5c-e7d953928d8c'::uuid, 'b9da7b2d-6085-4b26-879d-22dda178aa7b'::uuid),
  ('4f4d2e88-f59b-412c-80b1-fe8899859fd2'::uuid, 'b9da7b2d-6085-4b26-879d-22dda178aa7b'::uuid),
  ('b9da7b2d-6085-4b26-879d-22dda178aa7b'::uuid, 'bc760fd3-6cf1-493c-8b5c-e7d953928d8c'::uuid)
ON CONFLICT DO NOTHING;

INSERT INTO public.conversations (id, is_group, name, last_message, last_message_at, created_at)
VALUES
  ('825c3ca3-a457-4ee2-8856-c0c6299eaeef'::uuid, false, null, '[wp000e:v1] Hey from secondary', '2025-11-05T15:00:00Z', '2025-11-05T14:55:00Z'),
  ('aeb90219-7a26-44ed-8570-9a715f1bc5aa'::uuid, true, 'WP-000E Fixture Group', '[wp000e:v1] Group hello', '2025-11-06T16:00:00Z', '2025-11-06T15:30:00Z')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.conversation_participants (id, conversation_id, user_id, joined_at)
VALUES
  ('8b2e0937-92ce-46cf-82c7-dadda8bd82a3'::uuid, '825c3ca3-a457-4ee2-8856-c0c6299eaeef'::uuid, 'b9da7b2d-6085-4b26-879d-22dda178aa7b'::uuid, '2025-11-05T14:55:00Z'),
  ('fdc105a2-e5fe-4bd1-8d94-1f903d5cb833'::uuid, '825c3ca3-a457-4ee2-8856-c0c6299eaeef'::uuid, 'bc760fd3-6cf1-493c-8b5c-e7d953928d8c'::uuid, '2025-11-05T14:55:00Z'),
  ('3bd59b96-d9cc-4aa7-899e-1658dce3b09f'::uuid, 'aeb90219-7a26-44ed-8570-9a715f1bc5aa'::uuid, 'b9da7b2d-6085-4b26-879d-22dda178aa7b'::uuid, '2025-11-06T15:30:00Z'),
  ('f951901c-7080-4578-8873-c548f7b3831d'::uuid, 'aeb90219-7a26-44ed-8570-9a715f1bc5aa'::uuid, 'bc760fd3-6cf1-493c-8b5c-e7d953928d8c'::uuid, '2025-11-06T15:30:00Z'),
  ('a841cfeb-9ae8-48b6-8a79-be84f972bcff'::uuid, 'aeb90219-7a26-44ed-8570-9a715f1bc5aa'::uuid, '4f4d2e88-f59b-412c-80b1-fe8899859fd2'::uuid, '2025-11-06T15:30:00Z')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.direct_messages (
  id, conversation_id, sender_id, recipient_id, content, is_read, created_at
)
VALUES
  ('e1831dcf-9d19-4db2-819b-2b704c4736d0'::uuid, '825c3ca3-a457-4ee2-8856-c0c6299eaeef'::uuid, 'bc760fd3-6cf1-493c-8b5c-e7d953928d8c'::uuid, 'b9da7b2d-6085-4b26-879d-22dda178aa7b'::uuid, '[wp000e:v1] DM unread for primary', false, '2025-11-05T15:00:00Z'),
  ('ea5e9f33-a52d-4e0b-839d-f59b4ff4c9dd'::uuid, '825c3ca3-a457-4ee2-8856-c0c6299eaeef'::uuid, 'b9da7b2d-6085-4b26-879d-22dda178aa7b'::uuid, 'bc760fd3-6cf1-493c-8b5c-e7d953928d8c'::uuid, '[wp000e:v1] Reply from primary', true, '2025-11-05T15:05:00Z')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.notifications (
  id, user_id, sender_id, type, message, read, created_at
)
VALUES
  ('ebbf120e-83c4-4e67-85ce-73daebd99407'::uuid, 'b9da7b2d-6085-4b26-879d-22dda178aa7b'::uuid, '4f4d2e88-f59b-412c-80b1-fe8899859fd2'::uuid, 'follow', '[wp000e:v1] Free trader followed you', false, '2025-11-04T12:00:00Z')
ON CONFLICT (id) DO NOTHING;

-- Private profile: secondary is NOT following private_trader (RLS negative test via app)
SET LOCAL session_replication_role = DEFAULT;
COMMIT;
