// Lógica pura de Pago de mulas: agrupado y vista previa del reparto de un abono.
import { num } from '@/api/material'
import type { MulaDespacho } from '@/api/pagosMulas'

export interface GrupoProveedor {
  id_proveedor: number
  proveedor: string
  despachos: MulaDespacho[]
  totalPendiente: number
  totalPagado: number
}
export interface GrupoCuenta { factura: string | null; despachos: MulaDespacho[]; falta: number }

export const pendiente = (d: MulaDespacho): number => {
  const n = num(d.saldo_pendiente)
  return Number.isFinite(n) ? n : 0
}
export const esPendiente = (d: MulaDespacho): boolean => d.estado_pago !== 'anulado' && pendiente(d) > 0.01

const porFecha = (a: MulaDespacho, b: MulaDespacho) =>
  (a.fecha ?? '').slice(0, 10).localeCompare((b.fecha ?? '').slice(0, 10)) || a.id - b.id

export function porProveedor(ds: MulaDespacho[]): GrupoProveedor[] {
  const map = new Map<number, GrupoProveedor>()
  for (const d of ds) {
    let g = map.get(d.id_proveedor)
    if (!g) {
      g = { id_proveedor: d.id_proveedor, proveedor: d.proveedor || `Proveedor #${d.id_proveedor}`, despachos: [], totalPendiente: 0, totalPagado: 0 }
      map.set(d.id_proveedor, g)
    }
    g.despachos.push(d)
    g.totalPendiente += esPendiente(d) ? pendiente(d) : 0
    g.totalPagado += num(d.total_pagado)
  }
  const out = [...map.values()]
  out.forEach(g => g.despachos.sort(porFecha))
  return out.sort((a, b) => b.totalPendiente - a.totalPendiente || a.proveedor.localeCompare(b.proveedor))
}

/** Agrupa por cuenta de cobro (factura_num); sin factura = factura null. */
export function porCuenta(ds: MulaDespacho[]): GrupoCuenta[] {
  const map = new Map<string, GrupoCuenta>()
  for (const d of [...ds].sort(porFecha)) {
    const key = d.factura_num?.trim() || ''
    let g = map.get(key)
    if (!g) { g = { factura: key || null, despachos: [], falta: 0 }; map.set(key, g) }
    g.despachos.push(d)
    g.falta += esPendiente(d) ? pendiente(d) : 0
  }
  return [...map.values()]
}

/** Vista previa de la cascada: del más viejo con saldo al más nuevo. Solo informativa; el backend decide. */
export function repartir(ds: MulaDespacho[], monto: number): { id: number; aplicado: number }[] {
  let resto = Math.max(0, monto)
  return ds.filter(esPendiente).sort(porFecha).map(d => {
    const aplicado = Math.min(resto, pendiente(d))
    resto -= aplicado
    return { id: d.id, aplicado }
  })
}

export const sobrante = (ds: MulaDespacho[], monto: number): number =>
  Math.max(0, monto - ds.filter(esPendiente).reduce((s, d) => s + pendiente(d), 0))

export const viajeLabel = (d: MulaDespacho): string =>
  d.numero_viaje != null && String(d.numero_viaje) !== '' ? `Viaje ${d.numero_viaje}` : 'Sin viaje'

// ── Filtros y agrupado de la vista "Todos" ───────────────────────────────────
export type Agrupar = 'ninguno' | 'proveedor' | 'estado' | 'cuenta' | 'mes'
export type EstadoFiltro = 'todos' | 'pendiente' | 'parcial' | 'pagado'
export interface Filtros { q: string; proveedor: number | ''; estado: EstadoFiltro; desde: string; hasta: string; agrupar: Agrupar }
export const FILTROS_VACIOS: Filtros = { q: '', proveedor: '', estado: 'todos', desde: '', hasta: '', agrupar: 'ninguno' }

/** Aplica texto, proveedor, estado y rango de fechas (sobre la fecha del viaje). Excluye anulados. */
export function filtrar(ds: MulaDespacho[], f: Filtros): MulaDespacho[] {
  const term = f.q.trim().toLowerCase()
  return ds.filter(d => {
    if (d.estado_pago === 'anulado') return false
    if (f.proveedor !== '' && d.id_proveedor !== f.proveedor) return false
    if (f.estado !== 'todos' && d.estado_pago !== f.estado) return false
    const fecha = (d.fecha ?? '').slice(0, 10)
    if (f.desde && fecha < f.desde) return false
    if (f.hasta && fecha > f.hasta) return false
    if (!term) return true
    return (d.proveedor ?? '').toLowerCase().includes(term)
      || String(d.numero_viaje ?? '').toLowerCase().includes(term)
      || (d.factura_num ?? '').toLowerCase().includes(term)
      || (d.concepto ?? '').toLowerCase().includes(term)
  })
}

export interface GrupoVista { clave: string; titulo: string; despachos: MulaDespacho[]; falta: number; pagado: number }
const ESTADO_TITULO: Record<string, string> = { pendiente: 'Pendientes', parcial: 'Con abono parcial', pagado: 'Pagados' }
const mesTitulo = (yyyymm: string) => {
  const [y, m] = yyyymm.split('-').map(Number)
  if (!y || !m) return 'Sin fecha'
  const t = new Date(y, m - 1, 1).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Agrupa para la vista; `ninguno` devuelve un solo grupo (lista por viaje, más reciente primero). */
export function agruparPor(ds: MulaDespacho[], modo: Agrupar): GrupoVista[] {
  const clave = (d: MulaDespacho): [string, string] => {
    if (modo === 'proveedor') return [String(d.id_proveedor), d.proveedor || `Proveedor #${d.id_proveedor}`]
    if (modo === 'estado') return [d.estado_pago ?? '', ESTADO_TITULO[d.estado_pago ?? ''] ?? String(d.estado_pago ?? '—')]
    if (modo === 'cuenta') return [d.factura_num?.trim() || '', d.factura_num?.trim() ? `Cuenta de cobro ${d.factura_num.trim()}` : 'Sin cuenta de cobro']
    if (modo === 'mes') { const m = (d.fecha ?? '').slice(0, 7); return [m, mesTitulo(m)] }
    return ['todos', 'Todos']
  }
  const map = new Map<string, GrupoVista>()
  for (const d of ds) {
    const [k, titulo] = clave(d)
    let g = map.get(k)
    if (!g) { g = { clave: k, titulo, despachos: [], falta: 0, pagado: 0 }; map.set(k, g) }
    g.despachos.push(d)
    g.falta += esPendiente(d) ? pendiente(d) : 0
    g.pagado += num(d.total_pagado)
  }
  const out = [...map.values()]
  out.forEach(g => g.despachos.sort((a, b) => porFecha(b, a)))
  // Mes: más reciente primero; el resto: por lo que más falta.
  return modo === 'mes' ? out.sort((a, b) => b.clave.localeCompare(a.clave)) : modo === 'ninguno' ? out : out.sort((a, b) => b.falta - a.falta || a.titulo.localeCompare(b.titulo))
}
