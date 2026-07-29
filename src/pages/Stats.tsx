import { useEffect, useState } from 'react'
import { useProjectStore } from '../stores/project'
import { db, type Chapter } from '../lib/api'

export default function Stats() {
  const current = useProjectStore((s) => s.current)
  const [chapters, setChapters] = useState<Chapter[]>([])

  useEffect(() => {
    if (!current) return
    void db.listChapters(current.id).then(setChapters)
  }, [current])

  if (!current) return <div className="flex h-full items-center justify-center text-fg-mute">加载中…</div>

  const total = chapters.reduce((s, c) => s + c.word_count, 0)
  const max = Math.max(1, ...chapters.map((c) => c.word_count))
  const target = current.target_words || 0
  const progress = target > 0 ? Math.min(100, Math.round((total / target) * 100)) : 0

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-6 text-xl font-bold">写作统计</h1>

        <div className="mb-6 grid grid-cols-3 gap-4">
          <Stat label="总字数" value={total.toLocaleString()} />
          <Stat label="章节数" value={String(chapters.length)} />
          <Stat label="目标完成" value={target > 0 ? `${progress}%` : '未设定'} />
        </div>

        {target > 0 && (
          <div className="mb-6 card p-4">
            <div className="mb-2 flex justify-between text-xs text-fg-mute">
              <span>目标进度</span>
              <span>
                {total.toLocaleString()} / {target.toLocaleString()}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-bg-hover">
              <div className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        <h2 className="mb-3 text-sm font-semibold text-fg-soft">各章节字数</h2>
        {chapters.length === 0 ? (
          <p className="text-sm text-fg-mute">还没有章节</p>
        ) : (
          <div className="space-y-1.5">
            {chapters.map((c) => (
              <div key={c.id} className="flex items-center gap-3 text-sm">
                <span className="w-32 truncate text-fg-soft">{c.title}</span>
                <div className="h-5 flex-1 overflow-hidden rounded bg-bg-soft">
                  <div
                    className="h-full rounded bg-accent-soft"
                    style={{ width: `${(c.word_count / max) * 100}%` }}
                  />
                </div>
                <span className="w-16 text-right text-xs text-fg-mute">{c.word_count}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-4 text-center">
      <p className="text-2xl font-bold text-accent">{value}</p>
      <p className="mt-1 text-xs text-fg-mute">{label}</p>
    </div>
  )
}
