import { useEffect, useState, useCallback } from 'react'
import { useProjectStore } from '../stores/project'
import { db, type Volume, type Chapter } from '../lib/api'

export default function Outline() {
  const current = useProjectStore((s) => s.current)
  const [volumes, setVolumes] = useState<Volume[]>([])
  const [chapters, setChapters] = useState<Chapter[]>([])

  const reload = useCallback(async () => {
    if (!current) return
    const [v, c] = await Promise.all([db.listVolumes(current.id), db.listChapters(current.id)])
    setVolumes(v)
    setChapters(c)
  }, [current])

  useEffect(() => {
    void reload()
  }, [reload])

  if (!current) return <Loading />

  const orphanChapters = chapters.filter((c) => !c.volume_id)

  const addVolume = async () => {
    const title = prompt('卷名', `第${volumes.length + 1}卷`)
    if (!title || !current) return
    await db.createVolume(current.id, title, volumes.length)
    void reload()
  }

  const addChapter = async (volumeId: string | null) => {
    if (!current) return
    const count = chapters.filter((c) => c.volume_id === volumeId).length
    await db.createChapter(current.id, volumeId, `新章节 ${count + 1}`, count)
    void reload()
  }

  const removeVolume = async (id: string) => {
    if (!confirm('删除该卷？（卷下章节会变为未分卷）')) return
    await db.deleteVolume(id)
    void reload()
  }

  const removeChapter = async (id: string) => {
    if (!confirm('删除该章节？')) return
    await db.deleteChapter(id)
    void reload()
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <h1 className="text-xl font-bold">{current.title}</h1>
          <p className="mt-1 text-sm text-fg-mute">{current.summary || '暂无简介'}</p>
        </div>

        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-fg-soft">大纲结构</h2>
          <button className="btn-ghost text-xs" onClick={addVolume}>
            + 新建卷
          </button>
        </div>

        {volumes.map((v) => (
          <div key={v.id} className="mb-4 card">
            <div className="flex items-center justify-between border-b border-border px-4 py-2">
              <span className="font-medium">{v.title}</span>
              <div className="flex gap-1">
                <button className="btn-ghost px-2 text-xs" onClick={() => addChapter(v.id)}>
                  + 章节
                </button>
                <button className="btn-ghost px-2 text-xs text-red-400" onClick={() => removeVolume(v.id)}>
                  删卷
                </button>
              </div>
            </div>
            <ChapterList
              chapters={chapters.filter((c) => c.volume_id === v.id)}
              onDelete={removeChapter}
            />
          </div>
        ))}

        {orphanChapters.length > 0 && (
          <div className="mb-4 card">
            <div className="flex items-center justify-between border-b border-border px-4 py-2">
              <span className="font-medium">未分卷章节</span>
              <button className="btn-ghost px-2 text-xs" onClick={() => addChapter(null)}>
                + 章节
              </button>
            </div>
            <ChapterList chapters={orphanChapters} onDelete={removeChapter} />
          </div>
        )}

        {volumes.length === 0 && orphanChapters.length === 0 && (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-fg-mute">
            还没有任何内容，点击右上角新建卷或章节
            <div className="mt-3 flex justify-center gap-2">
              <button className="btn-primary" onClick={addVolume}>
                新建第一卷
              </button>
              <button className="btn-ghost" onClick={() => addChapter(null)}>
                直接建章节
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function ChapterList({ chapters, onDelete }: { chapters: Chapter[]; onDelete: (id: string) => void }) {
  if (chapters.length === 0)
    return <p className="px-4 py-3 text-xs text-fg-mute">暂无章节</p>
  return (
    <ul className="divide-y divide-border">
      {chapters.map((c) => (
        <li key={c.id} className="flex items-center justify-between px-4 py-2 text-sm">
          <span className="flex-1 truncate">{c.title}</span>
          <span className="mr-3 text-xs text-fg-mute">{c.word_count} 字</span>
          <button className="text-xs text-red-400 hover:underline" onClick={() => onDelete(c.id)}>
            删除
          </button>
        </li>
      ))}
    </ul>
  )
}

function Loading() {
  return <div className="flex h-full items-center justify-center text-fg-mute">加载中…</div>
}
