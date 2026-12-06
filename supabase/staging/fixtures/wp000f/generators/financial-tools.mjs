import { deterministicUuid } from "../deterministic.mjs"
import { WP000F_SEED_NAMESPACE } from "../namespace.mjs"
import {
  replicationEpilogue,
  replicationPreamble,
  sqlStr,
} from "../sql-helpers.mjs"

function sqlNum(n) {
  if (n == null) return "null"
  return String(n)
}

/** Prop expenses + payout cycles on secondary_pro accounts only. */
export function buildFinancialToolsSql(idsByRole, journalMeta) {
  const NS = WP000F_SEED_NAMESPACE
  const secondary = idsByRole.secondary_pro
  const fundedId = journalMeta?.accounts?.[1]
  if (!fundedId) {
    return { sql: `-- skip financial tools: no secondary accounts\n`, meta: {} }
  }

  const cycle1 = deterministicUuid("fin:payout:1")
  const lines = []
  lines.push(replicationPreamble(`WP000F financial tools (${NS})`))

  lines.push(`INSERT INTO public.account_payout_cycles (
  id, user_id, account_id, started_at, cycle_start_balance, payout_amount, cycle_number, note
) VALUES (
  ${sqlStr(cycle1)}::uuid,
  ${sqlStr(secondary)}::uuid,
  ${sqlStr(fundedId)}::uuid,
  '2025-10-01T00:00:00Z',
  ${sqlNum(100000)},
  ${sqlNum(2500)},
  1,
  ${sqlStr(`[${NS}] payout cycle`)}
) ON CONFLICT (id) DO NOTHING;`)

  lines.push(`INSERT INTO public.prop_firm_expenses (
  id, user_id, account_id, prop_firm_name, expense_type, tracker_kind, source,
  cost_per_account, quantity, date_paid, recurrence, notes
) VALUES
  (${sqlStr(deterministicUuid("fin:expense:1"))}::uuid, ${sqlStr(secondary)}::uuid, ${sqlStr(fundedId)}::uuid, 'FixtureFirm', 'evaluation_purchase', 'prop_firm', 'manual', 149, 1, '2025-10-05', null, ${sqlStr(`[${NS}] one-time eval fee`)}),
  (${sqlStr(deterministicUuid("fin:expense:2"))}::uuid, ${sqlStr(secondary)}::uuid, null, 'FixtureFirm', 'subscription_renewal', 'prop_firm', 'manual', 49, 1, '2025-10-12', 'monthly', ${sqlStr(`[${NS}] recurring data`)})
ON CONFLICT (id) DO NOTHING;`)

  lines.push(replicationEpilogue())

  return {
    sql: lines.join("\n"),
    meta: { payout_cycle_id: cycle1, expense_count: 2 },
  }
}