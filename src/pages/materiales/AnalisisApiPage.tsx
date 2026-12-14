import { useMemo, useState } from 'react'
import { usePaginaServidor, useRetardo } from '@/hooks/usePaginaServidor'
import { fmtDMY } from '@/utils/format'
import { FlaskConical, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, Card, KpiTile, Modal, Pagination, useToast } from '@/components/ui'
import { PageHeader, ReadOnlyBanner } from '@/components/common/Page'
import { AnalisisCabezaModal, EditAnalisisModal } from '@/components/materiales/analisisModals'
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal'
import { useCanWrite } from '@/hooks/usePermissions'
import { useEntradas, invalidateAnalisisCache, invalidateEntradas } from '@/hooks/useEntradas'
import { apiError } from '@/api/client'
import { materialApi, num, type AnalisisListado } from '@/api/material'

const CODE_MSG: Record<string, string> = {
  ANALISIS_NO_ELIMINABLE: 'No se puede borrar: la entrada ya está en viaje o pagada.',
}

// Vista unificada de una fila de análisis (cabeza de entrada o de un lote de concentrado).
interface AnalisisView {
  key: string
  kind: 'cabeza' | 'concentrado'
  tipoLabel: string
  ref: string
  refSub: string | null
  numero: string
  humedadPct: number | null
  seco: number | null
  auTotal: number | null
  tenorReal: number | null
  tenorFalso: number | null
  estadoPago: string | null
  cabezaId?: number
}


