import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Info } from 'lucide-react'

/** Explicación opcional: un ⓘ que muestra el texto al pasar el mouse, enfocar o tocar. Reemplaza los párrafos fijos en pantalla. */
export function InfoTip({ children, label = 'Más información', block = true }: { children: ReactNode; label?: string; block?: boolean }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const cerrar = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', cerrar)
    document.addEventListener('keydown', cerrar)
    return () => { document.removeEventListener('mousedown', cerrar); document.removeEventListener('keydown', cerrar) }
  }, [open])
  return (
    <span ref={ref} className={`infotip ${block ? 'infotip--block' : ''} ${open ? 'infotip--open' : ''}`}>
      <button type="button" className="infotip__btn" aria-label={label} aria-expanded={open} aria-describedby={id} onClick={() => setOpen(o => !o)}>
        <Info size={16} aria-hidden="true" />
      </button>
      <span role="tooltip" id={id} className="infotip__pop">{children}</span>
    </span>
  )
}
