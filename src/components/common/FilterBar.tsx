import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

/** Barra de filtros: mes, listas y buscador a la izquierda; acciones al final. */
export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="filterbar">{children}</div>
}
export const FilterSep = () => <span className="filterbar__sep" aria-hidden="true" />

/** ‹ Octubre 2026 [Actual] › — no deja avanzar más allá del mes actual. */
export function MonthSwitcher({ mes, anio, onChange }: { mes: number; anio: number; onChange: (mes: number, anio: number) => void }) {
  const hoy = new Date()
  const actual = mes === hoy.getMonth() + 1 && anio === hoy.getFullYear()
  const mover = (delta: number) => { const d = new Date(anio, mes - 1 + delta, 1); onChange(d.getMonth() + 1, d.getFullYear()) }
  return (
    <div className="monthswitch">
      <button type="button" className="monthswitch__btn" onClick={() => mover(-1)} aria-label="Mes anterior" title="Mes anterior"><ChevronLeft size={18} /></button>
      <span className="monthswitch__label" aria-live="polite">{MESES[mes - 1]} {anio}{actual && <span className="badge badge--warning">Actual</span>}</span>
      <button type="button" className="monthswitch__btn" onClick={() => mover(1)} disabled={actual} aria-label="Mes siguiente" title="Mes siguiente"><ChevronRight size={18} /></button>
    </div>
  )
}
