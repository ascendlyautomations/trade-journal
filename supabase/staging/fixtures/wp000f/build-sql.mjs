import { buildAiCoachSql } from "./generators/ai-coach-conditional.mjs"
import { buildFinancialToolsSql } from "./generators/financial-tools.mjs"
import { buildJournalSecondarySql } from "./generators/journal-secondary.mjs"
import { buildMessagingSql } from "./generators/messaging.mjs"
import { buildRoomsSql } from "./generators/rooms.mjs"
import { buildSocialBlocksActivitySql } from "./generators/social-blocks-activity.mjs"
import { WP000F_SEED_NAMESPACE } from "./namespace.mjs"
import { resolveWp000eIdsByRole } from "./resolve-wp000e-ids.mjs"

/**
 * Dependency-ordered fixture SQL for wp000f:v1 expansion.
 * @returns {{ sql: string, manifest: object }}
 */
export function buildWp000fExpansionSql() {
  const idsByRole = resolveWp000eIdsByRole()
  const parts = []
  const meta = { namespace: WP000F_SEED_NAMESPACE, generators: {} }

  const journal = buildJournalSecondarySql(idsByRole)
  parts.push(journal.sql)
  meta.generators.journal_secondary = journal.meta

  const financial = buildFinancialToolsSql(idsByRole, journal.meta)
  parts.push(financial.sql)
  meta.generators.financial_tools = financial.meta

  const rooms = buildRoomsSql(idsByRole)
  parts.push(rooms.sql)
  meta.generators.rooms = rooms.meta

  const messaging = buildMessagingSql(idsByRole)
  parts.push(messaging.sql)
  meta.generators.messaging = messaging.meta

  const social = buildSocialBlocksActivitySql(idsByRole)
  parts.push(social.sql)
  meta.generators.social_blocks_activity = social.meta

  const ai = buildAiCoachSql(idsByRole)
  parts.push(ai.sql)
  meta.generators.ai_coach = ai.meta

  const sql = `-- ${WP000F_SEED_NAMESPACE} consolidated expansion\n${parts.join("\n\n")}`

  const manifest = {
    namespace: WP000F_SEED_NAMESPACE,
    extends: "wp000e:v1",
    version: 1,
    project_ref: "vasclfbyzwlhngbiwiaq",
    users_reused: Object.keys(idsByRole).length,
    users_created: 0,
    preserve_wp000e_anchors: {
      trade_count: 87,
      total_pnl: 6769.73,
      mf1_01_pnl: 250.5,
    },
    ids_by_role: idsByRole,
    fixtures: meta.generators,
    cleanup_fingerprint: `${WP000F_SEED_NAMESPACE}:%`,
    import_fingerprint_prefix: `${WP000F_SEED_NAMESPACE}:%`,
  }

  return { sql, manifest }
}