import { Component, useCallback, useEffect, useState, type ReactNode } from 'react'
import { AlertTriangle, Info, OctagonAlert } from 'lucide-react'
import { Button, Card, Input } from '@/components/ui'
import { apiError } from '@/api/client'
import type { Alerta, RangoFechas } from '@/api/dashboards'
import { formatCOP } from '@/utils/format'

// ── Formato: null = "no hay dato" → "—", nunca 0 ───────────────────────────
export const nf = (v: number | null | undefined, dec = 0) =>
  v == null ? '—' : v.toLocaleString('es-CO', { maximumFractionDigits: dec, minimumFractionDigits: 0 })
export const fTon = (v: number | null | undefined) => (v == null ? '—' : `${nf(v, 1)} t`)
export const fGr = (v: number | null | undefined) => (v == null ? '—' : `${nf(v, 2)} g`)
export const fCop = (v: number | null | undefined) => (v == null ? '—' : formatCOP(v))
export const fPct = (v: number | null | undefined, dec = 1) => (v == null ? '—' : `${nf(v, dec)} %`)
/** La humedad llega como fracción (0.0585 = 5,85 %). */
export const fHumedad = (v: number | null | undefined) => (v == null ? '—' : `${nf(v * 100, 2)} %`)

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export const mesCorto = (m: string) => { const [a, mm] = m.split('-'); return `${MESES[Number(mm) - 1] ?? mm} ${a.slice(2)}` }

// ── Carga de datos ──────────────────────────────────────────────────────────
export function useDashboard<T>(fetcher: (r: Partial<RangoFechas>) => Promise<T>, rango: Partial<RangoFechas>, enabled = true) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  const { desde, hasta } = rango
  useEffect(() => {
    if (!enabled) return
    let vivo = true
    setLoading(true); setError(null)
    fetcher({ desde, hasta })
      .then(d => { if (vivo) setData(d) })
      .catch(e => { if (vivo) setError(apiError(e).message) })
      .finally(() => { if (vivo) setLoading(false) })
    return () => { vivo = false }
  }, [fetcher, desde, hasta, tick, enabled])
  const reload = useCallback(() => setTick(t => t + 1), [])
  return { data, loading, error, reload }
}

// ── Selector de rango: 6 meses / año actual / personalizado ────────────────
export type Preset = '6m' | 'anio' | 'custom'
const hoyISO = () => new Date().toISOString().slice(0, 10)

export function rangoDe(preset: Preset, custom: RangoFechas): Partial<RangoFechas> {
  if (preset === '6m') return {}
  if (preset === 'anio') return { desde: `${new Date().getFullYear()}-01-01`, hasta: hoyISO() }
  return custom
}

interface RangoSelectorProps { preset: Preset; custom: RangoFechas; onPreset: (p: Preset) => void; onCustom: (r: RangoFechas) => void; generado?: string }

export function RangoSelector({ preset, custom, onPreset, onCustom, generado }: RangoSelectorProps) {
  const invalido = preset === 'custom' && !!custom.desde && !!custom.hasta && custom.desde > custom.hasta
  return (
    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: '1rem' }}>
      <div className="segment" role="group" aria-label="Rango de fechas">
        {([['6m', 'Últimos 6 meses'], ['anio', 'Año actual'], ['custom', 'Personalizado']] as const).map(([v, l]) => (
          <button key={v} type="button" aria-pressed={preset === v}
            className={`segment__btn ${preset === v ? 'segment__btn--active' : ''}`} onClick={() => onPreset(v)}>{l}</button>
        ))}
      </div>
      {preset === 'custom' && (
        <>
          <Input label="Desde" type="date" value={custom.desde} max={custom.hasta || undefined}
            onChange={e => onCustom({ ...custom, desde: e.target.value })} style={{ width: '11rem' }} />
          <Input label="Hasta" type="date" value={custom.hasta} min={custom.desde || undefined} max={hoyISO()}
            onChange={e => onCustom({ ...custom, hasta: e.target.value })} style={{ width: '11rem' }} error={invalido ? 'Antes que "Desde"' : undefined} />
        </>
      )}
      {generado && <span style={{ marginLeft: 'auto', fontSize: 'var(--fs-xs)', color: 'var(--text-faint)' }}>Actualizado {new Date(generado).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' })}</span>}
    </div>
  )
}

// ── Alertas: aviso = ámbar, crítico = rojo, info = azul (icono + texto, no solo color) ──
const ALERTA = {
  info:    { tone: 'info', Icon: Info,          color: 'var(--status-info-text, #1d4f7a)',    bg: 'var(--status-info-bg, #e8f1f9)' },
  aviso:   { tone: 'warning', Icon: AlertTriangle, color: 'var(--amber-700)',                 bg: 'var(--amber-50)' },
  critico: { tone: 'danger', Icon: OctagonAlert,  color: 'var(--rose-700, #a02020)',           bg: 'var(--rose-50, #fdecec)' },
} as const

