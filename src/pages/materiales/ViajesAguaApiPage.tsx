import { useTabParam } from '@/hooks/useTabParam'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, Droplets, HandCoins, ImageIcon, Pencil, Plus, RefreshCw, X } from 'lucide-react'
import { Button, Card, Input, KpiTile, Modal, Pagination, useToast } from '@/components/ui'
import { usePaginado } from '@/hooks/usePaginado'
import { PageHeader, ReadOnlyBanner } from '@/components/common/Page'
import { DuenoSelect } from '@/components/common/CatalogSelectors'
import { useCanWrite } from '@/hooks/usePermissions'
import { apiError } from '@/api/client'
import { formatCOP, formatDate, todayISO } from '@/utils/format'
import { periodoDe, moverPeriodo, semanaALunes, fechaASemana, UNIDAD, type ModoPeriodo } from '@/utils/periodo'
import { materialApi, num, type AguaReporteMensual, type AguaViaje } from '@/api/material'
import { PagoAguaTab } from './PagoAguaApiPage'

const cop = formatCOP

// ── Helpers ───────────────────────────────────────────────────
function duenoLabel(nombre: string | null, alias: string | null): string {
  if (!nombre) return '—'
  return alias && alias !== nombre ? `${nombre} (${alias})` : nombre
}

type PageTab = 'conductores' | 'registros' | 'pago-agua'

interface FormReg { id_dueno: number | ''; fecha: string; valor_viaje: string; cantidad_viajes: string; acpm: string }
const emptyReg = (): FormReg => ({ id_dueno: '', fecha: todayISO(), valor_viaje: '', cantidad_viajes: '1', acpm: '0' })

