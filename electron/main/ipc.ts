import { ipcMain } from 'electron'
import { initDb } from './db'
import { registerNovelIpc } from './ipc/novel'
import { registerLibraryIpc } from './ipc/library'
import { registerSettingsIpc } from './ipc/settings'
import { registerAiIpc } from './ipc/ai'
import { registerDialogIpc } from './ipc/dialog'
import { registerStatsIpc } from './ipc/stats'

export function registerIpcHandlers(): void {
  // initDb 是异步，立即启动但不阻塞 registerIpcHandlers
  void initDb().then(() => {
    // 初始化成功，IPC 处理器已就绪可访问数据库
  }).catch((err) => {
    console.error('[db] 初始化失败:', err)
  })
  registerNovelIpc(ipcMain)
  registerLibraryIpc(ipcMain)
  registerSettingsIpc(ipcMain)
  registerAiIpc(ipcMain)
  registerDialogIpc(ipcMain)
  registerStatsIpc(ipcMain)
}
