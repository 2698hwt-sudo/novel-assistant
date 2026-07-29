import type { IpcMain } from 'electron'
import { getDb } from '../db'

export function registerStatsIpc(ipcMain: IpcMain): void {
  ipcMain.handle(
    'stats:getLog',
    (_e, projectId: string, dateFrom: string, dateTo: string) => {
      const rows = getDb()
        .prepare(
          `SELECT date, SUM(words) AS words
           FROM stats_log
           WHERE project_id = ? AND date BETWEEN ? AND ?
           GROUP BY date
           ORDER BY date`
        )
        .all(projectId, dateFrom, dateTo) as { date: string; words: number }[]
      return rows.map((r) => ({ date: r.date, words: Number(r.words) || 0 }))
    }
  )

  ipcMain.handle('stats:log', (_e, projectId: string, delta: number) => {
    const safeDelta = Number(delta)
    if (!Number.isFinite(safeDelta) || Math.abs(safeDelta) < 1) return
    const date = new Date().toISOString().slice(0, 10)

    const existing = getDb()
      .prepare(
        `SELECT id FROM stats_log
         WHERE project_id = ? AND date = ?
         ORDER BY id DESC LIMIT 1`
      )
      .get(projectId, date) as { id: number } | undefined

    if (existing) {
      getDb()
        .prepare(`UPDATE stats_log SET words = words + ? WHERE id = ?`)
        .run(safeDelta, existing.id)
    } else {
      getDb()
        .prepare(
          `INSERT INTO stats_log (date, project_id, words) VALUES (?, ?, ?)`
        )
        .run(date, projectId, safeDelta > 0 ? safeDelta : 0)
    }
  })
}
