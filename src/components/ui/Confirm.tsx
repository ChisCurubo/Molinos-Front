import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Button } from './Button'
import { Modal } from './Modal'

type ConfirmFn = (mensaje: string) => Promise<boolean>
const ConfirmContext = createContext<ConfirmFn | null>(null)

// "¿Eliminar…?" → botón "Eliminar" en rojo; "¿Anular…?" → "Anular"; el resto → "Confirmar".
function etiqueta(mensaje: string): { label: string; danger: boolean } {
  const verbo = /^¿(Eliminar|Anular|Borrar)\b/.exec(mensaje)?.[1]
  return verbo ? { label: verbo, danger: true } : { label: 'Confirmar', danger: false }
}

/** Reemplazo del `confirm()` del navegador: `if (!(await confirmar('¿Eliminar…?'))) return`. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [mensaje, setMensaje] = useState<string | null>(null)
  const resolver = useRef<((ok: boolean) => void) | null>(null)

  const confirmar = useCallback<ConfirmFn>((m) => new Promise<boolean>((resolve) => {
    resolver.current?.(false) // si había otra abierta, se cancela
    resolver.current = resolve
    setMensaje(m)
  }), [])

  const cerrar = (ok: boolean) => { resolver.current?.(ok); resolver.current = null; setMensaje(null) }
  const { label, danger } = etiqueta(mensaje ?? '')

  return (
    <ConfirmContext.Provider value={confirmar}>
      {children}
      <Modal open={mensaje != null} title="Confirmar acción" onClose={() => cerrar(false)}
        footer={<>
          {/* autoFocus en Cancelar: Enter accidental no ejecuta la acción destructiva */}
          <Button variant="secondary" autoFocus onClick={() => cerrar(false)}>Cancelar</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={() => cerrar(true)}>{label}</Button>
        </>}>
        <p style={{ margin: 0 }}>{mensaje}</p>
      </Modal>
    </ConfirmContext.Provider>
  )
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm debe usarse dentro de ConfirmProvider')
  return ctx
}
