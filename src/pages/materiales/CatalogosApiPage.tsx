import { useTabParam } from '@/hooks/useTabParam'
import { useSoloUna } from '@/hooks/useSoloUna'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Trash2, Coins, RefreshCw, ChevronDown, ChevronRight } from 'lucide-react'
import { Button, Card, Input, Select, Modal, useToast, useConfirm } from '@/components/ui'
import { PageHeader, ReadOnlyBanner } from '@/components/common/Page'
import { DuenoSelect, MineroSelect, ZonaSelect } from '@/components/common/CatalogSelectors'
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal'
import { useAuth } from '@/context/AuthContext'
import { useCanWrite } from '@/hooks/usePermissions'
import { apiError } from '@/api/client'
import { formatCOP, todayISO, fmtDMY } from '@/utils/format'
import { materialApi, num, type MetodoCalculo, type PrecioMaterial, type TarifaProceso, type Volqueta, type TarifaZona } from '@/api/material'
import { useZonas, useMineros, useMinas, useDuenos, invalidateMaterialCatalog } from '@/hooks/useMaterialCatalogos'

const cop = formatCOP

// Mensajes amigables para los códigos de conflicto (409) del backend.
const CODE_MSG: Record<string, string> = {
  ZONA_EN_USO: 'Hay minas usando esta zona. Reasígnalas a otra zona antes de borrarla.',
}

type CatTab = 'zonas' | 'duenos' | 'volquetas' | 'tarifas-flete' | 'mineros' | 'minas' | 'precios' | 'tarifas-proceso'

const TABS_VALERIA: CatTab[] = ['zonas', 'duenos', 'volquetas', 'tarifas-flete', 'minas']

const TABS: { key: CatTab; label: string }[] = [
  { key: 'zonas', label: 'Zonas' },
  { key: 'duenos', label: 'Dueños' },
  { key: 'volquetas', label: 'Volquetas' },
  { key: 'tarifas-flete', label: 'Tarifas de flete' },
  { key: 'mineros', label: 'Mineros' },
  { key: 'minas', label: 'Minas' },
  { key: 'precios', label: 'Precios material' },
  { key: 'tarifas-proceso', label: 'Tarifas de maquila' },
]

// Etiquetas legibles para los códigos de tarifa de proceso.
const COD_TARIFA_LABEL: Record<string, string> = {
  PROCESO_NORMAL: 'Proceso normal',
  PROCESO_RELAVE: 'Proceso con relave',
  SOLO_FILTROPRENSA: 'Solo filtroprensa',
}

// ─── Estados de tabla reutilizables ──────────────────────────────────────────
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
// ZONAS
// ════════════════════════════════════════════════════════════════════════════
function ZonasTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast()
  const { data, loading, error, reload } = useZonas()
  const [busca, setBusca] = useState('')
  const visibles = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return q ? data.filter(z => z.nombre.toLowerCase().includes(q)) : data
  }, [data, busca])
  const [modal, setModal] = useState<null | 'nuevo' | number>(null)
  const [form, setForm] = useState({ nombre: '', descripcion: '', valor_tonelada: '' })
  const [tarifaModal, setTarifaModal] = useState<null | number>(null)
  const [tarifaVal, setTarifaVal] = useState('')
  const [saving, setSaving] = useState(false)

  const openNuevo = () => { setForm({ nombre: '', descripcion: '', valor_tonelada: '' }); setModal('nuevo') }
  const openEdit = (id: number) => {
    const z = data.find(x => x.id === id)!
    // El listado (GET /material/mina/catalogo/zonas) no trae `descripcion` y no
    // existe un GET por id — no hay forma de precargar la descripción real.
    // Se deja vacío a propósito: si no se toca, el guardado no la borra
    // (updateZona solo manda descripcion si el campo tiene texto).
    setForm({ nombre: z.nombre, descripcion: '', valor_tonelada: '' })
    setModal(id)
  }

  const save = async () => {
    if (!form.nombre.trim()) return
    setSaving(true)
    try {
      if (modal === 'nuevo') {
        await materialApi.createZona({
          nombre: form.nombre.trim(),
          descripcion: form.descripcion || undefined,
          valor_tonelada: form.valor_tonelada ? Number(form.valor_tonelada) : undefined,
        })
        toast.success('Zona creada')
      } else if (typeof modal === 'number') {
        // Editar SOLO nombre/descripción (la tarifa se versiona por separado)
        await materialApi.updateZona(modal, { nombre: form.nombre.trim(), descripcion: form.descripcion || undefined })
        toast.success('Zona actualizada')
      }
      setModal(null); reload()
    } catch (e) { toast.error(apiError(e).message) } finally { setSaving(false) }
  }

  const saveTarifa = async () => {
    if (tarifaModal == null || !tarifaVal) return
    setSaving(true)
    try {
      await materialApi.updateZona(tarifaModal, { valor_tonelada: Number(tarifaVal) })
      toast.success('Tarifa actualizada (versionada)')
      setTarifaModal(null); reload()
    } catch (e) { toast.error(apiError(e).message) } finally { setSaving(false) }
  }

  const confirmar = useConfirm()
  const soloUna = useSoloUna()
  const del = soloUna(async (id: number, nombre: string) => {
    if (!(await confirmar(`¿Eliminar la zona "${nombre}"?`))) return
    try {
      await materialApi.deleteZona(id); toast.success('Zona eliminada'); reload()
    } catch (e) {
      const { code, message } = apiError(e)
      toast.error(code ? (CODE_MSG[code] ?? message) : message)
    }
  })

  return (
    <>
      <Card title={`Zonas (${visibles.length} de ${data.length})`} actions={canWrite && <Button size="sm" icon={<Plus size={16} />} onClick={openNuevo}>Nueva zona</Button>}>
        <Input label="Buscar" placeholder="Nombre de la zona…" value={busca} onChange={e => setBusca(e.target.value)} style={{ maxWidth: '18rem', marginBottom: '0.75rem' }} />
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Nombre</th><th style={{ textAlign: 'right' }}>Tarifa flete /t</th>{canWrite && <th></th>}</tr></thead>
            <tbody>
              <TableState loading={loading} error={error} empty={visibles.length === 0} cols={canWrite ? 3 : 2} onRetry={reload} />
              {!loading && !error && visibles.map(z => {
                const t = num(z.tarifa)
                return (
                  <tr key={z.id}>
                    <td style={{ fontWeight: 700 }}>{z.nombre}</td>
                    <td style={{ textAlign: 'right' }} className="mono">{t > 0 ? cop(t) : <em style={{ color: 'var(--text-faint)' }}>sin tarifa</em>}</td>
                    {canWrite && (
                      <td><div className="row" style={{ gap: 4 }}>
                        <Button variant="secondary" size="sm" icon={<Coins size={14} />} title="Cambiar tarifa de flete" onClick={() => { setTarifaVal(t > 0 ? String(t) : ''); setTarifaModal(z.id) }} />
                        <Button aria-label={`Editar ${z.nombre}`} variant="secondary" size="sm" icon={<Pencil size={14} />} onClick={() => openEdit(z.id)} />
                        <Button aria-label={`Eliminar ${z.nombre}`} variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={() => del(z.id, z.nombre)} />
                      </div></td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modal !== null} title={modal === 'nuevo' ? 'Nueva zona' : 'Editar zona'} onClose={() => setModal(null)}
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancelar</Button><Button onClick={save} disabled={saving || !form.nombre.trim()}>Guardar</Button></>}>
        <div className="grid grid--form">
          <Input label="Nombre" required value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} />
          <Input label="Descripción" value={form.descripcion} onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))}
            helper={modal !== 'nuevo' ? 'El sistema no puede traer la descripción ya guardada — déjalo vacío para no tocarla, o escribe para reemplazarla.' : undefined} />
          {modal === 'nuevo' && (
            <Input label="Tarifa flete inicial (COP/t)" type="number" step="1000" value={form.valor_tonelada}
              onChange={e => setForm(f => ({ ...f, valor_tonelada: e.target.value }))} helper="Opcional. Luego se versiona desde el botón de tarifa." />
          )}
        </div>
      </Modal>

      <Modal open={tarifaModal !== null} title="Cambiar tarifa de flete" onClose={() => setTarifaModal(null)}
        footer={<><Button variant="secondary" onClick={() => setTarifaModal(null)}>Cancelar</Button><Button onClick={saveTarifa} disabled={saving || !tarifaVal}>Guardar tarifa</Button></>}>
        <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>Cambiar la tarifa crea una nueva versión en el historial. Las entradas ya registradas conservan su flete.</p>
        <Input label="Nueva tarifa (COP/t)" type="number" step="1000" required value={tarifaVal} onChange={e => setTarifaVal(e.target.value)} />
      </Modal>
    </>
  )
}

