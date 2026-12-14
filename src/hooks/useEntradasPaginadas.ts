// Lista de entradas paginada en el servidor (20 por página, filtros y orden en el backend).
// Se refresca sola cuando otra pantalla llama a `invalidateEntradas()` y descarta respuestas viejas.

import { useCallback, useEffect, useRef, useState } from 'react'
import { apiError, type PaginaMeta } from '@/api/client'
import { materialApi, type EntradaRow, type EntradasPaginaQuery } from '@/api/material'
import { onEntradasInvalidated } from '@/hooks/useEntradas'

export function useEntradasPaginadas(query: EntradasPaginaQuery) {
  const [filas, setFilas] = useState<EntradaRow[]>([])
  const [meta, setMeta] = useState<PaginaMeta | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const ultima = useRef(0)
  const clave = JSON.stringify(query)

  const cargar = useCallback(() => {
    const id = ++ultima.current
    setCargando(true)
    setError(null)
    materialApi.getEntradasPagina(JSON.parse(clave))
      .then((r) => { if (id === ultima.current) { setFilas(r.data); setMeta(r.meta); setCargando(false) } })
      .catch((e) => { if (id === ultima.current) { setError(apiError(e).message); setCargando(false) } })
  }, [clave])

  useEffect(() => { cargar() }, [cargar])
  useEffect(() => onEntradasInvalidated(cargar), [cargar])

  return { filas, meta, cargando, error, recargar: cargar }
}
