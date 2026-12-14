import { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, HandCoins } from 'lucide-react'
import { Button, Card, Pagination } from '@/components/ui'
import { usePaginado } from '@/hooks/usePaginado'
import { formatCOP } from '@/utils/format'
import type { MulaDespacho } from '@/api/pagosMulas'
import { esPendiente, porProveedor, type GrupoProveedor } from './agrupar'
import { ViajeFila } from './ViajeFila'

const cop = formatCOP

interface Props {
  canWrite: boolean
  despachos: MulaDespacho[]
  loading: boolean
  error: string | null
  onReintentar: () => void
  onPagar: (g: GrupoProveedor, seleccion: MulaDespacho[]) => void
}

function Lista({ titulo, ds }: { titulo: string; ds: MulaDespacho[] }) {
  return (
    <div style={{ marginBottom: '0.75rem' }}>
      <div style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--text-muted)', margin: '0.2rem 0 0.3rem' }}>{titulo} ({ds.length})</div>
      {ds.length === 0 ? <em style={{ color: 'var(--text-faint)', fontSize: 'var(--fs-sm)' }}>Ninguno.</em> : (
        <div style={{ background: '#fff', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
          {ds.map(d => <ViajeFila key={d.id} d={d} />)}
        </div>
      )}
    </div>
  )
}

/** Una fila por proveedor con lo que se le debe en total; al abrir, sus viajes pendientes y pagados. */
export function PorProveedorTab({ canWrite, despachos, loading, error, onReintentar, onPagar }: Props) {
  const grupos = useMemo(() => porProveedor(despachos.filter(d => d.estado_pago !== 'anulado')), [despachos])
  const pag = usePaginado(grupos)
  const [abiertos, setAbiertos] = useState<Set<number>>(new Set())
  const toggle = (id: number) => setAbiertos(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n })

  if (loading) return <Card><p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2.5rem 0' }}>Cargando…</p></Card>
  if (error) return (
    <Card><p style={{ textAlign: 'center', color: 'var(--rose-600)', padding: '2.5rem 0' }}>
      {error} · <button onClick={onReintentar} style={{ background: 'none', border: 'none', color: 'var(--amber-700)', textDecoration: 'underline', cursor: 'pointer' }}>Reintentar</button>
    </p></Card>
  )
  if (grupos.length === 0) return <Card><p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0' }}>Sin despachos.</p></Card>

  return (
    <>
      {pag.filas.map(g => {
        const abierto = abiertos.has(g.id_proveedor)
        const pend = g.despachos.filter(esPendiente)
        const pagados = g.despachos.filter(d => !esPendiente(d))
        const debe = g.totalPendiente > 0.01
        return (
          <div key={g.id_proveedor} style={{ border: '1px solid var(--border-default)', borderRadius: 'var(--radius-lg)', marginBottom: '0.75rem', background: '#fff', overflow: 'hidden' }}>
            <div role="button" tabIndex={0} aria-expanded={abierto}
              onClick={() => toggle(g.id_proveedor)}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(g.id_proveedor) } }}
              style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.7rem 1rem', flexWrap: 'wrap', cursor: 'pointer', background: abierto ? '#fafaf9' : '#fff' }}>
              <strong style={{ fontSize: 'var(--fs-md)' }}>{g.proveedor}</strong>
              <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{pend.length} por pagar · {pagados.length} pagado{pagados.length === 1 ? '' : 's'}</span>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.8rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 'var(--fs-xs)', color: '#15803d' }}>Pagado <strong className="mono">{cop(g.totalPagado)}</strong></span>
                <span className="mono" style={{ fontWeight: 800, color: debe ? '#b45309' : '#15803d' }}>{debe ? `Se le debe ${cop(g.totalPendiente)}` : 'Al día'}</span>
                {canWrite && debe && (
                  <span onClick={e => e.stopPropagation()}>
                    <Button size="sm" icon={<HandCoins size={13} />} onClick={() => onPagar(g, [])}>Pagar monto…</Button>
                  </span>
                )}
                {abierto ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </div>
            </div>
            {abierto && (
              <div style={{ borderTop: '1px solid var(--border-default)', padding: '0.75rem 1rem', background: '#fafaf9' }}>
                <Lista titulo="Por pagar" ds={pend} />
                <Lista titulo="Pagados" ds={pagados} />
              </div>
            )}
          </div>
        )
      })}
      {pag.mostrar && <Pagination {...pag.props} />}
    </>
  )
}
