import { baseOption, PAL, SERIE } from '@/components/charts/EChart'
import { copAxis, ejes } from './chartOptions'
import { fCop, fPct, mesCorto, nf } from './dashboardParts'

export const NATURALEZA_COLOR = { operacion: PAL.ton, inversion: PAL.au, financiero: PAL.rojo } as const
export const NATURALEZA_LABEL = { operacion: 'Operación', inversion: 'Inversión', financiero: 'Financiero' } as const

/** Barras apiladas por mes en COP (cada serie alineada con `meses`). */
export function apilado(meses: string[], series: { name: string; data: number[]; color?: string }[]) {
  return {
    ...baseOption(), ...ejes(meses.map(mesCorto), copAxis),
    tooltip: { ...baseOption().tooltip, valueFormatter: fCop },
    series: series.map((s, i) => ({ name: s.name, type: 'bar', stack: 'total', data: s.data, itemStyle: { color: s.color ?? SERIE[i % SERIE.length] } })),
  }
}

/** Barras agrupadas / línea por mes. `tipo` por serie. */
export function porMes(meses: string[], series: { name: string; data: (number | null)[]; color: string; tipo?: 'bar' | 'line' }[], fmt: (v: number) => string = copAxis) {
  return {
    ...baseOption(), ...ejes(meses.map(mesCorto), fmt),
    tooltip: { ...baseOption().tooltip, valueFormatter: (v: number | null) => (v == null ? '—' : fCop(v)) },
    series: series.map(s => s.tipo === 'line'
      ? { name: s.name, type: 'line', symbol: 'circle', data: s.data, itemStyle: { color: s.color }, lineStyle: { width: 2.5 } }
      : { name: s.name, type: 'bar', data: s.data, itemStyle: { color: s.color, borderRadius: [4, 4, 0, 0] } }),
  }
}

/** Barra de avance con el % escrito (no depende solo del color). */
export function Progreso({ pct, color = PAL.ton }: { pct: number | null; color?: string }) {
  const v = Math.max(0, Math.min(100, pct ?? 0))
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 120 }}>
      <div role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} style={{ flex: 1, height: 8, borderRadius: 4, background: 'var(--surface-sunken)' }}>
        <div style={{ width: `${v}%`, height: '100%', borderRadius: 4, background: color }} />
      </div>
      <span className="mono" style={{ fontSize: 'var(--fs-xs)', minWidth: '3.2rem', textAlign: 'right' }}>{fPct(pct)}</span>
    </div>
  )
}

/** Variación contra el periodo anterior. `null` = "—" (el anterior fue 0). `buenoSi` decide el color. */
export function Variacion({ v, buenoSi }: { v: number | null; buenoSi?: 'sube' | 'baja' }) {
  if (v == null) return <span style={{ color: 'var(--text-faint)' }}>—</span>
  const sube = v > 0
  const bueno = v === 0 || !buenoSi ? null : (buenoSi === 'sube') === sube
  const color = bueno == null ? 'var(--text-muted)' : bueno ? 'var(--emerald-700, #0b7a3b)' : 'var(--rose-700, #a02020)'
  return <span className="mono" style={{ color, fontWeight: 600 }}>{v === 0 ? '=' : sube ? '▲' : '▼'} {nf(Math.abs(v), 1)} %</span>
}

/** Tarjeta de indicador con flecha de tendencia. */
export function Indicador({ nombre, valor, v, buenoSi, anterior }: { nombre: string; valor: string; v: number | null; buenoSi: 'sube' | 'baja'; anterior: string }) {
  return (
    <div className="kpi">
      <span className="kpi__label">{nombre}</span>
      <span className="kpi__value">{valor}</span>
      <span className="kpi__hint"><Variacion v={v} buenoSi={buenoSi} /> · antes {anterior}</span>
    </div>
  )
}
