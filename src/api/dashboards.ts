import { http } from './client'

// Dashboards de /informes: el backend entrega todo calculado, el front solo dibuja.
// null = no hay dato (mostrar "—", nunca 0). Fracciones de humedad: 0.0585 = 5,85 %.

export interface Alerta { nivel: 'info' | 'aviso' | 'critico'; codigo: string; mensaje: string; cantidad: number }
export interface RangoFechas { desde: string; hasta: string }

export interface BloquePago {
  registros: number; valor: number; pagado: number; saldo: number; pct_pagado: number | null
  por_estado: { estado: 'pendiente' | 'parcial' | 'pagado'; registros: number; valor: number; pagado: number; saldo: number }[]
  por_mes: { mes: string; valor: number; pagado: number; saldo: number }[]
  mayores_saldos: { tercero: string; registros: number; valor: number; pagado: number; saldo: number }[]
}

export interface Concentrado {
  producido_ton_seco: number; despachado_ton_seco: number; en_viaje_armado_ton_seco: number; sin_viaje_ton_seco: number
  diferencia_ton_seco: number; pct_despachado: number | null; pct_en_viaje_armado: number | null; pct_sin_viaje: number | null
}

export interface DashboardMaterial {
  rango: RangoFechas; generado_en: string
  kpis: {
    entradas: number; minas_activas: number; ton_humedas: number; ton_secas: number; gramos_au: number
    tenor_ponderado: number | null; humedad_promedio: number | null
    valor_material: number; costos_operativos: number; excedente: number; total_material: number; valor_por_ton_seca: number | null
    stock_humedo_ton: number; stock_seco_ton: number; viajes: number; viajes_despachados: number
  }
  series: {
    entradas_por_mes: { mes: string; entradas: number; ton_secas: number; ton_humedas: number; gramos_au: number; tenor_ponderado: number | null; valor_material: number }[]
    viajes_por_mes: { mes: string; viajes: number; total_viaje: number; maquila: number; gramos_au_venta: number }[]
  }
  rankings: {
    top_minas: { id_mina: number; mina: string; minero: string; entradas: number; ton_secas: number; tenor_ponderado: number | null; gramos_au: number; valor_material: number }[]
    top_mineros: { id_minero: number; minero: string; entradas: number; minas: number; ton_secas: number; tenor_ponderado: number | null; gramos_au: number; valor_material: number }[]
  }
  distribuciones: {
    por_tipo_material: { tipo_material: string; entradas: number; ton_secas: number; tenor_ponderado: number | null }[]
    por_zona: { zona: string; entradas: number; ton_secas: number; flete: number }[]
    por_tenor: { rango: string; entradas: number; ton_secas: number }[]
    entradas_por_estado: { estado: string; entradas: number; ton_secas: number }[]
    viajes_por_estado: { estado: string; viajes: number; total_viaje: number; maquila: number; gramos_au_venta: number }[]
    inventario_lotes: { condicion: 'Humedo' | 'Seco'; estado: string; lotes: number; ton_iniciales: number; ton_disponibles: number }[]
  }
  pagos: { material: BloquePago; flete: BloquePago; agua: BloquePago; entradas_sin_cuenta_por_pagar: number }
  embudo: {
    crudo: { entradas: number; entradas_sin_lote: number; recibido_ton_seco: number; procesado_ton_seco: number; sin_procesar_ton_seco: number; pct_procesado: number | null; pct_sin_procesar: number | null }
    antiguedad_sin_procesar: { rango: string; entradas: number; ton_secas: number }[]
    concentrado: Concentrado
  }
  ultimos_viajes: { id: number; numero_viaje: string; fecha: string; estado: string; total_viaje: number; maquila: number; au_promedio_compra: number | null; tenor_au_venta: number | null; total_grs_au_venta: number | null }[]
  alertas: Alerta[]
}

export interface DashboardProcesamiento {
  rango: RangoFechas; generado_en: string
  kpis: {
    lotes: number; ton_procesadas: number; ton_concentrado_seco: number; ton_concentrado_humedo: number; ton_disponibles_canoa: number
    relacion_concentracion: number | null; maquila_total: number; maquila_por_ton_concentrado: number | null
    merma_au_g: number; merma_ag_g: number; humedad_promedio: number | null
    analisis: number; costo_analisis: number; analisis_sin_pagar: number; valor_analisis_sin_pagar: number
  }
  series: {
    lotes_por_mes: { mes: string; lotes: number; ton_procesadas: number; ton_concentrado_seco: number; maquila_total: number; merma_au: number }[]
    analisis_por_mes: { mes: string; analisis: number; au_cabeza_promedio: number | null; au_concentrado_promedio: number | null; costo: number }[]
  }
  distribuciones: {
    lotes_por_estado: { estado: string; lotes: number; ton_concentrado_seco: number; ton_disponibles: number }[]
    destino_concentrado: Concentrado
    procesos_usados: { molienda: number; flotacion: number; relave: number; filtroprensa: number }
    analisis_por_tipo: { tipo: string; analisis: number; au_gr_x_ton_promedio: number | null; au_concentrado_promedio: number | null; ag_gr_x_ton_promedio: number | null; costo: number }[]
    analisis_por_laboratorio: { laboratorio: string; analisis: number; costo: number }[]
  }
  lotes_recientes: {
    id: number; codigo: string; estado: string; fecha_inicio: string | null; fecha_fin: string | null
    material_seco_procesado: number; toneladas_seco: number; toneladas_disponibles: number
    maquila_total: number; merma_au: number; merma_ag: number
    hizo_molienda: boolean | 0 | 1; hizo_flotacion: boolean | 0 | 1; hizo_relave: boolean | 0 | 1; hizo_filtroprensa: boolean | 0 | 1
  }[]
  alertas: Alerta[]
}

