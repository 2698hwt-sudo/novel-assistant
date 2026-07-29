import { create } from 'zustand'
import { db, type Project } from '../lib/api'

interface ProjectState {
  projects: Project[]
  current: Project | null
  loadProjects: () => Promise<void>
  select: (id: string) => Promise<void>
  ensureCurrent: () => Promise<void>
  createIfEmpty: () => Promise<void>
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
  },

  ensureCurrent: async () => {
    const { projects, current, loadProjects } = get()
    if (current) return
    if (projects.length === 0) await loadProjects()
    const list = get().projects
    if (list.length > 0) {
      await get().select(list[0].id)
    }
  },

  createIfEmpty: async () => {
    await get().loadProjects()
    if (get().projects.length === 0) {
      const p = await db.createProject('我的第一部小说', '')
      set({ projects: [p], current: p })
    } else if (!get().current) {
      await get().select(get().projects[0].id)
    }
  }
}))
