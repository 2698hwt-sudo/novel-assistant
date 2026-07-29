import { useEffect, useState, useCallback } from 'react'
import { useProjectStore } from '../stores/project'
import { useSettingsStore } from '../stores/settings'
import { db, type Chapter } from '../lib/api'
import Editor from '../components/Editor'

export default function Workbench() {
  const current = useProjectStore((s) => s.current)
  const settings = useSettingsStore((s) => s.settings)
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [active, setActive] = useState<Chapter | null>(null)
  const [aiResult, setAiResult] = useState<string | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [wordCount, setWordCount] = useState(0)

  const reloadChapters = useCallback(async () => {
    if (!current) return
    const list = await db.listChapters(current.id)
    setChapters(list)
    if (!activeId && list.length > 0) {
      setActiveId(list[0].id)
    } else if (activeId && !list.some((c) => c.id === activeId)) {
      setActiveId(list[0]?.id ?? null)
    }
  }, [current, activeId])

  useEffect(() => {
    void reloadChapters()
  }, [reloadChapters])

  useEffect(() => {
    if (!activeId) {
      setActive(null)
      return
    }
    void db.getChapter(activeId).then((c) => {
      setActive(c ?? null)
      setWordCount(c?.word_count ?? 0)
    })
  }, [activeId])

  const handleUpdate = useCallback(
    (html: string) => {
      if (!active) return
      setWordCount(countCn(html))
      // 防抖保存
      window.clearTimeout((handleUpdate as unknown as { t?: number }).t)
      ;(handleUpdate as unknown as { t?: number }).t = window.setTimeout(() => {
        void db.updateChapter(active.id, { content: html })
      }, 800)
    },
    [active]
  )

  const createChapter = async () => {
    if (!current) return
    const c = await db.createChapter(current.id, null, `第${chapters.length + 1}章`, chapters.length)
    setChapters((prev) => [...prev, c])
    setActiveId(c.id)
  }

  const runAi = async (action: 'continue' | 'polish' | 'rewrite' | 'plot') => {
    if (!active?.content) return
    setAiLoading(true)
    setAiResult(null)
    try {
      const result = await db.aiAssist(action, { text: stripHtml(active.content) })
      setAiResult(result)
    } catch (e) {
      setAiResult(`出错：${(e as Error).message}`)
    } finally {
      setAiLoading(false)
    }
  }

  if (!current) {
    return <EmptyState />
  }

  return (
    <div className="flex h-full">
      {/* 章节列表 */}
      <div className="flex w-56 flex-col border-r border-border bg-bg-soft">
        <div className="flex items-center justify-between px-4 py-3">
          <h2 className="text-sm font-semibold text-fg-soft">章节</h2>
          <button className="btn-ghost px-2 py-1 text-xs" onClick={createChapter}>
            + 新建
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-3">
          {chapters.length === 0 && (
            <p className="px-3 py-4 text-xs text-fg-mute">还没有章节，点击右上角新建</p>
          )}
          {chapters.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveId(c.id)}
              className={`mb-0.5 w-full truncate rounded px-3 py-2 text-left text-sm transition-colors ${
                c.id === activeId ? 'bg-accent-soft text-accent' : 'text-fg-soft hover:bg-bg-hover'
              }`}
              title={c.title}
            >
              {c.title}
            </button>
          ))}
        </div>
      </div>

      {/* 编辑区 */}
      <div className="flex flex-1 flex-col">
        {active ? (
          <>
            <div className="flex items-center justify-between border-b border-border px-6 py-2">
              <input
                className="bg-transparent text-lg font-medium outline-none"
                value={active.title}
                onChange={(e) => {
                  const next = { ...active, title: e.target.value }
                  setActive(next)
                  void db.updateChapter(active.id, { title: e.target.value })
                }}
              />
              <div className="flex items-center gap-2">
                <span className="text-xs text-fg-mute">{wordCount} 字</span>
                <button className="btn-ghost text-xs" disabled={aiLoading} onClick={() => runAi('continue')}>
                  续写
                </button>
                <button className="btn-ghost text-xs" disabled={aiLoading} onClick={() => runAi('polish')}>
                  润色
                </button>
                <button className="btn-ghost text-xs" disabled={aiLoading} onClick={() => runAi('rewrite')}>
                  改写
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-hidden">
              <Editor
                content={active.content}
                onUpdate={handleUpdate}
                settings={settings}
                placeholder="开始书写这一章的内容…"
              />
            </div>
            {aiResult && (
              <div className="max-h-48 overflow-y-auto border-t border-border bg-bg-soft px-6 py-3">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-medium text-fg-soft">AI 结果{aiLoading && '（生成中…）'}</span>
                  <div className="flex gap-2">
                    <button
                      className="btn-ghost text-xs"
                      onClick={() => {
                        navigator.clipboard.writeText(aiResult)
                      }}
                    >
                      复制
                    </button>
                    <button className="btn-ghost text-xs" onClick={() => setAiResult(null)}>
                      关闭
                    </button>
                  </div>
                </div>
                <pre className="whitespace-pre-wrap font-serif text-sm text-fg-soft">{aiResult}</pre>
              </div>
            )}
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-fg-mute">
            <div className="text-center">
              <p className="mb-2 text-lg">选择或新建一个章节开始写作</p>
              <button className="btn-primary" onClick={createChapter}>
                新建第一章
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="flex h-full items-center justify-center text-fg-mute">
      正在加载项目…
    </div>
  )
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ')
}

function countCn(text: string): number {
  const cjk = (text.match(/[\u4e00-\u9fff\u3040-\u30ff]/g) || []).length
  const words = (text.replace(/<[^>]+>/g, '').match(/[a-zA-Z0-9]+/g) || []).length
  return cjk + words
}
