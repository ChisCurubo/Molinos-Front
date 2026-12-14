// Períodos de navegación (semana / mes / año). Las fechas son 'YYYY-MM-DD' en hora local
// (nunca toISOString: en UTC corre el día). La semana va de lunes a domingo.
export type ModoPeriodo = 'semana' | 'mes' | 'anio'

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MESES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

const pad = (n: number) => String(n).padStart(2, '0')
export const aISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
// Mediodía: evita saltos de día por cambios de horario.
export const deISO = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12) }

export interface Periodo { desde: string; hasta: string; label: string }

export function periodoDe(modo: ModoPeriodo, ref: string): Periodo {
  const d = deISO(ref)
  if (modo === 'anio') {
    const y = d.getFullYear()
    return { desde: `${y}-01-01`, hasta: `${y}-12-31`, label: String(y) }
  }
  if (modo === 'mes') {
    const y = d.getFullYear(), m = d.getMonth()
    const ultimo = new Date(y, m + 1, 0, 12).getDate()
    return { desde: `${y}-${pad(m + 1)}-01`, hasta: `${y}-${pad(m + 1)}-${pad(ultimo)}`, label: `${MESES[m][0].toUpperCase()}${MESES[m].slice(1)} ${y}` }
  }
  const lunes = new Date(d); lunes.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  const domingo = new Date(lunes); domingo.setDate(lunes.getDate() + 6)
  const mismoMes = lunes.getMonth() === domingo.getMonth()
  const label = mismoMes
    ? `${lunes.getDate()}–${domingo.getDate()} ${MESES_CORTO[lunes.getMonth()]} ${domingo.getFullYear()}`
    : `${lunes.getDate()} ${MESES_CORTO[lunes.getMonth()]} – ${domingo.getDate()} ${MESES_CORTO[domingo.getMonth()]} ${domingo.getFullYear()}`
  return { desde: aISO(lunes), hasta: aISO(domingo), label }
}

/** Mueve la referencia una unidad (semana, mes o año) conservando el día cuando se puede (31 → fin del mes destino). */
export function moverPeriodo(modo: ModoPeriodo, ref: string, delta: number): string {
  const d = deISO(ref)
  if (modo === 'semana') { d.setDate(d.getDate() + 7 * delta); return aISO(d) }
  const dia = d.getDate()
  const mes = modo === 'mes' ? d.getMonth() + delta : d.getMonth()
  const anio = modo === 'mes' ? d.getFullYear() : d.getFullYear() + delta
  const ultimo = new Date(anio, mes + 1, 0, 12).getDate() // el constructor normaliza meses fuera de 0–11
  return aISO(new Date(anio, mes, Math.min(dia, ultimo), 12))
}

/** 'YYYY-Www' (valor de <input type="week">) → lunes de esa semana ISO. */
export function semanaALunes(v: string): string | null {
  const m = /^(\d{4})-W(\d{2})$/.exec(v)
  if (!m) return null
  const y = Number(m[1]), w = Number(m[2])
  const ene4 = new Date(y, 0, 4, 12) // el 4 de enero siempre cae en la semana 1
  const lunes1 = new Date(ene4); lunes1.setDate(ene4.getDate() - ((ene4.getDay() + 6) % 7))
  lunes1.setDate(lunes1.getDate() + (w - 1) * 7)
  return aISO(lunes1)
}

/** Fecha → 'YYYY-Www' (semana ISO) para <input type="week">. */
export function fechaASemana(ref: string): string {
  const d = deISO(ref)
  const jueves = new Date(d); jueves.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)) // el jueves decide el año ISO
  const ene4 = new Date(jueves.getFullYear(), 0, 4, 12)
  const w = 1 + Math.round(((jueves.getTime() - ene4.getTime()) / 86400000 - 3 + ((ene4.getDay() + 6) % 7)) / 7)
  return `${jueves.getFullYear()}-W${pad(w)}`
}

export const UNIDAD: Record<ModoPeriodo, string> = { semana: 'semana', mes: 'mes', anio: 'año' }
