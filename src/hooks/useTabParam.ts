import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

/** Pestaña guardada en la URL (?tab=…): sobrevive a recargar y al botón "atrás". La primera es la de por defecto y no ensucia la URL. */
export function useTabParam<T extends string>(validas: readonly T[], clave = 'tab'): [T, (t: T) => void] {
  const [params, setParams] = useSearchParams()
  const raw = params.get(clave) as T | null
  const tab = raw && validas.includes(raw) ? raw : validas[0]
  const set = useCallback((t: T) => setParams(prev => {
    const n = new URLSearchParams(prev)
    if (t === validas[0]) n.delete(clave); else n.set(clave, t)
    return n
  }, { replace: true }), [clave, setParams, validas])
  return [tab, set]
}
