import { useEffect, useState, useCallback, useRef } from 'react'
import { useProjectStore } from '../stores/project'
import { useSettingsStore } from '../stores/settings'
import { db, type Chapter, type Volume } from '../lib/api'
import Editor from '../components/Editor'
import TypingTimer from '../components/TypingTimer'
import { useNavigate } from 'react-router-dom'

export default function Workbench() {
  const current = useProjectStore((s) => s.current)
  const settings = useSettingsStore((s) => s.settings)
  const navigate = useNavigate()
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [volumes, setVolumes] = useState<Volume[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [active, setActive] = useState<Chapter | null>(null)
  const [aiResult, setAiResult] = useState<string | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [wordCount, setWordCount] = useState(0)
  const [todayWords, setTodayWords] = useState(0)
  const [sessionStartWords, setSessionStartWords] = useState(0)
  const [elapsedSec, setElapsedSec] = useState(0)
  const editorRef = useRef<{ focus: () => void } | null>(null)

  const targetWords = current?.target_words ?? 4000

  // 本次会话新增字数 & 速度（字/分）
  const sessionDelta = Math.max(0, wordCount - sessionStartWords)
  const wpm = elapsedSec > 0 ? Math.round((sessionDelta / elapsedSec) * 60) : 0

  const reloadChapters = useCallback(async () => {
    if (!current) return
    const [list, vols] = await Promise.all([db.listChapters(current.id), db.listVolumes(current.id)])
    setChapters(list)
    setVolumes(vols)
    if (!activeId && list.length > 0) {
      setActiveId(list[0].id)
    } else if (activeId && !list.some((c) => c.id === activeId)) {
      setActiveId(list[0]?.id ?? null)
    }
  }, [current, activeId])

  // 统计今日字数
  const reloadToday = useCallback(async () => {
    if (!current) return
    const today = new Date().toISOString().slice(0, 10)
    const logs = await db.getStatsLog(current.id, today, today)
    setTodayWords(logs.reduce((s, l) => s + (l.words ?? 0), 0))
  }, [current])

  useEffect(() => {
    void reloadChapters()
    void reloadToday()
  }, [reloadChapters, reloadToday])

  useEffect(() => {
    if (!activeId) {
      setActive(null)
      return
    }
    void db.getChapter(activeId).then((c) => {
      setActive(c ?? null)
      const wc = c?.word_count ?? 0
      setWordCount(wc)
      setSessionStartWords(wc) // 切换章节重置会话起点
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
        void db.logStats(active.project_id, countCn(html) - (active.word_count ?? 0))
        void reloadToday()
      }, 800)
    },
    [active, reloadToday]
  )

  const createChapter = async (volumeId: string | null = null) => {
    if (!current) return
    const orderInVol = chapters.filter((c) => c.volume_id === volumeId).length
    const sortOrder = chapters.length
    const c = await db.createChapter(current.id, volumeId, `第${orderInVol + 1}章`, sortOrder)
    setChapters((prev) => [...prev, c])
    setActiveId(c.id)
  }

  const saveChapter = () => {
    if (!active?.content) return
    void db.updateChapter(active.id, { content: active.content })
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

  // 绑定菜单快捷键事件
  useEffect(() => {
    const on = window.api?.onMenu
    if (!on) return

    const unsubs = [
      on('menu:new-chapter', () => createChapter(null)),
      on('menu:save-chapter', saveChapter),
      on('menu:ai-continue', () => runAi('continue')),
      on('menu:ai-polish', () => runAi('polish')),
      on('menu:ai-rewrite', () => runAi('rewrite')),
      on('menu:import-library', () => navigate('/library')),
    ]
    return () => {
      unsubs.forEach((fn) => fn())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, chapters, current])

  if (!current) {
    return <EmptyState />
  }

  const uncategorized = chapters.filter((c) => !c.volume_id)
  const progressPct = Math.min(100, Math.round((todayWords / targetWords) * 100))

  return (
    <div className="flex h-full">
      {/* 左侧目录：书卷感 + 分卷 */}
      <aside
        className="flex w-64 flex-col border-r"
        style={{ backgroundColor: 'rgb(var(--bg-soft))', borderColor: 'rgb(var(--border))' }}
      >
        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <p className="text-xs" style={{ color: 'rgb(var(--fg-mute))' }}>目录</p>
            <p className="text-sm font-semibold" style={{ color: 'rgb(var(--fg))' }}>
              {chapters.length} 章
            </p>
          </div>
          <button className="btn-secondary px-2 py-1 text-xs" onClick={() => createChapter(null)}>
            + 新章
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-4">
          {volumes.length === 0 && uncategorized.length === 0 && (
            <p className="px-3 py-4 text-xs text-center" style={{ color: 'rgb(var(--fg-mute))' }}>
              还没有章节，点击右上角「+ 新章」开始
            </p>
          )}

          {volumes.map((vol) => (
            <div key={vol.id} className="mt-3">
              <div className="dir-volume-title flex items-center justify-between">
                <span>📚 {vol.title}</span>
                <button
                  className="text-xs opacity-70 hover:opacity-100"
                  onClick={() => createChapter(vol.id)}
                  title="向此卷添加章节"
                >
                  +
                </button>
              </div>
              {chapters
                .filter((c) => c.volume_id === vol.id)
                .map((c) => (
                  <ChapterItem
                    key={c.id}
                    chapter={c}
                    active={c.id === activeId}
                    onClick={() => setActiveId(c.id)}
                  />
                ))}
            </div>
          ))}

          {uncategorized.length > 0 && (
            <div className="mt-3">
              {volumes.length > 0 && (
                <div className="dir-volume-title">未分卷</div>
              )}
              {uncategorized.map((c) => (
                <ChapterItem
                  key={c.id}
                  chapter={c}
                  active={c.id === activeId}
                  onClick={() => setActiveId(c.id)}
                />
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* 右侧：写作区 */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* 顶部：今日进度卡 */}
        <div
          className="px-6 py-3 border-b flex items-center gap-5"
          style={{ borderColor: 'rgb(var(--border))', backgroundColor: 'rgb(var(--bg))' }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl text-xl"
              style={{
                backgroundColor: 'rgb(var(--accent-soft))',
                color: 'rgb(var(--accent))',
              }}
            >
              🔥
            </div>
            <div className="leading-tight">
              <p className="text-[11px]" style={{ color: 'rgb(var(--fg-mute))' }}>今日已写</p>
              <p className="text-lg font-bold leading-none" style={{ color: 'rgb(var(--fg))' }}>
                {todayWords} <span className="text-xs font-normal opacity-70">/ {targetWords} 字</span>
              </p>
            </div>
          </div>

          <div className="flex-1 min-w-[160px]">
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <p className="mt-1 text-[11px]" style={{ color: 'rgb(var(--fg-mute))' }}>
              日更目标进度 {progressPct}%
              {progressPct >= 100 && ' · 已达成！🎉'}
            </p>
          </div>

          <div className="text-center leading-tight px-3" style={{ borderLeft: '1px dashed rgb(var(--border))' }}>
            <p className="text-[11px]" style={{ color: 'rgb(var(--fg-mute))' }}>本章</p>
            <p className="text-sm font-semibold" style={{ color: 'rgb(var(--accent))' }}>{wordCount} 字</p>
          </div>

          {/* 打字计时器 */}
          <TypingTimer onTick={setElapsedSec} />

          {/* 本次速度 */}
          {elapsedSec > 0 && (
            <div className="text-center leading-tight px-2" style={{ borderLeft: '1px dashed rgb(var(--border))' }}>
              <p className="text-[11px]" style={{ color: 'rgb(var(--fg-mute))' }}>本次速度</p>
              <p className="text-sm font-semibold" style={{ color: 'rgb(var(--fg-soft))' }}>
                {wpm} <span className="text-[10px] font-normal opacity-70">字/分</span>
              </p>
              <p className="text-[10px]" style={{ color: 'rgb(var(--fg-mute))' }}>+{sessionDelta} 字</p>
            </div>
          )}

          <div className="flex items-center gap-1">
            <ActionButton onClick={() => runAi('continue')} loading={aiLoading} shortcut="Ctrl+J">
              续写
            </ActionButton>
            <ActionButton onClick={() => runAi('polish')} loading={aiLoading} shortcut="Ctrl+K">
              润色
            </ActionButton>
            <ActionButton onClick={() => runAi('rewrite')} loading={aiLoading} shortcut="Ctrl+L">
              改写
            </ActionButton>
          </div>
        </div>

        {/* 正文编辑器：纸张背景 */}
        {active ? (
          <>
            <div
              className="border-b flex items-center justify-between px-8 py-2"
              style={{ borderColor: 'rgb(var(--border))', backgroundColor: 'rgb(var(--bg-paper))' }}
            >
              <input
                className="bg-transparent text-xl font-semibold outline-none flex-1 mr-4"
                style={{ color: 'rgb(var(--fg))' }}
                value={active.title}
                onChange={(e) => {
                  const next = { ...active, title: e.target.value }
                  setActive(next)
                  void db.updateChapter(active.id, { title: e.target.value })
                }}
              />
            </div>

            <div className="flex-1 overflow-hidden paper-bg">
              <div
                style={{
                  margin: '0 auto',
                  maxWidth: '760px',
                  height: '100%',
                  position: 'relative',
                  zIndex: 1,
                }}
              >
                <Editor
                  ref={editorRef}
                  content={active.content}
                  onUpdate={handleUpdate}
                  settings={settings}
                  placeholder="开始书写这一章的故事…"
                />
              </div>
            </div>

            {aiResult && (
              <div
                className="max-h-52 overflow-y-auto border-t px-6 py-3"
                style={{ borderColor: 'rgb(var(--border))', backgroundColor: 'rgb(var(--bg-soft))' }}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-medium" style={{ color: 'rgb(var(--fg-soft))' }}>
                    ✨ AI 结果{aiLoading && '（生成中…）'}
                  </span>
                  <div className="flex gap-2">
                    <button className="btn-ghost text-xs" onClick={() => navigator.clipboard.writeText(aiResult)}>
                      复制
                    </button>
                    <button className="btn-ghost text-xs" onClick={() => setAiResult(null)}>
                      关闭
                    </button>
                  </div>
                </div>
                <pre
                  className="whitespace-pre-wrap text-sm leading-relaxed"
                  style={{ color: 'rgb(var(--fg-soft))', fontFamily: settings.fontFamily }}
                >
                  {aiResult}
                </pre>
              </div>
            )}
          </>
        ) : (
          <div className="flex h-full items-center justify-center" style={{ color: 'rgb(var(--fg-mute))' }}>
            <div className="text-center">
              <p className="mb-2 text-4xl opacity-40">📝</p>
              <p className="mb-3 text-lg">选择或新建一个章节开始写作</p>
              <button className="btn-primary" onClick={() => createChapter(null)}>
                ✍️ 新建第一章
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function ActionButton({
  onClick,
  loading,
  children,
  shortcut,
}: {
  onClick: () => void
  loading: boolean
  children: React.ReactNode
  shortcut?: string
}) {
  return (
    <button
      className="btn-secondary text-xs gap-1"
      style={{ padding: '4px 10px' }}
      disabled={loading}
      onClick={onClick}
      title={shortcut ? `${children}（${shortcut}）` : undefined}
    >
      <span>{children}</span>
      {shortcut && (
        <span
          className="text-[10px] px-1.5 py-0.5 rounded"
          style={{
            backgroundColor: 'rgb(var(--bg))',
            color: 'rgb(var(--fg-mute))',
            border: '1px solid rgb(var(--border))',
          }}
        >
          {shortcut}
        </span>
      )}
    </button>
  )
}

function ChapterItem({
  chapter,
  active,
  onClick,
}: {
  chapter: Chapter
  active: boolean
  onClick: () => void
}) {
  return (
    <div className={`dir-item ${active ? 'active' : ''}`} onClick={onClick}>
      <span className="truncate flex-1">{chapter.title}</span>
      <span className="text-[10px] shrink-0 opacity-70">{chapter.word_count ?? 0}</span>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="flex h-full items-center justify-center" style={{ color: 'rgb(var(--fg-mute))' }}>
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
