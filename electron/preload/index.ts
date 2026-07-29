import { contextBridge, ipcRenderer } from 'electron'

const api = {
  invoke: <T = unknown>(channel: string, ...args: unknown[]): Promise<T> =>
    ipcRenderer.invoke(channel, ...args),
  on: (channel: string, cb: (...args: unknown[]) => void): (() => void) => {
    const handler = (_e: unknown, ...args: unknown[]): void => cb(...args)
    ipcRenderer.on(channel, handler)
    return () => ipcRenderer.removeListener(channel, handler)
  },
  // 主进程菜单事件
  onMenu: (channel: string, cb: (...args: unknown[]) => void): (() => void) => {
    const handler = (_e: unknown, ...args: unknown[]): void => cb(...args)
    ipcRenderer.on(channel, handler)
    return () => ipcRenderer.removeListener(channel, handler)
  },
}

export type Api = typeof api

contextBridge.exposeInMainWorld('api', api)