// ════════════════════════════════════════════════════════════════════════════
// MINEROS
// ════════════════════════════════════════════════════════════════════════════
const METODO_OPTS = [
  { value: 'por_gramo', label: 'Por gramo' },
  { value: 'por_tonelada', label: 'Por tonelada' },
]
function MinerosTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast()
  const { data, loading, error, reload } = useMineros()
  const [busca, setBusca] = useState('')
  const visibles = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return q ? data.filter(m => m.nombre.toLowerCase().includes(q) || (m.alias ?? '').toLowerCase().includes(q)) : data
  }, [data, busca])
  const [modal, setModal] = useState<null | 'nuevo' | number>(null)
  const [form, setForm] = useState({ nombre: '', alias: '', metodo_calculo: 'por_gramo' as MetodoCalculo, estado: 'activo' })
  const [saving, setSaving] = useState(false)

  const openNuevo = () => { setForm({ nombre: '', alias: '', metodo_calculo: 'por_gramo', estado: 'activo' }); setModal('nuevo') }
  const openEdit = (id: number) => {
    const m = data.find(x => x.id === id)!
    setForm({ nombre: m.nombre, alias: m.alias ?? '', metodo_calculo: m.metodo_calculo, estado: m.estado })
    setModal(id)
  }
  const save = async () => {
    if (!form.nombre.trim()) return
    setSaving(true)
    try {
      if (modal === 'nuevo') {
        await materialApi.createMinero({ nombre: form.nombre.trim(), alias: form.alias || undefined, metodo_calculo: form.metodo_calculo })
        toast.success('Minero creado')
      } else if (typeof modal === 'number') {
        await materialApi.updateMinero(modal, { nombre: form.nombre.trim(), alias: form.alias || undefined, metodo_calculo: form.metodo_calculo, estado: form.estado })
        toast.success('Minero actualizado')
      }
      setModal(null); reload()
    } catch (e) { toast.error(apiError(e).message) } finally { setSaving(false) }
  }
  const confirmar = useConfirm()
  const soloUna = useSoloUna()
  const del = soloUna(async (id: number, nombre: string) => {
    if (!(await confirmar(`¿Eliminar el minero "${nombre}"?`))) return
    try { await materialApi.deleteMinero(id); toast.success('Minero eliminado'); reload() }
    catch (e) { const { code, message } = apiError(e); toast.error(code ? (CODE_MSG[code] ?? message) : message) }
  })

  return (
    <>
      <Card title={`Mineros (${visibles.length} de ${data.length})`} actions={canWrite && <Button size="sm" icon={<Plus size={16} />} onClick={openNuevo}>Nuevo minero</Button>}>
        <Input label="Buscar" placeholder="Nombre o alias…" value={busca} onChange={e => setBusca(e.target.value)} style={{ maxWidth: '18rem', marginBottom: '0.75rem' }} />
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Nombre</th><th>Alias</th><th>Método pago</th><th>Estado</th>{canWrite && <th></th>}</tr></thead>
            <tbody>
              <TableState loading={loading} error={error} empty={visibles.length === 0} cols={canWrite ? 5 : 4} onRetry={reload} />
              {!loading && !error && visibles.map(m => (
                <tr key={m.id}>
                  <td style={{ fontWeight: 700 }}>{m.nombre}</td>
                  <td>{m.alias ?? <em style={{ color: 'var(--text-faint)' }}>—</em>}</td>
                  <td>{m.metodo_calculo === 'por_tonelada' ? 'Por tonelada' : 'Por gramo'}</td>
                  <td><span className={`badge badge--${m.estado === 'activo' ? 'success' : 'neutral'}`}>{m.estado}</span></td>
                  {canWrite && <td><div className="row" style={{ gap: 4 }}><Button aria-label={`Editar ${m.nombre}`} variant="secondary" size="sm" icon={<Pencil size={14} />} onClick={() => openEdit(m.id)} /><Button aria-label={`Eliminar ${m.nombre}`} variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={() => del(m.id, m.nombre)} /></div></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modal !== null} title={modal === 'nuevo' ? 'Nuevo minero' : 'Editar minero'} onClose={() => setModal(null)}
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancelar</Button><Button onClick={save} disabled={saving || !form.nombre.trim()}>Guardar</Button></>}>
        <div className="grid grid--form">
          <Input label="Nombre" required value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} helper="Se guarda en MAYÚSCULAS" />
          <Input label="Alias" value={form.alias} onChange={e => setForm(f => ({ ...f, alias: e.target.value }))} />
          <Select label="Método de pago" options={METODO_OPTS} value={form.metodo_calculo} onChange={e => setForm(f => ({ ...f, metodo_calculo: e.target.value as MetodoCalculo }))} />
          {typeof modal === 'number' && <Select label="Estado" options={[{ value: 'activo', label: 'Activo' }, { value: 'inactivo', label: 'Inactivo' }]} value={form.estado} onChange={e => setForm(f => ({ ...f, estado: e.target.value }))} />}
        </div>
      </Modal>
    </>
  )
}