export function ViajesAguaApiPage() {
  const canWrite = useCanWrite('materiales')
  const toast = useToast()

  // Período seleccionado: semana, mes o año (ref = cualquier día dentro del período)
  const hoy = todayISO()
  const [modo, setModo] = useState<ModoPeriodo>('mes')
  const [ref, setRef] = useState<string>(hoy)
  const periodo = periodoDe(modo, ref)
  const esActual = hoy >= periodo.desde && hoy <= periodo.hasta
  const hayMasReciente = periodoDe(modo, moverPeriodo(modo, ref, 1)).desde <= hoy // no se navega al futuro
  const unidad = UNIDAD[modo]

  const [tab, setTab] = useTabParam<PageTab>(['conductores', 'registros', 'pago-agua'])
  const [fDueno, setFDueno] = useState('')
  const [fEstadoPago, setFEstadoPago] = useState('todos')
  const [expanded, setExpanded] = useState<Set<number>>(new Set())

  // Reporte mensual (agrupado por dueño con arrastre de saldo)
  const [reporte, setReporte] = useState<AguaReporteMensual | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Registro modal
  const [regOpen, setRegOpen] = useState(false)
  const [editReg, setEditReg] = useState<AguaViaje | null>(null)
  const [loadingEdit, setLoadingEdit] = useState(false)
  const [formReg, setFormReg] = useState<FormReg>(emptyReg)
  const [savingReg, setSavingReg] = useState(false)
  // Foto del comprobante (solo al crear). Se sube al servidor como archivo.
  const [foto, setFoto] = useState<File | null>(null)
  const [fotoPreview, setFotoPreview] = useState<string | null>(null)
  const setFotoFile = (file: File | null) => {
    setFotoPreview(prev => { if (prev) URL.revokeObjectURL(prev); return file ? URL.createObjectURL(file) : null })
    setFoto(file)
  }

  const load = useCallback(() => {
    setLoading(true); setError(null)
    materialApi.getAguaReporteMensual({ desde: periodo.desde, hasta: periodo.hasta })
      .then(setReporte).catch(e => setError(apiError(e).message)).finally(() => setLoading(false))
  }, [periodo.desde, periodo.hasta])
  useEffect(() => { load() }, [load])

  const shift = (delta: number) => setRef(moverPeriodo(modo, ref, delta))

  const toggleExpand = (id: number) =>
    setExpanded(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })

  const duenos = reporte?.duenos ?? []

  // KPIs del período
  const totalViajes = duenos.reduce((s, d) => s + (Number(d.resumen.total_viajes) || 0), 0)
  const totalNeto = duenos.reduce((s, d) => s + num(d.resumen.neto_mes), 0)
  const totalSaldo = duenos.reduce((s, d) => s + num(d.resumen.saldo_fin), 0)

  // Lista plana (para "Todos los registros"), con el dueño de su grupo
  const registrosPlanos = useMemo(() => {
    const filas = duenos.flatMap(d => d.viajes.map(v => ({ ...v, dueno: d.dueno, alias: d.alias })))
    return filas.sort((a, b) => (b.fecha ?? '').slice(0, 10).localeCompare((a.fecha ?? '').slice(0, 10)))
  }, [duenos])

  const pag = usePaginado(registrosPlanos)

  // Filtro de la vista por conductor
  const conductoresFiltrados = duenos.filter(d => {
    if (fDueno && String(d.id_dueno) !== fDueno) return false
    const saldo = num(d.resumen.saldo_fin)
    const arrastre = num(d.resumen.saldo_inicio) // deuda no pagada de meses anteriores
    if (fEstadoPago === 'pagado' && saldo > 0.01) return false
    if (fEstadoPago === 'pendiente' && saldo <= 0.01) return false
    if (fEstadoPago === 'arrastre' && arrastre <= 0.01) return false
    return true
  })

  // ── Registros CRUD ──────────────────────────────────────
  const abrirNuevo = () => { setEditReg(null); setFormReg(emptyReg()); setFotoFile(null); setRegOpen(true) }
  const abrirEdit = async (id: number) => {
    setLoadingEdit(true)
    try {
      const v = await materialApi.getAgua(id)
      setEditReg(v)
      setFotoFile(null)
      setFormReg({
        id_dueno: v.id_dueno_volqueta ?? '', fecha: (v.fecha ?? '').slice(0, 10) || todayISO(),
        valor_viaje: String(num(v.valor_viaje)), cantidad_viajes: String(v.cantidad_viajes ?? 1), acpm: String(num(v.acpm)),
      })
      setRegOpen(true)
    } catch (e) { toast.error(apiError(e).message) } finally { setLoadingEdit(false) }
  }

  const previewNeto = (Number(formReg.valor_viaje) || 0) * (Number(formReg.cantidad_viajes) || 0) - (Number(formReg.acpm) || 0)
  // Al editar no se exige el dueño (no se cambia); al crear sí es obligatorio.
  const regValido = (editReg != null || formReg.id_dueno !== '') && Number(formReg.valor_viaje) > 0 && Number(formReg.cantidad_viajes) > 0

  const guardarReg = async () => {
    if (!regValido) { toast.error('Completa vehículo, valor y cantidad de viajes'); return }
    setSavingReg(true)
    try {
      if (editReg) {
        // No se cambia el vehículo ni el comprobante al editar.
        await materialApi.updateAgua(editReg.id, {
          fecha: formReg.fecha, valor_viaje: Number(formReg.valor_viaje),
          cantidad_viajes: Number(formReg.cantidad_viajes), acpm: Number(formReg.acpm) || 0,
        })
        toast.success('Registro actualizado')
      } else {
        // Alta con multipart: campos + foto del comprobante (el servidor genera la URL).
        const fd = new FormData()
        fd.append('id_dueno_volqueta', String(Number(formReg.id_dueno)))
        fd.append('fecha', formReg.fecha)
        fd.append('valor_viaje', String(Number(formReg.valor_viaje)))
        fd.append('cantidad_viajes', String(Number(formReg.cantidad_viajes)))
        fd.append('acpm', String(Number(formReg.acpm) || 0))
        if (foto) fd.append('comprobante', foto)
        await materialApi.createAgua(fd)
        toast.success('Viaje de agua registrado')
      }
      setRegOpen(false); setEditReg(null); setFotoFile(null); load()
    } catch (e) { toast.error(apiError(e).message) } finally { setSavingReg(false) }
  }

  // ── Render ────────────────────────────────────────────────
  return (
    <div className="page">
      <PageHeader
        title="Viajes de agua"
        subtitle={`${periodo.label} · ${duenos.length} conductores · ${totalViajes} viajes · Neto: ${cop(totalNeto)}`}
        actions={canWrite && <Button icon={<Plus size={18} />} onClick={abrirNuevo}>Registrar viaje</Button>}
      />
      {!canWrite && <ReadOnlyBanner />}

      {/* "Pago de agua" trae sus propios KPIs: no duplicarlos. */}
      {tab !== 'pago-agua' && (
        <div className="grid grid--kpi" style={{ marginBottom: '1.25rem' }}>
          <KpiTile label="Conductores"     value={duenos.length} icon={<Droplets size={16} />} accent="emerald" />
          <KpiTile label="Viajes totales"  value={totalViajes}                                  accent="green" />
          <KpiTile label="Neto acumulado"  value={cop(totalNeto)}                               accent="brown" />
          <KpiTile label="Saldo pendiente" value={cop(totalSaldo)}                              accent="rose" />
        </div>
      )}

      <div className="segment" role="tablist" style={{ marginBottom: 18 }}>
        <button role="tab" aria-selected={tab === 'conductores'}
          className={`segment__btn ${tab === 'conductores' ? 'segment__btn--active' : ''}`}
          onClick={() => setTab('conductores')}>Por conductor</button>
        <button role="tab" aria-selected={tab === 'registros'}
          className={`segment__btn ${tab === 'registros' ? 'segment__btn--active' : ''}`}
          onClick={() => setTab('registros')}>Todos los registros</button>
        <button role="tab" aria-selected={tab === 'pago-agua'}
          className={`segment__btn ${tab === 'pago-agua' ? 'segment__btn--active' : ''}`}
          onClick={() => setTab('pago-agua')}>Pago de agua</button>
      </div>

      {/* Navegador de mes + filtros (compartido por "Por conductor" y "Todos los registros"; Pago de agua tiene su propio filtro de mes por dueño) */}
      {tab !== 'pago-agua' && (
      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1rem', padding: '0.75rem 1rem', background: '#fafaf9', border: '1px solid #e5e7eb', borderRadius: 'var(--radius-md)' }}>
        <div className="segment" role="group" aria-label="Tipo de período">
          {(['semana', 'mes', 'anio'] as ModoPeriodo[]).map(m => (
            <button key={m} type="button" aria-pressed={modo === m}
              className={`segment__btn ${modo === m ? 'segment__btn--active' : ''}`}
              onClick={() => { setModo(m); if (ref > hoy) setRef(hoy) }}>{m === 'anio' ? 'Año' : m === 'mes' ? 'Mes' : 'Semana'}</button>
          ))}
        </div>
        <span style={{ fontWeight: 700, fontSize: 'var(--fs-md)' }}>
          {periodo.label}{esActual && <span className="badge badge--warning" style={{ marginLeft: '0.5rem' }}>{modo === 'semana' ? 'Semana actual' : modo === 'mes' ? 'Mes actual' : 'Año actual'}</span>}
        </span>
        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
          <button type="button" onClick={() => shift(-1)} title={`Anterior (${unidad})`} aria-label={`Ir al ${unidad} anterior`}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, border: '1px solid var(--border-default)', borderRadius: 'var(--radius-md)', background: '#fff', cursor: 'pointer', color: 'var(--text)' }}>
            <ChevronLeft size={18} />
          </button>
          {modo === 'mes' && <input className="field__input" type="month" aria-label="Elegir mes" value={ref.slice(0, 7)} max={hoy.slice(0, 7)} onChange={e => { if (e.target.value) setRef(`${e.target.value}-01`) }} style={{ maxWidth: '10rem' }} />}
          {modo === 'semana' && <input className="field__input" type="week" aria-label="Elegir semana" value={fechaASemana(ref)} max={fechaASemana(hoy)} onChange={e => { const l = semanaALunes(e.target.value); if (l) setRef(l) }} style={{ maxWidth: '11rem' }} />}
          {modo === 'anio' && <input className="field__input" type="number" aria-label="Elegir año" value={ref.slice(0, 4)} min={2000} max={Number(hoy.slice(0, 4))} onChange={e => { const y = Number(e.target.value); if (y >= 2000 && y <= Number(hoy.slice(0, 4))) setRef(`${y}-01-01`) }} style={{ maxWidth: '6.5rem' }} />}
          <button type="button" onClick={() => shift(1)} disabled={!hayMasReciente} title={`Siguiente (${unidad})`} aria-label={`Ir al ${unidad} siguiente`}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, border: '1px solid var(--border-default)', borderRadius: 'var(--radius-md)', background: '#fff', cursor: !hayMasReciente ? 'not-allowed' : 'pointer', color: !hayMasReciente ? 'var(--text-faint)' : 'var(--text)' }}>
            <ChevronRight size={18} />
          </button>
          {!esActual && <button type="button" onClick={() => setRef(hoy)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 'var(--fs-sm)', color: 'var(--amber-700)', textDecoration: 'underline' }}>Hoy</button>}
        </div>
        {tab === 'conductores' && (
          <>
            <div style={{ width: 1, height: 30, background: '#e5e7eb' }} />
            <select className="field__input" style={{ minWidth: '11rem' }} value={fDueno} onChange={e => setFDueno(e.target.value)}>
              <option value="">Todos los conductores</option>
              {duenos.map(d => <option key={d.id_dueno} value={String(d.id_dueno)}>{duenoLabel(d.dueno, d.alias)}</option>)}
            </select>
            <div className="segment">
              {([['todos', 'Todos'], ['pendiente', 'Por pagar'], ['pagado', 'Pagado'], ['arrastre', 'Con arrastre']] as [string, string][]).map(([k, l]) => (
                <button key={k} className={`segment__btn ${fEstadoPago === k ? 'segment__btn--active' : ''}`} onClick={() => setFEstadoPago(k)}>{l}</button>
              ))}
            </div>
          </>
        )}
        <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={load} style={{ marginLeft: 'auto' }}>Refrescar</Button>
      </div>
      )}

      {/* ── Tab: Pago de agua (cuentas reales por dueño, abonos en cascada) ── */}
      {tab === 'pago-agua' && <PagoAguaTab />}

      {/* ── Tab: Por conductor (mensual, estilo Mulas) ── */}
      {tab === 'conductores' && (
        loading ? (
          <Card><p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2.5rem 0' }}>Cargando…</p></Card>
        ) : error ? (
          <Card><p style={{ textAlign: 'center', color: 'var(--rose-600)', padding: '2.5rem 0' }}>
            {error} · <button onClick={load} style={{ background: 'none', border: 'none', color: 'var(--amber-700)', textDecoration: 'underline', cursor: 'pointer' }}>Reintentar</button>
          </p></Card>
        ) : conductoresFiltrados.length === 0 ? (
          <Card title={periodo.label}>
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0' }}>Sin actividad en {periodo.label}.</p>
          </Card>
        ) : conductoresFiltrados.map(d => {
          const rs = d.resumen
          const saldoInicio = num(rs.saldo_inicio)
          const neto = num(rs.neto_mes)
          const abonado = num(rs.abonado)
          const saldo = num(rs.saldo_fin)
          const isOpen = expanded.has(d.id_dueno)
          const semaforo = saldo <= 0.01 ? '#16a34a' : abonado === 0 ? '#dc2626' : '#f59e0b'
          const pct = neto > 0 ? Math.min(abonado / neto, 1) : (abonado > 0 ? 1 : 0)
          return (
            <div key={d.id_dueno} style={{ border: '1px solid #e5e7eb', borderRadius: 'var(--radius-lg)', marginBottom: '0.85rem', overflow: 'hidden', background: '#fff' }}>
              {/* Cabecera colapsada */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.7rem 1rem', flexWrap: 'wrap', cursor: 'pointer', background: isOpen ? '#fafaf9' : '#fff' }}
                onClick={() => toggleExpand(d.id_dueno)}>
                <span style={{ width: 12, height: 12, borderRadius: '50%', background: semaforo, flexShrink: 0 }} title={saldo <= 0.01 ? 'Pagado' : abonado === 0 ? 'Sin abonos' : 'Abono parcial'} />
                <span style={{ fontWeight: 800, fontSize: 'var(--fs-md)' }}>{duenoLabel(d.dueno, d.alias)}</span>
                <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{rs.total_viajes} viajes</span>

                <div style={{ marginLeft: 'auto', display: 'flex', gap: '1.1rem', alignItems: 'center', flexWrap: 'wrap', fontSize: 'var(--fs-xs)' }}>
                  {saldoInicio > 0.01 && (
                    <span className="badge badge--warning" title="Deuda arrastrada de períodos anteriores, aún sin pagar" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <AlertTriangle size={12} /> Arrastra {cop(saldoInicio)}
                    </span>
                  )}
                  {saldoInicio < -0.01 && <span style={{ color: '#15803d' }}>A favor <strong>{cop(Math.abs(saldoInicio))}</strong></span>}
                  <span>Neto {unidad} <strong>{cop(neto)}</strong></span>
                  <span style={{ color: '#15803d' }}>Abonado <strong>{cop(abonado)}</strong></span>
                  <div style={{ minWidth: 110 }}>
                    <div style={{ height: 7, background: '#e5e7eb', borderRadius: 99, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${Math.min(pct * 100, 100)}%`, background: pct >= 1 ? '#16a34a' : '#f59e0b', borderRadius: 99, transition: 'width .3s' }} />
                    </div>
                  </div>
                  <span style={{ fontWeight: 800, color: saldo > 0 ? '#b45309' : saldo < 0 ? '#15803d' : 'var(--text-muted)', minWidth: 96, textAlign: 'right' }} className="mono">
                    {saldo === 0 ? 'Saldado' : cop(Math.abs(saldo))}
                    <div style={{ fontSize: '0.6rem', fontWeight: 500 }}>{saldo > 0 ? 'por pagar' : saldo < 0 ? 'a favor' : ''}</div>
                  </span>
                  {canWrite && (
                    <span onClick={e => e.stopPropagation()}>
                      <Button size="sm" icon={<HandCoins size={13} />} onClick={() => setTab('pago-agua')}>Abonar</Button>
                    </span>
                  )}
                  {isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                </div>
              </div>

              {isOpen && (() => {
                return (
                <div style={{ borderTop: '1px solid #e5e7eb', padding: '0.75rem 1rem', background: '#fafaf9' }}>
                  <h4 style={{ margin: '0 0 0.5rem', fontSize: 'var(--fs-sm)' }}>Viajes del período ({d.viajes.length})</h4>
                    d.viajes.length === 0 ? <em style={{ color: 'var(--text-faint)', fontSize: 'var(--fs-sm)' }}>Sin viajes.</em> : (
                    <div className="table-wrap">
                      <table className="data-table" style={{ fontSize: 'var(--fs-sm)' }}>
                        <thead><tr>
                          <th>Fecha</th>
                          <th style={{ textAlign: 'right' }}>Viajes</th>
                          <th style={{ textAlign: 'right' }}>$/viaje</th>
                          <th style={{ textAlign: 'right' }}>Bruto</th>
                          <th style={{ textAlign: 'right' }}>ACPM</th>
                          <th style={{ textAlign: 'right' }}>Neto</th>
                          {canWrite && <th></th>}
                        </tr></thead>
                        <tbody>
                          {d.viajes.map(v => {
                            const acpm = num(v.acpm)
                            return (
                              <tr key={v.id} style={acpm > 0 ? { background: 'var(--amber-50)' } : undefined}>
                                <td style={{ whiteSpace: 'nowrap' }}>{formatDate(v.fecha)}</td>
                                <td style={{ textAlign: 'right' }} className="mono">{v.cantidad_viajes}</td>
                                <td style={{ textAlign: 'right' }} className="mono">{cop(num(v.valor_viaje))}</td>
                                <td style={{ textAlign: 'right' }} className="mono">{cop(num(v.bruto))}</td>
                                <td style={{ textAlign: 'right' }} className="mono">{acpm > 0 ? <span style={{ color: 'var(--amber-700)' }}>- {cop(acpm)}</span> : '—'}</td>
                                <td style={{ textAlign: 'right', fontWeight: 700 }} className="mono">{cop(num(v.neto))}</td>
                                {canWrite && (
                                  <td><Button aria-label="Editar" variant="secondary" size="sm" icon={<Pencil size={12} />} disabled={loadingEdit} onClick={() => abrirEdit(v.id)} /></td>
                                )}
                              </tr>
                            )
                          })}
                        </tbody>
                        <tfoot>
                          <tr style={{ fontWeight: 700 }}>
                            <td>Total</td>
                            <td style={{ textAlign: 'right' }} className="mono">{rs.total_viajes}</td>
                            <td />
                            <td style={{ textAlign: 'right' }} className="mono">{cop(num(rs.bruto))}</td>
                            <td style={{ textAlign: 'right' }} className="mono">- {cop(num(rs.acpm))}</td>
                            <td style={{ textAlign: 'right' }} className="mono">{cop(neto)}</td>
                            {canWrite && <td />}
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                    )

                  {/* Resumen del período (arrastre) */}
                  <div className="callout" style={{ marginTop: '0.75rem', display: 'flex', gap: '1.5rem', alignItems: 'center', flexWrap: 'wrap', fontSize: 'var(--fs-sm)' }}>
                    {saldoInicio !== 0 && <span style={saldoInicio > 0 ? { color: 'var(--rose-700)', fontWeight: 700 } : undefined}>Saldo inicio: <strong>{cop(Math.abs(saldoInicio))}</strong> {saldoInicio > 0 ? '(arrastrado de meses anteriores)' : '(a favor)'}</span>}
                    <span>+ Neto {unidad}: <strong style={{ color: 'var(--green-700)' }}>{cop(neto)}</strong></span>
                    {abonado > 0 && <span>− Abonado: <strong>{cop(abonado)}</strong></span>}
                    <span style={{ fontWeight: 800, color: saldo > 0 ? 'var(--rose-700)' : 'var(--text-muted)' }}>= Saldo fin: {cop(saldo)}</span>
                    {canWrite && <Button size="sm" icon={<HandCoins size={13} />} onClick={() => setTab('pago-agua')} style={{ marginLeft: 'auto' }}>Ir a pago de agua</Button>}
                  </div>
                </div>
                )
              })()}
            </div>
          )
        })
      )}

      {/* ── Tab: Todos los registros ── */}
      {tab === 'registros' && (
        <Card title={`Todos los registros — ${periodo.label} (${registrosPlanos.length})`}>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Conductor</th><th>Fecha</th>
                  <th style={{ textAlign: 'right' }}>Viajes</th>
                  <th style={{ textAlign: 'right' }}>$/viaje</th>
                  <th style={{ textAlign: 'right' }}>Bruto</th>
                  <th style={{ textAlign: 'right' }}>ACPM</th>
                  <th style={{ textAlign: 'right' }}>Neto</th>
                  {canWrite && <th></th>}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={canWrite ? 8 : 7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>Cargando…</td></tr>
                ) : error ? (
                  <tr><td colSpan={canWrite ? 8 : 7} style={{ textAlign: 'center', color: 'var(--rose-600)', padding: '2rem' }}>{error} · <button onClick={load} style={{ background: 'none', border: 'none', color: 'var(--amber-700)', textDecoration: 'underline', cursor: 'pointer' }}>Reintentar</button></td></tr>
                ) : registrosPlanos.length === 0 ? (
                  <tr><td colSpan={canWrite ? 8 : 7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>Sin registros</td></tr>
                ) : pag.filas.map(v => {
                  const acpm = num(v.acpm)
                  return (
                    <tr key={v.id} style={acpm > 0 ? { background: 'var(--amber-50)' } : undefined}>
                      <td style={{ fontWeight: 600 }}>{duenoLabel(v.dueno, v.alias)}</td>
                      <td>{formatDate(v.fecha)}</td>
                      <td style={{ textAlign: 'right' }} className="mono">{v.cantidad_viajes}</td>
                      <td style={{ textAlign: 'right' }} className="mono">{cop(num(v.valor_viaje))}</td>
                      <td style={{ textAlign: 'right' }} className="mono">{cop(num(v.bruto))}</td>
                      <td style={{ textAlign: 'right' }} className="mono">{acpm > 0 ? <span style={{ color: 'var(--amber-700)' }}>- {cop(acpm)}</span> : '—'}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }} className="mono">{cop(num(v.neto))}</td>
                      {canWrite && (
                        <td><Button aria-label="Editar" variant="secondary" size="sm" icon={<Pencil size={13} />} disabled={loadingEdit} onClick={() => abrirEdit(v.id)} /></td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
              {!loading && !error && registrosPlanos.length > 0 && (
                <tfoot>
                  <tr style={{ fontWeight: 700 }}>
                    <td colSpan={4}>Total</td>
                    <td style={{ textAlign: 'right' }} className="mono">{cop(registrosPlanos.reduce((s, v) => s + num(v.bruto), 0))}</td>
                    <td style={{ textAlign: 'right' }} className="mono">- {cop(registrosPlanos.reduce((s, v) => s + num(v.acpm), 0))}</td>
                    <td style={{ textAlign: 'right' }} className="mono">{cop(totalNeto)}</td>
                    {canWrite && <td />}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          {pag.mostrar && <Pagination {...pag.props} />}
        </Card>
      )}

      {/* ── Modal: Registrar / Editar viaje ── */}
      <Modal open={regOpen} title={editReg ? 'Editar registro de agua' : 'Registrar viaje de agua'}
        onClose={() => { setRegOpen(false); setEditReg(null); setFotoFile(null) }}
        footer={<>
          <Button variant="secondary" onClick={() => { setRegOpen(false); setEditReg(null); setFotoFile(null) }}>Cancelar</Button>
          <Button onClick={guardarReg} disabled={savingReg || !regValido}>{savingReg ? 'Guardando…' : 'Guardar'}</Button>
        </>}>
        <div className="grid grid--form">
          <DuenoSelect label="Dueño / Transportador" required disabled={!!editReg}
            value={formReg.id_dueno} onChange={v => setFormReg(f => ({ ...f, id_dueno: v }))} />
          <Input label="Fecha" type="date" required value={formReg.fecha} onChange={e => setFormReg(f => ({ ...f, fecha: e.target.value }))} />
          <Input label="Valor por viaje" type="number" mono placeholder="130000" required
            value={formReg.valor_viaje} onChange={e => setFormReg(f => ({ ...f, valor_viaje: e.target.value }))} />
          <Input label="Cantidad de viajes" type="number" mono min="1" required
            value={formReg.cantidad_viajes} onChange={e => setFormReg(f => ({ ...f, cantidad_viajes: e.target.value }))} />
          <Input label="Adelanto ACPM" type="number" mono placeholder="0"
            value={formReg.acpm} onChange={e => setFormReg(f => ({ ...f, acpm: e.target.value }))} helper="Dejar en 0 si no aplica" />
          {!editReg && (
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label className="field__label">Comprobante (foto)</label>
              {fotoPreview ? (
                <div style={{ position: 'relative', display: 'inline-block' }}>
                  <img src={fotoPreview} alt="comprobante" style={{ maxHeight: 130, maxWidth: '100%', borderRadius: 6, border: '1px solid var(--border)', display: 'block' }} />
                  <button type="button" onClick={() => setFotoFile(null)}
                    style={{ position: 'absolute', top: 4, right: 4, background: 'rgba(0,0,0,0.55)', border: 'none', borderRadius: '50%', width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff' }}>
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.45rem 0.85rem', border: '1px dashed var(--border)', borderRadius: 6, cursor: 'pointer', fontSize: 'var(--fs-sm)', color: 'var(--text-muted)' }}>
                  <ImageIcon size={15} /> Adjuntar foto
                  <input type="file" accept="image/*" capture="environment" style={{ display: 'none' }}
                    onChange={e => setFotoFile(e.target.files?.[0] ?? null)} />
                </label>
              )}
              <span className="field__helper">La foto se sube al servidor; el enlace se genera allí (opcional).</span>
            </div>
          )}
        </div>
        {Number(formReg.valor_viaje) > 0 && Number(formReg.cantidad_viajes) > 0 && (
          <div className="callout" style={{ marginTop: '1rem' }}>
            <Droplets size={14} style={{ marginRight: '0.4rem', verticalAlign: 'middle' }} />
            {cop(Number(formReg.valor_viaje))} × {formReg.cantidad_viajes}
            {Number(formReg.acpm) > 0 ? ` − ${cop(Number(formReg.acpm))} ACPM` : ''} = <strong>{cop(previewNeto)}</strong>
          </div>
        )}
      </Modal>
    </div>
  )
}
