import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'

// Orden de tabla por columna: clic alterna ascendente / descendente.
export type SortDir = 'asc' | 'desc'
export interface SortState { key: string; dir: SortDir }

export function toggleSort(current: SortState, key: string): SortState {
  return current.key === key ? { key, dir: current.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }
}

/** Encabezado de columna ordenable: botón accesible con la flecha de la dirección actual. */
export function SortTh({ label, sortKey, sort, onSort, align }: { label: string; sortKey: string; sort: SortState; onSort: (k: string) => void; align?: 'right' }) {
  const activo = sort.key === sortKey
  const Icon = !activo ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown
  return (
    <th style={{ textAlign: align, whiteSpace: 'nowrap' }} aria-sort={activo ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="sortth" onClick={() => onSort(sortKey)} style={{ flexDirection: align === 'right' ? 'row-reverse' : undefined }}>
        {label}<Icon size={13} aria-hidden="true" style={{ opacity: activo ? 1 : 0.4 }} />
      </button>
    </th>
  )
}
