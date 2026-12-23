/** Cross-cutting gate so Getting Started UI does not fight the app walkthrough. */

type Listener = (state: TourOnboardingGateState) => void

export type TourOnboardingGateState = {
  inviteOpen: boolean
  tourActive: boolean
}

let state: TourOnboardingGateState = {
  inviteOpen: false,
  tourActive: false,
}

const listeners = new Set<Listener>()

function emit() {
  for (const listener of listeners) {
    listener(state)
  }
}

export function getTourOnboardingGateState(): TourOnboardingGateState {
  return state
}

export function subscribeTourOnboardingGate(listener: Listener): () => void {
  listeners.add(listener)
  listener(state)
  return () => listeners.delete(listener)
}

export function setTourInviteOpen(open: boolean): void {
  if (state.inviteOpen === open) return
  state = { ...state, inviteOpen: open }
  emit()
}

export function setTourActive(active: boolean): void {
  if (state.tourActive === active) return
  state = { ...state, tourActive: active }
  emit()
}

export function shouldSuppressGettingStartedProgressUi(): boolean {
  return state.inviteOpen || state.tourActive
}

/** Block paywalls / auto-upgrade prompts while invite or walkthrough is active. */
export function shouldSuppressProUpgradePresentation(): boolean {
  return state.inviteOpen || state.tourActive
}

export const TOUR_ONBOARDING_ENDED_EVENT = "tt-tour-onboarding-ended"

export function notifyTourOnboardingEnded(): void {
  if (typeof window === "undefined") return
  window.dispatchEvent(new CustomEvent(TOUR_ONBOARDING_ENDED_EVENT))
}