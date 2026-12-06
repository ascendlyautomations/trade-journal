import { deterministicUuid, fingerprint } from "../deterministic.mjs"
import { WP000F_SEED_NAMESPACE } from "../namespace.mjs"
import { sqlBool, sqlStr } from "../sql-helpers.mjs"

function sqlNum(n) {
  if (n == null) return "null"
  return String(n)
}

/** Journal + analytics expansion on secondary_pro only (never primary_pro anchors). */
export function buildJournalSecondarySql(idsByRole) {
  const NS = WP000F_SEED_NAMESPACE
  const secondary = idsByRole.secondary_pro
  const accEval = deterministicUuid("journal:secondary:account:eval")
  const accFunded = deterministicUuid("journal:secondary:account:funded")
  const accLive = deterministicUuid("journal:secondary:account:live")

  const pnls = [120.5, -85.25, 0, 340, -42, 18.75, -210, 95, 55, -30, 410, 22]
  let sumPnl = 0
  const tradeValues = []
  for (let i = 0; i < pnls.length; i++) {
    const fp = fingerprint(`secondary:trade:${i}`)
    const id = deterministicUuid(`secondary:trade:${i}`)
    const pnl = pnls[i]
    sumPnl += pnl
    const day = 5 + i
    const accId =
      i % 3 === 0 ? accEval : i % 3 === 1 ? accFunded : accLive
    tradeValues.push(
      `(${sqlStr(id)}::uuid, ${sqlStr(accId)}::uuid, ${sqlStr(`2025-11-${String(day).padStart(2, "0")}`)}::date, '2025-11-${String(day).padStart(2, "0")}T14:30:00Z'::timestamptz, '2025-11-${String(day).padStart(2, "0")}T15:00:00Z'::timestamptz, 'NQ', ${i % 2 === 0 ? "'long'" : "'short'"}, 2, ${sqlNum(pnl)}, ${sqlNum(pnl > 0 ? 1.2 : pnl < 0 ? -1 : 0)}, ${sqlBool(i % 4 !== 3)}, ${sqlStr(fp)})`
    )
  }

  const sql = `-- WP000F secondary journal (${NS})
BEGIN;
SET LOCAL session_replication_role = replica;
DO $$
DECLARE
  uid uuid := ${sqlStr(secondary)}::uuid;
BEGIN
  INSERT INTO public.accounts (
    id, user_id, name, category, mode, account_size, can_add_trades, is_active,
    show_in_account_dropdowns, profit_target, max_drawdown, note, account_lifecycle_id
  ) VALUES
  (${sqlStr(accEval)}::uuid, uid, 'WP000F Secondary Eval', 'Prop Firm', 'Eval', '50000', true, true, true, 3000, 2500, ${sqlStr(`[${NS}] eval`)}, ${sqlStr(accEval)}::uuid),
  (${sqlStr(accFunded)}::uuid, uid, 'WP000F Secondary Funded', 'Prop Firm', 'Funded', '100000', true, true, true, null, 2500, ${sqlStr(`[${NS}] funded`)}, ${sqlStr(accFunded)}::uuid),
  (${sqlStr(accLive)}::uuid, uid, 'WP000F Secondary Live', 'Personal', 'Live', '15000', true, true, true, null, null, ${sqlStr(`[${NS}] live`)}, ${sqlStr(accLive)}::uuid)
  ON CONFLICT (id) DO UPDATE SET note = EXCLUDED.note WHERE accounts.user_id = uid;

  CREATE TEMP TABLE _wp000f_sec_trades (
    id uuid, account_id uuid, trade_date date, entry_time timestamptz, exit_time timestamptz,
    ticker text, direction text, contracts int, pnl numeric, rr numeric, is_public boolean,
    import_fingerprint text
  ) ON COMMIT DROP;
  INSERT INTO _wp000f_sec_trades VALUES
${tradeValues.join(",\n")};

  INSERT INTO public.trades (
    id, user_id, account_id, account_name, account_size, account_type, account_category,
    mode, trade_mode, ticker, direction, contracts, entry_time, exit_time, trade_date, date,
    pnl, rr, is_public, import_source, import_fingerprint, created_at
  )
  SELECT
    s.id, uid, s.account_id::text, a.name, a.account_size, a.category, a.category,
    a.mode, a.mode, s.ticker, s.direction, s.contracts, s.entry_time, s.exit_time,
    s.trade_date, s.trade_date, s.pnl, s.rr, s.is_public, 'manual', s.import_fingerprint, s.entry_time
  FROM _wp000f_sec_trades s
  JOIN public.accounts a ON a.id = s.account_id AND a.user_id = uid
  WHERE NOT EXISTS (
    SELECT 1 FROM public.trades t WHERE t.user_id = uid AND t.import_fingerprint = s.import_fingerprint
  );
END $$;
SET LOCAL session_replication_role = DEFAULT;
COMMIT;
`

  return {
    sql,
    meta: {
      owner_role: "secondary_pro",
      expected_trade_count: pnls.length,
      expected_net_pnl: Math.round(sumPnl * 100) / 100,
      accounts: [accEval, accFunded, accLive],
    },
  }
}