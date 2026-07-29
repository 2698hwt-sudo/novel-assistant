import { NavLink } from 'react-router-dom'
import clsx from 'clsx'

interface NavItem {
  to: string
  label: string
  icon: string
}

const NAV: NavItem[] = [
  { to: '/workbench', label: '写作', icon: '✍' },
  { to: '/outline', label: '大纲', icon: '📋' },
  { to: '/characters', label: '人物设定', icon: '👤' },
  { to: '/library', label: '灵感库', icon: '📚' },
  { to: '/stats', label: '统计', icon: '📊' },
  { to: '/settings', label: '设置', icon: '⚙' }
]

export default function Sidebar() {
  return (
    <aside className="flex w-16 flex-col items-center gap-1 border-r border-border bg-bg-soft py-3">
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            clsx(
              'flex w-12 flex-col items-center gap-0.5 rounded-md py-2 text-[10px] transition-colors',
              isActive ? 'bg-accent-soft text-accent' : 'text-fg-mute hover:bg-bg-hover'
            )
          }
          title={item.label}
        >
          <span className="text-lg leading-none">{item.icon}</span>
          <span>{item.label}</span>
        </NavLink>
      ))}
    </aside>
  )
}
