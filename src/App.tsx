import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Bookshelf from './pages/Bookshelf'
import Workbench from './pages/Workbench'
import Outline from './pages/Outline'
import Characters from './pages/Characters'
import Library from './pages/Library'
import Stats from './pages/Stats'
import Settings from './pages/Settings'
import { useSettingsStore } from './stores/settings'
import { useProjectStore } from './stores/project'

export default function App() {
  const loadSettings = useSettingsStore((s) => s.load)
  const createIfEmpty = useProjectStore((s) => s.createIfEmpty)

  useEffect(() => {
    void loadSettings()
    void createIfEmpty()
  }, [loadSettings, createIfEmpty])

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-bg text-fg">
      <Sidebar />
      <main className="flex-1 overflow-hidden">
        <Routes>
          <Route path="/" element={<Navigate to="/workbench" replace />} />
          <Route path="/bookshelf" element={<Bookshelf />} />
          <Route path="/workbench" element={<Workbench />} />
          <Route path="/outline" element={<Outline />} />
          <Route path="/characters" element={<Characters />} />
          <Route path="/library" element={<Library />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </div>
  )
}
