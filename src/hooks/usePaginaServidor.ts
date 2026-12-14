// Lista paginada en el servidor (20 por página). Descarta respuestas viejas y vuelve a la página 1 al cambiar filtros.
// Uso: const lista = usePaginaServidor(p => api.getPagina({ ...filtros, ...p }), [filtros])

import { useCallback, useEffect, useRef, useState } from 'react'
import { apiError, type Paginado, type PaginaMeta } from '@/api/client'

export function usePaginaServidor<T>(
  fetcher: (p: { pagina: number; por_pagina: number }) => Promise<Paginado<T>>,
  claveFiltros: unknown,
  porPagina = 20,
) {
  const [pagina, setPagina] = useState(1)
  const [filas, setFilas] = useState<T[]>([])
  const [meta, setMeta] = useState<PaginaMeta | null>(null)
  const [totales, setTotales] = useState<Paginado<T>['totales']>()
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const ultima = useRef(0)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const clave = JSON.stringify(claveFiltros)

  // Cambió un filtro: primera página.
  useEffect(() => setPagina(1), [clave])

  const cargar = useCallback(() => {
    const id = ++ultima.current
    setCargando(true)
    setError(null)
    fetcherRef.current({ pagina, por_pagina: porPagina })
      .then(r => {
        if (id !== ultima.current) return
        // Se borró la última fila de la última página: retrocede una.
        if (r.data.length === 0 && r.meta.paginas > 0 && pagina > r.meta.paginas) { setPagina(r.meta.paginas); return }
        setFilas(r.data); setMeta(r.meta); setTotales(r.totales); setCargando(false)
      })
      .catch(e => { if (id === ultima.current) { setError(apiError(e).message); setCargando(false) } })
  }, [pagina, porPagina, clave]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { cargar() }, [cargar])

  return {
    filas, meta, totales, cargando, error, recargar: cargar,
    pagina, setPagina,
    props: { pagina: meta?.pagina ?? pagina, paginas: meta?.paginas ?? 1, total: meta?.total ?? 0, porPagina, onChange: setPagina },
    mostrar: (meta?.total ?? 0) > porPagina,
  }
}

/** Devuelve `valor` solo después de `ms` sin cambios (para buscadores de texto). */
export function useRetardo<T>(valor: T, ms = 300): T {
  const [v, setV] = useState(valor)
  useEffect(() => { const t = setTimeout(() => setV(valor), ms); return () => clearTimeout(t) }, [valor, ms])
  return v
}
