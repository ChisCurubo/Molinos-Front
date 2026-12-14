import { useTabParam } from '@/hooks/useTabParam'
import { useSoloUna } from '@/hooks/useSoloUna'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Banknote, HandCoins, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, Card, Input, Modal, Pagination, Select, useToast, useConfirm } from '@/components/ui'
import { usePaginado } from '@/hooks/usePaginado'
import { PageHeader, ReadOnlyBanner } from '@/components/common/Page'
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal'
import { CuentaBancariaSelect } from '@/components/common/CatalogSelectors'
import { ComprobanteInput } from '@/components/common/ComprobanteInput'
import { useCanWrite } from '@/hooks/usePermissions'
import { apiError } from '@/api/client'
import { materialApi, num, type ViajeDisponibleMula } from '@/api/material'
import { formatCOP, formatDate, todayISO } from '@/utils/format'
import { pagosApi, type Proveedor, type ProveedorPayload, type ProveedoresFiltro, type CategoriaProveedor } from '@/api/pagos'
import {
  pagosMulasApi,
  type MulaDespacho, type MulaDetalle, type AbonoMula, type MetodoPagoMula,
} from '@/api/pagosMulas'
import { ComprobanteLink, METODO_LABEL } from './pagoMulas/comun'
import { esPendiente, pendiente, porProveedor, repartir, sobrante, viajeLabel, type GrupoProveedor } from './pagoMulas/agrupar'
import { PorPagarTab } from './pagoMulas/PorPagarTab'
import { PagadasTab } from './pagoMulas/PagadasTab'
import { PorProveedorTab } from './pagoMulas/PorProveedorTab'
import { TodosTab } from './pagoMulas/TodosTab'

const cop = formatCOP

const METODO_OPTS: { value: MetodoPagoMula; label: string }[] = [
  { value: 'transferencia',     label: 'Transferencia' },
  { value: 'nequi',             label: 'Nequi' },
  { value: 'consignacion',      label: 'Consignación' },
  { value: 'efectivo',          label: 'Efectivo' },
  { value: 'descuento_nomina',  label: 'Descuento de nómina' },
  { value: 'otro',              label: 'Otro' },
]
interface AbonoForm { valor: string; fecha_abono: string; metodo_pago: MetodoPagoMula; comprobante: File | null; id_cuenta_bancaria: number | '' }
const emptyAbono = (valor = ''): AbonoForm => ({ valor, fecha_abono: todayISO(), metodo_pago: 'transferencia', comprobante: null, id_cuenta_bancaria: '' })

interface EditAbonoForm extends AbonoForm { observaciones: string }
const emptyEditAbono = (): EditAbonoForm => ({ ...emptyAbono(), observaciones: '' })

interface DespachoForm {
  id_proveedor: number | ''
  valor: string
  fecha: string
  id_viaje: string
  concepto: string
  factura_num: string
  foto_factura_url: string
  retencion_fuente_manual: string
}
const emptyDespacho = (idProveedor: number | '' = ''): DespachoForm => ({
  id_proveedor: idProveedor, valor: '', fecha: todayISO(),
  id_viaje: '', concepto: '', factura_num: '', foto_factura_url: '', retencion_fuente_manual: '',
})

