import initSqlJs, { BindParams, Database, Statement, SqlJsStatic } from 'sql.js'
import { app } from 'electron'
import { join } from 'path'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'fs'

type SqlBindArg = unknown

interface RunInfo {
  changes: number
  lastInsertRowid: number | bigint
}

/**
 * sql.js 上的 Statement 薄封装，模拟 better-sqlite3 的 Statement API：
 *   .run(...args)   执行，返回 { changes, lastInsertRowid }
 *   .get(...args)   返回第一行对象（或 undefined）
 *   .all(...args)   返回所有行对象数组
 */
class CompatStatement {
  private freed = false

  constructor(private stmt: Statement, private db: CompatDb) {}

  run(...params: SqlBindArg[]): RunInfo {
    try {
      this.stmt.bind(params as BindParams)
      this.stmt.step()
      const changes = this.db.innerDb.getRowsModified()
      const insertResult = this.db.innerDb.exec('SELECT last_insert_rowid() AS id')
      const lastId = insertResult[0]?.values?.[0]?.[0] ?? 0
      return {
        changes,
        lastInsertRowid: Number(lastId)
      }
    } finally {
      this.free()
    }
  }

  get(...params: SqlBindArg[]): Record<string, unknown> | undefined {
    try {
      this.stmt.bind(params as BindParams)
      const has = this.stmt.step()
      if (!has) return undefined
      return this.stmt.getAsObject() as Record<string, unknown>
    } finally {
      this.free()
    }
  }

  all(...params: SqlBindArg[]): Record<string, unknown>[] {
    try {
      const rows: Record<string, unknown>[] = []
      this.stmt.bind(params as BindParams)
      while (this.stmt.step()) {
        rows.push(this.stmt.getAsObject() as Record<string, unknown>)
      }
      return rows
    } finally {
      this.free()
    }
  }

  free(): void {
    if (this.freed) return
    this.freed = true
    try {
      this.stmt.free()
    } catch {}
  }
}

/**
 * sql.js 上的 Database 薄封装，模拟 better-sqlite3 的 API：
 *   .prepare(sql) -> 上面的 Statement
 *   .exec(sql)     执行多语句 SQL
 *   .pragma(...)   简单兼容（忽略，sql.js 不支持 PRAGMA 但也不需要 WAL）
 *   .close()       持久化到磁盘 + 释放
 */
export class CompatDb {
  innerDb: Database
  private dbPath: string

  constructor(inner: Database, dbPath: string) {
    this.innerDb = inner
    this.dbPath = dbPath
  }

  prepare(sql: string): CompatStatement {
    const stmt = this.innerDb.prepare(sql)
    return new CompatStatement(stmt, this)
  }

  exec(sql: string): unknown {
    this.innerDb.run(sql)
    // 每次 exec 后自动持久化（频率不高，完全够）
    this.persist()
    return undefined
  }

  pragma(_expr: string): unknown {
    // sql.js 是内存数据库，不支持 WAL / foreign_keys pragma
    // foreign keys 在 SQLite 中默认支持即可，这里忽略
    return undefined
  }

  /** 将当前内存数据库写回磁盘 */
  persist(): void {
    const data: Uint8Array = this.innerDb.export()
    writeFileSync(this.dbPath, Buffer.from(data))
  }

  close(): void {
    this.persist()
    try {
      this.innerDb.close()
    } catch {}
  }
}

let db: CompatDb | null = null
let SQL: SqlJsStatic | null = null

export function getDb(): CompatDb {
  if (!db) throw new Error('Database not initialized')
  return db
}

export async function initDb(): Promise<void> {
  const userData = app.getPath('userData')
  const dataDir = join(userData, 'data')
  mkdirSync(dataDir, { recursive: true })
  const dbPath = join(dataDir, 'novel.db')

  if (!SQL) {
    // Node 环境下 sql.js 会自动在 dist 目录找到 wasm
    SQL = (await initSqlJs()) as SqlJsStatic
  }

  let innerDb: Database
  if (existsSync(dbPath)) {
    const buf = readFileSync(dbPath)
    innerDb = new SQL.Database(new Uint8Array(buf))
  } else {
    innerDb = new SQL.Database()
  }

  db = new CompatDb(innerDb, dbPath)

  // 初始化表结构（sql.js 支持多语句 run）
  innerDb.run(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      summary TEXT DEFAULT '',
      target_words INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS volumes (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      title TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS chapters (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      volume_id TEXT,
      title TEXT NOT NULL,
      content TEXT DEFAULT '',
      sort_order INTEGER DEFAULT 0,
      status TEXT DEFAULT 'draft',
      word_count INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS characters (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT DEFAULT '',
      description TEXT DEFAULT '',
      attributes TEXT DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS settings (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS library_books (
      id TEXT PRIMARY KEY,
      source TEXT DEFAULT 'local',
      source_url TEXT DEFAULT '',
      title TEXT NOT NULL,
      author TEXT DEFAULT '',
      intro TEXT DEFAULT '',
      tags TEXT DEFAULT '[]',
      rating REAL DEFAULT 0,
      cover TEXT DEFAULT '',
      raw_path TEXT DEFAULT '',
      analysis TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS library_notes (
      id TEXT PRIMARY KEY,
      book_id TEXT NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS stats_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      project_id TEXT,
      words INTEGER DEFAULT 0
    );
  `)

  db.persist()

  // 应用退出前持久化
  app.on('before-quit', () => {
    if (db) db.close()
  })
}
