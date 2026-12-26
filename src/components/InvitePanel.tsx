import { useState } from 'react'
import { QrCode } from './QrCode'

export function InvitePanel({ matchID }: { matchID: string }) {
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
      className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
    >
      <h2 id="invite-heading" className="text-sm font-semibold text-slate-900">
        Invite players
      </h2>
      <p className="text-xs text-slate-500">
        Only current group members can join. They&apos;ll be asked to sign in
        first if needed.
      </p>

      <input
        readOnly
        aria-label="Match link URL"
        value={url}
        onFocus={(event) => event.currentTarget.select()}
        className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700"
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50"
        >
          Copy link
        </button>
        {copyState === 'copied' ? (
          <span role="status" className="text-xs text-emerald-700">
            Copied
          </span>
        ) : null}
        {copyState === 'failed' ? (
          <span className="text-xs text-slate-500">
            Copy failed — select the link above.
          </span>
        ) : null}
      </div>

      <div className="flex flex-col items-start gap-2">
        <span className="text-xs font-medium text-slate-600">Scan to join</span>
        <QrCode value={url} label="QR code for the match link" />
      </div>
    </section>
  )
}
