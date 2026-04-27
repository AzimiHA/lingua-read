import { useEffect } from 'react'
import { HashRouter, Routes, Route } from 'react-router-dom'
import { Sidebar } from './components/layout/Sidebar.js'
import { Library } from './routes/Library.js'
import { Reader } from './routes/Reader.js'
import { Settings } from './routes/Settings.js'
import { Toasts } from './components/Toasts.js'
import { useAppStore } from './store/appStore.js'

export default function App() {
  const { settings, setSettings } = useAppStore()

  useEffect(() => {
    if (!settings) window.electronAPI.getSettings().then(setSettings)
  }, [])

  return (
    <HashRouter>
      <div className="layout">
        <Sidebar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Library />} />
            <Route path="/reader" element={<Reader />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </main>
      </div>
      <Toasts />
    </HashRouter>
  )
}
