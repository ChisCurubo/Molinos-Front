import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MoreHorizontal } from 'lucide-react'

export interface RowMenuItem { label: string; icon?: ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean }

/** Menú "⋯" de una fila: guarda las acciones secundarias para que la fila muestre solo el siguiente paso. */
export function RowMenu({ items, label = 'Más acciones' }: { items: RowMenuItem[]; label?: string }) {
  const [abierto, setAbierto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!abierto) return
    const fuera = (e: MouseEvent) => { if (!raiz.current?.contains(e.target as Node)) setAbierto(false) }
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false) }
    document.addEventListener('mousedown', fuera); document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla) }
  }, [abierto])

  return (
    <div className="rowmenu" ref={raiz}>
      <button type="button" className="rowmenu__btn" aria-label={label} aria-haspopup="menu" aria-expanded={abierto} onClick={() => setAbierto(a => !a)}>
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
      {abierto && (
        <ul className="rowmenu__list" role="menu">
          {items.map(it => (
            <li key={it.label} role="none">
              <button type="button" role="menuitem" disabled={it.disabled} className={`rowmenu__item ${it.danger ? 'rowmenu__item--danger' : ''}`}
                onClick={() => { setAbierto(false); it.onClick() }}>{it.icon}{it.label}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
