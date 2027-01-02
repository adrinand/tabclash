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
    `rounded-xl border-[1.5px] px-3 py-2 text-[13px] font-extrabold transition-colors ${
      isActive
        ? 'border-brand bg-brand text-white shadow-[0_2px_0_#3730A3]'
        : 'border-line-strong bg-white text-ink hover:bg-sand'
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
