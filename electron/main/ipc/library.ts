import type { IpcMain } from 'electron'
import { randomUUID } from 'crypto'
import { getDb } from '../db'
import { fetchRanking, importLocalFile, analyzeBook } from '../crawler'

function uuid(): string {
  return randomUUID()
}

/** 灵感知识库：抓取榜单 / 导入本地 / 分析 / 笔记 */
export function registerLibraryIpc(ipcMain: IpcMain): void {
  // ---------- 抓取榜单 ----------
  ipcMain.handle('library:fetchRanking', async (_e, source: string, rankType?: string) => {
    return fetchRanking(source, rankType)
  })

  ipcMain.handle(
    'library:saveBook',
    (_e, book: { source: string; source_url: string; title: string; author: string; intro: string; tags: string[]; rating: number; cover: string }) => {
      const id = uuid()
      getDb()
        .prepare(
          `INSERT INTO library_books (id, source, source_url, title, author, intro, tags, rating, cover)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          id,
          book.source,
          book.source_url,
          book.title,
          book.author,
          book.intro,
          JSON.stringify(book.tags),
          book.rating,
          book.cover
        )
      return getDb().prepare('SELECT * FROM library_books WHERE id = ?').get(id)
    }
  )

  // ---------- 导入本地文件 ----------
  ipcMain.handle('library:importFile', async (_e, filePath: string, title: string) => {
    const result = await importLocalFile(filePath, title)
    const id = uuid()
    getDb()
      .prepare(
        `INSERT INTO library_books (id, source, title, raw_path)
         VALUES (?, 'local', ?, ?)`
      )
      .run(id, result.title, filePath)
    return getDb().prepare('SELECT * FROM library_books WHERE id = ?').get(id)
  })

  // ---------- 分析书籍 ----------
  ipcMain.handle('library:analyze', async (_e, bookId: string) => {
    const book = getDb().prepare('SELECT * FROM library_books WHERE id = ?').get(bookId) as
      | Record<string, unknown>
      | undefined
    if (!book) throw new Error('书籍不存在')
    const analysis = await analyzeBook(book)
    getDb().prepare('UPDATE library_books SET analysis = ? WHERE id = ?').run(
      JSON.stringify(analysis),
      bookId
    )
    return analysis
  })

  // ---------- 查询 ----------
  ipcMain.handle('library:book:list', (_e, keyword?: string) => {
    if (keyword) {
      return getDb()
        .prepare('SELECT * FROM library_books WHERE title LIKE ? OR author LIKE ? ORDER BY created_at DESC')
        .all(`%${keyword}%`, `%${keyword}%`)
    }
    return getDb().prepare('SELECT * FROM library_books ORDER BY created_at DESC').all()
  })

  ipcMain.handle('library:book:get', (_e, id: string) => {
    return getDb().prepare('SELECT * FROM library_books WHERE id = ?').get(id)
  })

  ipcMain.handle('library:book:delete', (_e, id: string) => {
    getDb().prepare('DELETE FROM library_books WHERE id = ?').run(id)
    return true
  })

  // ---------- 笔记 ----------
  ipcMain.handle('library:note:list', (_e, bookId: string) => {
    return getDb()
      .prepare('SELECT * FROM library_notes WHERE book_id = ? ORDER BY category, title')
      .all(bookId)
  })

  ipcMain.handle('library:note:upsert', (_e, bookId: string, data: Record<string, unknown>) => {
    const id = (data.id as string) || uuid()
    getDb()
      .prepare(
        `INSERT INTO library_notes (id, book_id, category, title, content)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           category=excluded.category, title=excluded.title, content=excluded.content`
      )
      .run(id, bookId, data.category ?? 'outline', data.title ?? '', data.content ?? '')
    return getDb().prepare('SELECT * FROM library_notes WHERE id = ?').get(id)
  })

  ipcMain.handle('library:note:delete', (_e, id: string) => {
    getDb().prepare('DELETE FROM library_notes WHERE id = ?').run(id)
    return true
  })
}