// ── Catálogo de proveedores (fetch local, sin caché compartida: solo esta página lo usa) ──
function useProveedores(filtro?: ProveedoresFiltro) {
  const [data, setData] = useState<Proveedor[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(() => {
    setLoading(true); setError(null)
    pagosApi.getProveedores(filtro)
      .then(r => setData(Array.isArray(r) ? r : []))
      .catch(e => setError(apiError(e).message))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtro?.id_categoria, filtro?.estado, filtro?.q])
  useEffect(() => { load() }, [load])
  return { data, loading, error, reload: load }
}

function useCategoriasProveedor() {
  const [data, setData] = useState<CategoriaProveedor[]>([])
  useEffect(() => { pagosApi.getCategoriasProveedor().then(r => setData(Array.isArray(r) ? r : [])).catch(() => {}) }, [])
  return data
}

function proveedorLabel(p: Proveedor) { return p.alias && p.alias !== p.nombre ? `${p.nombre} (${p.alias})` : p.nombre }

function ProveedorSelect({ label = 'Proveedor', value, onChange, placeholder = '— Seleccionar proveedor —', required, disabled }: {
  label?: string; value: number | ''; onChange: (id: number | '') => void; placeholder?: string; required?: boolean; disabled?: boolean
}) {
  const { data, loading, error } = useProveedores()
  return (
    <Select
      label={label} required={required} disabled={disabled || loading}
      value={value === '' ? '' : String(value)}
      onChange={e => { const v = e.target.value; onChange(v === '' ? '' : Number(v)) }}
      placeholder={loading ? 'Cargando…' : placeholder}
      error={error ?? undefined}
      options={data.map(p => ({ value: String(p.id), label: proveedorLabel(p) }))}
    />
  )
}

// ── Selector de viaje disponible para despachar (GET /material/viajes/disponibles-mula) ──
// Solo lista viajes `almacenado` con líneas cargadas. Al crear un despacho con id_viaje, el
// backend lo marca `despachado` y desaparece de aquí; al desvincular/borrar vuelve a aparecer.
function ViajeMulaSelect({ value, onChange, currentLabel }: {
  value: number | ''; onChange: (id: number | '') => void; currentLabel?: string
}) {
  const [data, setData] = useState<ViajeDisponibleMula[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    materialApi.getViajesDisponiblesMula()
      .then(r => setData(Array.isArray(r) ? r : []))
      .catch(e => setError(apiError(e).message))
      .finally(() => setLoading(false))
  }, [])

  const options = useMemo(() => {
    const opts = data.map(v => ({
      value: String(v.id),
      label: `${v.numero_viaje} · ${formatDate(v.fecha)} · ${num(v.toneladas_seco).toFixed(2)} t (${v.num_lineas} línea${v.num_lineas === 1 ? '' : 's'})`,
    }))
    // El viaje ya vinculado a este despacho no sale en "disponibles" (está despachado) — lo agregamos igual para que se vea seleccionado.
    if (value !== '' && !opts.some(o => o.value === String(value))) {
      opts.unshift({ value: String(value), label: currentLabel ?? `Viaje #${value} (vinculado actualmente)` })
    }
    return opts
  }, [data, value, currentLabel])

  return (
    <Select
      label="Viaje vinculado (opcional)" disabled={loading}
      value={value === '' ? '' : String(value)}
      onChange={e => { const v = e.target.value; onChange(v === '' ? '' : Number(v)) }}
      placeholder={loading ? 'Cargando…' : '— Sin vincular —'}
      error={error ?? undefined}
      helper="Solo viajes almacenados con material cargado, listos para salir."
      options={options}
    />
  )
}

type PageTab = 'por-pagar' | 'pagadas' | 'todos' | 'por-proveedor' | 'catalogo'

