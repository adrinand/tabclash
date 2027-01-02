import { Link } from 'react-router'
import { CreateGroupForm } from '../components/CreateGroupForm'
import { Icon } from '../components/icons'

export function CreateGroup() {
  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-6">
      <Link
        to="/groups"
        className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-ink"
      >
        <Icon name="arrowLeft" size={13} />
        Back to your groups
      </Link>

      <header className="space-y-1">
        <h1 className="font-display text-[26px] leading-tight font-bold tracking-tight text-ink">
          Create a group
        </h1>
        <p className="text-sm font-semibold text-muted">
          Two quick steps to set up your new crew — you can belong to as many
          groups as you like.
        </p>
      </header>

      <CreateGroupForm />

      <div className="flex items-start gap-2.5 rounded-2xl border-[1.5px] border-line bg-white px-3.5 py-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] bg-tt-soft text-tt-ink">
          <Icon name="users" size={16} />
        </span>
        <p className="text-[11.5px] leading-snug font-bold text-muted">
          Want to join an existing group instead? Ask an admin for their invite
          link and open it while signed in.
        </p>
      </div>
    </main>
  )
}
