import { useState } from 'react'
import type { MatchShare } from '../api/types'
import { QrCode } from './QrCode'

interface ShareLinkPanelProps {
  share: MatchShare
  onRegenerate: () => Promise<MatchShare>
}

export function ShareLinkPanel({ share, onRegenerate }: ShareLinkPanelProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>(
    'idle',
  )
  const [confirming, setConfirming] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(share.url)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  async function handleRegenerate() {
    setRegenerating(true)
    setError(null)

    try {
      await onRegenerate()
      setConfirming(false)
      setCopyState('idle')
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not regenerate the link. Try again.',
      )
    } finally {
      setRegenerating(false)
    }
  }

  return (
    <section
      aria-labelledby="share-heading"
      className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
    >
      <h2 id="share-heading" className="text-sm font-semibold text-slate-900">
        Share link
      </h2>
      <p className="text-xs text-slate-500">
        Anyone who opens this link can view the match. Joining an open slot
        requires signing in.
      </p>

      <input
        readOnly
        aria-label="Match share link URL"
        value={share.url}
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
        <button
          type="button"
          disabled={regenerating}
          onClick={() => setConfirming(true)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
        >
          Regenerate link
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

      {confirming ? (
        <div className="space-y-2 rounded-lg bg-amber-50 px-3 py-2">
          <p className="text-xs text-amber-900">
            Regenerate the link? The current link will stop working immediately.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={regenerating}
              onClick={() => void handleRegenerate()}
              className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white transition-colors enabled:hover:bg-amber-950 disabled:opacity-50"
            >
              {regenerating ? 'Regenerating…' : 'Regenerate'}
            </button>
            <button
              type="button"
              disabled={regenerating}
              onClick={() => setConfirming(false)}
              className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-medium text-amber-900 transition-colors enabled:hover:bg-amber-100 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col items-start gap-2">
        <span className="text-xs font-medium text-slate-600">Scan to join</span>
        <QrCode value={share.url} label="QR code for the match share link" />
      </div>
    </section>
  )
}
