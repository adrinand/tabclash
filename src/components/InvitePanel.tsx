import { useState } from 'react'
import { QrCode } from './QrCode'
import { Icon } from './icons'

export function InvitePanel({
  matchID,
  compact = false,
}: {
  matchID: string
  compact?: boolean
}) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>(
    'idle',
  )
  const url = `${window.location.origin}/matches/${encodeURIComponent(matchID)}`

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  return (
    <section
      aria-labelledby="invite-heading"
      className="space-y-2.5 rounded-[18px] border-[1.5px] border-brand-border bg-white p-[13px] shadow-[0_2px_0_rgba(30,27,75,0.03)]"
    >
      <h2
        id="invite-heading"
        className="flex items-center gap-2 font-display text-[15px] font-semibold text-ink"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-[9px] bg-brand-soft text-brand-ink">
          <Icon name="share" size={15} />
        </span>
        Invite players to this match
      </h2>

      <div className="flex items-center gap-3">
        <QrCode
          value={url}
          label="QR code for the match link"
          size={compact ? 76 : 88}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="text-[11.5px] leading-[1.35] font-bold text-muted">
            Match lobby link — share with group members to fill open slots. Only
            current group members can join.
          </p>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex h-[34px] w-full items-center justify-center gap-1.5 rounded-xl bg-brand px-3 text-xs font-extrabold text-white shadow-[0_2px_0_#3730A3] transition hover:bg-brand-dark active:translate-y-0.5 active:shadow-none"
          >
            <Icon name="copy" size={14} />
            Copy link
          </button>
          {copyState === 'copied' ? (
            <span role="status" className="text-xs font-bold text-win-ink">
              Copied
            </span>
          ) : null}
          {copyState === 'failed' ? (
            <span role="alert" className="text-[11px] font-bold text-muted">
              Copy failed — copy the link manually below.
            </span>
          ) : null}
        </div>
      </div>

      <input
        readOnly
        tabIndex={copyState === 'failed' ? 0 : -1}
        aria-label="Match link URL"
        value={url}
        onFocus={(event) => event.currentTarget.select()}
        className={
          copyState === 'failed'
            ? 'w-full rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-2 text-xs font-bold text-brand-ink'
            : 'sr-only'
        }
      />
    </section>
  )
}
