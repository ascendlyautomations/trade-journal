/** Prevents stale profile save responses from overwriting newer edits. */
export function createSettingsProfileSaveGuard() {
  let generation = 0
  return {
    begin(): number {
      generation += 1
      return generation
    },
    isCurrent(token: number): boolean {
      return token === generation
    },
  }
}

export type SettingsProfileSaveGuard = ReturnType<
  typeof createSettingsProfileSaveGuard
>