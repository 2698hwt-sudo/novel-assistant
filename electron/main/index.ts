import { app, BrowserWindow, shell, Menu } from 'electron'
import { join } from 'path'
import { registerIpcHandlers } from './ipc'

let mainWindow: BrowserWindow | null = null

function buildMenu(): Menu {
  const isMac = process.platform === 'darwin'
  const send = (channel: string, ...args: unknown[]) => {
    mainWindow?.webContents.send(channel, ...args)
  }

  const template: (Electron.MenuItemConstructorOptions | Electron.MenuItem)[] = [
    // {{{ macOS 专有的 app 菜单
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about', label: '关于小说写作助手' },
              { type: 'separator' },
              { role: 'services', label: '服务' },
              { type: 'separator' },
              { role: 'hide', label: '隐藏小说写作助手' },
              { role: 'hideOthers', label: '隐藏其他' },
              { role: 'unhide', label: '显示全部' },
              { type: 'separator' },
              { role: 'quit', label: '退出小说写作助手' },
            ],
          } as Electron.MenuItemConstructorOptions,
        ]
      : []),
    // }}}

    // 文件
    {
      label: '文件',
      submenu: [
        {
          label: '新建作品…',
          accelerator: 'Ctrl+Shift+N',
          click: () => send('menu:navigate', '/bookshelf'),
        },
        { type: 'separator' },
        {
          label: '新建章节',
          accelerator: 'Ctrl+N',
          click: () => send('menu:new-chapter'),
        },
        {
          label: '保存章节',
          accelerator: 'Ctrl+S',
          click: () => send('menu:save-chapter'),
        },
        { type: 'separator' },
        {
          label: '导入小说到灵感库…',
          accelerator: 'Ctrl+Shift+O',
          click: () => send('menu:import-library'),
        },
        { type: 'separator' },
        ...(isMac
          ? [{ role: 'close' as const, label: '关闭窗口' }]
          : [{ role: 'quit' as const, label: '退出' }]),
      ],
    },

    // 编辑
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' },
        { type: 'separator' },
        {
          label: 'AI 续写',
          accelerator: 'Ctrl+J',
          click: () => send('menu:ai-continue'),
        },
        {
          label: 'AI 润色',
          accelerator: 'Ctrl+K',
          click: () => send('menu:ai-polish'),
        },
        {
          label: 'AI 改写',
          accelerator: 'Ctrl+L',
          click: () => send('menu:ai-rewrite'),
        },
      ],
    },

    // 视图
    {
      label: '视图',
      submenu: [
        { role: 'reload', label: '重新加载' },
        { role: 'forceReload', label: '强制重新加载' },
        { role: 'toggleDevTools', label: '开发者工具' },
        { type: 'separator' },
        { role: 'resetZoom', label: '实际大小' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '全屏' },
      ],
    },

    // 导航
    {
      label: '导航',
      submenu: [
        {
          label: '书架',
          accelerator: 'Ctrl+0',
          click: () => send('menu:navigate', '/bookshelf'),
        },
        {
          label: '写作',
          accelerator: 'Ctrl+1',
          click: () => send('menu:navigate', '/workbench'),
        },
        {
          label: '大纲',
          accelerator: 'Ctrl+2',
          click: () => send('menu:navigate', '/outline'),
        },
        {
          label: '人物设定',
          accelerator: 'Ctrl+3',
          click: () => send('menu:navigate', '/characters'),
        },
        {
          label: '灵感库',
          accelerator: 'Ctrl+4',
          click: () => send('menu:navigate', '/library'),
        },
        {
          label: '统计',
          accelerator: 'Ctrl+5',
          click: () => send('menu:navigate', '/stats'),
        },
        {
          label: '设置',
          accelerator: 'Ctrl+,',
          click: () => send('menu:navigate', '/settings'),
        },
      ],
    },

    // 窗口
    {
      label: '窗口',
      submenu: [
        { role: 'minimize', label: '最小化' },
        { role: 'zoom', label: '缩放' },
        ...(isMac
          ? [
              { type: 'separator' as const },
              { role: 'front' as const, label: '全部置于前台' },
              { type: 'separator' as const },
              { role: 'window' as const, label: '窗口' },
            ]
          : [{ role: 'close' as const, label: '关闭' }]),
      ],
    },

    // 帮助
    {
      label: '帮助',
      submenu: [
        {
          label: '打开 DeepSeek 控制台',
          click: () => shell.openExternal('https://platform.deepseek.com'),
        },
        { type: 'separator' },
        {
          label: '项目地址',
          click: () =>
            shell.openExternal('https://github.com/2698hwt-sudo/novel-assistant'),
        },
      ],
    },
  ]

  return Menu.buildFromTemplate(template)
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    title: '小说写作助手',
    backgroundColor: '#1b1b1f',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  // 请求通知权限（用于番茄钟完成提醒）
  mainWindow.webContents.session.setPermissionRequestHandler((_wc, permission, cb) => {
    cb(permission === 'notifications')
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  registerIpcHandlers()
  Menu.setApplicationMenu(buildMenu())
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
