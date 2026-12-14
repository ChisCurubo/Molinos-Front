import { useMemo, useState } from 'react'
import { Card, KpiTile, Pagination } from '@/components/ui'
import { usePaginado } from '@/hooks/usePaginado'
import { num } from '@/api/material'
import { formatCOP } from '@/utils/format'
import type { MulaDespacho } from '@/api/pagosMulas'
import { agruparPor, filtrar, FILTROS_VACIOS, pendiente, porProveedor, esPendiente, type Filtros, type GrupoProveedor } from './agrupar'
import { AccionesViaje, ViajeFila } from './ViajeFila'
import { FiltrosBar } from './FiltrosBar'

const cop = formatCOP

interface Props {
  canWrite: boolean
  despachos: MulaDespacho[]
  loading: boolean
  error: string | null
  onReintentar: () => void
  onPagar: (g: GrupoProveedor, seleccion: MulaDespacho[]) => void
  onEditar: (d: MulaDespacho) => void
  onEliminar: (d: MulaDespacho) => void
  onDetalle: (d: MulaDespacho) => void
}

/** Registro completo (pagados y no pagados) con filtros y agrupado por proveedor, estado, cuenta o mes. */
export function TodosTab({ canWrite, despachos, loading, error, onReintentar, onPagar, onEditar, onEliminar, onDetalle }: Props) {
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VACIOS)
  const filas = useMemo(() => filtrar(despachos, filtros), [despachos, filtros])
  const grupos = useMemo(() => agruparPor(filas, filtros.agrupar), [filas, filtros.agrupar])
  const proveedores = useMemo(() => porProveedor(despachos), [despachos])
  const plano = filtros.agrupar === 'ninguno'

  // Sin agrupar se pagina por viaje; agrupado, por grupo.
  const pagFilas = usePaginado(grupos[0]?.despachos ?? [])
  const pagGrupos = usePaginado(grupos)

  const totales = useMemo(() => ({
    neto: filas.reduce((s, d) => s + num(d.abono_neto), 0),
    pagado: filas.reduce((s, d) => s + num(d.total_pagado), 0),
    falta: filas.reduce((s, d) => s + (esPendiente(d) ? pendiente(d) : 0), 0),
  }), [filas])

  const acciones = (d: MulaDespacho) => (
    <AccionesViaje d={d} canWrite={canWrite} onDetalle={onDetalle} onEditar={onEditar} onEliminar={onEliminar}
      onPagar={() => { const g = proveedores.find(p => p.id_proveedor === d.id_proveedor); if (g) onPagar(g, d.id_viaje != null ? [d] : []) }} />
  )

  if (loading) return <Card><p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2.5rem 0' }}>Cargando…</p></Card>
  if (error) return (
    <Card><p style={{ textAlign: 'center', color: 'var(--rose-600)', padding: '2.5rem 0' }}>
      {error} · <button onClick={onReintentar} style={{ background: 'none', border: 'none', color: 'var(--amber-700)', textDecoration: 'underline', cursor: 'pointer' }}>Reintentar</button>
    </p></Card>
  )

  return (
    <>
      <div className="grid grid--kpi" style={{ marginBottom: '1rem' }}>
        <KpiTile label={`Viajes (${filas.length})`} value={cop(totales.neto)} accent="green" />
        <KpiTile label="Pagado" value={cop(totales.pagado)} accent="emerald" />
        <KpiTile label="Falta por pagar" value={cop(totales.falta)} accent="rose" />
      </div>

      <FiltrosBar value={filtros} onChange={setFiltros} despachos={despachos} conEstado conAgrupar />

      {filas.length === 0 ? (
        <Card><p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0' }}>{despachos.length === 0 ? 'Aún no hay despachos.' : 'Ningún viaje coincide con los filtros.'}</p></Card>
      ) : plano ? (
        <Card title={`Todos los viajes (${filas.length})`}>
          <div style={{ margin: '0 -1rem' }}>
            {pagFilas.filas.map(d => <ViajeFila key={d.id} d={d} conProveedor acciones={acciones(d)} />)}
          </div>
          {pagFilas.mostrar && <Pagination {...pagFilas.props} />}
        </Card>
      ) : (
        <>
          {pagGrupos.filas.map(g => (
            <section key={g.clave} aria-label={g.titulo}
              style={{ border: '1px solid var(--border-default)', borderRadius: 'var(--radius-lg)', background: '#fff', marginBottom: '1.1rem', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', padding: '0.8rem 1rem', background: '#fafaf9' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 'var(--fs-md)', fontWeight: 800 }}>{g.titulo}</h3>
                  <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{g.despachos.length} viaje{g.despachos.length === 1 ? '' : 's'}</span>
                </div>
                <div style={{ marginLeft: 'auto', display: 'flex', gap: '1.25rem', textAlign: 'right', lineHeight: 1.15 }}>
                  <span><small style={{ display: 'block', fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>Pagado</small><strong className="mono" style={{ color: '#15803d' }}>{cop(g.pagado)}</strong></span>
                  <span><small style={{ display: 'block', fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>Falta</small><strong className="mono" style={{ color: g.falta > 0.01 ? '#b45309' : '#15803d' }}>{g.falta > 0.01 ? cop(g.falta) : 'Al día'}</strong></span>
                </div>
              </div>
              {g.despachos.map(d => <ViajeFila key={d.id} d={d} conProveedor={filtros.agrupar !== 'proveedor'} acciones={acciones(d)} />)}
            </section>
          ))}
          {pagGrupos.mostrar && <Pagination {...pagGrupos.props} />}
        </>
      )}
    </>
  )
}
