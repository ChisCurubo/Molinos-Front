import { useMemo, useState } from 'react'
import { Button, Card, Pagination } from '@/components/ui'
import { usePaginado } from '@/hooks/usePaginado'
import type { MulaDespacho } from '@/api/pagosMulas'
import { esPendiente, filtrar, FILTROS_VACIOS, type Filtros } from './agrupar'
import { ViajeFila } from './ViajeFila'
import { FiltrosBar } from './FiltrosBar'

interface Props {
  canWrite: boolean
  despachos: MulaDespacho[]
  loading: boolean
  error: string | null
  onReintentar: () => void
  onDetalle: (d: MulaDespacho) => void
}

/** Viajes ya saldados, el de pago más reciente primero; cada uno se despliega para ver sus abonos. */
export function PagadasTab({ canWrite, despachos, loading, error, onReintentar, onDetalle }: Props) {
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VACIOS)
  const pagadas = useMemo(() => despachos.filter(d => d.estado_pago === 'pagado' && !esPendiente(d)), [despachos])
  const filas = useMemo(
    () => filtrar(pagadas, filtros).sort((a, b) => (b.fecha_ultimo_pago ?? b.fecha ?? '').localeCompare(a.fecha_ultimo_pago ?? a.fecha ?? '')),
    [pagadas, filtros],
  )
  const pag = usePaginado(filas)

  return (
    <>
      <FiltrosBar value={filtros} onChange={setFiltros} despachos={pagadas} />
      <Card title={`Pagadas (${filas.length})`}>
        {loading ? (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0' }}>Cargando…</p>
        ) : error ? (
          <p style={{ textAlign: 'center', color: 'var(--rose-600)', padding: '2rem 0' }}>
            {error} · <button onClick={onReintentar} style={{ background: 'none', border: 'none', color: 'var(--amber-700)', textDecoration: 'underline', cursor: 'pointer' }}>Reintentar</button>
          </p>
        ) : filas.length === 0 ? (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0' }}>{pagadas.length === 0 ? 'Sin viajes pagados.' : 'Ningún viaje coincide con los filtros.'}</p>
        ) : (
          <div style={{ margin: '0 -1rem' }}>
            {pag.filas.map(d => (
              <ViajeFila key={d.id} d={d} conProveedor
                acciones={canWrite && <Button size="sm" variant="ghost" onClick={() => onDetalle(d)}>Abonos</Button>} />
            ))}
          </div>
        )}
        {pag.mostrar && <Pagination {...pag.props} />}
      </Card>
    </>
  )
}
