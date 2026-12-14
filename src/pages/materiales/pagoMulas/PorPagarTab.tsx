import { useMemo, useState } from 'react'
import { AlertCircle, HandCoins, Plus } from 'lucide-react'
import { Button, Card, KpiTile } from '@/components/ui'
import { formatCOP } from '@/utils/format'
import type { MulaDespacho } from '@/api/pagosMulas'
import { esPendiente, filtrar, FILTROS_VACIOS, porProveedor, type Filtros, type GrupoProveedor } from './agrupar'
import { AccionesViaje, ViajeFila } from './ViajeFila'
import { FiltrosBar } from './FiltrosBar'

const cop = formatCOP

interface Props {
  canWrite: boolean
  despachos: MulaDespacho[]
  loading: boolean
  error: string | null
  onReintentar: () => void
  /** `seleccion` = el viaje a pagar; vacío = monto libre al proveedor (cascada). */
  onPagar: (g: GrupoProveedor, seleccion: MulaDespacho[]) => void
  onNuevo: (idProveedor?: number) => void
  onEditar: (d: MulaDespacho) => void
  onEliminar: (d: MulaDespacho) => void
  /** Abre el detalle del viaje (editar o eliminar abonos). */
  onDetalle: (d: MulaDespacho) => void
}

/** Todo lo que se debe, de todos los meses: un proveedor por bloque, un viaje por fila, pago una a una. */
export function PorPagarTab({ canWrite, despachos, loading, error, onReintentar, onPagar, onNuevo, onEditar, onEliminar, onDetalle }: Props) {
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VACIOS)
  const pendientes = useMemo(() => despachos.filter(esPendiente), [despachos])
  const grupos = useMemo(() => porProveedor(filtrar(pendientes, filtros)), [pendientes, filtros])

  const total = grupos.reduce((s, g) => s + g.totalPendiente, 0)
  const nPend = grupos.reduce((s, g) => s + g.despachos.length, 0)

  if (loading) return <Card><p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2.5rem 0' }}>Cargando…</p></Card>
  if (error) return (
    <Card><p style={{ textAlign: 'center', color: 'var(--rose-600)', padding: '2.5rem 0' }}>
      {error} · <button onClick={onReintentar} style={{ background: 'none', border: 'none', color: 'var(--amber-700)', textDecoration: 'underline', cursor: 'pointer' }}>Reintentar</button>
    </p></Card>
  )

  return (
    <>
      <div className="grid grid--kpi" style={{ marginBottom: '1rem' }}>
        <KpiTile label="Total por pagar" value={cop(total)} accent="rose" icon={<AlertCircle size={16} />} />
        <KpiTile label="Viajes pendientes" value={nPend} accent="amber" />
        <KpiTile label="Proveedores con deuda" value={grupos.length} accent="brown" />
      </div>

      <FiltrosBar value={filtros} onChange={setFiltros} despachos={pendientes} />

      {grupos.length === 0 && <Card><p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0' }}>{pendientes.length === 0 ? 'No hay nada por pagar.' : 'Ningún viaje coincide con los filtros.'}</p></Card>}

      {grupos.map(g => (
        <section key={g.id_proveedor} aria-label={g.proveedor}
          style={{ border: '1px solid var(--border-default)', borderRadius: 'var(--radius-lg)', background: '#fff', marginBottom: '1.1rem', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', padding: '0.8rem 1rem', background: '#fafaf9' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 'var(--fs-md)', fontWeight: 800 }}>{g.proveedor}</h3>
              <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{g.despachos.length} viaje{g.despachos.length === 1 ? '' : 's'} por pagar</span>
            </div>
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div style={{ textAlign: 'right', lineHeight: 1.15 }}>
                <span style={{ display: 'block', fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>Se le debe</span>
                <strong className="mono" style={{ fontSize: 'var(--fs-lg, 1.2rem)', color: '#b45309' }}>{cop(g.totalPendiente)}</strong>
              </div>
              {canWrite && (
                <>
                  <Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => onNuevo(g.id_proveedor)}>Despacho</Button>
                  <Button size="sm" variant="secondary" icon={<HandCoins size={14} />} onClick={() => onPagar(g, [])}>Pagar monto…</Button>
                </>
              )}
            </div>
          </div>

          {g.despachos.map(d => (
            <ViajeFila key={d.id} d={d}
              acciones={<AccionesViaje d={d} canWrite={canWrite} onDetalle={onDetalle} onEditar={onEditar} onEliminar={onEliminar}
                onPagar={() => onPagar(g, d.id_viaje != null ? [d] : [])} />} />
          ))}
        </section>
      ))}
    </>
  )
}
