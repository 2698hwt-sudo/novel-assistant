import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProjectStore } from '../stores/project'
import { db } from '../lib/api'

export default function Bookshelf() {
  const navigate = useNavigate()
  const projects = useProjectStore((s) => s.projects)
  const current = useProjectStore((s) => s.current)
  const loadProjects = useProjectStore((s) => s.loadProjects)
  const select = useProjectStore((s) => s.select)
  const create = useProjectStore((s) => s.create)
  const remove = useProjectStore((s) => s.remove)

  const [showCreate, setShowCreate] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [chapterCounts, setChapterCounts] = useState<Record<string, number>>({})
  const [wordCounts, setWordCounts] = useState<Record<string, number>>({})

  useEffect(() => {
    void loadProjects()
  }, [loadProjects])

  // 每本书的章节数、总字数
  useEffect(() => {
    void (async () => {
      const cc: Record<string, number> = {}
      const wc: Record<string, number> = {}
      for (const p of projects) {
        const chapters = await db.listChapters(p.id)
        cc[p.id] = chapters.length
        wc[p.id] = chapters.reduce((s, c) => s + (c.word_count ?? 0), 0)
      }
      setChapterCounts(cc)
      setWordCounts(wc)
    })()
  }, [projects])

  const openBook = async (id: string) => {
    await select(id)
    navigate('/workbench')
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-8 py-8">
        {/* 顶部标题栏 */}
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h1
              className="text-3xl font-bold tracking-tight"
              style={{ color: 'rgb(var(--fg))' }}
            >
              📚 我的书架
            </h1>
            <p className="mt-1 text-sm" style={{ color: 'rgb(var(--fg-mute))' }}>
              共 {projects.length} 部作品，点击封面进入写作
            </p>
          </div>
          <button
            className="btn-primary px-5 py-2.5 text-sm"
            onClick={() => setShowCreate(true)}
          >
            ✍️ 新建作品
          </button>
        </div>

        {/* 书籍网格 */}
        {projects.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center py-24 rounded-2xl border border-dashed"
            style={{ borderColor: 'rgb(var(--border))' }}
          >
            <p className="mb-1 text-5xl opacity-30">📖</p>
            <p className="mb-4 text-sm" style={{ color: 'rgb(var(--fg-mute))' }}>
              书架还是空的，开始你的第一部作品吧
            </p>
            <button className="btn-primary" onClick={() => setShowCreate(true)}>
              创建第一部
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4">
            {projects.map((p, idx) => {
              const isActive = p.id === current?.id
              const coverGradient = COVER_GRADIENTS[idx % COVER_GRADIENTS.length]
              return (
                <div
                  key={p.id}
                  className="group cursor-pointer"
                  onClick={() => openBook(p.id)}
                >
                  {/* 封面 */}
                  <div
                    className="relative mb-3 aspect-[3/4] overflow-hidden rounded-xl shadow-md transition-all group-hover:shadow-xl group-hover:-translate-y-1"
                    style={{ background: coverGradient }}
                  >
                    {/* 装饰书脊 */}
                    <div
                      className="absolute left-0 top-0 h-full w-1.5"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(0,0,0,0.15), rgba(0,0,0,0.05))',
                      }}
                    />
                    {/* 标题 */}
                    <div className="flex h-full flex-col justify-between p-4">
                      <div>
                        <p className="text-[10px] opacity-70" style={{ color: '#fff' }}>
                          {chapterCounts[p.id] ?? 0} 章 · {(wordCounts[p.id] ?? 0).toLocaleString()} 字
                        </p>
                      </div>
                      <div>
                        <h3
                          className="text-lg font-bold leading-tight line-clamp-3"
                          style={{ color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,0.3)' }}
                        >
                          {p.title || '无题'}
                        </h3>
                        <p
                          className="mt-2 text-xs line-clamp-3 opacity-90"
                          style={{ color: '#fff' }}
                        >
                          {p.summary || '暂无简介'}
                        </p>
                      </div>
                    </div>
                    {/* 当前选中标记 */}
                    {isActive && (
                      <div
                        className="absolute right-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{ backgroundColor: 'rgba(0,0,0,0.4)', color: '#fff' }}
                      >
                        当前
                      </div>
                    )}
                  </div>

                  {/* 底部信息 + 操作 */}
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs" style={{ color: 'rgb(var(--fg-mute))' }}>
                      更新于 {p.updated_at.slice(0, 10)}
                    </span>
                    <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        className="btn-ghost px-1.5 py-0.5 text-xs"
                        onClick={(e) => {
                          e.stopPropagation()
                          setEditing(p.id)
                        }}
                        title="编辑信息"
                      >
                        ✏️
                      </button>
                      <button
                        className="btn-ghost px-1.5 py-0.5 text-xs"
                        onClick={(e) => {
                          e.stopPropagation()
                          if (confirm(`确定删除《${p.title}》吗？所有章节和设定将一并删除，不可恢复。`)) {
                            void remove(p.id)
                          }
                        }}
                        title="删除"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* 新建弹窗 */}
      {showCreate && (
        <CreateBookModal
          onClose={() => setShowCreate(false)}
          onCreate={async (title, summary, target) => {
            await create(title, summary, target)
            setShowCreate(false)
            navigate('/workbench')
          }}
        />
      )}

      {/* 编辑弹窗 */}
      {editing && (
        <EditBookModal
          projectId={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}

// 书封渐变色（参考作家助手的暖色系书封）
const COVER_GRADIENTS = [
  'linear-gradient(135deg, #b86c31 0%, #8a4d1f 100%)',
  'linear-gradient(135deg, #6b4423 0%, #3d2614 100%)',
  'linear-gradient(135deg, #a85a3a 0%, #6b3020 100%)',
  'linear-gradient(135deg, #7a8c3a 0%, #4a5a20 100%)',
  'linear-gradient(135deg, #3a6b6b 0%, #1f3d3d 100%)',
  'linear-gradient(135deg, #8c3a6b 0%, #5a2050 100%)',
  'linear-gradient(135deg, #c79a3a 0%, #8a6a20 100%)',
  'linear-gradient(135deg, #4a4a6b 0%, #2a2a3d 100%)',
]

function CreateBookModal({
  onClose,
  onCreate,
}: {
  onClose: () => void
  onCreate: (title: string, summary: string, target: number) => Promise<void>
}) {
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [target, setTarget] = useState(4000)
  const [submitting, setSubmitting] = useState(false)

  return (
    <Modal onClose={onClose} title="✍️ 新建作品">
      <Field label="书名">
        <input
          className="input"
          placeholder="给你的小说起个名字"
          value={title}
          autoFocus
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      <Field label="简介">
        <textarea
          className="input min-h-[80px] resize-y"
          placeholder="一句话讲讲这是个什么故事（可留空）"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
        />
      </Field>
      <Field label="日更目标（字）">
        <input
          type="number"
          className="input"
          min={0}
          value={target}
          onChange={(e) => setTarget(Number(e.target.value) || 0)}
        />
      </Field>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose} disabled={submitting}>
          取消
        </button>
        <button
          className="btn-primary"
          disabled={!title.trim() || submitting}
          onClick={async () => {
            setSubmitting(true)
            try {
              await onCreate(title.trim(), summary.trim(), target)
            } finally {
              setSubmitting(false)
            }
          }}
        >
          {submitting ? '创建中…' : '创建并开始写作'}
        </button>
      </div>
    </Modal>
  )
}

function EditBookModal({
  projectId,
  onClose,
}: {
  projectId: string
  onClose: () => void
}) {
  const update = useProjectStore((s) => s.update)
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [target, setTarget] = useState(4000)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    void (async () => {
      const p = await db.getProject(projectId)
      if (p) {
        setTitle(p.title)
        setSummary(p.summary)
        setTarget(p.target_words ?? 4000)
      }
      setLoaded(true)
    })()
  }, [projectId])

  return (
    <Modal onClose={onClose} title="✏️ 编辑作品信息">
      {!loaded ? (
        <p className="py-8 text-center text-sm" style={{ color: 'rgb(var(--fg-mute))' }}>
          加载中…
        </p>
      ) : (
        <>
          <Field label="书名">
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field label="简介">
            <textarea
              className="input min-h-[80px] resize-y"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </Field>
          <Field label="日更目标（字）">
            <input
              type="number"
              className="input"
              min={0}
              value={target}
              onChange={(e) => setTarget(Number(e.target.value) || 0)}
            />
          </Field>
          <div className="mt-6 flex justify-end gap-2">
            <button className="btn-ghost" onClick={onClose}>
              取消
            </button>
            <button
              className="btn-primary"
              onClick={async () => {
                await update(projectId, {
                  title: title.trim(),
                  summary: summary.trim(),
                  target_words: target,
                })
                onClose()
              }}
            >
              保存
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string
  children: React.ReactNode
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.4)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl p-6 shadow-2xl"
        style={{ background: 'rgb(var(--bg-paper))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-5 text-lg font-bold" style={{ color: 'rgb(var(--fg))' }}>
          {title}
        </h2>
        <div className="space-y-4">{children}</div>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium" style={{ color: 'rgb(var(--fg-soft))' }}>
        {label}
      </label>
      {children}
    </div>
  )
}
