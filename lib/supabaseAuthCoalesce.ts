import type { Session, User } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabaseClient"

const AUTH_LOCK_RETRY_MS = 32

export function isSupabaseAuthLockAbortError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const name = "name" in error ? String(error.name) : ""
  if (name === "AbortError") return true
  const message = "message" in error ? String(error.message) : ""
  return (
    message.includes("Lock broken") ||
    message.includes("steal") ||
    message.includes("acquire lock") ||
    message.includes("Navigator LockManager")
  )
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

let sessionReadInFlight: Promise<Session | null> | null = null
let userReadInFlight: Promise<User | null> | null = null

async function withAuthLockRetry<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (error) {
    if (!isSupabaseAuthLockAbortError(error)) throw error
    await sleep(AUTH_LOCK_RETRY_MS)
    return await run()
  }
}

/** Coalesce concurrent `getSession` calls (single GoTrue storage lock). */
export function getCoalescedSupabaseSession(): Promise<Session | null> {
  if (!sessionReadInFlight) {
    sessionReadInFlight = (async () => {
      try {
        const { data, error } = await withAuthLockRetry(() => supabase.auth.getSession())
        if (error && isSupabaseAuthLockAbortError(error)) return null
        return data.session ?? null
      } catch (error) {
        if (isSupabaseAuthLockAbortError(error)) return null
        throw error
      } finally {
        sessionReadInFlight = null
      }
    })()
  }
  return sessionReadInFlight
}

/** Coalesce concurrent `getUser` calls (validates JWT with server). */
export function getCoalescedSupabaseUser(): Promise<User | null> {
  if (!userReadInFlight) {
    userReadInFlight = (async () => {
      try {
        const { data, error } = await withAuthLockRetry(() => supabase.auth.getUser())
        if (error) {
          if (isSupabaseAuthLockAbortError(error)) return null
          return null
        }
        return data.user ?? null
      } catch (error) {
        if (isSupabaseAuthLockAbortError(error)) return null
        throw error
      } finally {
        userReadInFlight = null
      }
    })()
  }
  return userReadInFlight
}

export async function getCoalescedSupabaseUserId(): Promise<string | null> {
  const user = await getCoalescedSupabaseUser()
  return user?.id ?? null
}

/** Call after `refreshSession` so the next reads observe rotated tokens. */
export function clearCoalescedSupabaseAuthReads(): void {
  sessionReadInFlight = null
  userReadInFlight = null
}