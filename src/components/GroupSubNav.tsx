import { NavLink } from 'react-router'
import type { GroupRole } from '../api/types'

export function GroupSubNav({
  groupID,
  role,
}: {
  groupID: string
  role: GroupRole
}) {
  const manage = role === 'owner' || role === 'admin'
  const itemClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'border-slate-900 bg-slate-900 text-white'
        : 'border-slate-300 text-slate-900 hover:border-slate-400 hover:bg-slate-50'
    }`

  return (
    <nav aria-label="Group" className="flex flex-wrap gap-2">
      <NavLink to={`/groups/${groupID}`} end className={itemClass}>
        Matches
      </NavLink>
      <NavLink to={`/groups/${groupID}/leaderboard`} className={itemClass}>
        Leaderboard
      </NavLink>
      <NavLink to={`/groups/${groupID}/members`} className={itemClass}>
        Members
      </NavLink>
      {manage ? (
        <NavLink to={`/groups/${groupID}/settings`} className={itemClass}>
          Settings
        </NavLink>
      ) : null}
    </nav>
  )
}
