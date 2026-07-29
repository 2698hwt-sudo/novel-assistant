import type { IpcMain } from 'electron'
import Store from 'electron-store'

type TypingSoundStyle = 'blue' | 'red' | 'typewriter' | 'membranous' | 'silent'

interface SettingsShape {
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

const store = new Store<SettingsShape>({
  defaults: {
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
})

export function getSettings(): SettingsShape {
  return store.store
}

export function registerSettingsIpc(ipcMain: IpcMain): void {
  ipcMain.handle('settings:get', () => store.store)

  ipcMain.handle('settings:set', (_e, patch: Partial<SettingsShape>) => {
    for (const [key, value] of Object.entries(patch)) {
      store.set(key as keyof SettingsShape, value as never)
    }
    return store.store
  })
}
