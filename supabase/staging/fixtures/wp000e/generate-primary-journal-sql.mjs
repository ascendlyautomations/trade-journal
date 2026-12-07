/**
 * Deterministic WP-000E primary journal SQL (~90d history, MF-001 anchors).
 * Output: stdout SQL, idempotent via import_fingerprint / fixture notes.
 */
import { WP000E_SEED_NAMESPACE } from "./identities.mjs"
import { deterministicUuid, hashSeedToInt, mulberry32 } from "./deterministic.mjs"
import { buildReferenceDatePlan } from "../shared/reference-dates.mjs"

const refPlan = buildReferenceDatePlan()
const START = refPlan.journal_start
const END = refPlan.journal_end
const TARGET_MIN = 85
const NS = WP000E_SEED_NAMESPACE

function sqlStr(s) {
  if (s == null) return "null"
  return `'${String(s).replace(/'/g, "''")}'`
}

function sqlNum(n) {
  if (n == null) return "null"
  return String(n)
}

function parseDate(s) {
  const [y, m, d] = s.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function formatDate(d) {
  return d.toISOString().slice(0, 10)
}

function addDays(d, n) {
  const x = new Date(d)
  x.setUTCDate(x.getUTCDate() + n)
  return x
}

function isWeekday(d) {
  const dow = d.getUTCDay()
  return dow >= 1 && dow <= 5
}

function round2(n) {
  return Math.round(n * 100) / 100
}

export function buildPrimaryJournalSql(userId) {
  const rng = mulberry32(hashSeedToInt(`${NS}:primary:${userId}:trades`))
  const accEval = deterministicUuid("primary:account:eval")
  const accFunded = deterministicUuid("primary:account:funded")
  const accLive = deterministicUuid("primary:account:live")
  const accCopyA = deterministicUuid("primary:account:copy_a")
  const accCopyB = deterministicUuid("primary:account:copy_b")
  const copyGroupId = deterministicUuid("primary:copy_group:1")

  const trades = []
  let totalPnl = 0
  let mf101Pnl = 0
  const mf101Id = deterministicUuid("primary:trade:mf1-01")

  let day = parseDate(START)
  const end = parseDate(END)
  let tradeIndex = 0
  while (day <= end) {
    if (isWeekday(day)) {
      const sessions = day.getUTCDate() % 3 === 0 ? 2 : 1
      for (let s = 0; s < sessions; s++) {
        tradeIndex += 1
        const id =
          tradeIndex === 1 ? mf101Id : deterministicUuid(`primary:trade:${tradeIndex}`)
        const accountPick =
          tradeIndex % 5 === 0
            ? accLive
            : tradeIndex % 3 === 0
              ? accFunded
              : tradeIndex % 7 === 0
                ? accEval
                : tradeIndex % 2 === 0
                  ? accCopyA
                  : accCopyB
        const direction = tradeIndex % 2 === 0 ? "Long" : "Short"
        const win = rng() > 0.42
        let pnl = win ? round2(80 + rng() * 420) : round2(-(60 + rng() * 380))
        if (tradeIndex === 1) {
          pnl = 250.5
          mf101Pnl = pnl
        }
        const rr = win ? round2(1 + rng() * 2.5) : round2(-(0.5 + rng()))
        const points = round2((win ? 8 : -6) + rng() * 4)
        const tradeDate = formatDate(day)
        const entryHour = 13 + (s % 3)
        const entry = `${tradeDate}T${String(entryHour).padStart(2, "0")}:15:00Z`
        const exit = `${tradeDate}T${String(entryHour + 1).padStart(2, "0")}:05:00Z`
        const fingerprint = `${NS}:primary:trade:${tradeIndex}`
        const isPublic = tradeIndex <= 12 || tradeIndex % 11 === 0
        trades.push({
          id,
          account_id: accountPick,
          trade_date: tradeDate,
          entry_time: entry,
          exit_time: exit,
          ticker: tradeIndex % 3 === 0 ? "NQ" : "MNQ",
          direction,
          contracts: tradeIndex % 4 === 0 ? 2 : 1,
          entry_price: 22850 + tradeIndex,
          exit_price: 22850 + tradeIndex + (win ? 12 : -9),
          pnl,
          rr,
          max_rr_reached: win ? round2(rr + 0.4) : round2(rr - 0.2),
          realized_rr: rr,
          points,
          session: entryHour < 15 ? "New York" : "New York PM",
          strategy: "WP-000E Opening Range",
          notes: `[${NS}] synthetic trade ${tradeIndex}`,
          emotion: win ? "Focused" : "Frustrated",
          market_condition: "Trending",
          psychology_notes: `[${NS}] psychology tag`,
          full_tp: win && rr > 1.8,
          early_exit: !win && rng() > 0.6,
          is_public: isPublic,
          import_fingerprint: fingerprint,
        })
        totalPnl += pnl
      }
    }
    day = addDays(day, 1)
  }

  if (trades.length < TARGET_MIN) {
    throw new Error(`Trade generator produced ${trades.length} < ${TARGET_MIN}`)
  }

  const tradeValues = trades
    .map((t) => {
      return `(${sqlStr(t.id)}::uuid, ${sqlStr(t.account_id)}::uuid, ${sqlStr(t.trade_date)}::date, ${sqlStr(t.entry_time)}::timestamptz, ${sqlStr(t.exit_time)}::timestamptz, ${sqlStr(t.ticker)}, ${sqlStr(t.direction)}, ${sqlNum(t.contracts)}, ${sqlNum(t.entry_price)}, ${sqlNum(t.exit_price)}, ${sqlNum(t.pnl)}, ${sqlNum(t.rr)}, ${sqlNum(t.max_rr_reached)}, ${sqlNum(t.realized_rr)}, ${sqlNum(t.points)}, ${sqlStr(t.session)}, ${sqlStr(t.strategy)}, ${sqlStr(t.notes)}, ${sqlStr(t.emotion)}, ${sqlStr(t.market_condition)}, ${sqlStr(t.psychology_notes)}, ${t.full_tp}, ${t.early_exit}, ${t.is_public}, ${sqlStr(t.import_fingerprint)})`
    })
    .join(",\n")

  const expected = {
    trade_count: trades.length,
    total_pnl: round2(totalPnl),
    mf1_01_trade_id: mf101Id,
    mf1_01_pnl: mf101Pnl,
  }

  const sql = `-- WP-000E primary journal apply (namespace ${NS})
BEGIN;
DO $$
DECLARE
  uid uuid := ${sqlStr(userId)}::uuid;
BEGIN
  INSERT INTO public.copy_trading_groups (id, user_id, name, updated_at)
  VALUES (${sqlStr(copyGroupId)}::uuid, uid, 'WP-000E Copy Group', now())
  ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name
  WHERE copy_trading_groups.user_id = uid;

  INSERT INTO public.accounts (
    id, user_id, name, category, mode, account_size, can_add_trades, is_active,
    show_in_account_dropdowns, profit_target, max_drawdown, daily_drawdown,
    drawdown_type, winning_day_threshold, payout_drawdown_behavior, note
  ) VALUES
  (${sqlStr(accEval)}::uuid, uid, 'WP-000E Apex Eval', 'Prop Firm', 'Eval', '50000', true, true, true, 3000, 2500, 1200, 'end_of_day_trailing', 150, null, '[${NS}] eval'),
  (${sqlStr(accFunded)}::uuid, uid, 'WP-000E Apex Funded', 'Prop Firm', 'Funded', '50000', true, true, true, null, 2500, 1200, 'end_of_day_trailing', 150, 'keep_trailing', '[${NS}] funded'),
  (${sqlStr(accLive)}::uuid, uid, 'WP-000E Personal Live', 'Personal', 'Live', '25000', true, true, true, null, null, null, null, null, null, '[${NS}] live'),
  (${sqlStr(accCopyA)}::uuid, uid, 'WP-000E Copy A', 'Personal', 'Live', '10000', true, true, true, null, null, null, null, null, null, '[${NS}] copy-a'),
  (${sqlStr(accCopyB)}::uuid, uid, 'WP-000E Copy B', 'Personal', 'Live', '10000', true, true, true, null, null, null, null, null, null, '[${NS}] copy-b')
  ON CONFLICT (id) DO UPDATE SET note = EXCLUDED.note WHERE accounts.user_id = uid;

  INSERT INTO public.copy_trading_group_accounts (id, group_id, account_id, user_id, sort_order)
  VALUES
  (${sqlStr(deterministicUuid("primary:copy_link:a"))}::uuid, ${sqlStr(copyGroupId)}::uuid, ${sqlStr(accCopyA)}::uuid, uid, 0),
  (${sqlStr(deterministicUuid("primary:copy_link:b"))}::uuid, ${sqlStr(copyGroupId)}::uuid, ${sqlStr(accCopyB)}::uuid, uid, 1)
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
${tradeValues};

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
  (${sqlStr(deterministicUuid("primary:payout:1"))}::uuid, uid, ${sqlStr(accFunded)}::uuid, 1200, '2025-10-15T16:00:00Z', '2025-10-15T16:30:00Z', 52000, 50800, 50000, 1, '[${NS}:payouts] funded cycle 1'),
  (${sqlStr(deterministicUuid("primary:payout:2"))}::uuid, uid, ${sqlStr(accFunded)}::uuid, 900, '2025-11-10T16:00:00Z', '2025-11-10T16:30:00Z', 51200, 50300, 50000, 2, '[${NS}:payouts] funded cycle 2')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.account_payout_entries (
    id, user_id, account_id, amount, payout_date, note
  )
  VALUES
  (${sqlStr(deterministicUuid("primary:live_payout:1"))}::uuid, uid, ${sqlStr(accLive)}::uuid, 650, '2025-11-01', '[${NS}:payouts] live withdrawal')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.prop_firm_expenses (
    id, user_id, account_id, prop_firm_name, expense_type, tracker_kind, source,
    cost_per_account, quantity, date_paid, recurrence, notes
  )
  VALUES
  (${sqlStr(deterministicUuid("primary:expense:1"))}::uuid, uid, ${sqlStr(accEval)}::uuid, 'Apex', 'evaluation_purchase', 'prop_firm', 'manual', 167, 1, '2025-09-02', null, '[${NS}] eval fee'),
  (${sqlStr(deterministicUuid("primary:expense:2"))}::uuid, uid, ${sqlStr(accFunded)}::uuid, 'Apex', 'reset_fee', 'prop_firm', 'manual', 85, 1, '2025-10-01', null, '[${NS}] reset'),
  (${sqlStr(deterministicUuid("primary:expense:recur"))}::uuid, uid, null, 'Apex', 'subscription_renewal', 'prop_firm', 'manual', 49, 1, '2025-09-15', 'monthly', '[${NS}] recurring data')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.achievements (
    id, user_id, achievement_type, category, title, description, achieved_at,
    value_numeric, is_public, metadata
  )
  VALUES
  (${sqlStr(deterministicUuid("primary:ach:1"))}::uuid, uid, 'pnl_milestone', 'trading', 'WP-000E Milestone', 'Synthetic staging milestone', '2025-10-20T16:00:00Z', 1000, true, jsonb_build_object('seed','${NS}','key','milestone_1'))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profile_posts (id, user_id, content, created_at)
  VALUES
  (${sqlStr(deterministicUuid("primary:post:1"))}::uuid, uid, '[${NS}] Primary profile post — staging fixture', '2025-10-12T18:00:00Z')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.posts (id, user_id, trade_id, pnl, rr, caption, created_at)
  SELECT ${sqlStr(deterministicUuid("primary:feed:1"))}::uuid, uid, t.id, t.pnl, t.rr, '[${NS}] Public trade post', t.entry_time::timestamp
  FROM public.trades t
  WHERE t.user_id = uid AND t.import_fingerprint = ${sqlStr(`${NS}:primary:trade:2`)}
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.vault_items (id, user_id, content_type, content_id, created_at)
  SELECT
    ${sqlStr(deterministicUuid("primary:vault:1"))}::uuid,
    uid,
    'trade',
    t.id,
    now()
  FROM public.trades t
  WHERE t.user_id = uid AND t.import_fingerprint = ${sqlStr(`${NS}:primary:trade:3`)}
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.ai_coach_conversations (
    id, user_id, kind, title, last_message_at, updated_at, last_message_preview
  )
  VALUES (
    ${sqlStr(deterministicUuid("primary:ai:1"))}::uuid, uid, 'general_trade', 'WP-000E Analyst thread',
    '2025-11-01T12:00:00Z', '2025-11-01T12:00:00Z', '[${NS}] Analyst preview'
  )
  ON CONFLICT (id) DO NOTHING;
END $$;
COMMIT;
`
  return { sql, expected }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const userId = process.argv[2]
  if (!userId) {
    console.error("usage: node generate-primary-journal-sql.mjs <userId>")
    process.exit(1)
  }
  const { sql, expected } = buildPrimaryJournalSql(userId)
  console.log(sql)
  console.error(JSON.stringify({ expected }, null, 2))
}