// ════════════════════════════════════════════════════════════════════════════
// MINAS
// ════════════════════════════════════════════════════════════════════════════
export function MinasTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast()
  const { data, loading, error, reload } = useMinas()
  const [busca, setBusca] = useState('')
  const visibles = useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (!q) return data
    return data.filter(m =>
      m.nombre.toLowerCase().includes(q) ||
      (m.minero_alias ?? m.minero ?? '').toLowerCase().includes(q) ||
      (m.zona ?? '').toLowerCase().includes(q) ||
      (m.ubicacion ?? '').toLowerCase().includes(q))
  }, [data, busca])
  const [modal, setModal] = useState<null | 'nuevo' | number>(null)
  const [form, setForm] = useState({ nombre: '', id_minero: '' as number | '', id_zona: '' as number | '', ubicacion: '', estado: 'activa' })
  const [saving, setSaving] = useState(false)

  const openNuevo = () => { setForm({ nombre: '', id_minero: '', id_zona: '', ubicacion: '', estado: 'activa' }); setModal('nuevo') }
  const openEdit = (id: number) => {
    const m = data.find(x => x.id === id)!
    setForm({ nombre: m.nombre, id_minero: m.minero_id ?? '', id_zona: m.zona_id ?? '', ubicacion: m.ubicacion ?? '', estado: m.estado })
    setModal(id)
  }
  const save = async () => {
    if (!form.nombre.trim()) return
    setSaving(true)
    const body = {
      nombre: form.nombre.trim(),
      id_minero: form.id_minero === '' ? undefined : form.id_minero,
      id_zona: form.id_zona === '' ? undefined : form.id_zona,
      ubicacion: form.ubicacion || undefined,
      estado: form.estado,
    }
    try {
      if (modal === 'nuevo') { await materialApi.createMina(body); toast.success('Mina creada') }
      else if (typeof modal === 'number') { await materialApi.updateMina(modal, body); toast.success('Mina actualizada') }
      setModal(null); reload()
    } catch (e) { toast.error(apiError(e).message) } finally { setSaving(false) }
  }
  const confirmar = useConfirm()
  const soloUna = useSoloUna()
  const del = soloUna(async (id: number, nombre: string) => {
    if (!(await confirmar(`¿Eliminar la mina "${nombre}"?`))) return
    try { await materialApi.deleteMina(id); toast.success('Mina eliminada'); reload() }
    catch (e) { const { code, message } = apiError(e); toast.error(code ? (CODE_MSG[code] ?? message) : message) }
  })

  return (
    <>
      <Card title={`Minas (${visibles.length} de ${data.length})`} actions={canWrite && <Button size="sm" icon={<Plus size={16} />} onClick={openNuevo}>Nueva mina</Button>}>
        <Input label="Buscar" placeholder="Nombre, minero, zona o ubicación…" value={busca} onChange={e => setBusca(e.target.value)} style={{ maxWidth: '18rem', marginBottom: '0.75rem' }} />
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Nombre</th><th>Minero</th><th>Zona</th><th>Ubicación</th><th>Estado</th>{canWrite && <th></th>}</tr></thead>
            <tbody>
              <TableState loading={loading} error={error} empty={visibles.length === 0} cols={canWrite ? 6 : 5} onRetry={reload} />
              {!loading && !error && visibles.map(m => (
                <tr key={m.id}>
                  <td style={{ fontWeight: 700 }}>{m.nombre}</td>
                  <td>{m.minero_alias ?? m.minero ?? <em style={{ color: 'var(--text-faint)' }}>—</em>}</td>
                  <td>{m.zona ?? <em style={{ color: 'var(--text-faint)' }}>—</em>}</td>
                  <td>{m.ubicacion ?? <em style={{ color: 'var(--text-faint)' }}>—</em>}</td>
                  <td><span className={`badge badge--${m.estado === 'activa' ? 'success' : 'neutral'}`}>{m.estado}</span></td>
                  {canWrite && <td><div className="row" style={{ gap: 4 }}><Button aria-label={`Editar ${m.nombre}`} variant="secondary" size="sm" icon={<Pencil size={14} />} onClick={() => openEdit(m.id)} /><Button aria-label={`Eliminar ${m.nombre}`} variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={() => del(m.id, m.nombre)} /></div></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modal !== null} title={modal === 'nuevo' ? 'Nueva mina' : 'Editar mina'} onClose={() => setModal(null)}
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancelar</Button><Button onClick={save} disabled={saving || !form.nombre.trim()}>Guardar</Button></>}>
        <div className="grid grid--form">
          <Input label="Nombre" required value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} />
          <MineroSelect value={form.id_minero} onChange={v => setForm(f => ({ ...f, id_minero: v }))} />
          <ZonaSelect value={form.id_zona} onChange={v => setForm(f => ({ ...f, id_zona: v }))} />
          <Input label="Ubicación" value={form.ubicacion} onChange={e => setForm(f => ({ ...f, ubicacion: e.target.value }))} />
          <Select label="Estado" options={[{ value: 'activa', label: 'Activa' }, { value: 'inactiva', label: 'Inactiva' }]} value={form.estado} onChange={e => setForm(f => ({ ...f, estado: e.target.value }))} />
        </div>
      </Modal>
    </>
  )
}

// ════════════════════════════════════════════════════════════════════════════
// PRECIOS DE MATERIAL (Precio_Material) — tabla referencial (no afecta cálculos)
// ════════════════════════════════════════════════════════════════════════════

function PreciosMaterialTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast()
  const [data, setData] = useState<PrecioMaterial[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const visibles = useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (!q) return data
    return data.filter(p => (p.minero ?? '').toLowerCase().includes(q) || (p.zona ?? '').toLowerCase().includes(q))
  }, [data, busca])
  const [modal, setModal] = useState<null | 'nuevo' | number>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    id_minero: '' as number | '', id_zona: '' as number | '', metodo: 'por_gramo' as MetodoCalculo,
    precio_por_gramo: '', precio_por_tonelada: '', intervalo_tenor_min: '', intervalo_tenor_max: '',
    fecha_inicio: '', fecha_fin: '', activo: true,
  })
  const f = (k: keyof typeof form, v: string | boolean | number) => setForm(s => ({ ...s, [k]: v }))

  const load = useCallback(() => {
    setLoading(true); setError(null)
    materialApi.getPreciosMaterial().then(setData).catch(e => setError(apiError(e).message)).finally(() => setLoading(false))
  }, [])
  useEffect(() => { load() }, [load])

  const openNuevo = () => {
    setForm({ id_minero: '', id_zona: '', metodo: 'por_gramo', precio_por_gramo: '', precio_por_tonelada: '', intervalo_tenor_min: '', intervalo_tenor_max: '', fecha_inicio: '', fecha_fin: '', activo: true })
    setModal('nuevo')
  }
  const openEdit = (id: number) => {
    const p = data.find(x => x.id === id)!
    setForm({
      id_minero: p.id_minero ?? '', id_zona: p.id_zona ?? '', metodo: p.metodo,
      precio_por_gramo: p.precio_por_gramo != null ? String(num(p.precio_por_gramo)) : '',
      precio_por_tonelada: p.precio_por_tonelada != null ? String(num(p.precio_por_tonelada)) : '',
      intervalo_tenor_min: p.intervalo_tenor_min != null ? String(num(p.intervalo_tenor_min)) : '',
      intervalo_tenor_max: p.intervalo_tenor_max != null ? String(num(p.intervalo_tenor_max)) : '',
      fecha_inicio: p.fecha_inicio?.slice(0, 10) ?? '', fecha_fin: p.fecha_fin?.slice(0, 10) ?? '', activo: !!num(p.activo),
    })
    setModal(id)
  }
  const save = async () => {
    if (!form.fecha_inicio) { toast.error('Indica la fecha de inicio'); return }
    setSaving(true)
    const body = {
      id_minero: form.id_minero === '' ? undefined : form.id_minero,
      id_zona: form.id_zona === '' ? undefined : form.id_zona,
      metodo: form.metodo,
      precio_por_gramo: form.metodo === 'por_gramo' && form.precio_por_gramo ? Number(form.precio_por_gramo) : undefined,
      precio_por_tonelada: form.metodo === 'por_tonelada' && form.precio_por_tonelada ? Number(form.precio_por_tonelada) : undefined,
      intervalo_tenor_min: form.intervalo_tenor_min ? Number(form.intervalo_tenor_min) : undefined,
      intervalo_tenor_max: form.intervalo_tenor_max ? Number(form.intervalo_tenor_max) : undefined,
      fecha_inicio: form.fecha_inicio, fecha_fin: form.fecha_fin || undefined, activo: form.activo,
    }
    try {
      if (modal === 'nuevo') { await materialApi.createPrecioMaterial(body); toast.success('Precio creado') }
      else if (typeof modal === 'number') { await materialApi.updatePrecioMaterial(modal, body); toast.success('Precio actualizado') }
      setModal(null); load()
    } catch (e) { toast.error(apiError(e).message) } finally { setSaving(false) }
  }
  const confirmar = useConfirm()
  const soloUna = useSoloUna()
  const del = soloUna(async (id: number) => {
    if (!(await confirmar('¿Eliminar este precio de referencia?'))) return
    try { await materialApi.deletePrecioMaterial(id); toast.success('Precio eliminado'); load() }
    catch (e) { toast.error(apiError(e).message) }
  })

  return (
    <>
      <Card title={`Precios de material (${visibles.length} de ${data.length})`}
        actions={canWrite && <Button size="sm" icon={<Plus size={16} />} onClick={openNuevo}>Nuevo precio</Button>}>
        <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
          Tabla de referencia/consulta. No afecta los cálculos: el precio de compra se asigna manualmente en el flujo de entrada.
        </p>
        <Input label="Buscar" placeholder="Minero o zona…" value={busca} onChange={e => setBusca(e.target.value)} style={{ maxWidth: '18rem', marginBottom: '0.75rem' }} />
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Minero</th><th>Zona</th><th>Método</th>
                <th style={{ textAlign: 'right' }}>Precio</th>
                <th style={{ textAlign: 'right' }}>Tenor min–max</th>
                <th>Vigencia</th><th>Estado</th>{canWrite && <th></th>}
              </tr>
            </thead>
            <tbody>
              <TableState loading={loading} error={error} empty={visibles.length === 0} cols={canWrite ? 8 : 7} onRetry={load} />
              {!loading && !error && visibles.map(p => {
                const precio = p.metodo === 'por_tonelada' ? num(p.precio_por_tonelada) : num(p.precio_por_gramo)
                const min = p.intervalo_tenor_min != null ? num(p.intervalo_tenor_min) : null
                const max = p.intervalo_tenor_max != null ? num(p.intervalo_tenor_max) : null
                return (
                  <tr key={p.id}>
                    <td>{p.minero ?? <em style={{ color: 'var(--text-faint)' }}>—</em>}</td>
                    <td>{p.zona ?? <em style={{ color: 'var(--text-faint)' }}>—</em>}</td>
                    <td>{p.metodo === 'por_tonelada' ? 'Por tonelada' : 'Por gramo'}</td>
                    <td style={{ textAlign: 'right' }} className="mono">{precio > 0 ? cop(precio) : <em style={{ color: 'var(--text-faint)' }}>—</em>}</td>
                    <td style={{ textAlign: 'right' }} className="mono">{min != null || max != null ? `${min ?? 0} – ${max ?? '∞'}` : '—'}</td>
                    <td style={{ fontSize: 'var(--fs-sm)' }}>{fmtDMY(p.fecha_inicio)}{p.fecha_fin ? ` → ${fmtDMY(p.fecha_fin)}` : ''}</td>
                    <td><span className={`badge badge--${num(p.activo) ? 'success' : 'neutral'}`}>{num(p.activo) ? 'Activo' : 'Inactivo'}</span></td>
                    {canWrite && <td><div className="row" style={{ gap: 4 }}><Button aria-label="Editar" variant="secondary" size="sm" icon={<Pencil size={14} />} onClick={() => openEdit(p.id)} /><Button aria-label="Eliminar" variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={() => del(p.id)} /></div></td>}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modal !== null} title={modal === 'nuevo' ? 'Nuevo precio de material' : 'Editar precio'} onClose={() => setModal(null)}
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancelar</Button><Button onClick={save} disabled={saving || !form.fecha_inicio}>Guardar</Button></>}>
        <div className="grid grid--form">
          <MineroSelect value={form.id_minero} onChange={v => f('id_minero', v)} placeholder="— Sin minero —" />
          <ZonaSelect value={form.id_zona} onChange={v => f('id_zona', v)} showTarifa={false} />
          <Select label="Método" options={METODO_OPTS} value={form.metodo} onChange={e => f('metodo', e.target.value as MetodoCalculo)} />
          {form.metodo === 'por_gramo'
            ? <Input label="Precio por gramo (COP)" type="number" step="1000" value={form.precio_por_gramo} onChange={e => f('precio_por_gramo', e.target.value)} />
            : <Input label="Precio por tonelada (COP)" type="number" step="1000" value={form.precio_por_tonelada} onChange={e => f('precio_por_tonelada', e.target.value)} />}
          <Input label="Tenor mín." type="number" step="0.1" value={form.intervalo_tenor_min} onChange={e => f('intervalo_tenor_min', e.target.value)} />
          <Input label="Tenor máx." type="number" step="0.1" value={form.intervalo_tenor_max} onChange={e => f('intervalo_tenor_max', e.target.value)} />
          <Input label="Fecha inicio" type="date" required value={form.fecha_inicio} onChange={e => f('fecha_inicio', e.target.value)} />
          <Input label="Fecha fin" type="date" value={form.fecha_fin} onChange={e => f('fecha_fin', e.target.value)} helper="Opcional. Vacío = sin fin." />
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', paddingTop: '1.5rem' }}>
            <input type="checkbox" id="precio-mat-activo" checked={form.activo} onChange={e => f('activo', e.target.checked)} />
            <label htmlFor="precio-mat-activo" style={{ cursor: 'pointer', userSelect: 'none' }}>Activo</label>
          </div>
        </div>
      </Modal>
    </>
  )
}

// ════════════════════════════════════════════════════════════════════════════
// TARIFAS DE MAQUILA (Tarifas_Proceso)
// "Actualizar precio" (POST) crea una versión nueva vigente; "Corregir" (PATCH)
// edita la fila existente (solo para arreglar errores de digitación).
// ════════════════════════════════════════════════════════════════════════════
function TarifasProcesoTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast()

  // Tabla superior: la vigente de cada código (endpoint /vigentes, por defecto hoy).
  const [vigentes, setVigentes] = useState<TarifaProceso[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Historial completo (GET /), colapsable y con carga perezosa.
  const [histOpen, setHistOpen] = useState(false)
  const [hist, setHist] = useState<TarifaProceso[]>([])
  const [histLoading, setHistLoading] = useState(false)
  const [histError, setHistError] = useState<string | null>(null)

  // Modal "Actualizar precio" (POST → versiona) y "Corregir" (PATCH → edita fila).
  const [precioModal, setPrecioModal] = useState<TarifaProceso | null>(null)
  const [precioForm, setPrecioForm] = useState({ valor: '', fecha_desde: todayISO(), descripcion: '' })
  const [corregirModal, setCorregirModal] = useState<TarifaProceso | null>(null)
  const [corregirForm, setCorregirForm] = useState({ valor: '', descripcion: '', unidad: '', fecha_desde: '', fecha_hasta: '', activo: true })
  const [saving, setSaving] = useState(false)

  const loadVigentes = useCallback(() => {
    setLoading(true); setError(null)
    materialApi.getTarifasProcesoVigentes()
      .then(setVigentes).catch(e => setError(apiError(e).message)).finally(() => setLoading(false))
  }, [])
  useEffect(() => { loadVigentes() }, [loadVigentes])

  const loadHist = useCallback(() => {
    setHistLoading(true); setHistError(null)
    materialApi.getTarifasProceso()
      .then(rows => setHist([...rows].sort((a, b) =>
        a.codigo === b.codigo
          ? (b.fecha_desde ?? '').localeCompare(a.fecha_desde ?? '')  // fecha_desde desc
          : a.codigo.localeCompare(b.codigo))))                       // código asc
      .catch(e => setHistError(apiError(e).message)).finally(() => setHistLoading(false))
  }, [])
  const toggleHist = () => { const next = !histOpen; setHistOpen(next); if (next) loadHist() }

  // ── Actualizar precio (POST): crea una versión nueva vigente ──
  const openPrecio = (t: TarifaProceso) => {
    setPrecioForm({ valor: '', fecha_desde: todayISO(), descripcion: t.descripcion ?? '' })
    setPrecioModal(t)
  }
  const savePrecio = async () => {
    if (!precioModal) return
    const valor = Number(precioForm.valor)
    if (!precioForm.valor || Number.isNaN(valor) || valor <= 0) { toast.error('El nuevo valor debe ser un número mayor que 0'); return }
    setSaving(true)
    try {
      await materialApi.updatePrecioTarifaProceso({
        codigo: precioModal.codigo,
        valor,
        fecha_desde: precioForm.fecha_desde || undefined,
        descripcion: precioForm.descripcion || undefined,
      })
      toast.success('Precio actualizado · nueva versión vigente')
      setPrecioModal(null); loadVigentes(); if (histOpen) loadHist()
    } catch (e) { toast.error(apiError(e).message) } finally { setSaving(false) }
  }

  // ── Corregir (PATCH): edita la fila existente ──
  const openCorregir = (t: TarifaProceso) => {
    setCorregirForm({
      valor: String(num(t.valor)),
      descripcion: t.descripcion ?? '',
      unidad: t.unidad ?? '',
      fecha_desde: (t.fecha_desde ?? '').slice(0, 10),
      fecha_hasta: (t.fecha_hasta ?? '').slice(0, 10),
      activo: !!num(t.activo),
    })
    setCorregirModal(t)
  }
  const saveCorregir = async () => {
    if (!corregirModal) return
    const valor = Number(corregirForm.valor)
    if (corregirForm.valor !== '' && (Number.isNaN(valor) || valor < 0)) { toast.error('El valor debe ser un número mayor o igual que 0'); return }
    setSaving(true)
    try {
      await materialApi.corregirTarifaProceso(corregirModal.id, {
        valor: corregirForm.valor !== '' ? valor : undefined,
        descripcion: corregirForm.descripcion || undefined,
        unidad: corregirForm.unidad || undefined,
        fecha_desde: corregirForm.fecha_desde || undefined,
        fecha_hasta: corregirForm.fecha_hasta || null,
        activo: corregirForm.activo,
      })
      toast.success('Tarifa corregida')
      setCorregirModal(null); loadVigentes(); loadHist()
    } catch (e) { toast.error(apiError(e).message) } finally { setSaving(false) }
  }

  return (
    <>
      {/* ── Tarifas vigentes ── */}
      <Card title={`Tarifas de maquila vigentes (${vigentes.length})`}
        actions={<Button size="sm" variant="secondary" icon={<RefreshCw size={14} />} onClick={loadVigentes}>Refrescar</Button>}>
        <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
          Precio de maquila vigente por tipo de proceso. <strong>Actualizar precio</strong> crea una versión nueva y conserva el historial.
        </p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Código</th><th>Descripción</th>
                <th style={{ textAlign: 'right' }}>Valor</th>
                <th>Unidad</th><th>Vigente desde</th>
                {canWrite && <th></th>}
              </tr>
            </thead>
            <tbody>
              <TableState loading={loading} error={error} empty={vigentes.length === 0} cols={canWrite ? 6 : 5} onRetry={loadVigentes} />
              {!loading && !error && vigentes.map(t => (
                <tr key={t.id}>
                  <td><span className="mono" style={{ fontWeight: 700 }}>{t.codigo}</span></td>
                  <td>{t.descripcion || COD_TARIFA_LABEL[t.codigo] || <em style={{ color: 'var(--text-faint)' }}>—</em>}</td>
                  <td style={{ textAlign: 'right', fontWeight: 700 }} className="mono">{cop(num(t.valor))}</td>
                  <td>{t.unidad ?? <em style={{ color: 'var(--text-faint)' }}>—</em>}</td>
                  <td style={{ fontSize: 'var(--fs-sm)' }}>{fmtDMY(t.fecha_desde)}</td>
                  {canWrite && (
                    <td style={{ textAlign: 'right' }}>
                      <Button size="sm" icon={<Coins size={14} />} onClick={() => openPrecio(t)}>Actualizar precio</Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ── Historial ── */}
      <Card title="Historial de tarifas"
        actions={<Button size="sm" variant="secondary" icon={histOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />} onClick={toggleHist}>
          {histOpen ? 'Ocultar' : 'Ver historial'}
        </Button>}>
        {!histOpen ? (
          <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)', margin: 0 }}>
            Todas las versiones (vigentes y cerradas) de cada tarifa. Usa <strong>Corregir</strong> solo para arreglar errores de digitación.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Código</th><th>Descripción</th>
                  <th style={{ textAlign: 'right' }}>Valor</th>
                  <th>Unidad</th><th>Desde</th><th>Hasta</th><th>Estado</th>
                  {canWrite && <th></th>}
                </tr>
              </thead>
              <tbody>
                <TableState loading={histLoading} error={histError} empty={hist.length === 0} cols={canWrite ? 8 : 7} onRetry={loadHist} />
                {!histLoading && !histError && hist.map(t => {
                  const esVigente = t.fecha_hasta == null && !!num(t.activo)
                  return (
                    <tr key={t.id} style={esVigente ? { background: 'var(--green-50)' } : undefined}>
                      <td className="mono">{t.codigo}</td>
                      <td>{t.descripcion || COD_TARIFA_LABEL[t.codigo] || <em style={{ color: 'var(--text-faint)' }}>—</em>}</td>
                      <td style={{ textAlign: 'right', fontWeight: esVigente ? 700 : 400 }} className="mono">{cop(num(t.valor))}</td>
                      <td>{t.unidad ?? <em style={{ color: 'var(--text-faint)' }}>—</em>}</td>
                      <td style={{ fontSize: 'var(--fs-sm)' }}>{fmtDMY(t.fecha_desde)}</td>
                      <td style={{ fontSize: 'var(--fs-sm)' }}>{t.fecha_hasta ? fmtDMY(t.fecha_hasta) : <em style={{ color: 'var(--text-faint)' }}>—</em>}</td>
                      <td><span className={`badge badge--${esVigente ? 'success' : 'neutral'}`}>{esVigente ? 'Vigente' : 'Cerrada'}</span></td>
                      {canWrite && (
                        <td>
                          <Button variant="secondary" size="sm" icon={<Pencil size={14} />} title="Corregir (arreglar error de digitación)" onClick={() => openCorregir(t)}>Corregir</Button>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ── Modal: Actualizar precio (POST → versiona) ── */}
      <Modal open={precioModal !== null} title={`Actualizar precio — ${precioModal?.codigo ?? ''}`} onClose={() => setPrecioModal(null)}
        footer={<>
          <Button variant="secondary" onClick={() => setPrecioModal(null)}>Cancelar</Button>
          <Button onClick={savePrecio} disabled={saving || !precioForm.valor}>{saving ? 'Guardando…' : 'Guardar nuevo precio'}</Button>
        </>}>
        <div className="callout" style={{ marginBottom: '1rem' }}>
          Crea una <strong>versión nueva</strong> de la tarifa: cierra la vigente y deja esta como actual. El histórico se conserva.
        </div>
        <div className="grid grid--form">
          <Input label="Código" value={precioModal?.codigo ?? ''} readOnly disabled />
          <Input label="Nuevo valor (COP)" type="number" step="1000" required placeholder="0"
            value={precioForm.valor} onChange={e => setPrecioForm(f => ({ ...f, valor: e.target.value }))} />
          <Input label="Vigente desde" type="date"
            value={precioForm.fecha_desde} onChange={e => setPrecioForm(f => ({ ...f, fecha_desde: e.target.value }))} />
          <Input label="Descripción (opcional)"
            value={precioForm.descripcion} onChange={e => setPrecioForm(f => ({ ...f, descripcion: e.target.value }))} />
        </div>
      </Modal>

      {/* ── Modal: Corregir (PATCH → edita la fila) ── */}
      <Modal open={corregirModal !== null} title={`Corregir tarifa — ${corregirModal?.codigo ?? ''}`} onClose={() => setCorregirModal(null)}
        footer={<>
          <Button variant="secondary" onClick={() => setCorregirModal(null)}>Cancelar</Button>
          <Button onClick={saveCorregir} disabled={saving}>{saving ? 'Guardando…' : 'Guardar corrección'}</Button>
        </>}>
        <div className="callout" style={{ marginBottom: '1rem' }}>
          <strong>Solo para arreglar errores de digitación.</strong> Edita esta misma fila sin crear una versión nueva.
          Para un cambio de precio real usa <em>Actualizar precio</em>.
        </div>
        <div className="grid grid--form">
          <Input label="Código" value={corregirModal?.codigo ?? ''} readOnly disabled />
          <Input label="Valor (COP)" type="number" step="1000"
            value={corregirForm.valor} onChange={e => setCorregirForm(f => ({ ...f, valor: e.target.value }))} />
          <Input label="Unidad" value={corregirForm.unidad} onChange={e => setCorregirForm(f => ({ ...f, unidad: e.target.value }))} />
          <Input label="Vigente desde" type="date"
            value={corregirForm.fecha_desde} onChange={e => setCorregirForm(f => ({ ...f, fecha_desde: e.target.value }))} />
          <Input label="Vigente hasta" type="date" helper="Vacío = vigente (sin cierre)"
            value={corregirForm.fecha_hasta} onChange={e => setCorregirForm(f => ({ ...f, fecha_hasta: e.target.value }))} />
          <Input label="Descripción" value={corregirForm.descripcion} onChange={e => setCorregirForm(f => ({ ...f, descripcion: e.target.value }))} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', paddingTop: '1.5rem' }}>
            <input type="checkbox" id="tp-activo" checked={corregirForm.activo} onChange={e => setCorregirForm(f => ({ ...f, activo: e.target.checked }))} />
            <label htmlFor="tp-activo" style={{ cursor: 'pointer', userSelect: 'none' }}>Activo</label>
          </div>
        </div>
      </Modal>
    </>
  )
}

// Gestión de transporte (antes vivían en la página Volquetas): dueños, volquetas y tarifas de flete por zona.
// ════════════════════════════════════════════════════════════════════════════
// DUEÑOS
// ════════════════════════════════════════════════════════════════════════════
export function DuenosTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast()
  const { data, loading, error, reload } = useDuenos()
  const [modal, setModal] = useState<null | 'nuevo' | number>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ nombre: '', titular: '', cc: '', banco: '', numero_cuenta: '', alias: '', telefono: '', ciudad: '', nequi: false, estado: 'activo' })
  const f = (k: keyof typeof form, v: string | boolean) => setForm(s => ({ ...s, [k]: v }))

  const openNuevo = () => { setForm({ nombre: '', titular: '', cc: '', banco: '', numero_cuenta: '', alias: '', telefono: '', ciudad: '', nequi: false, estado: 'activo' }); setModal('nuevo') }
  const openEdit = (id: number) => {
    const d = data.find(x => x.id === id)!
    setForm({ nombre: d.nombre, titular: d.titular ?? '', cc: d.cc ?? '', banco: d.banco ?? '', numero_cuenta: d.numero_cuenta ?? '', alias: d.alias ?? '', telefono: d.telefono ?? '', ciudad: d.ciudad ?? '', nequi: !!num(d.nequi), estado: d.estado })
    setModal(id)
  }
  const save = async () => {
    if (!form.nombre.trim()) return
    setSaving(true)
    const body = {
      nombre: form.nombre.trim(), titular: form.titular || undefined, cc: form.cc || undefined,
      banco: form.banco || undefined, numero_cuenta: form.numero_cuenta || undefined, alias: form.alias || undefined,
      telefono: form.telefono || undefined, ciudad: form.ciudad || undefined, nequi: form.nequi, estado: form.estado,
    }
    try {
      if (modal === 'nuevo') { await materialApi.createDueno(body); toast.success('Dueño creado') }
      else if (typeof modal === 'number') { await materialApi.updateDueno(modal, body); toast.success('Dueño actualizado') }
      setModal(null); reload()
    } catch (e) { toast.error(apiError(e).message) } finally { setSaving(false) }
  }
  const confirmar = useConfirm()
  const soloUna = useSoloUna()
  const del = soloUna(async (id: number, nombre: string) => {
    if (!(await confirmar(`¿Eliminar el dueño "${nombre}"?`))) return
    try { await materialApi.deleteDueno(id); toast.success('Dueño eliminado'); reload() }
    catch (e) { const { code, message } = apiError(e); toast.error(code ? (CODE_MSG[code] ?? message) : message) }
  })

  return (
    <>
      <Card title={`Dueños de volqueta (${data.length})`} actions={canWrite && <Button size="sm" icon={<Plus size={16} />} onClick={openNuevo}>Nuevo dueño</Button>}>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Nombre</th><th>Alias</th><th>Banco</th><th>N.° cuenta</th><th>Teléfono</th><th>Nequi</th><th>Estado</th>{canWrite && <th></th>}</tr></thead>
            <tbody>
              <TableState loading={loading} error={error} empty={data.length === 0} cols={canWrite ? 8 : 7} onRetry={reload} />
              {!loading && !error && data.map(d => (
                <tr key={d.id}>
                  <td style={{ fontWeight: 700 }}>{d.nombre}</td>
                  <td>{d.alias ?? '—'}</td>
                  <td>{d.banco ?? '—'}</td>
                  <td className="mono" style={{ fontSize: 'var(--fs-sm)' }}>{d.numero_cuenta ?? '—'}</td>
                  <td className="mono" style={{ fontSize: 'var(--fs-sm)' }}>{d.telefono ?? '—'}</td>
                  <td>{num(d.nequi) ? 'Sí' : '—'}</td>
                  <td><span className={`badge badge--${d.estado === 'activo' ? 'success' : 'neutral'}`}>{d.estado}</span></td>
                  {canWrite && <td><div className="row" style={{ gap: 4 }}><Button aria-label={`Editar ${d.nombre}`} variant="secondary" size="sm" icon={<Pencil size={14} />} onClick={() => openEdit(d.id)} /><Button aria-label={`Eliminar ${d.nombre}`} variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={() => del(d.id, d.nombre)} /></div></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modal !== null} title={modal === 'nuevo' ? 'Nuevo dueño' : 'Editar dueño'} onClose={() => setModal(null)}
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancelar</Button><Button onClick={save} disabled={saving || !form.nombre.trim()}>Guardar</Button></>}>
        <div className="grid grid--form">
          <Input label="Nombre" required value={form.nombre} onChange={e => f('nombre', e.target.value)} />
          <Input label="Alias (pago)" value={form.alias} onChange={e => f('alias', e.target.value)} />
          <Input label="Titular de la cuenta" value={form.titular} onChange={e => f('titular', e.target.value)} />
          <Input label="Cédula (CC)" value={form.cc} onChange={e => f('cc', e.target.value)} />
          <Input label="Banco" value={form.banco} onChange={e => f('banco', e.target.value)} />
          <Input label="N.° cuenta" value={form.numero_cuenta} onChange={e => f('numero_cuenta', e.target.value)} />
          <Input label="Teléfono" value={form.telefono} onChange={e => f('telefono', e.target.value)} />
          <Input label="Ciudad" value={form.ciudad} onChange={e => f('ciudad', e.target.value)} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', paddingTop: '1.5rem' }}>
            <input type="checkbox" id="vol-dueno-nequi" checked={form.nequi} onChange={e => f('nequi', e.target.checked)} />
            <label htmlFor="vol-dueno-nequi" style={{ cursor: 'pointer', userSelect: 'none' }}>Usa Nequi</label>
          </div>
          {typeof modal === 'number' && <Select label="Estado" options={[{ value: 'activo', label: 'Activo' }, { value: 'inactivo', label: 'Inactivo' }]} value={form.estado} onChange={e => f('estado', e.target.value)} />}
        </div>
      </Modal>
    </>
  )
}

// ════════════════════════════════════════════════════════════════════════════
// VOLQUETAS (vehículos)
// ════════════════════════════════════════════════════════════════════════════
export function VolquetasTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast()
  const [todas, setTodas] = useState(false)
  const [data, setData] = useState<Volqueta[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modal, setModal] = useState<null | 'nuevo' | number>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ id_dueno: '' as number | '', placa: '', tipo_vehiculo: '', conductor: '', conductor_cc: '', capacidad_ton: '', activo: true })
  const f = (k: keyof typeof form, v: string | boolean | number) => setForm(s => ({ ...s, [k]: v }))

  const load = useCallback(() => {
    setLoading(true); setError(null)
    materialApi.getVolquetas(todas).then(setData).catch(e => setError(apiError(e).message)).finally(() => setLoading(false))
  }, [todas])
  useEffect(() => { load() }, [load])

  const openNuevo = () => { setForm({ id_dueno: '', placa: '', tipo_vehiculo: '', conductor: '', conductor_cc: '', capacidad_ton: '', activo: true }); setModal('nuevo') }
  const openEdit = (id: number) => {
    const v = data.find(x => x.id === id)!
    setForm({ id_dueno: v.dueno_id ?? '', placa: v.placa, tipo_vehiculo: v.tipo_vehiculo ?? '', conductor: v.conductor ?? '', conductor_cc: '', capacidad_ton: v.capacidad_ton != null ? String(num(v.capacidad_ton)) : '', activo: !!num(v.activo) })
    setModal(id)
  }
  const save = async () => {
    if (!form.placa.trim()) return
    setSaving(true)
    try {
      if (modal === 'nuevo') {
        if (form.id_dueno === '') { toast.error('Selecciona el dueño de la volqueta'); setSaving(false); return }
        await materialApi.createVolqueta({
          id_dueno_volqueta: form.id_dueno, placa: form.placa.trim().toUpperCase(),
          tipo_vehiculo: form.tipo_vehiculo || undefined, conductor: form.conductor || undefined,
          conductor_cc: form.conductor_cc || undefined,
          capacidad_ton: form.capacidad_ton ? Number(form.capacidad_ton) : undefined,
          activo: form.activo ? 1 : 0,
        })
        toast.success('Volqueta creada')
      } else if (typeof modal === 'number') {
        await materialApi.updateVolqueta(modal, {
          id_dueno_volqueta: form.id_dueno === '' ? undefined : form.id_dueno,
          placa: form.placa.trim().toUpperCase(), tipo_vehiculo: form.tipo_vehiculo || undefined,
          conductor: form.conductor || undefined, conductor_cc: form.conductor_cc || undefined,
          capacidad_ton: form.capacidad_ton ? Number(form.capacidad_ton) : undefined,
          activo: form.activo ? 1 : 0,
        })
        toast.success('Volqueta actualizada')
      }
      setModal(null); invalidateMaterialCatalog('volquetas'); load()
    } catch (e) { toast.error(apiError(e).message) } finally { setSaving(false) }
  }
  const confirmar = useConfirm()
  const soloUna = useSoloUna()
  const del = soloUna(async (id: number, placa: string) => {
    if (!(await confirmar(`¿Eliminar la volqueta ${placa}?`))) return
    try { await materialApi.deleteVolqueta(id); toast.success('Volqueta eliminada'); invalidateMaterialCatalog('volquetas'); load() }
    catch (e) { const { code, message } = apiError(e); toast.error(code ? (CODE_MSG[code] ?? message) : message) }
  })

  return (
    <>
      <Card title={`Volquetas (${data.length})`} actions={<div className="row" style={{ gap: 8 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 'var(--fs-sm)', cursor: 'pointer' }}>
          <input type="checkbox" checked={todas} onChange={e => setTodas(e.target.checked)} /> Ver inactivas
        </label>
        {canWrite && <Button size="sm" icon={<Plus size={16} />} onClick={openNuevo}>Nueva volqueta</Button>}
      </div>}>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Placa</th><th>Dueño</th><th>Conductor</th><th>Tipo</th><th style={{ textAlign: 'right' }}>Cap. (t)</th><th>Estado</th>{canWrite && <th></th>}</tr></thead>
            <tbody>
              <TableState loading={loading} error={error} empty={data.length === 0} cols={canWrite ? 7 : 6} onRetry={load} />
              {!loading && !error && data.map(v => (
                <tr key={v.id}>
                  <td style={{ fontWeight: 700 }} className="mono">{v.placa}</td>
                  <td>{v.dueno ?? v.dueno_nombre ?? '—'}</td>
                  <td>{v.conductor ?? '—'}</td>
                  <td>{v.tipo_vehiculo ?? '—'}</td>
                  <td style={{ textAlign: 'right' }} className="mono">{v.capacidad_ton != null ? num(v.capacidad_ton) : '—'}</td>
                  <td><span className={`badge badge--${num(v.activo) ? 'success' : 'neutral'}`}>{num(v.activo) ? 'Activa' : 'Inactiva'}</span></td>
                  {canWrite && <td><div className="row" style={{ gap: 4 }}><Button aria-label="Editar" variant="secondary" size="sm" icon={<Pencil size={14} />} onClick={() => openEdit(v.id)} /><Button aria-label="Eliminar" variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={() => del(v.id, v.placa)} /></div></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modal !== null} title={modal === 'nuevo' ? 'Nueva volqueta' : 'Editar volqueta'} onClose={() => setModal(null)}
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancelar</Button><Button onClick={save} disabled={saving || !form.placa.trim()}>Guardar</Button></>}>
        <div className="grid grid--form">
          <DuenoSelect required value={form.id_dueno} onChange={v => f('id_dueno', v)} />
          <Input label="Placa" required value={form.placa} onChange={e => f('placa', e.target.value)} style={{ fontFamily: 'var(--font-mono)' }} />
          <Input label="Conductor" value={form.conductor} onChange={e => f('conductor', e.target.value)} />
          <Input label="Cédula conductor" value={form.conductor_cc} onChange={e => f('conductor_cc', e.target.value)} />
          <Input label="Tipo de vehículo" value={form.tipo_vehiculo} onChange={e => f('tipo_vehiculo', e.target.value)} placeholder="Volqueta / Mula…" />
          <Input label="Capacidad (t)" type="number" step="0.1" value={form.capacidad_ton} onChange={e => f('capacidad_ton', e.target.value)} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', paddingTop: '1.5rem' }}>
            <input type="checkbox" id="vol-api-activo" checked={form.activo} onChange={e => f('activo', e.target.checked)} />
            <label htmlFor="vol-api-activo" style={{ cursor: 'pointer', userSelect: 'none' }}>Volqueta activa</label>
          </div>
        </div>
      </Modal>
    </>
  )
}

// ════════════════════════════════════════════════════════════════════════════
// TARIFAS DE FLETE POR ZONA (Tarifa_Zona)
// ════════════════════════════════════════════════════════════════════════════
export function TarifasFleteTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast()
  const [data, setData] = useState<TarifaZona[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modal, setModal] = useState<null | 'nuevo' | number>(null)
  const [saving, setSaving] = useState(false)
  const [del, setDel] = useState<{ id: number; label: string } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [form, setForm] = useState({ id_zona: '' as number | '', valor_tonelada: '', vigente_desde: '', vigente_hasta: '', activo: true })
  const f = (k: keyof typeof form, v: string | boolean | number) => setForm(s => ({ ...s, [k]: v }))

  const load = useCallback(() => {
    setLoading(true); setError(null)
    materialApi.getTarifasZona().then(setData).catch(e => setError(apiError(e).message)).finally(() => setLoading(false))
  }, [])
  useEffect(() => { load() }, [load])

  const openNuevo = () => { setForm({ id_zona: '', valor_tonelada: '', vigente_desde: '', vigente_hasta: '', activo: true }); setModal('nuevo') }
  const openEdit = (id: number) => {
    const t = data.find(x => x.id === id)!
    setForm({
      id_zona: t.id_zona ?? '', valor_tonelada: t.valor_tonelada != null ? String(num(t.valor_tonelada)) : '',
      vigente_desde: t.vigente_desde?.slice(0, 10) ?? '', vigente_hasta: t.vigente_hasta?.slice(0, 10) ?? '', activo: !!num(t.activo),
    })
    setModal(id)
  }
  const save = async () => {
    if (!form.valor_tonelada) return
    setSaving(true)
    try {
      if (modal === 'nuevo') {
        if (form.id_zona === '') { toast.error('Selecciona la zona'); setSaving(false); return }
        await materialApi.createTarifaZona({
          id_zona: form.id_zona, valor_tonelada: Number(form.valor_tonelada),
          vigente_desde: form.vigente_desde || undefined, vigente_hasta: form.vigente_hasta || undefined, activo: form.activo,
        })
        toast.success('Tarifa creada')
      } else if (typeof modal === 'number') {
        await materialApi.updateTarifaZona(modal, {
          id_zona: form.id_zona === '' ? undefined : form.id_zona, valor_tonelada: Number(form.valor_tonelada),
          vigente_desde: form.vigente_desde || undefined, vigente_hasta: form.vigente_hasta || undefined, activo: form.activo,
        })
        toast.success('Tarifa actualizada')
      }
      setModal(null); load()
    } catch (e) { toast.error(apiError(e).message) } finally { setSaving(false) }
  }
  const confirmDelete = async () => {
    if (!del) return
    setDeleting(true)
    try { await materialApi.deleteTarifaZona(del.id); toast.success('Tarifa eliminada'); setDel(null); load() }
    catch (e) { toast.error(apiError(e).message); setDel(null) } finally { setDeleting(false) }
  }

  return (
    <>
      <Card title={`Tarifas de flete por zona (${data.length})`}
        actions={canWrite && <Button size="sm" icon={<Plus size={16} />} onClick={openNuevo}>Nueva tarifa</Button>}>
        <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
          Flete base por tonelada de cada zona. Al activar una tarifa nueva se cierra la vigente anterior de esa zona.
          El flete de cada entrada se calcula al registrarla; aquí solo se administran las tarifas base.
        </p>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Zona</th><th style={{ textAlign: 'right' }}>Valor /t</th><th>Vigente desde</th><th>Vigente hasta</th><th>Estado</th>{canWrite && <th></th>}</tr></thead>
            <tbody>
              <TableState loading={loading} error={error} empty={data.length === 0} cols={canWrite ? 6 : 5} onRetry={load} />
              {!loading && !error && data.map(t => (
                <tr key={t.id}>
                  <td style={{ fontWeight: 700 }}>{t.zona ?? '—'}</td>
                  <td style={{ textAlign: 'right' }} className="mono">{cop(num(t.valor_tonelada))}</td>
                  <td>{t.vigente_desde ? fmtDMY(t.vigente_desde) : '—'}</td>
                  <td>{t.vigente_hasta ? fmtDMY(t.vigente_hasta) : <em style={{ color: 'var(--text-faint)' }}>vigente</em>}</td>
                  <td><span className={`badge badge--${num(t.activo) ? 'success' : 'neutral'}`}>{num(t.activo) ? 'Activa' : 'Cerrada'}</span></td>
                  {canWrite && <td><div className="row" style={{ gap: 4 }}><Button aria-label="Editar" variant="secondary" size="sm" icon={<Pencil size={14} />} onClick={() => openEdit(t.id)} /><Button aria-label="Eliminar" variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={() => setDel({ id: t.id, label: `la tarifa de ${t.zona ?? 'la zona'}` })} /></div></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modal !== null} title={modal === 'nuevo' ? 'Nueva tarifa de flete' : 'Editar tarifa'} onClose={() => setModal(null)}
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancelar</Button><Button onClick={save} disabled={saving || !form.valor_tonelada}>Guardar</Button></>}>
        <div className="grid grid--form">
          <ZonaSelect required value={form.id_zona} onChange={v => f('id_zona', v)} showTarifa={false} />
          <Input label="Valor por tonelada (COP)" type="number" step="1000" required value={form.valor_tonelada} onChange={e => f('valor_tonelada', e.target.value)} />
          <Input label="Vigente desde" type="date" value={form.vigente_desde} onChange={e => f('vigente_desde', e.target.value)} />
          <Input label="Vigente hasta" type="date" value={form.vigente_hasta} onChange={e => f('vigente_hasta', e.target.value)} helper="Opcional. Vacío = vigente." />
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', paddingTop: '1.5rem' }}>
            <input type="checkbox" id="tarifa-flete-activo" checked={form.activo} onChange={e => f('activo', e.target.checked)} />
            <label htmlFor="tarifa-flete-activo" style={{ cursor: 'pointer', userSelect: 'none' }}>Tarifa activa</label>
          </div>
        </div>
      </Modal>

      <ConfirmDeleteModal open={!!del} title="Borrar tarifa" itemLabel={del?.label} loading={deleting}
        onCancel={() => setDel(null)} onConfirm={confirmDelete} />
    </>
  )
}


// ════════════════════════════════════════════════════════════════════════════
// PÁGINA
// ════════════════════════════════════════════════════════════════════════════
export function CatalogosApiPage() {
  const canWrite = useCanWrite('materiales')
  const [tabUrl, setTab] = useTabParam<CatTab>(['zonas', 'duenos', 'volquetas', 'tarifas-flete', 'mineros', 'minas', 'precios', 'tarifas-proceso'])
  // Valeria (agua y volquetas): zonas, dueños, volquetas y tarifas de flete (el backend le deja escribir ahí).
  // Minas solo en lectura: el backend no le permite modificarlas. Mineros, precios y maquila no los ve.
  const esValeria = useAuth().user?.role === 'valeria'
  const tabs = esValeria ? TABS.filter(t => TABS_VALERIA.includes(t.key)) : TABS
  const tab = tabs.some(t => t.key === tabUrl) ? tabUrl : tabs[0].key

  return (
    <div className="page">
      <PageHeader title="Catálogos" subtitle="Zonas, dueños, volquetas, tarifas de flete, mineros, minas, precios de material y tarifas de maquila" />
      {!canWrite && <ReadOnlyBanner />}

      <div className="segment" role="tablist" style={{ marginBottom: 18, flexWrap: 'wrap' }}>
        {tabs.map(t => (
          <button key={t.key} role="tab" aria-selected={tab === t.key}
            className={`segment__btn ${tab === t.key ? 'segment__btn--active' : ''}`}
            onClick={() => setTab(t.key)}>{t.label}</button>
        ))}
      </div>

      {tab === 'zonas' && <ZonasTab canWrite={canWrite} />}
      {tab === 'duenos' && <DuenosTab canWrite={canWrite} />}
      {tab === 'volquetas' && <VolquetasTab canWrite={canWrite} />}
      {tab === 'tarifas-flete' && <TarifasFleteTab canWrite={canWrite} />}
      {tab === 'mineros' && <MinerosTab canWrite={canWrite} />}
      {tab === 'minas' && <MinasTab canWrite={canWrite && !esValeria} />}
      {tab === 'precios' && <PreciosMaterialTab canWrite={canWrite} />}
      {tab === 'tarifas-proceso' && <TarifasProcesoTab canWrite={canWrite} />}
    </div>
  )
}
