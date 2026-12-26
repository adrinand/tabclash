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
      className="space-y-4 rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="space-y-1">
        <h2
          id="edit-match-heading"
          className="text-sm font-semibold text-slate-900"
        >
          Edit result
        </h2>
        <p className="text-xs text-slate-500">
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
        <label htmlFor="edit-match-state" className="text-sm text-slate-700">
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
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          disabled={!canSave}
          onClick={() => void handleSave()}
          className="flex-1 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors enabled:hover:bg-slate-800 disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={onCancel}
          className="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    </section>
  )
}
