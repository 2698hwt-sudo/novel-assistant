import type { IpcMain } from 'electron'
import { dialog, BrowserWindow } from 'electron'

export function registerDialogIpc(ipcMain: IpcMain): void {
  ipcMain.handle('dialog:openFile', async (e, filters) => {
    const win = BrowserWindow.fromWebContents(e.sender) ?? undefined
    const result = await dialog.showOpenDialog(win!, {
      properties: ['openFile'],
      filters: filters ?? [{ name: '文本文件', extensions: ['txt', 'epub'] }]
    })
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })
}
