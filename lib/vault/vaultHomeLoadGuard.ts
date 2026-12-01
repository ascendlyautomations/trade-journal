/** Monotonic load generation — discard stale list responses after filter/folder changes. */
export function createVaultHomeLoadGuard() {
  let generation = 0
  return {
    bump(): number {
      generation += 1
      return generation
    },
    current(): number {
      return generation
    },
    isCurrent(token: number): boolean {
      return token === generation
    },
  }
}

export type VaultHomeLoadGuard = ReturnType<typeof createVaultHomeLoadGuard>