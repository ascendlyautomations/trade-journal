import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime"
import type { User } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabaseClient"
import { disableDemoMode } from "@/lib/demo/demoMode"
import { exitGuestExplore, isGuestExploreViewer } from "@/lib/guestExplore"
import { clearSignupFlow } from "@/lib/signupFlow"

/**
 * Shared web sign-out sequence (Navbar + desktop shell account menu).
 * Presentation-only orchestration; auth contract unchanged.
 */
export async function webAppSignOut(
  router: AppRouterInstance,
  user: User | null | undefined
): Promise<void> {
  if (isGuestExploreViewer(user)) {
    clearSignupFlow()
    await exitGuestExplore()
    router.replace("/")
    return
  }
  disableDemoMode()
  clearSignupFlow()
  try {
    const { unregisterNativeIosPush, setNativeIosBadgeCount } = await import(
      "@/lib/nativeIosPush"
    )
    await unregisterNativeIosPush({ allDevices: false })
    await setNativeIosBadgeCount(0)
  } catch {
    /* web / plugin unavailable */
  }
  try {
    await supabase.auth.signOut()
  } catch (err) {
    console.error("Sign out failed:", err)
  }
  router.replace("/")
}