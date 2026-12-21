import { Link } from 'react-router'
import { CreateGroupForm } from '../components/CreateGroupForm'

export function CreateGroup() {
  return (
    <main className="mx-auto max-w-md space-y-6 px-4 py-8">
      <div>
        <Link
          to="/groups"
          className="text-sm text-slate-600 underline transition-colors hover:text-slate-900"
        >
          Back to your groups
        </Link>
      </div>

      <header className="space-y-2">
        <h1 className="text-xl font-semibold tracking-tight">Create a group</h1>
        <p className="text-sm text-slate-600">
          Answer two quick questions to set up the new group. You can join it
          alongside any groups you already belong to.
        </p>
      </header>

      <CreateGroupForm />

      <p className="text-xs text-slate-500">
        Want to join an existing group instead? Ask an admin for their invite
        link and open it while signed in.
      </p>
    </main>
  )
}
