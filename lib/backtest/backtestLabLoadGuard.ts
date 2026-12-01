/** Monotonic load generation — discard stale responses after refresh / entitlement changes. */
export function createBacktestLabLoadGuard() {
  let generation = 0
  return {
    bump(): number {
      generation += 1
      return generation
    },
    isCurrent(token: number): boolean {
      return token === generation
    },
  }
}

export type BacktestLabLoadGuard = ReturnType<typeof createBacktestLabLoadGuard>