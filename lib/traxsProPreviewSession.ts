"use client"

import { useSyncExternalStore } from "react"

/** Signed-in TraxsPro interactive preview — mirrors iOS `TraxsProPreviewSession`. */
export type TraxsProPreviewFeature =
  | "reports"
  | "dashboard"
  | "expenseTracker"
  | "tradingRules"
  | "backtestLab"

let activeFeature: TraxsProPreviewFeature | null = null
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

export function subscribeTraxsProPreview(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getTraxsProPreviewFeature(): TraxsProPreviewFeature | null {
  return activeFeature
}

export function useTraxsProPreviewFeature(): TraxsProPreviewFeature | null {
  return useSyncExternalStore(
    subscribeTraxsProPreview,
    getTraxsProPreviewFeature,
    () => null
  )
}

export function useTraxsProPreviewActive(
  feature?: TraxsProPreviewFeature
): boolean {
  const active = useTraxsProPreviewFeature()
  if (feature) return active === feature
  return active != null
}

export function beginTraxsProPreview(feature: TraxsProPreviewFeature): boolean {
  if (activeFeature) return false
  activeFeature = feature
  emit()
  return true
}

export function endTraxsProPreview(): void {
  if (!activeFeature) return
  activeFeature = null
  emit()
}

export function endTraxsProPreviewIfFeature(feature: TraxsProPreviewFeature): void {
  if (activeFeature === feature) endTraxsProPreview()
}

export function clearTraxsProPreviewSession(): void {
  if (!activeFeature) return
  activeFeature = null
  emit()
}

/** Journal mutations must not run while any TraxsPro preview is active. */
export function canMutateJournalInApp(): boolean {
  return activeFeature == null
}