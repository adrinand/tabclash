import { useEffect, useState } from 'react'
import type { SubmitResultInput } from '../api/matches'
import { ApiError } from '../api/client'
import type { Sport } from '../api/types'
import { ScoreInput, sportGameTarget } from './ScoreInput'

export { isValidGame, sportGameTarget } from './ScoreInput'

function requiredDurationMs(sport: Sport): number {
  return sport === 'foosball' ? 60_000 : 120_000
}

function remainingSeconds(
  latestJoinAt: string | null | undefined,
  sport: Sport,
) {
  if (!latestJoinAt) return 0
  const joinedAt = new Date(latestJoinAt).getTime()
  if (Number.isNaN(joinedAt)) return 0
  return Math.max(
    0,
    Math.ceil((joinedAt + requiredDurationMs(sport) - Date.now()) / 1000),
  )
}

interface ResultFormProps {
  sport: Sport
  bestOf: number
  latestJoinAt?: string | null
  onSubmit: (input: SubmitResultInput) => Promise<void>
}

export function ResultForm({
  sport,
  bestOf,
  latestJoinAt,
  onSubmit,
}: ResultFormProps) {
  const target = sportGameTarget(sport)
  const requiredWins = Math.floor(bestOf / 2) + 1
  const [score, setScore] = useState<SubmitResultInput | null>(null)
  const remaining = remainingSeconds(latestJoinAt, sport)
  const [, setTick] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (remainingSeconds(latestJoinAt, sport) <= 0) {
      return
    }
    const timer = window.setInterval(() => {
      setTick((value) => value + 1)
      if (remainingSeconds(latestJoinAt, sport) <= 0) {
        window.clearInterval(timer)
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [latestJoinAt, sport])

  const canSubmit = score !== null && !submitting && remaining === 0

  async function handleSubmit() {
    if (!canSubmit || score === null) {
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      await onSubmit(score)
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'match_too_short') {
        setError(
          sport === 'foosball'
            ? 'Give it a few more seconds — foosball needs 60 seconds after the last player joins.'
            : 'Give it a few more seconds — table tennis needs 120 seconds after the last player joins.',
        )
      } else {
        setError(
          caught instanceof Error
            ? caught.message
            : 'Could not submit the result. Try again.',
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section
      aria-labelledby="result-heading"
      className="space-y-4 rounded-[20px] border-[1.5px] border-line bg-white p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
    >
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="result-heading"
            className="font-display text-lg font-semibold text-ink"
          >
            Submit result
          </h2>
          <span className="rounded-full bg-sand px-2.5 py-1 text-[10.5px] font-extrabold text-muted">
            To {target} · win by 2
          </span>
        </div>
        <p className="text-xs font-semibold text-muted">
          {bestOf === 1
            ? `One game to ${target}, win by 2.`
            : `Best of ${bestOf}: first to ${requiredWins} games. Each game goes to ${target}, win by 2.`}
        </p>
      </div>

      <ScoreInput
        sport={sport}
        bestOf={bestOf}
        disabled={submitting}
        onChange={setScore}
      />

      {remaining > 0 ? (
        <p
          role="status"
          className="rounded-xl bg-gold-soft px-3 py-2 text-xs font-extrabold text-gold-ink"
        >
          You can submit in {remaining}s.
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2 text-xs font-bold text-lose-ink"
        >
          {error}
        </p>
      ) : null}

      <button
        type="button"
        disabled={!canSubmit}
        onClick={() => void handleSubmit()}
        className="h-12 w-full rounded-xl bg-brand px-4 text-[15px] font-extrabold text-white shadow-[0_3px_0_#3730A3] transition enabled:hover:bg-brand-dark enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-50"
      >
        {submitting ? 'Submitting…' : 'Submit result'}
      </button>
      <p className="text-center text-[10.5px] font-bold text-muted">
        Opposing player confirms next (or auto-validates after 24h)
      </p>
    </section>
  )
}
