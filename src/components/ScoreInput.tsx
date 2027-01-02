import { useEffect, useRef, useState } from 'react'
import type { SubmitResultInput } from '../api/matches'
import type { MatchScore, Sport } from '../api/types'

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
  const isA = side === 'A'
  return (
    <div
      className={`flex flex-col items-center gap-2 rounded-2xl border-[1.5px] px-3 py-3 ${
        isA
          ? 'border-brand-border bg-brand-soft/60'
          : 'border-foos-border bg-foos-soft/60'
      }`}
    >
      <span
        className={`text-[11px] font-extrabold tracking-wide uppercase ${
          isA ? 'text-brand-ink' : 'text-foos-ink'
        }`}
      >
        Team {side}
      </span>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          aria-label={`Decrease Team ${side} score`}
          disabled={disabled || value <= 0}
          onClick={() => onChange(Math.max(0, value - 1))}
          className="h-10 w-10 rounded-full border-[1.5px] border-line-strong bg-white text-xl font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-40"
        >
          −
        </button>
        <output
          aria-label={`Team ${side} score`}
          className="min-w-10 text-center font-display text-[32px] leading-none font-bold tabular-nums text-ink"
        >
          {value}
        </output>
        <button
          type="button"
          aria-label={`Increase Team ${side} score`}
          disabled={disabled}
          onClick={() => onChange(value + 1)}
          className="h-10 w-10 rounded-full border-[1.5px] border-line-strong bg-white text-xl font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-40"
        >
          +
        </button>
      </div>
    </div>
  )
}

export interface ScoreInputProps {
  sport: Sport
  bestOf: number
  initialScore?: MatchScore | null
  disabled?: boolean
  onChange: (value: SubmitResultInput | null) => void
}

export function ScoreInput({
  sport,
  bestOf,
  initialScore = null,
  disabled = false,
  onChange,
}: ScoreInputProps) {
  const target = sportGameTarget(sport)
  const [single, setSingle] = useState<number[]>(() => {
    if (bestOf === 1 && initialScore?.final) {
      return [initialScore.final[0] ?? 0, initialScore.final[1] ?? 0]
    }
    return [0, 0]
  })
  const [games, setGames] = useState<number[][]>(() => {
    if (bestOf > 1 && initialScore?.games) {
      return initialScore.games.map((game) => [...game])
    }
    return []
  })
  const [current, setCurrent] = useState<number[]>([0, 0])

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
  const complete = bestOf === 1 ? singleValid : seriesComplete
  const emittedRef = useRef<string | null>(null)

  useEffect(() => {
    const value: SubmitResultInput | null = !complete
      ? null
      : bestOf === 1
        ? { final: single }
        : { final: wins, games }
    const serialized = JSON.stringify(value)

    if (emittedRef.current === serialized) {
      return
    }
    emittedRef.current = serialized
    onChange(value)
  }, [bestOf, complete, games, onChange, single, wins])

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

  if (bestOf === 1) {
    return (
      <div className="grid grid-cols-2 gap-3">
        <ScoreStepper
          side="A"
          value={single[0] ?? 0}
          onChange={(value) =>
            setSingle((previous) => [value, previous[1] ?? 0])
          }
          disabled={disabled}
        />
        <ScoreStepper
          side="B"
          value={single[1] ?? 0}
          onChange={(value) =>
            setSingle((previous) => [previous[0] ?? 0, value])
          }
          disabled={disabled}
        />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-xl border-[1.5px] border-line bg-sand px-3 py-2 text-xs font-extrabold text-muted">
        <span>Series</span>
        <span className="font-bold tabular-nums text-ink">
          {wins[0] ?? 0}–{wins[1] ?? 0}
        </span>
      </div>

      {games.length > 0 ? (
        <ul className="space-y-1" aria-label="Recorded games">
          {games.map((game, index) => (
            <li
              key={index}
              className="flex items-center justify-between rounded-xl border border-line bg-white px-3 py-1.5 text-sm font-bold text-ink"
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
          <p className="rounded-xl bg-win-soft px-3 py-2 text-sm font-extrabold text-win-ink">
            Series complete: {wins[0]}–{wins[1]}.
          </p>
          <button
            type="button"
            disabled={disabled}
            onClick={() => undoLastGame()}
            className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-2 text-sm font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand disabled:opacity-50"
          >
            Undo last game
          </button>
        </>
      ) : (
        <>
          <p className="text-xs font-bold text-muted">
            Game {games.length + 1}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <ScoreStepper
              side="A"
              value={current[0] ?? 0}
              onChange={(value) =>
                setCurrent((previous) => [value, previous[1] ?? 0])
              }
              disabled={disabled}
            />
            <ScoreStepper
              side="B"
              value={current[1] ?? 0}
              onChange={(value) =>
                setCurrent((previous) => [previous[0] ?? 0, value])
              }
              disabled={disabled}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!currentValid || disabled}
              onClick={() => recordGame()}
              className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-2 text-sm font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand disabled:opacity-50"
            >
              Record game {games.length + 1}
            </button>
            {games.length > 0 ? (
              <button
                type="button"
                disabled={disabled}
                onClick={() => undoLastGame()}
                className="rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-2 text-sm font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand disabled:opacity-50"
              >
                Undo last game
              </button>
            ) : null}
          </div>
        </>
      )}
    </div>
  )
}
