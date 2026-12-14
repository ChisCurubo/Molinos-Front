import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui'

interface Props { children: ReactNode }
interface State { error: Error | null }

/** Red de seguridad: si una página falla al dibujarse, se muestra un mensaje en vez de pantalla en blanco. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State { return { error } }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" style={{ maxWidth: 520, margin: '4rem auto', textAlign: 'center', padding: '0 1rem' }}>
        <AlertTriangle size={40} style={{ color: 'var(--rose-600)' }} aria-hidden="true" />
        <h1 style={{ fontSize: 'var(--fs-lg)', margin: '0.75rem 0 0.25rem' }}>Algo salió mal en esta pantalla</h1>
        <p style={{ color: 'var(--text-muted)', margin: '0 0 1rem' }}>
          Tus datos guardados no se afectaron. Puedes reintentar o volver al panel principal.
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
          <Button onClick={() => this.setState({ error: null })}>Reintentar</Button>
          <Button variant="secondary" onClick={() => { window.location.href = '/' }}>Ir al panel</Button>
        </div>
      </div>
    )
  }
}