export function AnalisisApiPage() {
  const canWrite = useCanWrite('materiales')
  const toast = useToast()

  // Entradas desde la caché compartida (no se vuelven a pedir si ya se cargaron).
  const { data: entradas, error: entradasError, reload: reloadEntradas } = useEntradas()

  const [busqueda, setBusqueda] = useState('')
  const dBusqueda = useRetardo(busqueda)

  // Una sola lista paginada en el servidor (20 por página): análisis de cabeza y de concentrado juntos.
  const lista = usePaginaServidor<AnalisisListado>(
    p => materialApi.getAnalisisPagina({ ...p, q: dBusqueda, totales: 'au_concentrado,au_gr_x_ton' }), { dBusqueda })

  const [analisisEntrada, setAnalisisEntrada] = useState<number | null>(null)
  const [editAnalisis, setEditAnalisis] = useState<number | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [delId, setDelId] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loading = lista.cargando
  const error = lista.error || entradasError
  // Recarga todo (entradas + análisis) invalidando la caché.
  const refresh = () => { invalidateAnalisisCache(); invalidateEntradas(); reloadEntradas(); lista.recargar() }

  const filtrados = useMemo<AnalisisView[]>(() => lista.filas.map(a => {
    const esConc = a.id_material_concentrado != null && a.id_entrada == null
    const h = num(a.porcentaje_humedad)
    return {
      key: `a-${a.id}`, kind: esConc ? 'concentrado' : 'cabeza', tipoLabel: a.tipo_analisis || (esConc ? 'Concentrado' : 'Cabeza'),
      ref: esConc ? `Lote #${a.id_material_concentrado}` : `${a.mina ?? 'Entrada'} · #${a.id_entrada ?? '—'}`,
      refSub: a.fecha ? fmtDMY(a.fecha) : null,
      numero: a.numero_analisis,
      humedadPct: h <= 1 ? h * 100 : h,
      seco: a.toneladas_secas != null ? num(a.toneladas_secas) : null,
      auTotal: a.au_concentrado != null ? num(a.au_concentrado) : null,
      tenorReal: a.au_gr_x_ton != null ? num(a.au_gr_x_ton) : null,
      tenorFalso: a.au_falso != null ? num(a.au_falso) : null,
      estadoPago: esConc ? null : a.estado_pago,
      cabezaId: esConc ? undefined : a.id,
    }
  }), [lista.filas])

  // KPIs sobre todo el filtro (los suma el servidor, no la página).
  const totalAnalisis = lista.meta?.total ?? 0
  const totalAu = num(lista.totales?.au_concentrado)
  const avgTenor = totalAnalisis ? num(lista.totales?.au_gr_x_ton) / totalAnalisis : 0
  const sinAnalisis = entradas.filter(e => !num(e.tiene_analisis_cabeza))

  const confirmDelete = async () => {
    if (delId == null) return
    setDeleting(true)
    try { await materialApi.deleteAnalisis(delId); toast.success('Análisis borrado'); setDelId(null); refresh() }
    catch (e) { const { code, message } = apiError(e); toast.error(code ? (CODE_MSG[code] ?? message) : message); setDelId(null) }
    finally { setDeleting(false) }
  }

  const cols = canWrite ? 9 : 8

  return (
    <div className="page">
      <PageHeader title="Análisis y laboratorio" subtitle="Análisis de cabeza (material) y de concentrado (lotes) registrados en el backend." />
      {!canWrite && <ReadOnlyBanner />}

      <div className="grid grid--kpi" style={{ marginBottom: '1.25rem' }}>
        <KpiTile label="Análisis registrados" value={totalAnalisis} icon={<FlaskConical size={16} />} accent="brown" />
        <KpiTile label="Entradas sin análisis" value={sinAnalisis.length} accent="rose" />
        <KpiTile label="Au total (g)" value={totalAu.toFixed(1)} accent="emerald" />
        <KpiTile label="Tenor Au prom." value={`${avgTenor.toFixed(1)} gr/t`} accent="amber" />
      </div>

      <Card title={`Análisis (${lista.meta?.total ?? 0})`}
        actions={canWrite && <Button size="sm" icon={<Plus size={15} />} onClick={() => setPickerOpen(true)}>Nuevo análisis</Button>}>
        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input className="field__input" placeholder="Buscar por N.° análisis, tipo, mina, minero o lote…"
            value={busqueda} onChange={e => setBusqueda(e.target.value)} style={{ maxWidth: '22rem' }} />
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tipo / Referencia</th>
                <th>N.° Análisis</th>
                <th style={{ textAlign: 'right' }}>Humedad</th>
                <th style={{ textAlign: 'right' }}>Seco (t)</th>
                <th style={{ textAlign: 'right' }}>Au total (g)</th>
                <th style={{ textAlign: 'right' }}>Tenor real</th>
                <th style={{ textAlign: 'right' }}>Tenor falso</th>
                <th>Estado pago</th>
                {canWrite && <th></th>}
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={cols} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>Cargando…</td></tr>
              : error ? <tr><td colSpan={cols} style={{ textAlign: 'center', padding: '2rem', color: 'var(--rose-600)' }}>{error} · <button onClick={refresh} style={{ background: 'none', border: 'none', color: 'var(--amber-700)', textDecoration: 'underline', cursor: 'pointer' }}>Reintentar</button></td></tr>
              : filtrados.length === 0 ? <tr><td colSpan={cols} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>Sin registros</td></tr>
              : filtrados.map(v => {
                const badgeStyle = v.kind === 'concentrado'
                  ? { background: '#d1fae5', color: '#065f46' }
                  : { background: '#e0f2fe', color: '#0c4a6e' }
                return (
                  <tr key={v.key}>
                    <td>
                      <span className="badge" style={{ ...badgeStyle, fontWeight: 700, textTransform: 'capitalize' }}>{v.tipoLabel}</span>
                      <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 2 }}>{v.ref}</div>
                      {v.refSub && <div style={{ fontSize: '0.6rem', color: 'var(--text-faint)' }}>{v.refSub}</div>}
                    </td>
                    <td style={{ fontWeight: 700 }} className="mono">{v.numero}</td>
                    <td style={{ textAlign: 'right' }} className="mono">{v.humedadPct != null ? `${v.humedadPct.toFixed(1)}%` : '—'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }} className="mono">{v.seco != null ? v.seco.toFixed(4) : '—'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--amber-800)' }} className="mono">{v.auTotal != null ? v.auTotal.toFixed(2) : '—'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: 'var(--amber-700)' }} className="mono">{v.tenorReal != null ? v.tenorReal.toFixed(2) : '—'}</td>
                    <td style={{ textAlign: 'right' }} className="mono">{v.tenorFalso != null ? v.tenorFalso.toFixed(2) : '—'}</td>
                    <td>{v.estadoPago != null
                      ? <span className={`badge badge--${v.estadoPago === 'pagado' ? 'success' : v.estadoPago === 'pendiente' ? 'warning' : 'neutral'}`}>{v.estadoPago === 'pagado' ? 'Pagado' : v.estadoPago === 'pendiente' ? 'Pendiente' : 'N/A'}</span>
                      : <span className="badge badge--neutral">N/A</span>}</td>
                    {canWrite && (
                      <td>
                        {v.kind === 'cabeza' && v.cabezaId != null && (
                          <div className="row" style={{ gap: 4 }}>
                            <Button aria-label="Editar" variant="secondary" size="sm" icon={<Pencil size={14} />} onClick={() => setEditAnalisis(v.cabezaId!)} />
                            <Button aria-label="Eliminar" variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={() => setDelId(v.cabezaId!)} />
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {lista.mostrar && <Pagination {...lista.props} />}
      </Card>

      {/* Picker: elegir entrada sin análisis para registrar cabeza */}
      <Modal open={pickerOpen} title="Elegir entrada para el análisis" onClose={() => setPickerOpen(false)}
        footer={<Button variant="secondary" onClick={() => setPickerOpen(false)}>Cerrar</Button>}>
        {sinAnalisis.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '1.5rem 0' }}>Todas las entradas ya tienen análisis de cabeza.</p>
        ) : (
          <div className="table-wrap" style={{ maxHeight: '18rem' }}>
            <table className="data-table" style={{ fontSize: 'var(--fs-sm)' }}>
              <thead><tr><th>N.° Vol.</th><th>Mina</th><th>Fecha</th><th style={{ textAlign: 'right' }}>T. Húm.</th></tr></thead>
              <tbody>
                {sinAnalisis.map(m => (
                  <tr key={m.id} style={{ cursor: 'pointer' }} onClick={() => { setPickerOpen(false); setAnalisisEntrada(m.id) }}>
                    <td className="mono">{m.numero_volqueta}</td>
                    <td style={{ fontWeight: 600 }}>{m.mina ?? '—'}</td>
                    <td>{fmtDMY(m.fecha_llegada)}</td>
                    <td style={{ textAlign: 'right' }} className="mono">{num(m.peso_llegada_planta).toFixed(3)} t</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      <AnalisisCabezaModal idEntrada={analisisEntrada} onClose={() => setAnalisisEntrada(null)} onSaved={refresh} />
      <EditAnalisisModal id={editAnalisis} onClose={() => setEditAnalisis(null)} onSaved={refresh} />
      <ConfirmDeleteModal open={delId != null} title="Borrar análisis" itemLabel="este análisis"
        loading={deleting} onCancel={() => setDelId(null)} onConfirm={confirmDelete} />
    </div>
  )
}
