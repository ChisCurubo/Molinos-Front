import { useTabParam } from '@/hooks/useTabParam'
import { useMemo, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { Button, Card, KpiTile, Pagination, useToast } from '@/components/ui'
import { PageHeader, ReadOnlyBanner } from '@/components/common/Page'
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal'
import { usePaginado } from '@/hooks/usePaginado'
import { useCanWrite } from '@/hooks/usePermissions'
import { useEntradas, invalidateEntradas } from '@/hooks/useEntradas'
import { apiError } from '@/api/client'
import { formatCOP, fmtDMY } from '@/utils/format'
import { materialApi, num, type EstadoEntrada, type EstadoPagoFlete, type EntradaRow } from '@/api/material'
import { LlegadaModal } from './EntradasApiPage'
import { PagoFleteTab } from './PagoFleteApiPage'

const cop = formatCOP

const CODE_MSG: Record<string, string> = {
  ENTRADA_CON_ANALISIS: 'No se puede borrar: la entrada tiene análisis. Bórralos primero o cámbiala a cancelada.',
  ENTRADA_CON_SALIDAS: 'No se puede borrar: la entrada tiene salidas/inventario asociado.',
  ENTRADA_NO_ELIMINABLE: 'Esta entrada no se puede borrar en su estado actual.',
}


// Estados de tabla reutilizables (loading / error / vacío).
function TableState({ loading, error, empty, cols, onRetry }: {
  loading: boolean; error: string | null; empty: boolean; cols: number; onRetry?: () => void
}) {
  if (loading) return <tr><td colSpan={cols} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>Cargando…</td></tr>
  if (error) return (
    <tr><td colSpan={cols} style={{ textAlign: 'center', padding: '2rem', color: 'var(--rose-600)' }}>
      {error}{onRetry && <> · <button onClick={onRetry} style={{ background: 'none', border: 'none', color: 'var(--amber-700)', textDecoration: 'underline', cursor: 'pointer', padding: 0 }}>Reintentar</button></>}
    </td></tr>
  )
  if (empty) return <tr><td colSpan={cols} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>Sin registros</td></tr>
  return null
}

// ════════════════════════════════════════════════════════════════════════════
// LLEGADAS — lista de entradas por volqueta/dueño (registrar/editar/borrar)
// ════════════════════════════════════════════════════════════════════════════
const FLETE_BADGE: Record<EstadoPagoFlete, { label: string; cls: string }> = {
  pendiente: { label: 'Flete pendiente', cls: 'warning' },
  parcial: { label: 'Flete parcial', cls: 'info' },
  pagado: { label: 'Flete pagado', cls: 'success' },
  no_aplica: { label: 'N/A', cls: 'neutral' },
}

const ESTADO_OPTS: { key: EstadoEntrada | 'todos'; label: string }[] = [
  { key: 'todos', label: 'Todos' },
  { key: 'pendiente', label: 'Pendiente' },
  { key: 'pagada', label: 'Pagado' },
  { key: 'en_proceso', label: 'En proceso' },
  { key: 'incluida_viaje', label: 'En viaje' },
]

// Estado del material (igual que el mock: en viaje / en planta / con tenor / …).
function materialBadge(m: EntradaRow): { label: string; cls: string } {
  if (m.estado === 'incluida_viaje') return { label: 'En viaje', cls: 'neutral' }
  if (m.estado === 'en_proceso') return { label: 'En planta', cls: 'info' }
  if (num(m.tenor) > 0) return { label: 'Con tenor', cls: 'success' }
  if (num(m.tiene_analisis_cabeza)) return { label: 'Analizado', cls: 'info' }
  return { label: 'Sin análisis', cls: 'neutral' }
}

function LlegadasTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast()
  const { data: all, loading, error, reload } = useEntradas()
  const [busqueda, setBusqueda] = useState('')
  const [duenoF, setDuenoF] = useState('todos')
  const [estadoF, setEstadoF] = useState<EstadoEntrada | 'todos'>('todos')
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState('')
  const [llegadaOpen, setLlegadaOpen] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [del, setDel] = useState<{ id: number; label: string } | null>(null)
  const [deleting, setDeleting] = useState(false)

  const refresh = () => { invalidateEntradas(); reload() }

  const duenos = useMemo(() => [...new Set(all.map(m => m.dueno_volqueta).filter(Boolean) as string[])].sort(), [all])

  const filtrados = useMemo(() => all.filter(m => {
    if (estadoF !== 'todos' && m.estado !== estadoF) return false
    if (duenoF !== 'todos' && m.dueno_volqueta !== duenoF) return false
    const f = m.fecha_llegada?.slice(0, 10) ?? ''
    if (fechaDesde && f < fechaDesde) return false
    if (fechaHasta && f > fechaHasta) return false
    if (busqueda) {
      const q = busqueda.toUpperCase()
      if (!(m.placa ?? '').toUpperCase().includes(q) && !(m.mina ?? '').toUpperCase().includes(q) &&
          !String(m.numero_volqueta).includes(q) && !(m.dueno_volqueta ?? '').toUpperCase().includes(q)) return false
    }
    return true
  }), [all, estadoF, duenoF, fechaDesde, fechaHasta, busqueda])

  const pag = usePaginado(filtrados, 25)
  const totalTon = filtrados.reduce((s, m) => s + num(m.peso_llegada_planta), 0)
  const totalAcpm = filtrados.reduce((s, m) => s + num(m.acpm_adelantado), 0)
  const totalFlete = filtrados.reduce((s, m) => s + num(m.flete), 0)

  const requestDelete = () => {
    if (editId == null) return
    const numero = all.find(m => m.id === editId)?.numero_volqueta
    setLlegadaOpen(false)
    setDel({ id: editId, label: `la entrada N° ${numero ?? editId}` })
  }
  const confirmDelete = async () => {
    if (!del) return
    setDeleting(true)
    try {
      await materialApi.deleteEntrada(del.id)
      toast.success('Registro borrado'); setDel(null); refresh()
    } catch (e) {
      const { code, message } = apiError(e)
      toast.error(code ? (CODE_MSG[code] ?? message) : message); setDel(null)
    } finally { setDeleting(false) }
  }

  const cols = canWrite ? 10 : 9

  return (
    <>
      <div className="grid grid--kpi" style={{ marginBottom: '1.25rem' }}>
        <KpiTile label="Llegadas" value={filtrados.length} accent="brown" />
        <KpiTile label="Ton húmedo" value={`${totalTon.toFixed(2)} t`} accent="green" />
        <KpiTile label="ACPM adelantado" value={cop(totalAcpm)} accent="amber" />
      </div>

      <Card title={`Llegadas de material (${filtrados.length})`}
        actions={canWrite && <Button size="sm" icon={<Plus size={16} />} onClick={() => { setEditId(null); setLlegadaOpen(true) }}>Registrar llegada</Button>}>
        <div className="toolbar" style={{ marginBottom: '1rem', gap: '0.75rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center' }}>
          <input className="field__input" placeholder="Buscar por placa, dueño, mina o N.° volqueta…" value={busqueda} onChange={e => setBusqueda(e.target.value)} style={{ maxWidth: '16rem' }} />
          <select className="field__select" style={{ maxWidth: '13rem' }} value={duenoF} onChange={e => setDuenoF(e.target.value)}>
            <option value="todos">Todos los dueños</option>
            {duenos.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <div className="segment">
            {ESTADO_OPTS.map(o => <button key={o.key} className={`segment__btn ${estadoF === o.key ? 'segment__btn--active' : ''}`} onClick={() => setEstadoF(o.key)}>{o.label}</button>)}
          </div>
          <input className="field__input" type="date" title="Desde" value={fechaDesde} onChange={e => setFechaDesde(e.target.value)} style={{ maxWidth: '9rem' }} />
          <input className="field__input" type="date" title="Hasta" value={fechaHasta} onChange={e => setFechaHasta(e.target.value)} style={{ maxWidth: '9rem' }} />
        </div>

        <div className="table-wrap table-wrap--fit">
          <table className="data-table data-table--fit">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>N°</th>
                <th>Volqueta · Dueño</th>
                <th>Mina · Zona</th>
                <th style={{ textAlign: 'right' }}>Tons</th>
                <th style={{ textAlign: 'right' }}>ACPM</th>
                <th style={{ textAlign: 'right' }}>Flete</th>
                <th>Pago flete</th>
                <th>Material</th>
                {canWrite && <th></th>}
              </tr>
            </thead>
            <tbody>
              <TableState loading={loading} error={error} empty={filtrados.length === 0} cols={cols} onRetry={reload} />
              {!loading && !error && pag.filas.map(m => {
                const acpm = num(m.acpm_adelantado)
                const flete = num(m.flete)
                const fb = FLETE_BADGE[m.estado_pago_flete] ?? { label: m.estado_pago_flete, cls: 'neutral' }
                const mb = materialBadge(m)
                return (
                  <tr key={m.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 'var(--fs-sm)' }}>{fmtDMY(m.fecha_llegada)}</td>
                    <td className="mono" style={{ fontWeight: 700 }}>{m.numero_volqueta}</td>
                    <td>
                      <div className="mono" style={{ fontWeight: 600, fontSize: 'var(--fs-sm)' }}>{m.placa ?? '—'}</div>
                      <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{m.dueno_volqueta ?? '—'}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 'var(--fs-sm)' }}>{m.mina ?? '—'}</div>
                      {m.zona && <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{m.zona}</div>}
                    </td>
                    <td style={{ textAlign: 'right' }} className="mono">{num(m.peso_llegada_planta).toFixed(2)} t</td>
                    <td style={{ textAlign: 'right' }} className="mono">{acpm > 0 ? <span style={{ color: '#b45309', fontWeight: 600 }}>{cop(acpm)}</span> : <em style={{ color: 'var(--text-faint)' }}>—</em>}</td>
                    <td style={{ textAlign: 'right' }} className="mono">{flete > 0 ? <span style={{ color: 'var(--amber-700)', fontWeight: 600 }}>{cop(flete)}</span> : <em style={{ color: 'var(--text-faint)' }}>—</em>}</td>
                    <td><span className={`badge badge--${fb.cls}`}>{fb.label}</span></td>
                    <td><span className={`badge badge--${mb.cls}`}>{mb.label}</span></td>
                    {canWrite && <td><Button variant="secondary" size="sm" icon={<Pencil size={14} />} title="Editar" onClick={() => { setEditId(m.id); setLlegadaOpen(true) }} /></td>}
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr style={{ fontWeight: 700 }}>
                <td colSpan={4}>Total ({filtrados.length})</td>
                <td style={{ textAlign: 'right' }} className="mono">{totalTon.toFixed(2)} t</td>
                <td style={{ textAlign: 'right' }} className="mono">{cop(totalAcpm)}</td>
                <td style={{ textAlign: 'right' }} className="mono">{cop(totalFlete)}</td>
                <td colSpan={canWrite ? 3 : 2} />
              </tr>
            </tfoot>
          </table>
        </div>
        {pag.mostrar && <Pagination {...pag.props} />}
      </Card>

      <LlegadaModal open={llegadaOpen} editId={editId} onClose={() => setLlegadaOpen(false)} onSaved={refresh} onRequestDelete={requestDelete} simple />
      <ConfirmDeleteModal
        open={!!del}
        title="Borrar registro"
        itemLabel={del?.label}
        loading={deleting}
        onCancel={() => setDel(null)}
        onConfirm={confirmDelete}
      />
    </>
  )
}

// ════════════════════════════════════════════════════════════════════════════
// PÁGINA
// ════════════════════════════════════════════════════════════════════════════
type Tab = 'llegadas' | 'pago-flete'
const TABS: { key: Tab; label: string }[] = [
  { key: 'llegadas', label: 'Llegadas' },
  { key: 'pago-flete', label: 'Pago de flete' },
]

export function VolquetasApiPage() {
  const canWrite = useCanWrite('materiales')
  const [tab, setTab] = useTabParam<Tab>(['llegadas', 'pago-flete'])

  return (
    <div className="page">
      <PageHeader title="Volquetas" subtitle="Llegadas de material y pago de flete" />
      {!canWrite && <ReadOnlyBanner />}

      <div className="segment" role="tablist" style={{ marginBottom: 18, flexWrap: 'wrap' }}>
        {TABS.map(t => (
          <button key={t.key} role="tab" aria-selected={tab === t.key}
            className={`segment__btn ${tab === t.key ? 'segment__btn--active' : ''}`}
            onClick={() => setTab(t.key)}>{t.label}</button>
        ))}
      </div>

      {tab === 'llegadas' && <LlegadasTab canWrite={canWrite} />}
      {tab === 'pago-flete' && <PagoFleteTab />}
    </div>
  )
}
