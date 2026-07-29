import { NavLink, useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { useEffect } from 'react'

interface NavItem {
  to: string
  label: string
  icon: string
}

interface NavGroup {
  title: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: '创作',
    items: [
      { to: '/workbench', label: '写作', icon: '✍️' },
      { to: '/outline', label: '大纲', icon: '📋' },
      { to: '/characters', label: '人物', icon: '🧑' },
    ],
  },
  {
    title: '参考',
    items: [
      { to: '/library', label: '灵感库', icon: '📚' },
      { to: '/stats', label: '统计', icon: '📊' },
    ],
  },
  {
    title: '系统',
    items: [
      { to: '/settings', label: '设置', icon: '⚙️' },
    ],
  },
]

declare global {
  interface Window {
    api: {
      onMenu?: (channel: string, handler: (...args: unknown[]) => void) => void
    }
  }
}

export default function Sidebar() {
  const navigate = useNavigate()

  // 接收菜单栏发来的导航/快捷键事件
  useEffect(() => {
    const on = window.api?.onMenu
    if (!on) return

    on('menu:navigate', (path: unknown) => {
      if (typeof path === 'string') navigate(path)
    })
  }, [navigate])

  return (
    <aside
      className="flex w-64 flex-col border-r overflow-y-auto py-4"
      style={{
        backgroundColor: 'rgb(var(--bg-soft))',
        borderColor: 'rgb(var(--border))',
      }}
    >
      {/* Logo 区 */}
      <div className="px-5 pb-4 mb-2" style={{ borderBottom: '1px dashed rgb(var(--border))' }}>
        <div className="flex items-center gap-2">
          <span className="text-2xl leading-none">📖</span>
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-bold" style={{ color: 'rgb(var(--fg))' }}>
              小说家
            </span>
            <span className="text-[10px]" style={{ color: 'rgb(var(--fg-mute))' }}>
              写作与灵感工作台
            </span>
          </div>
        </div>
      </div>

      {/* 导航分组 */}
      {NAV_GROUPS.map((group) => (
        <div key={group.title} className="mb-1">
          <div className="sidebar-group">{group.title}</div>
          <div className="px-2 space-y-0.5">
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                  )
                }
                style={({ isActive }) => ({
                  backgroundColor: isActive ? 'rgb(var(--accent-soft))' : 'transparent',
                  color: isActive ? 'rgb(var(--accent))' : 'rgb(var(--fg-soft))',
                  boxShadow: isActive ? 'inset 0 0 0 1px color-mix(in srgb, rgb(var(--accent)) 20%, transparent)' : 'none',
                })}
              >
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-base"
                  style={{
                    backgroundColor: 'rgb(var(--bg-paper))',
                    border: '1px solid rgb(var(--border))',
                    boxShadow: '0 1px 2px color-mix(in srgb, rgb(var(--fg)) 4%, transparent)',
                  }}
                >
                  <span className="leading-none">{item.icon}</span>
                </div>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </aside>
  )
}