export function AlertasBand({ alertas }: { alertas: Alerta[] }) {
  // Solo urgentes: los avisos/info genéricos (entradas sin tenor, pendientes, etc.) ya no se muestran.
  const urgentes = (alertas ?? []).filter(a => a.nivel === 'critico')
  if (!urgentes.length) return null
  return (
    <ul role="list" style={{ listStyle: 'none', margin: '0 0 1rem', padding: 0, display: 'grid', gap: '0.4rem' }}>
      {urgentes.map(a => {
        const { Icon, color, bg } = ALERTA[a.nivel] ?? ALERTA.info
        return (
          <li key={a.codigo} style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)', background: bg, color, fontSize: 'var(--fs-sm)' }}>
            <Icon size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span style={{ flex: 1 }}>{a.mensaje}</span>
            {a.cantidad > 0 && <strong className="mono">{nf(a.cantidad)}</strong>}
          </li>
        )
      })}
    </ul>
  )
}

// ── Contenedores ────────────────────────────────────────────────────────────
export function Seccion({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ marginBottom: '1.5rem' }}>
      <h2 style={{ fontSize: 'var(--fs-md, 1.05rem)', fontWeight: 700, margin: '0 0 0.75rem' }}>{title}</h2>
      {children}
    </section>
  )
}

export const Grid = ({ children, min = '24rem' }: { children: ReactNode; min?: string }) => (
  <div style={{ display: 'grid', gap: '0.75rem', gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${min}), 1fr))`, marginBottom: '0.75rem' }}>{children}</div>
)

export function ChartCard({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <Card title={title}>
      {children}
      {note && <p style={{ margin: '0.5rem 0 0', fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{note}</p>}
    </Card>
  )
}

export function Vacio({ texto = 'Sin datos en este rango' }: { texto?: string }) {
  return <p role="status" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '3rem 0' }}>{texto}</p>
}

export function ErrorEstado({ mensaje, onRetry }: { mensaje: string; onRetry: () => void }) {
  return (
    <Card>
      <div role="alert" style={{ textAlign: 'center', padding: '2rem 0' }}>
        <p style={{ color: 'var(--rose-600)', margin: '0 0 0.75rem' }}>{mensaje}</p>
        <Button variant="secondary" onClick={onRetry}>Reintentar</Button>
      </div>
    </Card>
  )
}

export function Skeleton() {
  const caja = (h: number) => <div style={{ height: h, borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)', animation: 'pulse 1.4s ease-in-out infinite' }} />
  return (
    <div role="status" aria-busy="true" aria-label="Cargando dashboard" style={{ display: 'grid', gap: '0.75rem' }}>
      <style>{'@keyframes pulse{50%{opacity:.5}} @media (prefers-reduced-motion:reduce){[aria-busy] div{animation:none!important}}'}</style>
      <div style={{ display: 'grid', gap: '0.75rem', gridTemplateColumns: 'repeat(auto-fit, minmax(14rem, 1fr))' }}>{Array.from({ length: 8 }, (_, i) => <div key={i}>{caja(88)}</div>)}</div>
      <div style={{ display: 'grid', gap: '0.75rem', gridTemplateColumns: 'repeat(auto-fit, minmax(24rem, 1fr))' }}>{[0, 1].map(i => <div key={i}>{caja(300)}</div>)}</div>
    </div>
  )
}

export function Chip({ tone, children }: { tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral'; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>
}

// ── Pestaña genérica: pide su dashboard solo cuando se monta ───────────────
export function DashboardTab<T extends { alertas: Alerta[] }>({ fetcher, rango, children }: {
  fetcher: (r: Partial<RangoFechas>) => Promise<T>; rango: Partial<RangoFechas>; children: (d: T) => ReactNode
}) {
  const { data, loading, error, reload } = useDashboard(fetcher, rango)
  if (loading && !data) return <Skeleton />
  if (error) return <ErrorEstado mensaje={error} onRetry={reload} />
  return data ? <><AlertasBand alertas={data.alertas} />{children(data)}</> : null
}

export function Kpis({ children }: { children: ReactNode }) {
  return <div className="grid grid--kpi" style={{ marginBottom: '1.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))' }}>{children}</div>
}

export const SEMAFORO_UI = {
  ok: { tone: 'success', label: 'OK' }, revisar: { tone: 'warning', label: 'Revisar' },
  critico: { tone: 'danger', label: 'Crítico' }, sin_datos: { tone: 'neutral', label: 'Sin datos' },
} as const

/** Si un dashboard recibe datos con otra forma de la esperada, falla solo ese panel y no toda la aplicación. */
export class PanelSeguro extends Component<{ children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false }
  static getDerivedStateFromError() { return { fallo: true } }
  componentDidCatch(e: unknown) { console.error('[informes] error al dibujar el panel', e) }
  render() {
    return this.state.fallo
      ? <Card><p role="alert" style={{ textAlign: 'center', color: 'var(--rose-600)', padding: '2rem 0', margin: 0 }}>No se pudo dibujar este informe: los datos llegaron con un formato inesperado.</p></Card>
      : this.props.children
  }
}
