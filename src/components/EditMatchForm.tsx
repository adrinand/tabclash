import { useState } from 'react'
import type { EditMatchInput, SubmitResultInput } from '../api/matches'
import { ApiError } from '../api/client'
import type { MatchDetail } from '../api/types'
import { ScoreInput } from './ScoreInput'

interface EditMatchFormProps {
  match: MatchDetail
  onSave: (input: EditMatchInput) => Promise<void>
  onCancel: () => void
}

export function EditMatchForm({ match, onSave, onCancel }: EditMatchFormProps) {
  const [score, setScore] = useState<SubmitResultInput | null>(null)
  const [stateChoice, setStateChoice] = useState<
    '' | 'pending' | 'valid' | 'voided'
  >('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const hasInput = score !== null || stateChoice !== ''
  const canSave = hasInput && !saving

  async function handleSave() {
    if (!canSave) return
    const input: EditMatchInput = {}
    if (score !== null) {
      input.score = {
        final: score.final,
        ...(score.games ? { games: score.games } : {}),
      }
    }
    if (stateChoice !== '') {
      input.state = stateChoice
    }

    setSaving(true)
    setError(null)
    try {
      await onSave(input)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        setError(
          'This match changed while you were editing it. Review the latest state and try again.',
        )
      } else {
        setError(
          caught instanceof Error
            ? caught.message
            : 'Could not update the match. Try again.',
        )
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      aria-labelledby="edit-match-heading"
      className="space-y-4 rounded-[20px] border-[1.5px] border-line bg-white p-4 shadow-[0_2px_0_rgba(30,27,75,0.03)]"
    >
      <div className="space-y-1">
        <h2
          id="edit-match-heading"
          className="font-display text-lg font-semibold text-ink"
        >
          Edit result
        </h2>
        <p className="text-xs text-muted">
          Participants never change. Finalizing as valid or voided is
          irreversible.
        </p>
      </div>

      <ScoreInput
        sport={match.sport}
        bestOf={match.best_of}
        initialScore={match.score}
        disabled={saving}
        onChange={setScore}
      />

      <div className="space-y-1">
        <label
          htmlFor="edit-match-state"
          className="text-xs font-extrabold text-ink"
        >
          State
        </label>
        <select
          id="edit-match-state"
          value={stateChoice}
          disabled={saving}
          onChange={(event) =>
            setStateChoice(
              event.target.value as '' | 'pending' | 'valid' | 'voided',
            )
          }
          className="w-full rounded-xl border-[1.5px] border-line-strong bg-[#FFFDF8] px-3 py-2 text-sm font-bold text-ink"
        >
          <option value="">Keep current state</option>
          {match.state === 'pending' ? (
            <option value="pending">Keep as pending</option>
          ) : null}
          <option value="valid">Finalize as valid</option>
          <option value="voided">Void match</option>
        </select>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-lose-border bg-lose-pale px-3 py-2 text-sm font-bold text-lose-ink"
        >
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          disabled={!canSave}
          onClick={() => void handleSave()}
          className="h-11 flex-1 rounded-xl bg-brand px-4 text-sm font-extrabold text-white shadow-[0_3px_0_#3730A3] transition enabled:hover:bg-brand-dark enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={onCancel}
          className="h-11 flex-1 rounded-xl border-[1.5px] border-line-strong bg-white px-4 text-sm font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    </section>
  )
}
