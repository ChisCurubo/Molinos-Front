import { useCallback, useRef } from 'react'

/**
 * Evita el doble envío de una acción asíncrona: mientras una llamada sigue en curso,
 * las siguientes se ignoran. Uso: `const eliminar = soloUna(async (id: number) => { … })`.
 */
export function useSoloUna() {
  const enCurso = useRef(false)
  return useCallback(<A extends unknown[]>(fn: (...args: A) => Promise<void>) =>
    async (...args: A): Promise<void> => {
      if (enCurso.current) return
      enCurso.current = true
      try { await fn(...args) } finally { enCurso.current = false }
    }, [])
}
