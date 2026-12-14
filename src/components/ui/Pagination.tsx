import { ChevronLeft, ChevronRight } from 'lucide-react'

interface PaginationProps {
  pagina: number
  paginas: number
  total: number
  porPagina: number
  onChange: (pagina: number) => void
}

/** Ventana de números: 1 … 4 5 [6] 7 8 … 15 */
function ventana(actual: number, total: number): (number | '…')[] {
  const orden = [...new Set([1, total, actual - 1, actual, actual + 1].filter((n) => n >= 1 && n <= total))].sort((a, b) => a - b)
  const out: (number | '…')[] = []
  orden.forEach((n, i) => { if (i && n - orden[i - 1] > 1) out.push('…'); out.push(n) })
  return out
}

export function Pagination({ pagina, paginas, total, porPagina, onChange }: PaginationProps) {
  const desde = total === 0 ? 0 : (pagina - 1) * porPagina + 1
  const hasta = Math.min(pagina * porPagina, total)
  return (
    <nav className="pagination" aria-label="Paginación">
      <span className="pagination__info" aria-live="polite">Mostrando {desde}–{hasta} de {total}</span>
      {paginas > 1 && (
        <div className="pagination__pages">
          <button className="pagination__btn" aria-label="Página anterior" disabled={pagina <= 1} onClick={() => onChange(pagina - 1)}><ChevronLeft size={16} /></button>
          {ventana(pagina, paginas).map((n, i) => n === '…'
            ? <span key={`e${i}`} className="pagination__gap" aria-hidden="true">…</span>
            : <button key={n} className={`pagination__btn ${n === pagina ? 'pagination__btn--active' : ''}`} aria-current={n === pagina ? 'page' : undefined} aria-label={`Página ${n}`} onClick={() => onChange(n)}>{n}</button>)}
          <button className="pagination__btn" aria-label="Página siguiente" disabled={pagina >= paginas} onClick={() => onChange(pagina + 1)}><ChevronRight size={16} /></button>
        </div>
      )}
    </nav>
  )
}
