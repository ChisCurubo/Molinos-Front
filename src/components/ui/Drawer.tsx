import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from './Button'

interface DrawerProps {
  open: boolean
  title: string
  subtitle?: ReactNode
  onClose: () => void
  /** Botones de acción: quedan arriba, justo debajo del título. */
  actions?: ReactNode
  /** Más ancho, para reportes con tablas. */
  wide?: boolean
  children: ReactNode
}

/** Panel lateral derecho para ver el detalle de una fila sin salir de la lista. */
export function Drawer({ open, title, subtitle, onClose, actions, wide, children }: DrawerProps) {
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!open) return
    const previo = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); previo?.focus() }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="drawer-overlay" onClick={onClose} role="presentation">
      <aside ref={panel} tabIndex={-1} className={`drawer${wide ? ' drawer--wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <header className="drawer__header">
          <div style={{ minWidth: 0 }}>
            <h2 className="drawer__title">{title}</h2>
            {subtitle && <div className="drawer__sub">{subtitle}</div>}
          </div>
          <Button variant="ghost" size="sm" aria-label="Cerrar" icon={<X size={20} />} onClick={onClose} />
        </header>
        {actions && <div className="drawer__actions">{actions}</div>}
        <div className="drawer__body">{children}</div>
      </aside>
    </div>
  )
}
