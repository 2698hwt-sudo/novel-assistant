import { create } from 'zustand'
import { db, type Project } from '../lib/api'

interface ProjectState {
  projects: Project[]
  current: Project | null
  loadProjects: () => Promise<void>
  select: (id: string) => Promise<void>
  ensureCurrent: () => Promise<void>
  createIfEmpty: () => Promise<void>
  create: (title: string, summary: string, targetWords?: number) => Promise<Project>
  update: (id: string, patch: Partial<Project>) => Promise<void>
  remove: (id: string) => Promise<void>
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  current: null,

  loadProjects: async () => {
    const projects = await db.listProjects()
    set({ projects })
  },

  select: async (id) => {
    const project = await db.getProject(id)
    set({ current: project ?? null })
    // 切换书后刷新列表，保证 current 与列表一致
    await get().loadProjects()
  },

  ensureCurrent: async () => {
    const { current, loadProjects } = get()
    if (current) return
    await loadProjects()
    const list = get().projects
    if (list.length > 0) {
      await get().select(list[0].id)
    }
  },

  // 保留原行为：完全空时自动建一本默认书
  createIfEmpty: async () => {
    await get().loadProjects()
    if (get().projects.length === 0) {
      const p = await db.createProject('我的第一部小说', '')
      set({ projects: [p], current: p })
    } else if (!get().current) {
      await get().select(get().projects[0].id)
    }
  },

  create: async (title, summary, targetWords) => {
    const p = await db.createProject(title, summary)
    if (targetWords && targetWords > 0) {
      await db.updateProject(p.id, { target_words: targetWords })
      p.target_words = targetWords
    }
    set({ projects: [...get().projects, p], current: p })
    return p
  },

  update: async (id, patch) => {
    const updated = await db.updateProject(id, patch)
    set({
      projects: get().projects.map((p) => (p.id === id ? updated : p)),
      current: get().current?.id === id ? updated : get().current,
    })
  },

  remove: async (id) => {
    await db.deleteProject(id)
    const remaining = get().projects.filter((p) => p.id !== id)
    const newCurrent =
      get().current?.id === id ? (remaining[0] ?? null) : get().current
    set({ projects: remaining, current: newCurrent })
  },
}))
