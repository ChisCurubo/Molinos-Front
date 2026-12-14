import { Suspense, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { TopBar } from './TopBar'
import { Sidebar } from './Sidebar'
import './layout.css'

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()

  return (
    <div className="app-shell">
      <TopBar onToggleMenu={() => setMenuOpen((v) => !v)} />
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
      <div
        className={`sidebar-backdrop ${menuOpen ? 'sidebar-backdrop--open' : ''}`}
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
      />
      <main className="app-main">
        {/* key: al cambiar de ruta el boundary se reinicia y la pantalla nueva se dibuja normal */}
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<p role="status" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '3rem 0' }}>Cargando…</p>}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  )
}
