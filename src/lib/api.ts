/** 渲染进程调用主进程 IPC 的封装层 */

const api = (window as unknown as { api: { invoke: <T>(c: string, ...a: unknown[]) => Promise<T> } }).api

export interface Project {
  id: string
  title: string
  summary: string
  target_words: number
  created_at: string
  updated_at: string
}

export interface Volume {
  id: string
  project_id: string
  title: string
  sort_order: number
}

export interface Chapter {
  id: string
  project_id: string
  volume_id: string | null
  title: string
  content: string
  sort_order: number
  status: string
  word_count: number
  updated_at: string
}

export interface Character {
  id: string
  project_id: string
  name: string
  role: string
  description: string
  attributes: string
}

export interface SettingItem {
  id: string
  project_id: string
  category: string
  title: string
  content: string
}

export interface LibraryBook {
  id: string
  source: string
  source_url: string
  title: string
  author: string
  intro: string
  tags: string
  rating: number
  cover: string
  raw_path: string
  analysis: string
  created_at: string
}

export type TypingSoundStyle = 'blue' | 'red' | 'typewriter' | 'membranous' | 'silent'

export interface AppSettings {
  theme: 'light' | 'dark' | 'system'
  fontFamily: string
  fontSize: number
  lineHeight: number
  typingSound: boolean
  typingSoundVolume: number
  typingSoundStyle: TypingSoundStyle
  deepseekApiKey: string
  deepseekModel: string
}

export const db = {
  // 项目
  listProjects: () => api.invoke<Project[]>('novel:project:list'),
  createProject: (title: string, summary = '') =>
    api.invoke<Project>('novel:project:create', title, summary),
  getProject: (id: string) => api.invoke<Project>('novel:project:get', id),
  updateProject: (id: string, patch: Partial<Project>) =>
    api.invoke<Project>('novel:project:update', id, patch),
  deleteProject: (id: string) => api.invoke<boolean>('novel:project:delete', id),

  // 卷
  listVolumes: (projectId: string) => api.invoke<Volume[]>('novel:volume:list', projectId),
  createVolume: (projectId: string, title: string, sortOrder = 0) =>
    api.invoke<Volume>('novel:volume:create', projectId, title, sortOrder),
  deleteVolume: (id: string) => api.invoke<boolean>('novel:volume:delete', id),

  // 章节
  listChapters: (projectId: string) => api.invoke<Chapter[]>('novel:chapter:list', projectId),
  getChapter: (id: string) => api.invoke<Chapter>('novel:chapter:get', id),
  createChapter: (
    projectId: string,
    volumeId: string | null,
    title: string,
    sortOrder = 0
  ) => api.invoke<Chapter>('novel:chapter:create', projectId, volumeId, title, sortOrder),
  updateChapter: (id: string, patch: Partial<Chapter>) =>
    api.invoke<Chapter>('novel:chapter:update', id, patch),
  deleteChapter: (id: string) => api.invoke<boolean>('novel:chapter:delete', id),

  // 人物
  listCharacters: (projectId: string) =>
    api.invoke<Character[]>('novel:character:list', projectId),
  upsertCharacter: (projectId: string, data: Partial<Character> & { name: string }) =>
    api.invoke<Character>('novel:character:upsert', projectId, data),
  deleteCharacter: (id: string) => api.invoke<boolean>('novel:character:delete', id),

  // 设定
  listSettings: (projectId: string, category?: string) =>
    api.invoke<SettingItem[]>('novel:setting:list', projectId, category),
  upsertSetting: (projectId: string, data: Partial<SettingItem> & { title: string; category: string }) =>
    api.invoke<SettingItem>('novel:setting:upsert', projectId, data),
  deleteSetting: (id: string) => api.invoke<boolean>('novel:setting:delete', id),

  // 灵感库
  fetchRanking: (source: string, rankType?: string) =>
    api.invoke<unknown[]>('library:fetchRanking', source, rankType),
  saveBook: (book: Record<string, unknown>) => api.invoke<LibraryBook>('library:saveBook', book),
  importFile: (filePath: string, title: string) =>
    api.invoke<LibraryBook>('library:importFile', filePath, title),
  analyzeBook: (bookId: string) => api.invoke<unknown>('library:analyze', bookId),
  listBooks: (keyword?: string) => api.invoke<LibraryBook[]>('library:book:list', keyword),
  getBook: (id: string) => api.invoke<LibraryBook>('library:book:get', id),
  deleteBook: (id: string) => api.invoke<boolean>('library:book:delete', id),
  upsertNote: (bookId: string, data: Record<string, unknown>) =>
    api.invoke<unknown>('library:note:upsert', bookId, data),
  listNotes: (bookId: string) => api.invoke<unknown[]>('library:note:list', bookId),
  deleteNote: (id: string) => api.invoke<boolean>('library:note:delete', id),

  // 统计日志
  getStatsLog: (projectId: string, dateFrom: string, dateTo: string) =>
    api.invoke<{ date: string; words: number }[]>('stats:getLog', projectId, dateFrom, dateTo),
  logStats: (projectId: string, delta: number) =>
    api.invoke<void>('stats:log', projectId, delta),

  // 设置
  getSettings: () => api.invoke<AppSettings>('settings:get'),
  setSettings: (patch: Partial<AppSettings>) =>
    api.invoke<AppSettings>('settings:set', patch),

  // AI
  aiChat: (messages: { role: string; content: string }[], options?: Record<string, unknown>) =>
    api.invoke<string>('ai:chat', messages, options),
  aiAssist: (
    action: 'continue' | 'polish' | 'rewrite' | 'name' | 'plot',
    context: { text: string; instruction?: string }
  ) => api.invoke<string>('ai:assist', action, context),

  // 文件选择对话框
  openFile: (filters?: { name: string; extensions: string[] }[]) =>
    api.invoke<string | null>('dialog:openFile', filters)
}
