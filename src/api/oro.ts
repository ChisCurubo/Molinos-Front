import { http } from './client'

/** Un cierre diario en dólares por onza troy. */
export interface OroPunto { fecha: string; londres: number; usa: number }

export interface OroMercado {
  generado_en: string
  /** Pesos por dólar (TRM) para mostrar el precio por gramo en COP. */
  trm: number
  /** Cierre diario, de más viejo a más nuevo. londres = fix LBMA / spot; usa = futuro COMEX (GC). */
  serie: OroPunto[]
  /** true = datos inventados porque el backend aún no expone el endpoint. */
  simulado?: boolean
}

// Pendiente de backend: GET /informes/mercado/oro?dias=365 → { success, data: OroMercado }
// (ver memoria: el backend consulta GoldAPI/MetalpriceAPI con llave y guarda el historial).
const RUTA = '/informes/mercado/oro'

function ejemplo(dias: number): OroMercado {
  // Caminata aleatoria con semilla fija: la misma pantalla de ejemplo en cada carga.
  let s = 7
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5 }
  let p = 3300
  const hoy = new Date()
  const serie: OroPunto[] = Array.from({ length: dias }, (_, i) => {
    p *= 1 + rnd() * 0.02 + 0.0008
    const d = new Date(hoy); d.setDate(hoy.getDate() - (dias - 1 - i))
    return { fecha: d.toISOString().slice(0, 10), londres: +p.toFixed(2), usa: +(p * (1.003 + rnd() * 0.004)).toFixed(2) }
  })
  return { generado_en: hoy.toISOString(), trm: 4050, serie, simulado: true }
}

export interface OroEnVivo { precio: number; actualizado: string }

/** Precio spot mundial (XAU/USD) al momento. Sin llave ni backend; solo precio actual, sin historia. */
export async function precioEnVivo(): Promise<OroEnVivo> {
  const r = await fetch('https://api.gold-api.com/price/XAU', { cache: 'no-store' })
  if (!r.ok) throw new Error('sin precio en vivo')
  const j = await r.json() as { price: number; updatedAt: string }
  if (typeof j.price !== 'number') throw new Error('respuesta inesperada')
  return { precio: j.price, actualizado: j.updatedAt }
}

export async function cargarOro(): Promise<OroMercado> {
  try {
    const res = await http.get<{ success: boolean; data: OroMercado; message?: string }>(RUTA, { params: { dias: 365 }, timeout: 20000 })
    if (!res.data.success) throw new Error(res.data.message)
    return res.data.data
  } catch {
    return ejemplo(365)
  }
}
