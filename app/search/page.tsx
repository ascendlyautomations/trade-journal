"use client"

import "../utilityDesktopTheme.css"
import { Card, EmptyState } from "@/app/components/ui"
import { useState } from "react"
import { supabase } from "../../lib/supabaseClient"
import { useRouter } from "next/navigation"
import { profilePath } from "@/lib/profileRoutes"
import { devLog } from "@/lib/devLog"
import { buildExploreProfileSearchFilter } from "@/lib/exploreSearchQuery"
import {
  AUTH_UTILITY_INPUT_CLASS,
  authUtilityPresentationRootProps,
} from "@/lib/authenticatedUtilityPageShell"
import { submissionPageShell } from "@/lib/submissionFormStyles"

export default function SearchPage() {
  const [search, setSearch] = useState("")
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  const router = useRouter()

  async function handleSearch(value: string) {
    setSearch(value)

    if (!value.trim()) {
      setUsers([])
      setSearchError(null)
      return
    }

    setLoading(true)
    setSearchError(null)

    const filter = buildExploreProfileSearchFilter(value)
    if (!filter) {
      setUsers([])
      setLoading(false)
      return
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, name, avatar_url")
      .or(filter)
      .not("username", "is", null)
      .limit(10)

    if (error) {
      console.error("Supabase error (search profiles):", error)
      setUsers([])
      setSearchError("Couldn't search users. Please try again.")
      setLoading(false)
      return
    }

    if (!data) {
      devLog("No data returned from profile search")
    }

    setUsers(data || [])
    setLoading(false)
  }

  return (
    <div
      {...authUtilityPresentationRootProps}
      className={`tt-phase4-dark ${submissionPageShell}`}
    >
      <div className="mx-auto max-w-2xl p-6">
        <h1 className="mb-4 text-2xl font-semibold text-[color:var(--tt-accent)]">
          Search Users
        </h1>

        <input
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="Search usernames..."
          className={`${AUTH_UTILITY_INPUT_CLASS} mb-6`}
        />

        {loading ? (
          <p className="text-[color:var(--tt-text-muted)]">Searching...</p>
        ) : null}

        {!loading && search.trim() && users.length === 0 ? (
          <EmptyState
            title={searchError ? "Couldn't Search Users" : "No users found"}
            description={searchError ?? "Try a different username."}
            action={
              searchError ? (
                <button
                  type="button"
                  onClick={() => void handleSearch(search)}
                  className="rounded-lg bg-[color:var(--tt-accent)] px-4 py-2 text-sm font-semibold text-[color:var(--tt-on-accent)] transition hover:bg-[color:var(--tt-accent-hover)]"
                >
                  Retry
                </button>
              ) : undefined
            }
          />
        ) : null}

        {!loading && !search.trim() ? (
          <EmptyState
            title="Search for traders"
            description="Enter a username to find people on TradeTraxs."
          />
        ) : null}

        <div className="mt-4 space-y-2">
          {users.map((user) => (
            <Card
              key={user.id}
              variant="solid"
              padding="sm"
              interactive
              onClick={() => router.push(profilePath(user.username ?? user.id))}
            >
              <p className="font-semibold text-[color:var(--tt-text)]">
                {user.username}
              </p>
              {user.name ? (
                <p className="text-sm text-[color:var(--tt-text-muted)]">
                  {user.name}
                </p>
              ) : null}
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}