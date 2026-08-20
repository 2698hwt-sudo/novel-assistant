import { NavLink, useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { useEffect, useState, useRef } from 'react'
import { useProjectStore } from '../stores/project'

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
  const projects = useProjectStore((s) => s.projects)
  const current = useProjectStore((s) => s.current)
  const loadProjects = useProjectStore((s) => s.loadProjects)
  const select = useProjectStore((s) => s.select)

  const [switcherOpen, setSwitcherOpen] = useState(false)
  const switcherRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void loadProjects()
  }, [loadProjects])

  // 接收菜单栏发来的导航/快捷键事件
  useEffect(() => {
    const on = window.api?.onMenu
    if (!on) return

    on('menu:navigate', (path: unknown) => {
      if (typeof path === 'string') navigate(path)
    })
  }, [navigate])

  // 点击外部关闭切换器
  useEffect(() => {
    if (!switcherOpen) return
    const handler = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [switcherOpen])

  return (
    <aside
      className="flex w-64 flex-col overflow-hidden"
      style={{
        background: 'linear-gradient(180deg, rgb(var(--bg-soft)) 0%, rgb(var(--bg)) 100%)',
        borderRight: '1px solid rgb(var(--border))',
        boxShadow: '1px 0 12px color-mix(in srgb, rgb(var(--fg)) 4%, transparent)',
      }}
    >
      {/* 顶部：Logo + 当前书本切换器 */}
      <div className="px-3 pt-4 pb-3">
        {/* Logo */}
        <div className="mb-3 flex items-center gap-2 px-2">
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

        {/* 当前书卡片 + 切换器 */}
        <div className="relative" ref={switcherRef}>
          <button
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all"
            style={{
              background: 'linear-gradient(135deg, rgb(var(--accent-soft)) 0%, rgb(var(--bg-paper)) 100%)',
              border: '1px solid color-mix(in srgb, rgb(var(--accent)) 25%, transparent)',
              boxShadow: '0 2px 6px color-mix(in srgb, rgb(var(--accent)) 12%, transparent)',
            }}
            onClick={() => setSwitcherOpen((v) => !v)}
          >
            {/* 迷你封面 */}
            <div
              className="flex h-10 w-8 shrink-0 items-center justify-center rounded text-sm font-bold"
              style={{
                background: 'linear-gradient(135deg, rgb(var(--accent)) 0%, color-mix(in srgb, rgb(var(--accent)) 60%, #000) 100%)',
                color: '#fff',
                boxShadow: '1px 1px 3px rgba(0,0,0,0.2)',
              }}
            >
              {(current?.title ?? '?').slice(0, 1)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold" style={{ color: 'rgb(var(--fg))' }}>
                {current?.title ?? '未选择作品'}
              </p>
              <p className="text-[10px]" style={{ color: 'rgb(var(--fg-mute))' }}>
                {current ? '点击切换作品' : '点击选择作品'}
              </p>
            </div>
            <span
              className="text-xs transition-transform"
              style={{ color: 'rgb(var(--fg-mute))', transform: switcherOpen ? 'rotate(180deg)' : 'none' }}
            >
              ▼
            </span>
          </button>

          {/* 切换下拉面板 */}
          {switcherOpen && (
            <div
              className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl py-1.5"
              style={{
                background: 'rgb(var(--bg-paper))',
                border: '1px solid rgb(var(--border))',
                boxShadow: '0 8px 24px color-mix(in srgb, rgb(var(--fg)) 16%, transparent)',
              }}
            >
              <div className="max-h-64 overflow-y-auto">
                {projects.map((p) => (
                  <button
                    key={p.id}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-[rgb(var(--bg-hover))]"
                    onClick={() => {
                      void select(p.id)
                      setSwitcherOpen(false)
                    }}
                  >
                    <div
                      className="flex h-7 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold"
                      style={{
                        background: 'rgb(var(--accent))',
                        color: '#fff',
                      }}
                    >
                      {p.title.slice(0, 1)}
                    </div>
                    <span
                      className="flex-1 truncate text-xs"
                      style={{ color: 'rgb(var(--fg-soft))' }}
                    >
                      {p.title}
                    </span>
                    {p.id === current?.id && (
                      <span className="text-[10px]" style={{ color: 'rgb(var(--accent))' }}>
                        ✓
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <div
                className="mt-1 border-t pt-1.5"
                style={{ borderColor: 'rgb(var(--border))' }}
              >
                <button
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-[rgb(var(--bg-hover))]"
                  style={{ color: 'rgb(var(--accent))' }}
                  onClick={() => {
                    setSwitcherOpen(false)
                    navigate('/bookshelf')
                  }}
                >
                  <span>📚</span>
                  <span>前往书架管理</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 书架入口（醒目按钮） */}
      <div className="px-3 pb-2">
        <NavLink
          to="/bookshelf"
          className={({ isActive }) =>
            clsx(
              'flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-all'
            )
          }
          style={({ isActive }) => ({
            background: isActive ? 'rgb(var(--accent-soft))' : 'transparent',
            color: isActive ? 'rgb(var(--accent))' : 'rgb(var(--fg-soft))',
          })}
        >
          <span>📚</span>
          <span>书架</span>
        </NavLink>
      </div>

      {/* 导航分组 */}
      <div className="flex-1 overflow-y-auto px-3">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="mb-2">
            <div className="sidebar-group">{group.title}</div>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all'
                    )
                  }
                  style={({ isActive }) => ({
                    background: isActive
                      ? 'linear-gradient(90deg, rgb(var(--accent-soft)) 0%, transparent 100%)'
                      : 'transparent',
                    color: isActive ? 'rgb(var(--accent))' : 'rgb(var(--fg-soft))',
                    boxShadow: isActive
                      ? 'inset 2px 0 0 rgb(var(--accent))'
                      : 'none',
                  })}
                >
                  <span className="text-base leading-none">{item.icon}</span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* 底部信息 */}
      <div
        className="px-4 py-2.5 text-[10px]"
        style={{
          color: 'rgb(var(--fg-mute))',
          borderTop: '1px dashed rgb(var(--border))',
        }}
      >
        v0.1.0 · 双击桌面图标即可启动
      </div>
    </aside>
  )
}
