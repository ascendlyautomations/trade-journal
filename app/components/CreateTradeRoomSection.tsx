"use client"

type CreateTradeRoomSectionProps = {
  onCreate: () => void
  creating?: boolean
  disabled?: boolean
}

export default function CreateTradeRoomSection({
  onCreate,
  creating = false,
  disabled = false,
}: CreateTradeRoomSectionProps) {
  return (
    <section className="tt-trade-rooms-v2-discover-card">
      <h2 className="text-lg font-semibold text-[color:var(--tt-text)]">Create Trade Room</h2>
      <p className="mt-1.5 text-sm leading-snug text-[color:var(--tt-text-secondary)]">
        Build your community, chat with traders, share trades, and grow together.
      </p>

      <div className="mt-4 space-y-4">
        <div className="tt-trade-rooms-v2-discover-info-panel">
          <p>
            Your Trade Room gets default channels, an invite link, and optional profile
            visibility. You can customize everything after creation.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreate}
          disabled={disabled || creating}
          className="tt-v2-btn-primary w-full py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {creating ? "Creating…" : "Create Trade Room"}
        </button>
      </div>
    </section>
  )
}