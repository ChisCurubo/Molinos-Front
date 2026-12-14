import { useCallback, useEffect, useState } from 'react'
import { Pencil, Plus, ShieldCheck, Trash2, UserCog } from 'lucide-react'
import {
  Badge, Button, Card, Checkbox, Input, Modal, Select, CardList, CardRow, KpiTile,
} from '@/components/ui'
import { PageHeader, ReadOnlyBanner, EmptyState } from '@/components/common/Page'
import { useAuth } from '@/context/AuthContext'
import { useCanWrite } from '@/hooks/usePermissions'
import { authApi } from '@/api/auth'
import { apiErrorMessage } from '@/api/client'

// id_rol del backend (tabla Roles). 4 quedó sin acceso y 7 (Cindy) no tiene rol en el front: no se ofrecen.
const ROLES_API: { id: number; label: string }[] = [
  { id: 1, label: 'Administrador (David)' },
  { id: 2, label: 'Financiero (Juliana)' },
  { id: 3, label: 'Materiales (Vicky)' },
  { id: 5, label: 'Materiales (Ginna)' },
  { id: 6, label: 'Importaciones (Ángela)' },
  { id: 8, label: 'Mulas y agua (Mafe)' },
  { id: 9, label: 'Agua y volquetas (Valeria)' },
]
const roleOptions = ROLES_API.map((r) => ({ value: String(r.id), label: r.label }))
const roleLabel = (id: number) => ROLES_API.find((r) => r.id === id)?.label ?? `Rol ${id}`

interface UsuarioApi { id: number; username: string; id_rol: number; activo: number | boolean }

const EMPTY = { username: '', id_rol: '3', password: '', activo: true }

export function UsuariosPage() {
  const canWrite = useCanWrite('usuarios')
  const { user: current } = useAuth()
  const [users, setUsers] = useState<UsuarioApi[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<UsuarioApi | null>(null)
  const [form, setForm] = useState(EMPTY)
  const [err, setErr] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const data = await authApi.getUsuarios()
      setUsers(Array.isArray(data) ? data : [])
      setError('')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { void load() }, [load])

  const openCreate = () => { setEditing(null); setForm(EMPTY); setErr({}); setOpen(true) }
  const openEdit = (u: UsuarioApi) => {
    setEditing(u)
    setForm({ username: u.username, id_rol: String(u.id_rol), password: '', activo: Boolean(u.activo) })
    setErr({})
    setOpen(true)
  }

  const submit = async () => {
    const e: Record<string, string> = {}
    if (!form.username.trim()) e.username = 'Ingrese el usuario.'
    if (!editing && !form.password) e.password = 'Defina una contraseña inicial.'
    if (form.password && !(form.password.length >= 8 && /[A-Za-z]/.test(form.password) && /\d/.test(form.password))) {
      e.password = 'Mínimo 8 caracteres, con letra y número.'
    }
    setErr(e)
    if (Object.keys(e).length) return

    setSaving(true)
    try {
      const body: Record<string, unknown> = { username: form.username.trim(), id_rol: Number(form.id_rol), activo: form.activo }
      if (form.password) body.password = form.password
      if (editing) await authApi.updateUsuario(editing.id, body)
      else await authApi.createUsuario({ username: form.username.trim(), password: form.password, id_rol: Number(form.id_rol), activo: form.activo })
      setOpen(false)
      await load()
    } catch (ex) {
      setErr({ form: apiErrorMessage(ex) })
    } finally {
      setSaving(false)
    }
  }

  const remove = async (u: UsuarioApi) => {
    if (!confirm(`¿Eliminar a ${u.username}? Si tiene historial, mejor desactívelo.`)) return
    try { await authApi.deleteUsuario(u.id); await load() } catch (ex) { setError(apiErrorMessage(ex)) }
  }

  return (
    <div className="page">
      <PageHeader
        title="Usuarios y accesos"
        subtitle="Administre las cuentas del sistema y sus roles."
        actions={canWrite && <Button icon={<Plus size={18} />} onClick={openCreate}>Nuevo usuario</Button>}
      />
      {!canWrite && <ReadOnlyBanner />}
      {error && <p role="alert" style={{ color: 'var(--rose-700)', fontWeight: 600, marginBottom: 12 }}>{error}</p>}

      <div className="grid grid--kpi" style={{ marginBottom: 20 }}>
        <KpiTile label="Usuarios totales" value={users.length} icon={<UserCog size={16} />} accent="green" />
        <KpiTile label="Activos" value={users.filter((u) => u.activo).length} icon={<ShieldCheck size={16} />} accent="emerald" />
      </div>

      <Card title="Cuentas del sistema">
        {loading ? (
          <p>Cargando…</p>
        ) : users.length === 0 ? (
          <EmptyState title="Sin usuarios" />
        ) : (
          <CardList>
            {users.map((u) => (
              <CardRow
                key={u.id}
                title={`${u.username}${String(u.id) === current?.id ? ' (usted)' : ''}`}
                status={
                  <>
                    <Badge tone="info">{roleLabel(u.id_rol)}</Badge>
                    <Badge tone={u.activo ? 'success' : 'neutral'}>{u.activo ? 'Activo' : 'Inactivo'}</Badge>
                  </>
                }
                extra={
                  canWrite && (
                    <div className="row" style={{ gap: 8 }}>
                      <Button variant="secondary" size="sm" icon={<Pencil size={16} />} aria-label={`Editar ${u.username}`} onClick={() => openEdit(u)} />
                      {String(u.id) !== current?.id && (
                        <Button variant="ghost" size="sm" icon={<Trash2 size={16} />} aria-label={`Eliminar ${u.username}`} onClick={() => void remove(u)} />
                      )}
                    </div>
                  )
                }
              />
            ))}
          </CardList>
        )}
      </Card>

      <Modal
        open={open}
        title={editing ? `Editar usuario — ${editing.username}` : 'Nuevo usuario'}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={() => void submit()} disabled={saving}>{editing ? 'Guardar cambios' : 'Crear usuario'}</Button>
          </>
        }
      >
        <div className="grid grid--form">
          <Input label="Usuario" value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} error={err.username} required />
          <Select label="Rol" options={roleOptions} value={form.id_rol} onChange={(e) => setForm((f) => ({ ...f, id_rol: e.target.value }))} required />
          <Input
            label={editing ? 'Nueva contraseña (opcional)' : 'Contraseña inicial'}
            type="password"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            error={err.password}
            helper={editing ? 'Déjela vacía para no cambiarla.' : 'Mínimo 8 caracteres, con letra y número.'}
            required={!editing}
          />
        </div>
        <Checkbox label="Cuenta activa" checked={form.activo} onChange={(e) => setForm((f) => ({ ...f, activo: e.target.checked }))} />
        {err.form && <p role="alert" style={{ color: 'var(--rose-700)', fontWeight: 600 }}>{err.form}</p>}
      </Modal>
    </div>
  )
}