// ── Analítica de planta ─────────────────────────────────────────────────────
type N = number | null

export type Semaforo = 'ok' | 'revisar' | 'critico' | 'sin_datos'
export interface DashboardViajes {
  rango: RangoFechas; generado_en: string
  kpis: { viajes: number; viajes_despachados: number; ton_concentrado_secas: number; gramos_au_comprados: number; gramos_au_vendidos: number
    pct_merma_au: N; pct_recuperacion_au: N; costo_total: number; excedente: number; maquila: number; costo_por_gramo_vendido: N; viajes_con_sgs: number }
  series: { por_mes: { mes: string; viajes: number; gramos_au_comprados: number; gramos_au_vendidos: number; pct_recuperacion_au: N; costo_total: number }[] }
  semaforo_resumen: { semaforo: Semaforo; viajes: number }[]
  viajes: { id: number; numero_viaje: string; fecha: string; estado: string; ton_secas: N; gramos_au_comprados: N; gramos_au_vendidos: N; merma_au_g: N
    pct_merma_au: N; pct_recuperacion_au: N; semaforo: Semaforo; tenor_compra: N; tenor_venta: N; costo_total: N; excedente: N; maquila: N
    costo_por_gramo_vendido: N; con_sgs: boolean; dif_peso_pct_vs_sgs?: N; dif_au_pct_vs_sgs?: N; advertencias?: unknown }[]
  alertas: Alerta[]
}

export type Consistencia = 'estable' | 'moderada' | 'volatil' | 'pocos_datos'
export interface FilaCalidad {
  entradas: number; entradas_con_tenor: number; ton_secas: number; tenor_ponderado: N; tenor_min: N; tenor_max: N; tenor_desv: N
  humedad_promedio: N; cv: N; consistencia: Consistencia
}
export interface DashboardCalidad {
  rango: RangoFechas; generado_en: string
  kpis: { entradas: number; entradas_con_tenor: number; tenor_ponderado: N; tenor_desv: N; tenor_min: N; tenor_max: N; humedad_promedio: N; humedad_max: N; minas_volatiles: number }
  por_mina: (FilaCalidad & { id_mina: number; mina: string; minero: string })[]
  por_minero: (FilaCalidad & { id_minero: number; minero: string; minas: number })[]
  tendencia_tenor: { meses: string[]; series: { id_mina: number; mina: string; tenor_ponderado: N[] }[] }
  distribucion_humedad: { rango: string; entradas: number; ton_secas: number }[]
  alertas: Alerta[]
}

export interface CamposCosto {
  entradas?: number; ton_secas: number; gramos_au: number; material: number; flete: number; cargue: number; bascula: number; maquila: number; adicional: number
  costo_directo: number; excedente: number; costo_por_gramo: N; costo_por_ton_seca: N; excedente_por_ton_seca: N; excedente_pct_costo?: N; flete_por_ton_seca?: N
}
export interface DashboardRentabilidad {
  rango: RangoFechas; generado_en: string
  kpis: CamposCosto & { entradas: number; entradas_sin_valorar_excluidas: number }
  desglose_costos: { concepto: string; valor: number }[]
  series: { por_mes: (CamposCosto & { mes: string })[] }
  por_mina: (CamposCosto & { id_mina: number; mina: string; minero: string })[]
  alertas: Alerta[]
}

export interface DashboardCiclo {
  rango: RangoFechas; generado_en: string
  kpis: { lotes: number; lotes_abiertos: number; dias_acopio_promedio: N; dias_proceso_promedio: N; dias_a_viaje_promedio: N; dias_total_promedio: N; dias_proceso_max: N; fechas_inconsistentes: number }
  series: { por_mes: { mes: string; lotes: number; dias_acopio: N; dias_proceso: N; dias_a_viaje: N }[] }
  distribucion_duracion_proceso: { rango: string; lotes: number }[]
  lotes_mas_lentos: { id: number; codigo: string; estado: string; fecha_inicio: string | null; fecha_fin: string | null; dias_acopio: N; dias_proceso: N; dias_a_viaje: N; dias_total: N }[]
  lotes_abiertos_mas_viejos: { id: number; codigo: string; fecha_inicio: string | null; dias_abierto: number }[]
  alertas: Alerta[]
}

