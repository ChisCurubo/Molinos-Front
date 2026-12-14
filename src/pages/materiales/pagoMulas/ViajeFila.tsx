import { useEffect, useState, type ReactNode } from 'react'
import { Banknote, CheckCircle2, ChevronDown, ChevronRight, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui'
import { apiError } from '@/api/client'
import { num } from '@/api/material'
import { pagosMulasApi, type AbonoMula, type MulaDespacho } from '@/api/pagosMulas'
import { formatCOP, formatDate } from '@/utils/format'
import { pendiente, viajeLabel } from './agrupar'
import { ComprobanteLink, METODO_LABEL } from './comun'

const cop = formatCOP

interface Props {
  d: MulaDespacho
  /** Mostrar el proveedor en la fila (en listas planas como Pagadas). */
  conProveedor?: boolean
  /** Botones a la derecha (Pagar, editar, eliminar). */
  acciones?: ReactNode
}

/** Un viaje: resumen + desplegable con los abonos que se le han hecho. */
export function ViajeFila({ d, conProveedor, acciones }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [abonos, setAbonos] = useState<AbonoMula[] | null>(null)
  const [err, setErr] = useState<string | null>(null)

  // Se carga al abrir y se refresca si cambia lo pagado (tras registrar un pago).
  const pagado = num(d.total_pagado)
  useEffect(() => {
    if (!abierto) return
    let vivo = true
    setErr(null)
    pagosMulasApi.getDetalle(d.id)
      .then(r => { if (vivo) setAbonos(r.abonos ?? []) })
      .catch(e => { if (vivo) setErr(apiError(e).message) })
    return () => { vivo = false }
  }, [abierto, d.id, pagado])

  const neto = num(d.abono_neto) || num(d.valor)
  const falta = pendiente(d)
  const saldado = falta <= 0.01
  const pct = neto > 0 ? Math.min(100, Math.round((pagado / neto) * 100)) : 0
  const Chevron = abierto ? ChevronDown : ChevronRight

  return (
    <div style={{ borderTop: '1px solid var(--border-default)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem 1.25rem', flexWrap: 'wrap', padding: '0.75rem 1rem' }}>
        <button
          type="button" aria-expanded={abierto} onClick={() => setAbierto(a => !a)}
          title={abierto ? 'Ocultar abonos' : 'Ver abonos'}
          style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flex: '1 1 14rem', minWidth: 0, background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left', color: 'inherit', font: 'inherit' }}
        >
          <Chevron size={18} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
          <span style={{ minWidth: 0 }}>
            <strong style={{ display: 'block', fontSize: 'var(--fs-md)' }}>{viajeLabel(d)}{conProveedor && <span style={{ fontWeight: 500, color: 'var(--text-muted)' }}> · {d.proveedor ?? `Proveedor #${d.id_proveedor}`}</span>}</strong>
            <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>
              {formatDate(d.fecha)}{d.factura_num ? ` · Cuenta ${d.factura_num}` : ''}
            </span>
          </span>
        </button>

        <div style={{ flex: '1 1 11rem', minWidth: '9rem' }}>
          <div style={{ height: 6, background: '#e7e5e4', borderRadius: 99, overflow: 'hidden' }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Pagado">
            <span style={{ display: 'block', height: '100%', width: `${pct}%`, background: '#16a34a' }} />
          </div>
          <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 4 }}>
            Pagado <span className="mono">{cop(pagado)}</span> de <span className="mono">{cop(neto)}</span>
          </div>
        </div>

        <div style={{ textAlign: 'right', minWidth: '7.5rem' }}>
          {saldado ? (
            <span style={{ color: '#15803d', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <CheckCircle2 size={16} aria-hidden="true" /> Pagado
            </span>
          ) : (
            <>
              <span style={{ display: 'block', fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>Falta</span>
              <strong className="mono" style={{ fontSize: 'var(--fs-lg, 1.2rem)', color: '#b45309' }}>{cop(falta)}</strong>
            </>
          )}
        </div>

        {acciones && <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>{acciones}</div>}
      </div>

      {abierto && (
        <div style={{ padding: '0.25rem 1rem 0.9rem 3.2rem', background: '#fafaf9' }}>
          {err ? (
            <span style={{ color: 'var(--rose-600)', fontSize: 'var(--fs-sm)' }}>{err}</span>
          ) : abonos === null ? (
            <span style={{ color: 'var(--text-muted)', fontSize: 'var(--fs-sm)' }}>Cargando…</span>
          ) : abonos.length === 0 ? (
            <em style={{ color: 'var(--text-faint)', fontSize: 'var(--fs-sm)' }}>Sin abonos todavía.</em>
          ) : (
            <div className="table-wrap">
              <table className="data-table" style={{ fontSize: 'var(--fs-sm)' }}>
                <thead><tr><th>Fecha</th><th>Método</th><th style={{ textAlign: 'right' }}>Valor</th><th>Comprobante</th></tr></thead>
                <tbody>
                  {abonos.map(a => (
                    <tr key={a.id}>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(a.fecha_abono)}</td>
                      <td>{METODO_LABEL(a.metodo_pago)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: '#15803d' }} className="mono">{cop(num(a.valor))}</td>
                      <td><ComprobanteLink url={a.comprobante_url} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

interface AccionesProps {
  d: MulaDespacho
  canWrite: boolean
  onPagar: () => void
  onDetalle: (d: MulaDespacho) => void
  onEditar: (d: MulaDespacho) => void
  onEliminar: (d: MulaDespacho) => void
}

/** Pagar (solo si falta), ver/editar abonos, editar y eliminar el viaje. */
export function AccionesViaje({ d, canWrite, onPagar, onDetalle, onEditar, onEliminar }: AccionesProps) {
  if (!canWrite) return null
  return (
    <>
      {pendiente(d) > 0.01 && d.estado_pago !== 'anulado' && (
        <Button size="sm" icon={<Banknote size={14} />} aria-label={`Pagar ${viajeLabel(d)}`}
          // Sin viaje vinculado no se puede limitar el pago a este despacho: se reparte entre los pendientes del proveedor.
          title={d.id_viaje == null ? 'Sin viaje vinculado: el pago se reparte entre los pendientes del proveedor' : undefined}
          onClick={onPagar}>Pagar</Button>
      )}
      {num(d.total_pagado) > 0 && <Button size="sm" variant="ghost" onClick={() => onDetalle(d)}>Abonos</Button>}
      <Button variant="ghost" size="sm" icon={<Pencil size={14} />} aria-label={`Editar ${viajeLabel(d)}`} onClick={() => onEditar(d)} />
      <Button variant="ghost" size="sm" icon={<Trash2 size={14} />} aria-label={`Eliminar ${viajeLabel(d)}`} onClick={() => onEliminar(d)} />
    </>
  )
}
