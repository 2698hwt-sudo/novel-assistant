import { ipcMain } from 'electron'
import { initDb } from './db'
import { registerNovelIpc } from './ipc/novel'
import { registerLibraryIpc } from './ipc/library'
import { registerSettingsIpc } from './ipc/settings'
import { registerAiIpc } from './ipc/ai'
import { registerDialogIpc } from './ipc/dialog'

export function registerIpcHandlers(): void {
  initDb()
  registerNovelIpc(ipcMain)
  registerLibraryIpc(ipcMain)
  registerSettingsIpc(ipcMain)
  registerAiIpc(ipcMain)
  registerDialogIpc(ipcMain)
}