export interface BrechaTenor {
  entradas_comparadas?: number; entradas?: number; ton_secas: number; tenor_pagado: N; tenor_analizado: N; brecha_gr_t: N; brecha_pct: N; gramos_diferencia: N
}
export interface DashboardLaboratorio {
  rango: RangoFechas; generado_en: string
  kpis: { analisis: number; analisis_sin_laboratorio: number; analisis_sin_numero: number; entradas: number; entradas_con_cabeza: number; entradas_sin_cabeza: number
    pct_cobertura_cabeza: N; ton_sin_cabeza: number; lotes_cerrados: number; lotes_con_concentrado: number; lotes_sin_concentrado: number; pct_cobertura_concentrado: N
    entradas_reanalizadas: number; dispersion_reanalisis_promedio: N; dias_respuesta_promedio: N; dias_respuesta_max: N }
  brecha_tenor: BrechaTenor & { entradas_pagadas_con_menos: number; entradas_pagadas_con_mas: number; entradas_iguales: number
    sin_atipicos: BrechaTenor & { umbral_atipico_gr_t: number; entradas_atipicas: number } }
  series: { brecha_por_mes: { mes: string; entradas: number; tenor_pagado: N; tenor_analizado: N; gramos_diferencia: N }[] }
  brecha_por_mina: { id_mina: number; mina: string; entradas: number; ton_secas: number; tenor_pagado: N; tenor_analizado: N; gramos_diferencia: N }[]
  mayores_brechas: { id_entrada: number; numero_volqueta: string; fecha: string; mina: string; numero_analisis: string | null; tenor_pagado: N; tenor_analizado: N; brecha: N; ton_secas: N; gramos_diferencia: N }[]
  alertas: Alerta[]
}

// El JSON de volquetas[] y reparto[] no está especificado campo a campo: se tipa abierto y se pinta genérico.
export type FilaLibre = Record<string, string | number | boolean | null>
export interface TrazabilidadLote {
  lote: { id: number; codigo: string; estado: string; humedad: N; ton_secas: N; ton_humedas: N }
  analisis: { numero_analisis: string | null; laboratorio: string | null; au_gr_t: N; ag_gr_t: N } | null
  etapas: {
    recibido: { volquetas: number; ton_humedas: N; ton_secas: N; gramos_au: N }
    aportado_al_lote_ton_secas: N; concentrado_producido_ton_secas: N; relacion_concentracion: N
    vendido: { despachado_ton_secas: N; en_viaje_armado_ton_secas: N; total_ton_secas: N }
    queda_en_canoa_ton_secas: N; diferencia_ton_secas: N
  }
  oro: { comprado_g: N; vendido_g: N; queda_g: N; merma_g: N; pct_merma: N; merma_manual_registrada_g: N }
  costos: { material: N; excedente: N; flete: N; cargue: N; pesada: N; maquila_lote: N; costo_material_lote: N }
  tiempos: { primera_llegada: string | null; ultima_llegada: string | null; inicio_lote: string | null; fin_lote: string | null; primer_viaje: string | null
    dias_acopio: N; dias_proceso: N; dias_a_viaje: N; dias_total: N }
  volquetas: FilaLibre[]
  viajes: { id_viaje: number; numero_viaje: string; fecha: string; estado: string; es_remanente: boolean | 0 | 1; concentrado_seco: N }[]
  reparto: FilaLibre[]
  advertencias: string[]
}

// Los dashboards agregan mucho: el timeout general (8 s) se queda corto.
async function get<T>(ruta: string, r: Partial<RangoFechas>): Promise<T> {
  const res = await http.get<{ success: boolean; data: T; message?: string }>(`/informes/dashboard/${ruta}`, {
    params: { desde: r.desde || undefined, hasta: r.hasta || undefined }, timeout: 45000,
  })
  if (!res.data.success) throw new Error(res.data.message ?? 'Error del servidor')
  return res.data.data
}

export const dashboardsApi = {
  material: (r: Partial<RangoFechas>) => get<DashboardMaterial>('material', r),
  procesamiento: (r: Partial<RangoFechas>) => get<DashboardProcesamiento>('procesamiento', r),
  viajes: (r: Partial<RangoFechas>) => get<DashboardViajes>('viajes', r),
  calidad: (r: Partial<RangoFechas>) => get<DashboardCalidad>('calidad', r),
  rentabilidad: (r: Partial<RangoFechas>) => get<DashboardRentabilidad>('rentabilidad', r),
  ciclo: (r: Partial<RangoFechas>) => get<DashboardCiclo>('ciclo', r),
  laboratorio: (r: Partial<RangoFechas>) => get<DashboardLaboratorio>('laboratorio', r),
  trazabilidadLote: async (id: number) => {
    const res = await http.get<{ success: boolean; data: TrazabilidadLote; message?: string }>(`/informes/trazabilidad/lote/${id}`, { timeout: 45000 })
    if (!res.data.success) throw new Error(res.data.message ?? 'Error del servidor')
    return res.data.data
  },
}
