import { useMemo } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui'
import type { MulaDespacho } from '@/api/pagosMulas'
import { FILTROS_VACIOS, type Agrupar, type EstadoFiltro, type Filtros } from './agrupar'

interface Props {
  value: Filtros
  onChange: (f: Filtros) => void
  /** Para sacar la lista de proveedores sin pedirla otra vez. */
  despachos: MulaDespacho[]
  conEstado?: boolean
  conAgrupar?: boolean
}

const ESTADOS: { value: EstadoFiltro; label: string }[] = [
  { value: 'todos', label: 'Todos los estados' }, { value: 'pendiente', label: 'Pendiente' },
  { value: 'parcial', label: 'Abono parcial' }, { value: 'pagado', label: 'Pagado' },
]
const AGRUPAR: { value: Agrupar; label: string }[] = [
  { value: 'ninguno', label: 'Por viaje (sin agrupar)' }, { value: 'proveedor', label: 'Por proveedor' },
  { value: 'estado', label: 'Por estado' }, { value: 'cuenta', label: 'Por cuenta de cobro' }, { value: 'mes', label: 'Por mes' },
]

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', fontWeight: 600 }}>
      {label}{children}
    </label>
  )
}

/** Barra de filtros compartida por Por pagar, Pagadas y Todos. */
export function FiltrosBar({ value, onChange, despachos, conEstado, conAgrupar }: Props) {
  const set = <K extends keyof Filtros>(k: K, v: Filtros[K]) => onChange({ ...value, [k]: v })
  const proveedores = useMemo(() => {
    const m = new Map<number, string>()
    despachos.forEach(d => m.set(d.id_proveedor, d.proveedor || `Proveedor #${d.id_proveedor}`))
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [despachos])
  const activo = value.q || value.proveedor !== '' || value.estado !== 'todos' || value.desde || value.hasta || value.agrupar !== 'ninguno'

  return (
    <div role="search" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end', padding: '0.75rem 1rem', marginBottom: '1rem', background: '#fafaf9', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-md)' }}>
      <Campo label="Buscar">
        <input className="field__input" placeholder="Viaje, proveedor, cuenta…" value={value.q} onChange={e => set('q', e.target.value)} style={{ minWidth: '13rem' }} />
      </Campo>
      <Campo label="Proveedor">
        <select className="field__select" value={value.proveedor === '' ? '' : String(value.proveedor)} onChange={e => set('proveedor', e.target.value === '' ? '' : Number(e.target.value))} style={{ minWidth: '11rem' }}>
          <option value="">Todos</option>
          {proveedores.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
        </select>
      </Campo>
      {conEstado && (
        <Campo label="Estado">
          <select className="field__select" value={value.estado} onChange={e => set('estado', e.target.value as EstadoFiltro)}>
            {ESTADOS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Campo>
      )}
      <Campo label="Desde"><input className="field__input" type="date" value={value.desde} max={value.hasta || undefined} onChange={e => set('desde', e.target.value)} /></Campo>
      <Campo label="Hasta"><input className="field__input" type="date" value={value.hasta} min={value.desde || undefined} onChange={e => set('hasta', e.target.value)} /></Campo>
      {conAgrupar && (
        <Campo label="Agrupar">
          <select className="field__select" value={value.agrupar} onChange={e => set('agrupar', e.target.value as Agrupar)}>
            {AGRUPAR.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Campo>
      )}
      {activo && <Button variant="ghost" size="sm" icon={<X size={14} />} onClick={() => onChange(FILTROS_VACIOS)}>Limpiar</Button>}
    </div>
  )
}
