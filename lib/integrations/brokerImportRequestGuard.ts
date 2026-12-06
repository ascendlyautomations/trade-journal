/** Per-mapping import generation — stale sync responses cannot attach to the wrong account. */
export type BrokerImportRequestGuard = {
  beginImport: (mappingId: string) => number
  isCurrent: (mappingId: string, generation: number) => boolean
}

export function createBrokerImportRequestGuard(): BrokerImportRequestGuard {
  let generation = 0
  let activeMappingId: string | null = null

  return {
    beginImport(mappingId: string) {
      activeMappingId = mappingId.trim()
      generation += 1
      return generation
    },
    isCurrent(mappingId: string, gen: number) {
      return activeMappingId === mappingId.trim() && generation === gen
    },
  }
}