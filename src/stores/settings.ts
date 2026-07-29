import { create } from 'zustand'
import { db, type AppSettings } from '../lib/api'
import { configureSound } from '../lib/sound'

const DEFAULT: AppSettings = {
  theme: 'dark',
  fontFamily: 'Noto Serif SC',
  fontSize: 16,
  lineHeight: 1.9,
  typingSound: true,
  typingSoundVolume: 0.5,
  typingSoundStyle: 'blue',
  deepseekApiKey: '',
  deepseekModel: 'deepseek-chat'
}

function applyTheme(theme: AppSettings['theme']) {
  const root = document.documentElement
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)
  root.classList.toggle('dark', isDark)
}

interface SettingsState {
  settings: AppSettings
  loaded: boolean
  load: () => Promise<void>
  update: (patch: Partial<AppSettings>) => Promise<void>
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT,
  loaded: false,

  load: async () => {
    const settings = await db.getSettings()
    set({ settings: { ...DEFAULT, ...settings }, loaded: true })
    applyTheme(settings.theme)
    configureSound(settings)
  },

  update: async (patch) => {
    const next = { ...get().settings, ...patch }
    set({ settings: next })
    applyTheme(next.theme)
    configureSound(next)
    await db.setSettings(patch)
  }
}))
