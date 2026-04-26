import { useEffect } from 'react'
import { useAppStore } from '../store/appStore.js'

export function useSettings() {
  const settings = useAppStore(s => s.settings)
  const setSettings = useAppStore(s => s.setSettings)
  useEffect(() => {
    if (!settings) window.electronAPI.getSettings().then(setSettings)
  }, [])
  return settings
}
