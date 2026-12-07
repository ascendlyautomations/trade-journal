import {
  buildReferenceDatePlan,
  computeShiftDays,
  formatIsoDateUtc,
} from "../shared/reference-dates.mjs"
import { fixtureNamespaceSqlLiterals, loadFixtureUserIds, sqlFixtureUserIdArray } from "../shared/fixture-scope.mjs"

function sqlStr(s) {
  return `'${String(s).replace(/'/g, "''")}'`
}

/**
 * @param {{ shiftDays: number, plan: ReturnType<typeof buildReferenceDatePlan>, userIds: string[], byRole: Record<string,string> }}
 */
export function buildP3_002RefreshSql({ shiftDays, plan, userIds, byRole }) {
  const NS = fixtureNamespaceSqlLiterals()
  const users = sqlFixtureUserIdArray(userIds)
  const interval = `${shiftDays} days`
  const trialEnd = new Date(`${plan.reference_date}T12:00:00Z`)
  trialEnd.setUTCDate(trialEnd.getUTCDate() + 7)
  const expiredTrial = new Date(`${plan.reference_date}T12:00:00Z`)
  expiredTrial.setUTCDate(expiredTrial.getUTCDate() - 14)

  const shiftTs = (col) => `(${col}::timestamptz) + ${sqlStr(interval)}::interval`
  const shiftDate = (col) => `${col} + ${shiftDays}`

  return `-- P3-002 fixture date refresh (staging only)
-- reference_date=${plan.reference_date} journal_end=${plan.journal_end} shift_days=${shiftDays}
BEGIN;

CREATE TEMP TABLE _p3_fixture_users (id uuid PRIMARY KEY);
INSERT INTO _p3_fixture_users (id)
SELECT unnest(${users});

-- —— Trades (anchors: preserve ids, pnl, fingerprints) ——
UPDATE public.trades t
SET
  trade_date = ${shiftDate("trade_date")},
  date = ${shiftDate("date")},
  entry_time = ${shiftTs("entry_time")},
  exit_time = ${shiftTs("exit_time")},
  created_at = ${shiftTs("created_at")},
  first_published_at = CASE WHEN first_published_at IS NOT NULL THEN ${shiftTs("first_published_at")} ELSE NULL END
WHERE t.import_fingerprint LIKE ${sqlStr(`${NS.wp000e}:%`)}
   OR t.import_fingerprint LIKE ${sqlStr(`${NS.wp000f}:%`)};

-- —— Financial tools ——
UPDATE public.account_payout_cycles c
SET started_at = ${shiftTs("started_at")},
    ended_at = ${shiftTs("ended_at")}
WHERE c.note LIKE ${sqlStr(`%[${NS.wp000e}%`)};

UPDATE public.account_payout_entries e
SET payout_date = e.payout_date + ${shiftDays}
WHERE e.note LIKE ${sqlStr(`%[${NS.wp000e}%`)};

UPDATE public.prop_firm_expenses e
SET date_paid = e.date_paid + ${shiftDays}
WHERE e.notes LIKE ${sqlStr(`%[${NS.wp000e}]%`)}
   OR e.notes LIKE ${sqlStr(`%[${NS.wp000f}]%`)};

-- —— Achievements / AI ——
UPDATE public.achievements a
SET achieved_at = ${shiftTs("achieved_at")}
WHERE a.user_id IN (SELECT id FROM _p3_fixture_users)
  AND (a.title LIKE 'WP-000E%' OR a.metadata->>'seed' = ${sqlStr(NS.wp000e)});

UPDATE public.ai_coach_conversations c
SET last_message_at = ${shiftTs("last_message_at")},
    updated_at = ${shiftTs("updated_at")},
    created_at = CASE WHEN created_at IS NOT NULL THEN ${shiftTs("created_at")} ELSE created_at END
WHERE c.user_id IN (SELECT id FROM _p3_fixture_users)
  AND (c.title LIKE 'WP-000E%' OR c.last_message_preview LIKE ${sqlStr(`%[${NS.wp000e}]%`)}
       OR c.last_message_preview LIKE ${sqlStr(`%[${NS.wp000f}]%`)});

-- —— Social (namespace-tagged) ——
UPDATE public.profile_posts p
SET created_at = ${shiftTs("created_at")}
WHERE p.content LIKE ${sqlStr(`%[${NS.wp000e}]%`)}
   OR p.content LIKE ${sqlStr(`%[${NS.wp000f}]%`)};

UPDATE public.posts p
SET created_at = ${shiftTs("created_at")}
WHERE p.caption LIKE ${sqlStr(`%[${NS.wp000e}]%`)}
   OR p.trade_id IN (
     SELECT id FROM public.trades WHERE import_fingerprint LIKE ${sqlStr(`${NS.wp000e}:%`)}
   );

UPDATE public.reels r
SET created_at = ${shiftTs("created_at")},
    updated_at = ${shiftTs("updated_at")}
WHERE r.caption LIKE ${sqlStr(`%[${NS.wp000f}]%`)};

UPDATE public.conversations c
SET last_message_at = ${shiftTs("last_message_at")},
    created_at = ${shiftTs("created_at")}
WHERE c.last_message LIKE ${sqlStr(`%[${NS.wp000e}]%`)}
   OR c.last_message LIKE ${sqlStr(`%[${NS.wp000f}]%`)};

UPDATE public.conversation_participants cp
SET joined_at = ${shiftTs("joined_at")}
WHERE cp.conversation_id IN (
  SELECT id FROM public.conversations
  WHERE last_message LIKE ${sqlStr(`%[${NS.wp000e}]%`)}
     OR last_message LIKE ${sqlStr(`%[${NS.wp000f}]%`)}
);

UPDATE public.direct_messages m
SET created_at = ${shiftTs("created_at")}
WHERE m.content LIKE ${sqlStr(`%[${NS.wp000e}]%`)}
   OR m.content LIKE ${sqlStr(`%[${NS.wp000f}]%`)};

UPDATE public.conversation_member_preferences p
SET last_read_at = CASE WHEN last_read_at IS NOT NULL THEN ${shiftTs("last_read_at")} ELSE NULL END
WHERE p.user_id IN (SELECT id FROM _p3_fixture_users);

UPDATE public.notifications n
SET created_at = ${shiftTs("created_at")}
WHERE n.message LIKE ${sqlStr(`%[${NS.wp000e}]%`)}
   OR n.message LIKE ${sqlStr(`%[${NS.wp000f}]%`)};

UPDATE public.room_messages rm
SET created_at = ${shiftTs("created_at")}
WHERE rm.content LIKE ${sqlStr(`%[${NS.wp000f}]%`)};

-- —— Entitlements (absolute, not shifted) ——
UPDATE public.profiles SET trial_end = ${sqlStr(trialEnd.toISOString())}::timestamptz
WHERE id = ${sqlStr(byRole.trial_trader)}::uuid;

UPDATE public.profiles SET trial_end = ${sqlStr(expiredTrial.toISOString())}::timestamptz
WHERE id = ${sqlStr(byRole.expired_trader)}::uuid;

-- —— Rebuild derived analytics for fixture traders ——
SELECT public.rebuild_trade_daily_stats_for_user(${sqlStr(byRole.primary_pro)}::uuid);
SELECT public.rebuild_trade_daily_stats_for_user(${sqlStr(byRole.secondary_pro)}::uuid);
SELECT public.rebuild_trade_public_daily_stats_for_user(${sqlStr(byRole.primary_pro)}::uuid, false);
SELECT public.rebuild_trade_public_daily_stats_for_user(${sqlStr(byRole.secondary_pro)}::uuid, false);

-- —— Social recency layer (minutes / hours / days ago) ——
WITH ranked AS (
  SELECT id,
    row_number() OVER (ORDER BY created_at DESC) AS rn
  FROM public.notifications
  WHERE message LIKE '%[wp000e:v1]%' OR message LIKE '%[wp000f:v1]%'
)
UPDATE public.notifications n
SET created_at = now() - (
  CASE r.rn
    WHEN 1 THEN interval '12 minutes'
    WHEN 2 THEN interval '2 hours'
    WHEN 3 THEN interval '1 day'
    WHEN 4 THEN interval '2 days'
    WHEN 5 THEN interval '4 days'
    ELSE interval '7 days'
  END
)
FROM ranked r
WHERE n.id = r.id;

WITH ranked AS (
  SELECT id, row_number() OVER (ORDER BY created_at DESC) AS rn
  FROM public.direct_messages
  WHERE content LIKE '%[wp000e:v1]%' OR content LIKE '%[wp000f:v1]%'
)
UPDATE public.direct_messages m
SET created_at = now() - (
  CASE r.rn
    WHEN 1 THEN interval '25 minutes'
    WHEN 2 THEN interval '3 hours'
    WHEN 3 THEN interval '6 hours'
  ELSE interval '18 hours'
  END
)
FROM ranked r
WHERE m.id = r.id;

UPDATE public.conversations c
SET last_message_at = (
  SELECT max(created_at) FROM public.direct_messages dm
  WHERE dm.conversation_id = c.id
)
WHERE c.last_message LIKE '%[wp000e:v1]%';

COMMIT;
`
}

/**
 * @param {string} currentMaxTradeDate YYYY-MM-DD from staging
 * @param {string} [referenceDateOverride]
 */
export function planRefreshFromStaging(currentMaxTradeDate, referenceDateOverride) {
  const plan = buildReferenceDatePlan({ referenceDate: referenceDateOverride })
  const shiftDays = computeShiftDays(
    currentMaxTradeDate || plan.legacy_journal_end,
    new Date(`${plan.journal_end}T00:00:00Z`)
  )
  return { plan, shiftDays }
}

export function buildRefreshPackage(currentMaxTradeDate, referenceDateOverride) {
  const { plan, shiftDays } = planRefreshFromStaging(currentMaxTradeDate, referenceDateOverride)
  const { userIds, byRole } = loadFixtureUserIds()
  if (shiftDays === 0) {
    return {
      plan,
      shiftDays,
      sql: `-- P3-002: shift_days=0; no date refresh required\n`,
      skipApply: true,
    }
  }
  const sql = buildP3_002RefreshSql({ shiftDays, plan, userIds, byRole })
  return { plan, shiftDays, sql, skipApply: false }
}