export type BrokerProviderKey = "tradovate" | "rithmic"

type ConnectionsEntry = {
  userId: string
  provider: BrokerProviderKey
  payload: unknown
  fetchedAt: number
}

type AccountsEntry = {
  userId: string
  connectionId: string
  payload: unknown
  fetchedAt: number
}

const CONNECTIONS_TTL_MS = 45_000
const connectionsStore = new Map<string, ConnectionsEntry>()
const connectionFlights = new Map<string, Promise<ConnectionsEntry>>()
const accountsStore = new Map<string, AccountsEntry>()
const accountFlights = new Map<string, Promise<AccountsEntry>>()

function connectionsKey(userId: string, provider: BrokerProviderKey): string {
  return `${userId}:${provider}`
}

function accountsKey(userId: string, connectionId: string): string {
  return `${userId}:${connectionId}`
}

export function clearBrokerIntegrationsSessionCache(userId?: string): void {
  if (!userId) {
    connectionsStore.clear()
    connectionFlights.clear()
    accountsStore.clear()
    accountFlights.clear()
    return
  }
  const prefix = `${userId}:`
  for (const key of connectionsStore.keys()) {
    if (key.startsWith(prefix)) connectionsStore.delete(key)
  }
  for (const key of connectionFlights.keys()) {
    if (key.startsWith(prefix)) connectionFlights.delete(key)
  }
  for (const key of accountsStore.keys()) {
    if (key.startsWith(prefix)) accountsStore.delete(key)
  }
  for (const key of accountFlights.keys()) {
    if (key.startsWith(prefix)) accountFlights.delete(key)
  }
}

export function readBrokerConnectionsCache<T>(
  userId: string,
  provider: BrokerProviderKey
): T | null {
  const entry = connectionsStore.get(connectionsKey(userId, provider))
  if (!entry || Date.now() - entry.fetchedAt > CONNECTIONS_TTL_MS) return null
  return entry.payload as T
}

export function writeBrokerConnectionsCache(
  userId: string,
  provider: BrokerProviderKey,
  payload: unknown
): void {
  connectionsStore.set(connectionsKey(userId, provider), {
    userId,
    provider,
    payload,
    fetchedAt: Date.now(),
  })
}

export async function loadBrokerConnectionsCached<T>(input: {
  userId: string
  provider: BrokerProviderKey
  force?: boolean
  fetch: () => Promise<T>
}): Promise<T> {
  const key = connectionsKey(input.userId, input.provider)
  if (!input.force) {
    const hit = readBrokerConnectionsCache<T>(input.userId, input.provider)
    if (hit != null) return hit
  }

  let flight = connectionFlights.get(key)
  if (!flight) {
    flight = (async () => {
      const payload = await input.fetch()
      writeBrokerConnectionsCache(input.userId, input.provider, payload)
      return {
        userId: input.userId,
        provider: input.provider,
        payload,
        fetchedAt: Date.now(),
      }
    })()
    connectionFlights.set(key, flight)
  }

  try {
    const entry = await flight
    return entry.payload as T
  } finally {
    connectionFlights.delete(key)
  }
}

export function readBrokerConnectionAccountsCache<T>(
  userId: string,
  connectionId: string
): T | null {
  const entry = accountsStore.get(accountsKey(userId, connectionId))
  if (!entry || Date.now() - entry.fetchedAt > CONNECTIONS_TTL_MS) return null
  return entry.payload as T
}

export function writeBrokerConnectionAccountsCache(
  userId: string,
  connectionId: string,
  payload: unknown
): void {
  accountsStore.set(accountsKey(userId, connectionId), {
    userId,
    connectionId,
    payload,
    fetchedAt: Date.now(),
  })
}

export function invalidateBrokerConnectionAccountsCache(
  userId: string,
  connectionId?: string
): void {
  if (connectionId) {
    accountsStore.delete(accountsKey(userId, connectionId))
    accountFlights.delete(accountsKey(userId, connectionId))
    return
  }
  const prefix = `${userId}:`
  for (const key of accountsStore.keys()) {
    if (key.startsWith(prefix)) accountsStore.delete(key)
  }
  for (const key of accountFlights.keys()) {
    if (key.startsWith(prefix)) accountFlights.delete(key)
  }
}