/** Per-account cloud sync ledger (browser localStorage). No server schema changes. */

export const WEB_APPEARANCE_PREFS_EPOCH_KEY = "tt-web-appearance-prefs-epoch"
export const WEB_APPEARANCE_SYNC_LEDGER_KEY = "tt-web-appearance-sync-ledger"

type UserAck = { ackedEpoch: number }

type SyncLedgerV1 = {
  version: 1
  byUser: Record<string, UserAck>
}

function emptyLedger(): SyncLedgerV1 {
  return { version: 1, byUser: {} }
}

function readLedger(): SyncLedgerV1 {
  if (typeof window === "undefined") return emptyLedger()
  try {
    const raw = window.localStorage.getItem(WEB_APPEARANCE_SYNC_LEDGER_KEY)
    if (!raw) return migrateLegacyTouchMarker(emptyLedger())
    const parsed = JSON.parse(raw) as SyncLedgerV1
    if (parsed?.version !== 1 || typeof parsed.byUser !== "object") {
      return emptyLedger()
    }
    return parsed
  } catch {
    return emptyLedger()
  }
}

function writeLedger(ledger: SyncLedgerV1) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(WEB_APPEARANCE_SYNC_LEDGER_KEY, JSON.stringify(ledger))
}

/** One-time: legacy touch marker implied pending until next successful cloud ack. */
function migrateLegacyTouchMarker(ledger: SyncLedgerV1): SyncLedgerV1 {
  if (typeof window === "undefined") return ledger
  try {
    const touchedAt = window.localStorage.getItem("tt-web-appearance-user-touched-at")
    const forUser = window.localStorage.getItem("tt-web-appearance-user-touched-for")
    if (!touchedAt || !forUser) return ledger
    const epoch = readPrefsEpoch()
    const entry = ledger.byUser[forUser] ?? { ackedEpoch: -1 }
    if (epoch > entry.ackedEpoch) {
      ledger.byUser[forUser] = { ackedEpoch: Math.min(entry.ackedEpoch, epoch - 1) }
      writeLedger(ledger)
    }
    window.localStorage.removeItem("tt-web-appearance-user-touched-at")
    window.localStorage.removeItem("tt-web-appearance-user-touched-for")
  } catch {
    /* ignore */
  }
  return readLedger()
}

export function readPrefsEpoch(): number {
  if (typeof window === "undefined") return 0
  try {
    const raw = window.localStorage.getItem(WEB_APPEARANCE_PREFS_EPOCH_KEY)
    const n = raw == null ? 0 : Number(raw)
    return Number.isFinite(n) && n >= 0 ? n : 0
  } catch {
    return 0
  }
}

/** User-initiated local change — bumps epoch so cloud must catch up. */
export function bumpPrefsEpochForUserWrite(): number {
  if (typeof window === "undefined") return 0
  const next = readPrefsEpoch() + 1
  window.localStorage.setItem(WEB_APPEARANCE_PREFS_EPOCH_KEY, String(next))
  return next
}

export function getAckedEpochForUser(userId: string): number {
  const ledger = readLedger()
  return ledger.byUser[userId]?.ackedEpoch ?? -1
}

export function hasPendingWebAppearanceCloudSync(userId: string): boolean {
  const epoch = readPrefsEpoch()
  if (epoch === 0) return false
  return epoch > getAckedEpochForUser(userId)
}

/** After successful cloud write for a specific queued epoch, or adopting remote prefs. */
export function acknowledgeWebAppearanceCloudEpoch(userId: string, epoch: number): void {
  if (typeof window === "undefined") return
  const ledger = readLedger()
  const prev = ledger.byUser[userId]?.ackedEpoch ?? -1
  if (epoch < prev) return
  ledger.byUser[userId] = { ackedEpoch: epoch }
  writeLedger(ledger)
}

export function acknowledgeWebAppearanceCloudCaughtUp(userId: string): void {
  acknowledgeWebAppearanceCloudEpoch(userId, readPrefsEpoch())
}

/** True if this queued epoch is still the latest local state. */
export function isCurrentPrefsEpoch(epoch: number): boolean {
  return readPrefsEpoch() === epoch
}