export function PagoMulasApiPage() {
  const canWrite = useCanWrite('materiales')
  const toast = useToast()
  const [tab, setTab] = useTabParam<PageTab>(['por-pagar', 'pagadas', 'todos', 'por-proveedor', 'catalogo'])

  // ── Todos los despachos (sin filtro de mes: lo pendiente no se esconde en meses viejos) ──
  const [despachos, setDespachos] = useState<MulaDespacho[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(() => {
    setLoading(true); setError(null)
    pagosMulasApi.listar()
      .then(rows => setDespachos(Array.isArray(rows) ? rows : []))
      .catch(e => setError(apiError(e).message))
      .finally(() => setLoading(false))
  }, [])
  useEffect(() => { load() }, [load])
  const refreshAll = load

  // ── Despacho: crear / editar ──────────────────────────────────
  const [despachoModal, setDespachoModal] = useState(false)
  const [editDespacho, setEditDespacho] = useState<MulaDespacho | null>(null)
  const [form, setForm] = useState<DespachoForm>(emptyDespacho())
  const [savingDespacho, setSavingDespacho] = useState(false)
  const f = (k: keyof DespachoForm, v: string | number) => setForm(s => ({ ...s, [k]: v as never }))

  const abrirNuevoDespacho = (idProveedor?: number) => { setEditDespacho(null); setForm(emptyDespacho(idProveedor ?? '')); setDespachoModal(true) }
  const abrirEditarDespacho = (d: MulaDespacho) => {
    setEditDespacho(d)
    setForm({
      id_proveedor: d.id_proveedor, valor: String(num(d.valor)),
      fecha: (d.fecha ?? '').slice(0, 10) || todayISO(),
      id_viaje: d.id_viaje != null ? String(d.id_viaje) : '',
      concepto: d.concepto ?? '', factura_num: d.factura_num ?? '',
      foto_factura_url: d.foto_factura_url ?? '',
      retencion_fuente_manual: d.retencion_fuente_manual != null ? String(num(d.retencion_fuente_manual)) : '',
    })
    setDespachoModal(true)
  }
  const guardarDespacho = async () => {
    if (!editDespacho && form.id_proveedor === '') { toast.error('Selecciona el proveedor'); return }
    if (!(Number(form.valor) > 0)) { toast.error('El valor debe ser mayor a 0'); return }
    setSavingDespacho(true)
    try {
      if (editDespacho) {
        await pagosMulasApi.editarDespacho(editDespacho.id, {
          fecha: form.fecha || undefined,
          concepto: form.concepto.trim() || undefined,
          factura_num: form.factura_num.trim() || undefined,
          foto_factura_url: form.foto_factura_url.trim() || undefined,
          valor: Number(form.valor),
          id_viaje: form.id_viaje ? Number(form.id_viaje) : null,
          retencion_fuente_manual: form.retencion_fuente_manual === '' ? null : Number(form.retencion_fuente_manual),
        })
        toast.success('Despacho actualizado')
      } else {
        await pagosMulasApi.crearDespacho({
          id_proveedor: Number(form.id_proveedor), valor: Number(form.valor),
          fecha: form.fecha || undefined,
          id_viaje: form.id_viaje ? Number(form.id_viaje) : undefined,
          concepto: form.concepto.trim() || undefined,
          factura_num: form.factura_num.trim() || undefined,
          foto_factura_url: form.foto_factura_url.trim() || undefined,
          retencion_fuente_manual: form.retencion_fuente_manual === '' ? undefined : Number(form.retencion_fuente_manual),
        })
        toast.success('Despacho registrado')
      }
      setDespachoModal(false); setEditDespacho(null); refreshAll()
    } catch (e) { toast.error(apiError(e).message) } finally { setSavingDespacho(false) }
  }

  const [delDespacho, setDelDespacho] = useState<MulaDespacho | null>(null)
  const [deletingDespacho, setDeletingDespacho] = useState(false)
  const confirmEliminarDespacho = async () => {
    if (!delDespacho) return
    setDeletingDespacho(true)
    try {
      await pagosMulasApi.eliminarDespacho(delDespacho.id)
      toast.success('Despacho eliminado'); setDelDespacho(null); refreshAll()
    } catch (e) {
      toast.error(apiError(e).message); setDelDespacho(null)
    } finally { setDeletingDespacho(false) }
  }

  // ── Detalle de un despacho (cuenta + abonos) ─────────────────
  const [detalleId, setDetalleId] = useState<number | null>(null)
  const [detalle, setDetalle] = useState<MulaDetalle | null>(null)
  const [loadingDetalle, setLoadingDetalle] = useState(false)
  const abrirDetalle = async (d: MulaDespacho) => {
    setDetalleId(d.id); setDetalle(null); setLoadingDetalle(true)
    try { setDetalle(await pagosMulasApi.getDetalle(d.id)) }
    catch (e) { toast.error(apiError(e).message) } finally { setLoadingDetalle(false) }
  }
  const reloadDetalle = useCallback(async () => {
    if (detalleId == null) return
    try { setDetalle(await pagosMulasApi.getDetalle(detalleId)) }
    catch (e) { toast.error(apiError(e).message) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detalleId])

  // ── Pago: a un proveedor, por monto (cascada) o limitado a los viajes marcados (ids_viaje) ──
  interface PagoTarget { grupo: GrupoProveedor; seleccion: MulaDespacho[] }
  const [pagoTarget, setPagoTarget] = useState<PagoTarget | null>(null)
  const [abonoForm, setAbonoForm] = useState<AbonoForm>(emptyAbono())
  const [savingAbono, setSavingAbono] = useState(false)
  const abrirPago = (grupo: GrupoProveedor, seleccion: MulaDespacho[]) => {
    const base = seleccion.length ? seleccion : grupo.despachos.filter(esPendiente)
    const suma = base.reduce((s, d) => s + pendiente(d), 0)
    setPagoTarget({ grupo, seleccion })
    setAbonoForm(emptyAbono(suma > 0 ? String(Math.round(suma)) : ''))
  }
  // Despachos que cubriría el pago: los marcados, o todos los pendientes del proveedor.
  const pagoBase = pagoTarget ? (pagoTarget.seleccion.length ? pagoTarget.seleccion : pagoTarget.grupo.despachos.filter(esPendiente)) : []
  const pagoValor = Number(abonoForm.valor) || 0
  const guardarAbono = async () => {
    if (!pagoTarget) return
    if (!(pagoValor > 0)) { toast.error('El valor del abono debe ser mayor a 0'); return }
    setSavingAbono(true)
    try {
      const res = await pagosMulasApi.crearAbonoProveedor(pagoTarget.grupo.id_proveedor, {
        valor: pagoValor,
        fecha_abono: abonoForm.fecha_abono, metodo_pago: abonoForm.metodo_pago,
        id_cuenta_bancaria: abonoForm.metodo_pago === 'efectivo' || abonoForm.id_cuenta_bancaria === '' ? undefined : abonoForm.id_cuenta_bancaria,
        ids_viaje: pagoTarget.seleccion.length ? pagoTarget.seleccion.map(d => d.id_viaje as number) : undefined,
      }, abonoForm.comprobante)
      const nCuentas = res.aplicado_a?.length ?? 0
      const aFavor = num(res.saldo_a_favor_generado)
      toast.success(`Abono aplicado a ${nCuentas} despacho${nCuentas === 1 ? '' : 's'} por ${cop(num(res.total_aplicado) || pagoValor)}${aFavor > 0 ? ` · ${cop(aFavor)} quedó a favor` : ''}`)
      setPagoTarget(null)
      refreshAll()
      if (detalleId != null) reloadDetalle()
    } catch (e) { toast.error(apiError(e).message) } finally { setSavingAbono(false) }
  }

  // ── Abono: editar / eliminar (desde el modal de detalle) ─────
  const [editAbono, setEditAbono] = useState<AbonoMula | null>(null)
  const [editAbonoForm, setEditAbonoForm] = useState<EditAbonoForm>(emptyEditAbono())
  const [savingEditAbono, setSavingEditAbono] = useState(false)
  const abrirEditAbono = (a: AbonoMula) => {
    setEditAbono(a)
    setEditAbonoForm({
      valor: String(num(a.valor)), fecha_abono: (a.fecha_abono ?? todayISO()).slice(0, 10),
      metodo_pago: (a.metodo_pago as MetodoPagoMula) || 'transferencia',
      comprobante: null, observaciones: a.observaciones ?? '', id_cuenta_bancaria: '',
    })
  }
  const guardarEditAbono = async () => {
    if (!editAbono) return
    const valor = Number(editAbonoForm.valor)
    if (!(valor > 0)) { toast.error('El valor debe ser mayor a 0'); return }
    setSavingEditAbono(true)
    try {
      await pagosMulasApi.editarAbono(editAbono.id, {
        valor, fecha_abono: editAbonoForm.fecha_abono, metodo_pago: editAbonoForm.metodo_pago,
        observaciones: editAbonoForm.observaciones.trim() || undefined,
      }, editAbonoForm.comprobante)
      toast.success('Abono actualizado')
      setEditAbono(null); await reloadDetalle(); refreshAll()
    } catch (e) { toast.error(apiError(e).message) } finally { setSavingEditAbono(false) }
  }
  const confirmar = useConfirm()
  const soloUna = useSoloUna()
  const eliminarAbono = soloUna(async (idAbono: number) => {
    if (!(await confirmar('¿Eliminar este abono?'))) return
    try { await pagosMulasApi.eliminarAbono(idAbono); toast.success('Abono eliminado'); await reloadDetalle(); refreshAll() }
    catch (e) { toast.error(apiError(e).message) }
  })

  // ── Render ────────────────────────────────────────────────────
  const TABS: [PageTab, string][] = [['por-pagar', 'Por pagar'], ['pagadas', 'Pagadas'], ['todos', 'Todos'], ['por-proveedor', 'Por proveedor'], ['catalogo', 'Catálogo']]
  return (
    <div className="page">
      <PageHeader
        title="Pago de mulas"
        subtitle="Lo que se debe a los proveedores transportadores, por viaje."
        actions={canWrite && tab !== 'catalogo' && <Button icon={<Plus size={18} />} onClick={() => abrirNuevoDespacho()}>Registrar despacho</Button>}
      />
      {!canWrite && <ReadOnlyBanner />}

      <div className="segment" role="tablist" style={{ marginBottom: 18 }}>
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k}
            className={`segment__btn ${tab === k ? 'segment__btn--active' : ''}`}
            onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === 'por-pagar' && (
        <PorPagarTab canWrite={canWrite} despachos={despachos} loading={loading} error={error} onReintentar={load}
          onPagar={abrirPago} onNuevo={abrirNuevoDespacho} onEditar={abrirEditarDespacho} onEliminar={setDelDespacho} onDetalle={abrirDetalle} />
      )}
      {tab === 'pagadas' && <PagadasTab canWrite={canWrite} despachos={despachos} loading={loading} error={error} onReintentar={load} onDetalle={abrirDetalle} />}
      {tab === 'todos' && (
        <TodosTab canWrite={canWrite} despachos={despachos} loading={loading} error={error} onReintentar={load}
          onPagar={abrirPago} onEditar={abrirEditarDespacho} onEliminar={setDelDespacho} onDetalle={abrirDetalle} />
      )}
      {tab === 'por-proveedor' && (
        <PorProveedorTab canWrite={canWrite} despachos={despachos} loading={loading} error={error} onReintentar={load} onPagar={abrirPago} />
      )}
      {tab === 'catalogo' && <ProveedoresTab canWrite={canWrite} />}

      {/* ── Modal: Registrar / Editar despacho ── */}
      <Modal open={despachoModal} title={editDespacho ? `Editar despacho #${editDespacho.id}` : 'Registrar despacho'}
        onClose={() => { setDespachoModal(false); setEditDespacho(null) }}
        footer={<>
          <Button variant="secondary" onClick={() => { setDespachoModal(false); setEditDespacho(null) }}>Cancelar</Button>
          <Button onClick={guardarDespacho} disabled={savingDespacho || !(Number(form.valor) > 0) || (!editDespacho && form.id_proveedor === '')}>
            {savingDespacho ? 'Guardando…' : 'Guardar'}
          </Button>
        </>}>
        <div className="grid grid--form">
          {editDespacho ? (
            <Input label="Proveedor" value={editDespacho.proveedor ?? `Proveedor #${editDespacho.id_proveedor}`} disabled />
          ) : (
            <ProveedorSelect required value={form.id_proveedor} onChange={v => f('id_proveedor', v)} />
          )}
          <Input label="Fecha" type="date" required value={form.fecha} onChange={e => f('fecha', e.target.value)} />
          <Input label="Valor (lo que debemos pagar)" type="number" mono step="1000" required placeholder="850000"
            value={form.valor} onChange={e => f('valor', e.target.value)} />
          <Input label="Concepto (opcional)" placeholder="Se autogenera si se deja vacío" style={{ gridColumn: '1 / -1' }}
            value={form.concepto} onChange={e => f('concepto', e.target.value)} />
          <Input label="N.° de factura" placeholder="FA-1023" value={form.factura_num} onChange={e => f('factura_num', e.target.value)} />
          <ViajeMulaSelect
            value={form.id_viaje === '' ? '' : Number(form.id_viaje)}
            onChange={v => setForm(s => ({ ...s, id_viaje: v === '' ? '' : String(v) }))}
            currentLabel={editDespacho?.numero_viaje != null ? `Viaje ${editDespacho.numero_viaje} (vinculado actualmente)` : undefined}
          />
          <Input label="Foto de factura (URL, opcional)" placeholder="https://…/factura.png" value={form.foto_factura_url} onChange={e => f('foto_factura_url', e.target.value)} />
          <Input label="Retención manual (opcional)" type="number" mono step="1" placeholder="Auto: 1% transporte de carga"
            value={form.retencion_fuente_manual} onChange={e => f('retencion_fuente_manual', e.target.value)}
            helper="Vacío = se calcula sola. 0 = fuerza que no aplique. Cualquier otro valor la reemplaza." />
        </div>
      </Modal>

      <ConfirmDeleteModal open={!!delDespacho} title="Eliminar despacho" itemLabel={delDespacho ? (delDespacho.concepto || `despacho #${delDespacho.id}`) : undefined}
        loading={deletingDespacho} onCancel={() => setDelDespacho(null)} onConfirm={confirmEliminarDespacho} />

      {/* ── Modal: Pagar (monto al proveedor o viajes marcados) ── */}
      <Modal open={pagoTarget != null} title={`Pagar — ${pagoTarget?.grupo.proveedor ?? ''}`}
        onClose={() => setPagoTarget(null)}
        footer={<>
          <Button variant="secondary" onClick={() => setPagoTarget(null)}>Cancelar</Button>
          <Button icon={<Banknote size={16} />} onClick={guardarAbono} disabled={savingAbono || !(pagoValor > 0)}>
            {savingAbono ? 'Guardando…' : 'Registrar pago'}
          </Button>
        </>}>
        {pagoTarget && (
          <div className="callout" style={{ marginBottom: '1rem' }}>
            {pagoTarget.seleccion.length > 0
              ? <>Viajes marcados: <strong>{pagoTarget.seleccion.length}</strong> · falta <strong style={{ color: 'var(--rose-700)' }}>{cop(pagoBase.reduce((s, d) => s + pendiente(d), 0))}</strong></>
              : <>Se le debe en total: <strong style={{ color: 'var(--rose-700)' }}>{cop(Math.max(0, pagoTarget.grupo.totalPendiente))}</strong></>}
            {pagoValor > 0 && (
              <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.1rem', fontSize: 'var(--fs-sm)' }}>
                {repartir(pagoBase, pagoValor).filter(r => r.aplicado > 0).map(r => {
                  const d = pagoBase.find(x => x.id === r.id)!
                  return <li key={r.id}>{viajeLabel(d)}: <strong className="mono">{cop(r.aplicado)}</strong></li>
                })}
                {sobrante(pagoBase, pagoValor) > 0 && (
                  <li>Sobran <strong className="mono">{cop(sobrante(pagoBase, pagoValor))}</strong>: quedan como saldo a favor.</li>
                )}
              </ul>
            )}
          </div>
        )}
        <div className="grid grid--form">
          <Input label="Valor (COP)" type="number" mono step="1000" required placeholder="500000"
            value={abonoForm.valor} onChange={e => setAbonoForm(s => ({ ...s, valor: e.target.value }))} />
          <Input label="Fecha del abono" type="date" required
            value={abonoForm.fecha_abono} onChange={e => setAbonoForm(s => ({ ...s, fecha_abono: e.target.value }))} />
          <Select label="Método de pago" options={METODO_OPTS}
            value={abonoForm.metodo_pago} onChange={e => setAbonoForm(s => ({ ...s, metodo_pago: e.target.value as MetodoPagoMula }))} />
          {abonoForm.metodo_pago !== 'efectivo' && (
            <CuentaBancariaSelect value={abonoForm.id_cuenta_bancaria} onChange={id => setAbonoForm(s => ({ ...s, id_cuenta_bancaria: id }))} />
          )}
          <ComprobanteInput value={abonoForm.comprobante} onChange={file => setAbonoForm(s => ({ ...s, comprobante: file }))} />
        </div>
      </Modal>

      {/* ── Modal: Editar abono ── */}
      <Modal open={editAbono != null} title="Editar abono" onClose={() => setEditAbono(null)}
        footer={<>
          <Button variant="secondary" onClick={() => setEditAbono(null)}>Cancelar</Button>
          <Button onClick={guardarEditAbono} disabled={savingEditAbono || !(Number(editAbonoForm.valor) > 0)}>{savingEditAbono ? 'Guardando…' : 'Guardar cambios'}</Button>
        </>}>
        <div className="grid grid--form">
          <Input label="Valor (COP)" type="number" mono step="1000" required
            value={editAbonoForm.valor} onChange={e => setEditAbonoForm(s => ({ ...s, valor: e.target.value }))} />
          <Input label="Fecha del abono" type="date" required
            value={editAbonoForm.fecha_abono} onChange={e => setEditAbonoForm(s => ({ ...s, fecha_abono: e.target.value }))} />
          <Select label="Método de pago" options={METODO_OPTS}
            value={editAbonoForm.metodo_pago} onChange={e => setEditAbonoForm(s => ({ ...s, metodo_pago: e.target.value as MetodoPagoMula }))} />
          <ComprobanteInput value={editAbonoForm.comprobante} existingUrl={editAbono?.comprobante_url} onChange={file => setEditAbonoForm(s => ({ ...s, comprobante: file }))} />
          <Input label="Observaciones" value={editAbonoForm.observaciones} onChange={e => setEditAbonoForm(s => ({ ...s, observaciones: e.target.value }))} />
        </div>
      </Modal>

      {/* ── Modal: Detalle del despacho (cuenta + abonos) ── */}
      <Modal open={detalleId != null} title={detalle ? (detalle.concepto || `Despacho #${detalle.id}`) : 'Despacho'}
        onClose={() => { setDetalleId(null); setDetalle(null) }}>
        {loadingDetalle || !detalle ? (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem 0' }}>Cargando…</p>
        ) : (
          <>
            <div className="callout" style={{ marginBottom: '1rem', display: 'flex', gap: '1.25rem', flexWrap: 'wrap', fontSize: 'var(--fs-sm)' }}>
              <span>Proveedor: <strong>{detalle.proveedor ?? `#${detalle.id_proveedor}`}</strong></span>
              <span>Fecha: <strong>{formatDate(detalle.fecha)}</strong></span>
              <span>Valor: <strong>{cop(num(detalle.valor))}</strong></span>
              {num(detalle.retencion) > 0 && <span>Retención: <strong>{cop(num(detalle.retencion))}</strong></span>}
              <span style={{ fontWeight: 800, color: num(detalle.saldo_pendiente) > 0.01 ? 'var(--rose-700)' : 'var(--green-700)' }}>
                Saldo: {num(detalle.saldo_pendiente) > 0.01 ? cop(num(detalle.saldo_pendiente)) : 'Al día'}
              </span>
            </div>

            {canWrite && num(detalle.saldo_pendiente) > 0.01 && detalle.estado_pago !== 'anulado' && (
              <div style={{ marginBottom: '0.75rem' }}>
                <Button size="sm" icon={<HandCoins size={13} />}
                  onClick={() => { const g = porProveedor(despachos).find(x => x.id_proveedor === detalle.id_proveedor); if (g) { setDetalleId(null); setDetalle(null); abrirPago(g, []) } }}>
                  Pagar monto al proveedor
                </Button>
              </div>
            )}

            <div style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
              Abonos ({detalle.abonos?.length ?? 0})
            </div>
            {(detalle.abonos?.length ?? 0) === 0 ? <em style={{ color: 'var(--text-faint)', fontSize: 'var(--fs-sm)' }}>Sin abonos.</em> : (
              <div className="table-wrap">
                <table className="data-table" style={{ fontSize: 'var(--fs-xs)' }}>
                  <thead><tr><th>Fecha</th><th>Método</th><th style={{ textAlign: 'right' }}>Valor</th><th>Comprobante</th>{canWrite && <th></th>}</tr></thead>
                  <tbody>
                    {detalle.abonos.map(a => (
                      <tr key={a.id}>
                        <td style={{ whiteSpace: 'nowrap' }}>{formatDate(a.fecha_abono)}</td>
                        <td>{METODO_LABEL(a.metodo_pago)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: '#15803d' }} className="mono">{cop(num(a.valor))}</td>
                        <td><ComprobanteLink url={a.comprobante_url} /></td>
                        {canWrite && (
                          <td>
                            <div className="row" style={{ gap: 4 }}>
                              <Button variant="ghost" size="sm" icon={<Pencil size={12} />} title="Editar" onClick={() => abrirEditAbono(a)} />
                              <Button variant="ghost" size="sm" icon={<Trash2 size={12} />} title="Eliminar" onClick={() => eliminarAbono(a.id)} />
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Modal>
    </div>
  )
}

// ════════════════════════════════════════════════════════════════════════════
// PROVEEDORES — catálogo (nombre, categoría, contacto) usado por los despachos
// ════════════════════════════════════════════════════════════════════════════
const emptyProveedorForm = () => ({ nombre: '', id_categoria: '' as number | '', alias: '', contacto: '', telefono: '', ciudad: '', compra_realizada: '', nequi: false, estado: 'activo' })

function ProveedoresTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast()
  const [fCategoria, setFCategoria] = useState<number | ''>('')
  const [fEstado, setFEstado] = useState<'todos' | 'activo' | 'inactivo'>('todos')
  const [q, setQ] = useState('')
  const categorias = useCategoriasProveedor()
  const { data, loading, error, reload } = useProveedores({ id_categoria: fCategoria || undefined, estado: fEstado !== 'todos' ? fEstado : undefined, q: q || undefined })
  const pagProv = usePaginado(data)

  const [modal, setModal] = useState<null | 'nuevo' | number>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(emptyProveedorForm())
  const f = (k: keyof ReturnType<typeof emptyProveedorForm>, v: string | boolean | number) => setForm(s => ({ ...s, [k]: v }))

  const openNuevo = () => { setForm(emptyProveedorForm()); setModal('nuevo') }
  const openEdit = (p: Proveedor) => {
    setForm({
      nombre: p.nombre, id_categoria: p.id_categoria ?? '', alias: p.alias ?? '', contacto: p.contacto ?? '',
      telefono: p.telefono ?? '', ciudad: p.ciudad ?? '', compra_realizada: p.compra_realizada ?? '',
      nequi: !!num(p.nequi), estado: p.estado ?? 'activo',
    })
    setModal(p.id)
  }
  const save = async () => {
    if (!form.nombre.trim()) return
    setSaving(true)
    const body: ProveedorPayload = {
      nombre: form.nombre.trim(), id_categoria: form.id_categoria === '' ? undefined : form.id_categoria,
      alias: form.alias.trim() || undefined, contacto: form.contacto.trim() || undefined,
      telefono: form.telefono.trim() || undefined, ciudad: form.ciudad.trim() || undefined,
      compra_realizada: form.compra_realizada.trim() || undefined, nequi: form.nequi, estado: form.estado,
    }
    try {
      if (modal === 'nuevo') { await pagosApi.createProveedor(body); toast.success('Proveedor creado') }
      else if (typeof modal === 'number') { await pagosApi.updateProveedor(modal, body); toast.success('Proveedor actualizado') }
      setModal(null); reload()
    } catch (e) { toast.error(apiError(e).message) } finally { setSaving(false) }
  }

  const [delProveedor, setDelProveedor] = useState<Proveedor | null>(null)
  const [deleting, setDeleting] = useState(false)
  const confirmDelete = async () => {
    if (!delProveedor) return
    setDeleting(true)
    try { await pagosApi.deleteProveedor(delProveedor.id); toast.success('Proveedor eliminado'); setDelProveedor(null); reload() }
    catch (e) {
      const { status, message } = apiError(e)
      toast.error(status === 409 ? 'Este proveedor tiene registros asociados (despachos, pagos) y no se puede eliminar.' : message)
      setDelProveedor(null)
    } finally { setDeleting(false) }
  }

  return (
    <>
      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1rem' }}>
        <input className="field__input" placeholder="Buscar por nombre o alias…" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: '16rem' }} />
        <select className="field__select" style={{ maxWidth: '13rem' }} value={fCategoria} onChange={e => setFCategoria(e.target.value === '' ? '' : Number(e.target.value))}>
          <option value="">Todas las categorías</option>
          {categorias.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        <div className="segment">
          {(['todos', 'activo', 'inactivo'] as const).map(k => (
            <button key={k} className={`segment__btn ${fEstado === k ? 'segment__btn--active' : ''}`} onClick={() => setFEstado(k)}>{k === 'todos' ? 'Todos' : k === 'activo' ? 'Activos' : 'Inactivos'}</button>
          ))}
        </div>
      </div>

      <Card title={`Proveedores (${data.length})`} actions={canWrite && <Button size="sm" icon={<Plus size={16} />} onClick={openNuevo}>Nuevo proveedor</Button>}>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Nombre</th><th>Categoría</th><th>Alias</th><th>Contacto</th><th>Teléfono</th><th>Ciudad</th><th>Estado</th>{canWrite && <th></th>}</tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={canWrite ? 8 : 7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>Cargando…</td></tr>
              ) : error ? (
                <tr><td colSpan={canWrite ? 8 : 7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--rose-600)' }}>
                  {error} · <button onClick={reload} style={{ background: 'none', border: 'none', color: 'var(--amber-700)', textDecoration: 'underline', cursor: 'pointer' }}>Reintentar</button>
                </td></tr>
              ) : data.length === 0 ? (
                <tr><td colSpan={canWrite ? 8 : 7} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>Sin proveedores</td></tr>
              ) : pagProv.filas.map(p => (
                <tr key={p.id}>
                  <td style={{ fontWeight: 700 }}>{p.nombre}</td>
                  <td>{p.categoria ?? '—'}</td>
                  <td>{p.alias ?? '—'}</td>
                  <td>{p.contacto ?? '—'}</td>
                  <td className="mono" style={{ fontSize: 'var(--fs-sm)' }}>{p.telefono ?? '—'}</td>
                  <td>{p.ciudad ?? '—'}</td>
                  <td><span className={`badge badge--${p.estado === 'inactivo' ? 'neutral' : 'success'}`}>{p.estado === 'inactivo' ? 'Inactivo' : 'Activo'}</span></td>
                  {canWrite && (
                    <td>
                      <div className="row" style={{ gap: 4 }}>
                        <Button aria-label="Editar" variant="secondary" size="sm" icon={<Pencil size={14} />} onClick={() => openEdit(p)} />
                        <Button aria-label="Eliminar" variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={() => setDelProveedor(p)} />
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pagProv.mostrar && <Pagination {...pagProv.props} />}
      </Card>

      <Modal open={modal !== null} title={modal === 'nuevo' ? 'Nuevo proveedor' : 'Editar proveedor'} onClose={() => setModal(null)}
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancelar</Button><Button onClick={save} disabled={saving || !form.nombre.trim()}>Guardar</Button></>}>
        <div className="grid grid--form">
          <Input label="Nombre / razón social" required value={form.nombre} onChange={e => f('nombre', e.target.value)} />
          <Select label="Categoría (opcional)" placeholder="— Sin categoría —" value={form.id_categoria === '' ? '' : String(form.id_categoria)}
            onChange={e => f('id_categoria', e.target.value === '' ? '' : Number(e.target.value))}
            options={categorias.map(c => ({ value: String(c.id), label: c.nombre }))} />
          <Input label="Alias (opcional)" value={form.alias} onChange={e => f('alias', e.target.value)} />
          <Input label="Contacto (opcional)" placeholder="Nombre de la persona de contacto" value={form.contacto} onChange={e => f('contacto', e.target.value)} />
          <Input label="Teléfono" value={form.telefono} onChange={e => f('telefono', e.target.value)} />
          <Input label="Ciudad" value={form.ciudad} onChange={e => f('ciudad', e.target.value)} />
          <Input label="Compra realizada (opcional)" placeholder="Transporte de concentrado…" style={{ gridColumn: '1 / -1' }}
            value={form.compra_realizada} onChange={e => f('compra_realizada', e.target.value)} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', paddingTop: '1.5rem' }}>
            <input type="checkbox" id="proveedor-nequi" checked={form.nequi} onChange={e => f('nequi', e.target.checked)} />
            <label htmlFor="proveedor-nequi" style={{ cursor: 'pointer', userSelect: 'none' }}>Usa Nequi</label>
          </div>
          {typeof modal === 'number' && (
            <Select label="Estado" value={form.estado} onChange={e => f('estado', e.target.value)}
              options={[{ value: 'activo', label: 'Activo' }, { value: 'inactivo', label: 'Inactivo' }]} />
          )}
        </div>
      </Modal>

      <ConfirmDeleteModal open={!!delProveedor} title="Eliminar proveedor" itemLabel={delProveedor?.nombre}
        loading={deleting} onCancel={() => setDelProveedor(null)} onConfirm={confirmDelete} />
    </>
  )
}
