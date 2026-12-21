import { useState } from 'react'
import type { SubmitResultInput } from '../api/matches'
import type { Sport } from '../api/types'

export function sportGameTarget(sport: Sport): number {
  return sport === 'foosball' ? 10 : 11
}

export function isValidGame(points: number[], target: number): boolean {
  const [a = 0, b = 0] = points
  if (a === b) {
    return false
  }

  const high = Math.max(a, b)
  const low = Math.min(a, b)
  return high >= target && high - low >= 2
}

interface ScoreStepperProps {
  side: 'A' | 'B'
  value: number
  onChange: (value: number) => void
  disabled?: boolean
}

function ScoreStepper({ side, value, onChange, disabled }: ScoreStepperProps) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg bg-slate-50 px-3 py-3">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
        Team {side}
      </span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label={`Decrease Team ${side} score`}
          disabled={disabled || value <= 0}
          onClick={() => onChange(Math.max(0, value - 1))}
          className="h-9 w-9 rounded-full border border-slate-300 bg-white text-lg font-medium text-slate-900 transition-colors enabled:hover:bg-slate-100 disabled:opacity-40"
        >
          −
        </button>
        <output
          aria-label={`Team ${side} score`}
          className="min-w-8 text-center text-2xl font-semibold tabular-nums text-slate-900"
        >
          {value}
        </output>
        <button
          type="button"
          aria-label={`Increase Team ${side} score`}
          disabled={disabled}
          onClick={() => onChange(value + 1)}
          className="h-9 w-9 rounded-full border border-slate-300 bg-white text-lg font-medium text-slate-900 transition-colors enabled:hover:bg-slate-100 disabled:opacity-40"
        >
          +
        </button>
      </div>
    </div>
  )
}

interface ResultFormProps {
  sport: Sport
  bestOf: number
  onSubmit: (input: SubmitResultInput) => Promise<void>
}

export function ResultForm({ sport, bestOf, onSubmit }: ResultFormProps) {
  const target = sportGameTarget(sport)
  const [single, setSingle] = useState<number[]>([0, 0])
  const [games, setGames] = useState<number[][]>([])
  const [current, setCurrent] = useState<number[]>([0, 0])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const requiredWins = Math.floor(bestOf / 2) + 1
  const wins = games.reduce(
    (counts, [a = 0, b = 0]) => {
      if (a > b) {
        counts[0] = (counts[0] ?? 0) + 1
      } else if (b > a) {
        counts[1] = (counts[1] ?? 0) + 1
      }
      return counts
    },
    [0, 0],
  )
  const seriesComplete =
    (wins[0] ?? 0) === requiredWins || (wins[1] ?? 0) === requiredWins
  const singleValid = isValidGame(single, target)
  const currentValid = isValidGame(current, target)
  const canSubmit = !submitting && (bestOf === 1 ? singleValid : seriesComplete)

  function recordGame() {
    if (!currentValid || seriesComplete) {
      return
    }
    setGames((previous) => [...previous, current])
    setCurrent([0, 0])
  }

  function undoLastGame() {
    setGames((previous) => previous.slice(0, -1))
  }

  async function handleSubmit() {
    if (!canSubmit) {
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      if (bestOf === 1) {
        await onSubmit({ final: single })
      } else {
        await onSubmit({ final: wins, games })
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not submit the result. Try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section
      aria-labelledby="result-heading"
      className="space-y-4 rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="space-y-1">
        <h2
          id="result-heading"
          className="text-sm font-semibold text-slate-900"
        >
          Submit result
        </h2>
        <p className="text-xs text-slate-500">
          {bestOf === 1
            ? `One game to ${target}, win by 2.`
            : `Best of ${bestOf}: first to ${requiredWins} games. Each game goes to ${target}, win by 2.`}
        </p>
      </div>

      {bestOf === 1 ? (
        <div className="grid grid-cols-2 gap-3">
          <ScoreStepper
            side="A"
            value={single[0] ?? 0}
            onChange={(value) =>
              setSingle((previous) => [value, previous[1] ?? 0])
            }
            disabled={submitting}
          />
          <ScoreStepper
            side="B"
            value={single[1] ?? 0}
            onChange={(value) =>
              setSingle((previous) => [previous[0] ?? 0, value])
            }
            disabled={submitting}
          />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">
            <span>Series</span>
            <span className="font-semibold tabular-nums text-slate-900">
              {wins[0] ?? 0}–{wins[1] ?? 0}
            </span>
          </div>

          {games.length > 0 ? (
            <ul className="space-y-1" aria-label="Recorded games">
              {games.map((game, index) => (
                <li
                  key={index}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700"
                >
                  <span>Game {index + 1}</span>
                  <span className="tabular-nums">
                    {game[0]}–{game[1]}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          {seriesComplete ? (
            <>
              <p className="text-sm font-medium text-emerald-800">
                Series complete: {wins[0]}–{wins[1]}.
              </p>
              <button
                type="button"
                disabled={submitting}
                onClick={() => undoLastGame()}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
              >
                Undo last game
              </button>
            </>
          ) : (
            <>
              <p className="text-xs font-medium text-slate-600">
                Game {games.length + 1}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <ScoreStepper
                  side="A"
                  value={current[0] ?? 0}
                  onChange={(value) =>
                    setCurrent((previous) => [value, previous[1] ?? 0])
                  }
                  disabled={submitting}
                />
                <ScoreStepper
                  side="B"
                  value={current[1] ?? 0}
                  onChange={(value) =>
                    setCurrent((previous) => [previous[0] ?? 0, value])
                  }
                  disabled={submitting}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!currentValid || submitting}
                  onClick={() => recordGame()}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
                >
                  Record game {games.length + 1}
                </button>
                {games.length > 0 ? (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => undoLastGame()}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
                  >
                    Undo last game
                  </button>
                ) : null}
              </div>
            </>
          )}
        </div>
      )}

      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        disabled={!canSubmit}
        onClick={() => void handleSubmit()}
        className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors enabled:hover:bg-slate-800 disabled:opacity-50"
      >
        {submitting ? 'Submitting…' : 'Submit result'}
      </button>
    </section>
  )
}
