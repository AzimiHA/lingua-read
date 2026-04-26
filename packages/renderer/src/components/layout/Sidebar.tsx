import { useNavigate, useLocation } from 'react-router-dom'

export function Sidebar() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const cls = (p: string) => pathname === p ? 'nav-item active' : 'nav-item'
  return (
    <nav className="sidebar">
      <div className="sidebar-title">LinguaRead</div>
      <button className={cls('/')} onClick={() => navigate('/')}>📚 Library</button>
      <button className={cls('/settings')} onClick={() => navigate('/settings')}>⚙️ Settings</button>
    </nav>
  )
}
