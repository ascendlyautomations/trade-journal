const flights = new Map<string, Promise<unknown>>()

export function beginActivityBootstrapFlight<T>(
  key: string,
  userId: string,
  run: () => Promise<T>
): Promise<T> {
  void userId
  const existing = flights.get(key) as Promise<T> | undefined
  if (existing) return existing
  const p = run().finally(() => {
    if (flights.get(key) === p) flights.delete(key)
  })
  flights.set(key, p)
  return p
}

export function getActivityBootstrapFlight<T>(
  key: string
): Promise<T> | undefined {
  return flights.get(key) as Promise<T> | undefined
}

export function clearActivityBootstrapFlights(userId?: string): void {
  if (!userId) {
    flights.clear()
    return
  }
  const prefix = `${userId}|`
  for (const key of flights.keys()) {
    if (key.startsWith(prefix)) flights.delete(key)
  }
}

export function __resetActivityBootstrapFlightsForTests(): void {
  flights.clear()
}