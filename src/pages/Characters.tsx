import { useEffect, useState } from 'react'
import { useProjectStore } from '../stores/project'
import { db, type Character } from '../lib/api'

const ROLES = ['主角', '配角', '反派', '配角', '路人', '其他']

export default function Characters() {
  const current = useProjectStore((s) => s.current)
  const [list, setList] = useState<Character[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Partial<Character>>({})

  useEffect(() => {
    if (!current) return
    void db.listCharacters(current.id).then((l) => {
      setList(l)
      if (l.length > 0 && !activeId) {
        setActiveId(l[0].id)
        setDraft(l[0])
      }
    })
  }, [current, activeId])

  if (!current) return <div className="flex h-full items-center justify-center text-fg-mute">加载中…</div>

  const create = async () => {
    const c = await db.upsertCharacter(current.id, { name: '新角色' })
    setList((p) => [...p, c])
    setActiveId(c.id)
    setDraft(c)
  }

  const save = async () => {
    if (!activeId || !draft.name) return
    const c = await db.upsertCharacter(current.id, { ...draft, id: activeId } as Character & { name: string })
    setList((p) => p.map((x) => (x.id === c.id ? c : x)))
  }

  const remove = async (id: string) => {
    if (!confirm('删除该角色？')) return
    await db.deleteCharacter(id)
    const next = list.filter((x) => x.id !== id)
    setList(next)
    if (activeId === id) {
      setActiveId(next[0]?.id ?? null)
      setDraft(next[0] ?? {})
    }
  }

  const active = list.find((x) => x.id === activeId)

  return (
    <div className="flex h-full">
      <div className="flex w-60 flex-col border-r border-border bg-bg-soft">
        <div className="flex items-center justify-between px-4 py-3">
          <h2 className="text-sm font-semibold text-fg-soft">人物</h2>
          <button className="btn-ghost px-2 text-xs" onClick={create}>
            + 新建
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-3">
          {list.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setActiveId(c.id)
                setDraft(c)
              }}
              className={`mb-0.5 flex w-full items-center justify-between rounded px-3 py-2 text-left text-sm ${
                c.id === activeId ? 'bg-accent-soft text-accent' : 'hover:bg-bg-hover'
              }`}
            >
              <span className="truncate">{c.name}</span>
              {c.role && <span className="text-xs text-fg-mute">{c.role}</span>}
            </button>
          ))}
        </div>
      </div>

      {active ? (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-2xl space-y-4">
            <div>
              <label className="mb-1 block text-xs text-fg-mute">姓名</label>
              <input
                className="input"
                value={draft.name ?? ''}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-fg-mute">定位</label>
              <select
                className="input"
                value={draft.role ?? ''}
                onChange={(e) => setDraft({ ...draft, role: e.target.value })}
              >
                <option value="">未设定</option>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-fg-mute">描述</label>
              <textarea
                className="input min-h-[200px] font-serif"
                value={draft.description ?? ''}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="外貌、性格、背景、能力、关系…"
              />
            </div>
            <div className="flex justify-between">
              <button className="btn-ghost text-sm text-red-400" onClick={() => remove(active.id)}>
                删除角色
              </button>
              <button className="btn-primary" onClick={save}>
                保存
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center text-fg-mute">
          <div className="text-center">
            <p className="mb-2">还没有角色档案</p>
            <button className="btn-primary" onClick={create}>
              创建第一个角色
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
