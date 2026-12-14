import { useEffect, useMemo, useState } from 'react'

/** Paginación en el navegador para listas que ya llegaron completas. Uso: `{pag.mostrar && <Pagination {...pag.props} />}`. */
export function usePaginado<T>(items: T[], porPagina = 20) {
  const [pagina, setPagina] = useState(1)
  const total = items.length
  const paginas = Math.max(1, Math.ceil(total / porPagina))
  // Si cambia el filtro (cambia el largo de la lista) se vuelve a la primera página.
  useEffect(() => setPagina(1), [total])
  const actual = Math.min(pagina, paginas)
  const filas = useMemo(() => items.slice((actual - 1) * porPagina, actual * porPagina), [items, actual, porPagina])
  return { filas, mostrar: total > porPagina, props: { pagina: actual, paginas, total, porPagina, onChange: setPagina } }
}
