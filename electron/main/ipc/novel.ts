import type { IpcMain } from 'electron'
import { randomUUID } from 'crypto'
import { getDb } from '../db'

function uuid(): string {
  return randomUUID()
}

function now(): string {
  return new Date().toISOString()
}

/** 小说项目管理：项目 / 卷 / 章节 / 人物 / 设定 */
export function registerNovelIpc(ipcMain: IpcMain): void {
  // ---------- 项目 ----------
  ipcMain.handle('novel:project:list', () => {
    return getDb().prepare('SELECT * FROM projects ORDER BY updated_at DESC').all()
  })

  ipcMain.handle('novel:project:create', (_e, title: string, summary = '') => {
    const id = uuid()
    getDb()
      .prepare('INSERT INTO projects (id, title, summary) VALUES (?, ?, ?)')
      .run(id, title, summary)
    return getDb().prepare('SELECT * FROM projects WHERE id = ?').get(id)
  })

  ipcMain.handle('novel:project:update', (_e, id: string, patch: Record<string, unknown>) => {
    const fields = ['title', 'summary', 'target_words'].filter((f) => f in patch)
    if (fields.length === 0) return null
    const set = fields.map((f) => `${f} = @${f}`).join(', ')
    getDb()
      .prepare(`UPDATE projects SET ${set}, updated_at = ? WHERE id = ?`)
      .run({ ...patch, '@updated_at': now(), '@id': id } as never, now(), id)
    return getDb().prepare('SELECT * FROM projects WHERE id = ?').get(id)
  })

  ipcMain.handle('novel:project:delete', (_e, id: string) => {
    getDb().prepare('DELETE FROM projects WHERE id = ?').run(id)
    return true
  })

  ipcMain.handle('novel:project:get', (_e, id: string) => {
    return getDb().prepare('SELECT * FROM projects WHERE id = ?').get(id)
  })

  // ---------- 卷 ----------
  ipcMain.handle('novel:volume:list', (_e, projectId: string) => {
    return getDb()
      .prepare('SELECT * FROM volumes WHERE project_id = ? ORDER BY sort_order')
      .all(projectId)
  })

  ipcMain.handle(
    'novel:volume:create',
    (_e, projectId: string, title: string, sortOrder = 0) => {
      const id = uuid()
      getDb()
        .prepare('INSERT INTO volumes (id, project_id, title, sort_order) VALUES (?, ?, ?, ?)')
        .run(id, projectId, title, sortOrder)
      return getDb().prepare('SELECT * FROM volumes WHERE id = ?').get(id)
    }
  )

  ipcMain.handle('novel:volume:delete', (_e, id: string) => {
    getDb().prepare('DELETE FROM volumes WHERE id = ?').run(id)
    return true
  })

  // ---------- 章节 ----------
  ipcMain.handle('novel:chapter:list', (_e, projectId: string) => {
    return getDb()
      .prepare('SELECT id, project_id, volume_id, title, sort_order, status, word_count, updated_at FROM chapters WHERE project_id = ? ORDER BY sort_order')
      .all(projectId)
  })

  ipcMain.handle('novel:chapter:get', (_e, id: string) => {
    return getDb().prepare('SELECT * FROM chapters WHERE id = ?').get(id)
  })

  ipcMain.handle(
    'novel:chapter:create',
    (_e, projectId: string, volumeId: string | null, title: string, sortOrder = 0) => {
      const id = uuid()
      getDb()
        .prepare(
          'INSERT INTO chapters (id, project_id, volume_id, title, sort_order) VALUES (?, ?, ?, ?, ?)'
        )
        .run(id, projectId, volumeId, title, sortOrder)
      return getDb().prepare('SELECT * FROM chapters WHERE id = ?').get(id)
    }
  )

  ipcMain.handle('novel:chapter:update', (_e, id: string, patch: Record<string, unknown>) => {
    const fields = ['title', 'content', 'sort_order', 'status', 'volume_id'].filter(
      (f) => f in patch
    )
    if (fields.length === 0) return null
    const content = patch.content as string | undefined
    const wordCount = content ? countWords(content) : undefined
    const set = fields.map((f) => `${f} = @${f}`).join(', ') + ', word_count = @word_count, updated_at = @updated_at'
    getDb()
      .prepare(`UPDATE chapters SET ${set} WHERE id = ?`)
      .run({
        ...patch,
        '@word_count': wordCount ?? 0,
        '@updated_at': now(),
        '@id': id
      } as never, id)
    return getDb().prepare('SELECT * FROM chapters WHERE id = ?').get(id)
  })

  ipcMain.handle('novel:chapter:delete', (_e, id: string) => {
    getDb().prepare('DELETE FROM chapters WHERE id = ?').run(id)
    return true
  })

  // ---------- 人物 ----------
  ipcMain.handle('novel:character:list', (_e, projectId: string) => {
    return getDb()
      .prepare('SELECT * FROM characters WHERE project_id = ? ORDER BY name')
      .all(projectId)
  })

  ipcMain.handle('novel:character:upsert', (_e, projectId: string, data: Record<string, unknown>) => {
    const id = (data.id as string) || uuid()
    getDb()
      .prepare(
        `INSERT INTO characters (id, project_id, name, role, description, attributes)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name=excluded.name, role=excluded.role,
           description=excluded.description, attributes=excluded.attributes`
      )
      .run(
        id,
        projectId,
        data.name ?? '',
        data.role ?? '',
        data.description ?? '',
        JSON.stringify(data.attributes ?? {})
      )
    return getDb().prepare('SELECT * FROM characters WHERE id = ?').get(id)
  })

  ipcMain.handle('novel:character:delete', (_e, id: string) => {
    getDb().prepare('DELETE FROM characters WHERE id = ?').run(id)
    return true
  })

  // ---------- 设定 ----------
  ipcMain.handle('novel:setting:list', (_e, projectId: string, category?: string) => {
    if (category) {
      return getDb()
        .prepare('SELECT * FROM settings WHERE project_id = ? AND category = ? ORDER BY title')
        .all(projectId, category)
    }
    return getDb()
      .prepare('SELECT * FROM settings WHERE project_id = ? ORDER BY category, title')
      .all(projectId)
  })

  ipcMain.handle('novel:setting:upsert', (_e, projectId: string, data: Record<string, unknown>) => {
    const id = (data.id as string) || uuid()
    getDb()
      .prepare(
        `INSERT INTO settings (id, project_id, category, title, content)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           category=excluded.category, title=excluded.title, content=excluded.content`
      )
      .run(id, projectId, data.category ?? 'other', data.title ?? '', data.content ?? '')
    return getDb().prepare('SELECT * FROM settings WHERE id = ?').get(id)
  })

  ipcMain.handle('novel:setting:delete', (_e, id: string) => {
    getDb().prepare('DELETE FROM settings WHERE id = ?').run(id)
    return true
  })
}

/** 统计中文+英文单词数 */
export function countWords(text: string): number {
  const cleaned = text
    .replace(/<[^>]+>/g, '') // 去HTML标签
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return 0
  const cjk = (cleaned.match(/[\u4e00-\u9fff\u3040-\u30ff]/g) || []).length
  const words = (cleaned.match(/[a-zA-Z0-9]+/g) || []).length
  return cjk + words
}
