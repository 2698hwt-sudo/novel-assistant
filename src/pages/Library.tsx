import { useEffect, useState } from 'react'
import { db, type LibraryBook } from '../lib/api'

const SOURCES = [
  { id: 'qidian', label: '起点' },
  { id: 'jjwxc', label: '晋江' },
  { id: 'fanqie', label: '番茄' },
  { id: 'zongheng', label: '纵横' }
]

interface RankingItem {
  title: string
  author: string
  intro: string
  tags: string[]
  rating: number
  cover: string
  sourceUrl: string
}

export default function Library() {
  const [books, setBooks] = useState<LibraryBook[]>([])
  const [ranking, setRanking] = useState<RankingItem[]>([])
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')

  const reload = async () => setBooks(await db.listBooks())

  useEffect(() => {
    void reload()
  }, [])

  const fetchRank = async (source: string) => {
    setLoading(true)
    setMsg('')
    try {
      const list = (await db.fetchRanking(source)) as RankingItem[]
      setRanking(list)
      if (list.length === 0) setMsg('未抓取到数据（站点结构可能变化或被反爬），可手动导入本地文件')
    } catch (e) {
      setMsg(`抓取失败：${(e as Error).message}`)
    } finally {
      setLoading(false)
    }
  }

  const importFile = async () => {
    const path = await db.openFile()
    if (!path) return
    const title = prompt('书籍标题', path.split(/[\\/]/).pop()?.replace(/\.\w+$/, '') || '')
    if (!title) return
    try {
      await db.importFile(path, title)
      setMsg('导入成功')
      void reload()
    } catch (e) {
      setMsg(`导入失败：${(e as Error).message}`)
    }
  }

  const saveFromRank = async (item: RankingItem) => {
    await db.saveBook({
      source: SOURCES[0].id,
      source_url: item.sourceUrl,
      title: item.title,
      author: item.author,
      intro: item.intro,
      tags: item.tags,
      rating: item.rating,
      cover: item.cover
    })
    void reload()
  }

  const analyze = async (id: string) => {
    setLoading(true)
    setMsg('分析中…')
    try {
      await db.analyzeBook(id)
      setMsg('分析完成')
    } catch (e) {
      setMsg(`分析失败：${(e as Error).message}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <h2 className="mr-auto text-sm font-semibold">灵感库</h2>
        {SOURCES.map((s) => (
          <button
            key={s.id}
            className="btn-ghost text-xs"
            disabled={loading}
            onClick={() => fetchRank(s.id)}
          >
            抓取{s.label}榜
          </button>
        ))}
        <button className="btn-primary text-xs" onClick={importFile} disabled={loading}>
          导入本地文件
        </button>
      </div>

      {msg && <div className="bg-accent-soft px-4 py-2 text-xs text-accent">{msg}</div>}

      <div className="flex flex-1 overflow-hidden">
        {/* 榜单抓取结果 */}
        {ranking.length > 0 && (
          <div className="w-72 overflow-y-auto border-r border-border bg-bg-soft p-3">
            <p className="mb-2 text-xs text-fg-mute">榜单结果（点击收藏到灵感库）</p>
            {ranking.map((r, i) => (
              <button
                key={i}
                onClick={() => saveFromRank(r)}
                className="mb-2 block w-full rounded-md border border-border p-2 text-left hover:bg-bg-hover"
              >
                <p className="truncate text-sm font-medium">{r.title}</p>
                <p className="text-xs text-fg-mute">{r.author}</p>
              </button>
            ))}
          </div>
        )}

        {/* 已收藏书籍 */}
        <div className="flex-1 overflow-y-auto p-4">
          <h3 className="mb-3 text-sm font-medium text-fg-soft">我的灵感库（{books.length}）</h3>
          {books.length === 0 ? (
            <p className="py-8 text-center text-sm text-fg-mute">
              空空如也。抓取榜单或导入本地文件来填充灵感库。
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {books.map((b) => (
                <div key={b.id} className="card p-3">
                  <p className="truncate text-sm font-medium">{b.title}</p>
                  <p className="text-xs text-fg-mute">{b.author || '佚名'}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-fg-mute">{b.intro}</p>
                  <div className="mt-2 flex gap-2">
                    <button className="btn-ghost px-2 py-0.5 text-xs" onClick={() => analyze(b.id)}>
                      分析
                    </button>
                    <button
                      className="btn-ghost px-2 py-0.5 text-xs text-red-400"
                      onClick={() => {
                        if (confirm('删除？')) {
                          void db.deleteBook(b.id).then(reload)
                        }
                      }}
                    >
                      删除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
