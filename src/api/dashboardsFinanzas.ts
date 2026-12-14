import { http } from './client'
import type { Alerta, BloquePago, FilaLibre, RangoFechas } from './dashboards'

// Dashboards de gestión (Juliana y Ángela). Todo en COP; pct_* de 0 a 100; null = sin dato (mostrar "—").
type N = number | null
interface Variacion { anterior: N; variacion_pct: N }

export interface DashboardResumenFinanciero {
  rango: RangoFechas; generado_en: string
  indicadores: { clave: string; nombre: string; valor: number; anterior: number; variacion_pct: N; tendencia: 'sube' | 'baja' | 'igual'; bueno_si: 'sube' | 'baja' }[]
  posicion: { saldo_caja_al_cierre: number; por_pagar: number; por_pagar_vencido: number; por_cobrar: number; por_cobrar_vencido: number; deuda_financiera: number; saldos_a_favor: number; anticipos_disponibles: number }
  razones: { meses_de_caja: N; liquidez: N; deuda_financiera_vs_caja: N; pct_pagado_de_lo_causado: N; pct_nomina_del_gasto: N }
  alertas: Alerta[]
}
export interface CategoriaGasto extends Variacion { categoria: string; color: string; causado: number; pct_causado: number; pct_en_seccion: number; pagado: number; saldo: number }
export interface SeccionGasto extends Variacion { seccion: string; naturaleza: 'operacion' | 'inversion' | 'financiero'; causado: number; pct_causado: number; pagado: number; pct_pagado: number; saldo: number; cuentas: number; categorias: CategoriaGasto[] }
export interface DashboardGastos {
  rango: RangoFechas; generado_en: string
  kpis: { gasto_causado: number; gasto_pagado: number; saldo_por_pagar: number; gasto_operativo: number; inversion: number; financiero: number; pct_operativo: N; pct_inversion: N; pct_financiero: N
    cuentas: number; promedio_mensual: number; mes_pico: { mes: string; valor: number } | null; mayor_seccion: { seccion: string; pct: number } | null
    mayor_categoria: { categoria: string; pct: number } | null; concentracion_top3_pct: N; variacion_pct: N }
  por_seccion: SeccionGasto[]
  por_categoria: CategoriaGasto[]
  series: { meses: string[]; por_mes_total: { mes: string; causado: number }[]; por_seccion: { seccion: string; valores: number[] }[]; pagado_por_mes: { mes: string; pagado: number }[] }
  mayores_gastos: { id: number; concepto: string; categoria: string; tercero: string; fecha: string; valor_total: number; valor_pagado: number; estado: string; pct_del_gasto: number }[]
  mayores_terceros: { tercero: string; tipo: string; cuentas: number; causado: number; pct_causado: number }[]
  alertas: Alerta[]
}
export interface DashboardIngresos {
  rango: RangoFechas; generado_en: string
  kpis: { ingresos: number; tesoreria: number; cobros_cxc: number; financiacion: number; pct_financiacion: N; capital_socios: number; pct_capital_socios: N; ventas: number; pct_ventas: N; promedio_mensual: number
    mes_pico: { mes: string; ingresos: number } | null; movimientos: number; cxc_saldo: number; cxc_saldo_vencido: number; cxc_cuentas: number; compensaciones_cobros: number }
  series: { meses: string[]; por_origen: { origen: string; fuente: string; total: number; pct: number; valores: number[] }[]; total_por_mes: { mes: string; ingresos: number }[] }
  por_fuente: { fuente: string; total: number; pct: number }[]
  por_cuenta_bancaria: { cuenta: string; ingresos: number; total: number; pct: number }[]
  cobros_por_categoria: { categoria: string; cobros: number; total: number }[]
  cobros_por_metodo: { metodo: string; cobros: number; valor: number; dinero_real: boolean | 0 | 1 }[]
  cuentas_por_cobrar: { antiguedad: { rango: string; cuentas: number; saldo: number }[]; mayores_deudores: { tercero: string; cuentas: number; saldo: number }[] }
  alertas: Alerta[]
}
export interface DashboardPrestamos {
  rango: RangoFechas; generado_en: string
  kpis: { deuda_financiera: number; prestamos_financieros_activos: number; principal_total: number; tasa_promedio_ponderada: N; intereses_acumulados: number; abonos_acumulados: number; intereses_en_rango: number; abonos_en_rango: number
    prestado_a_empleados: number; cobrado_a_empleados: number; por_cobrar_empleados: number; pct_recuperado_empleados: N; prestamos_empleados: number; prestamos_empleados_sin_seguimiento: number
    valor_sin_seguimiento: number; prestado_en_rango: number; descontado_en_nomina_rango: number; anticipos_disponibles: number; saldos_a_favor: number; posicion_neta: number }
  series: { meses: string[]; financieros_por_mes: { mes: string; intereses: number; abonos: number }[]; empleados_por_mes: { mes: string; prestado: number; descontado_nomina: number }[] }
  prestamos_financieros: { id: number; nombre: string; fecha: string; monto_principal: number; tasa_interes: N; saldo_pendiente: number; pct_pendiente: N; intereses_acumulados: number; abonos_acumulados: number; movimientos: number; ultimo_movimiento: string | null; dias_sin_movimiento: N }[]
  prestamos_empleados: { id: number; id_empleado: number; empleado: string; fecha: string; concepto: string; valor: number; cuotas: N; cuota_valor: N; cobrado: number; saldo: number; pct_cobrado: N; estado: string }[]
  alertas: Alerta[]
}
export interface DashboardImpuestos {
  rango: RangoFechas; generado_en: string
  kpis: { impuesto_4x1000: number; base_4x1000: number; cobros_4x1000: number; pct_impuesto_sobre_pagado: N; retencion_fuente: number; reteiva: number; retenido_total: number; pct_retenido_sobre_causado: N
    retenciones_ajustadas_a_mano: number; iva_compras: number; iva_alquileres: number; iva_total: number; gasto_pagado: number; gasto_causado: number; uvt_vigente: N; uvt_anio: N }
  series: { meses: string[]; impuestos_por_mes: { mes: string; '4x1000': number; total: number }[]; retenciones_por_mes: { mes: string; fuente: number; iva: number }[] }
  impuestos_aplicados: { impuesto: string; total: number; base: N }[]
  por_cuenta_bancaria: { cuenta: string; exenta: boolean | 0 | 1; cobros: number; valor: number; pct: number }[]
  retenciones_por_concepto: FilaLibre[]
  alertas: Alerta[]
}
export interface DashboardPagos {
  rango: RangoFechas; generado_en: string
  kpis: { ingresos: number; gastos: number; saldo_rango: number; saldo_inicial: number; saldo_final: number; compensaciones_internas: number
    cxp_abiertas: number; cxp_saldo: number; cxp_valor_total: number; cxp_pagado: number; cxp_pct_pagado: N; cxp_saldo_vencido: number; cxp_cuentas_vencidas: number
    cxp_saldo_por_vencer_30d: number; cxp_creadas_en_rango: number; cxp_creadas_valor: number; cxc_saldo: number; cxc_saldo_vencido: number; cxc_cuentas: number
    prestamos_saldo: number; saldos_a_favor: number; anticipos_disponibles: number }
  series: { flujo_por_mes: { mes: string; ingresos_tesoreria: number; cobros_cxc: number; ingresos: number; gastos: number; saldo_mes: number; saldo_acumulado: number }[] }
  gastos_por_categoria: { categoria: string; color: string; abonos: number; total: number }[]
  ingresos_por_categoria: { categoria: string; ingresos: number; total: number }[]
  saldo_por_categoria: { categoria: string; color: string; cuentas: number; valor_total: number; saldo: number }[]
  antiguedad_saldos: { rango: string; cuentas: number; saldo: number }[]
  mayores_acreedores: { tercero: string; tipo: string; cuentas: number; valor_total: number; saldo: number }[]
  proximos_vencimientos: { id: number; concepto: string; categoria: string; tercero: string; fecha_limite: string; saldo: number; dias_para_vencer: number; vencida: boolean | 0 | 1 }[]
  pagos_por_metodo: { metodo: string; abonos: number; valor: number; dinero_real: boolean | 0 | 1; sin_cuenta_bancaria: number }[]
  gastos_por_cuenta_bancaria: { cuenta: string; abonos: number; total: number }[]
  prestamos_financieros: { id: number; nombre: string; fecha: string; monto_principal: number; tasa_interes: N; saldo_pendiente: number; pct_pendiente: N }[]
  pagos_operativos: { material: BloquePago; flete: BloquePago; agua: BloquePago }
  alertas: Alerta[]
}
export interface DashboardNomina {
  rango: RangoFechas; generado_en: string
  kpis: { empleados_registrados: number; liquidaciones: number; empleados_liquidados: number; confirmadas: number; borradores: number; bruto: number; recargo_dominical_festivo: number; bonos: number; devengado: number
    descuento_prestamo: number; seguridad_social: number; otros_descuentos: number; descuentos: number; neto: number; cxp_nomina_valor: number; cxp_nomina_pagado: number; cxp_nomina_saldo: number
    pct_nomina_pagada: N; neto_promedio_por_liquidacion: N; turnos: number; horas_trabajadas: number; ausencias: number; turnos_festivos: number; ausentismo_pct: N
    bonos_registrados: number; bonos_cantidad: number; prestado_en_rango: number; prestamos_en_rango: number; prestamos_saldo_por_cobrar: number; empleados_con_prestamo_pendiente: number }
  series: { por_quincena: { quincena: string; liquidaciones: number; bruto: number; bonos: number; descuentos: number; neto: number }[]
    turnos_por_mes: { mes: string; turnos: number; horas: number; ausencias: number }[]; bonos_por_mes: { mes: string; bonos: number; valor: number }[] }
  distribuciones: { por_tipo_pago: { tipo_pago: string; liquidaciones: number; bruto: number; neto: number }[]
    turnos_por_tipo: { tipo_turno: string; recargo_porcentaje: N; turnos: number; horas: number; ausencias: number }[]
    composicion_neto: { concepto: string; valor: number }[] }
  top_empleados: { id_empleado: number; empleado: string; labor: string | null; liquidaciones: number; bruto: number; neto: number }[]
  alertas: Alerta[]
}

async function get<T>(ruta: string, r: Partial<RangoFechas>): Promise<T> {
  const res = await http.get<{ success: boolean; data: T; message?: string }>(`/informes/dashboard/${ruta}`, {
    params: { desde: r.desde || undefined, hasta: r.hasta || undefined }, timeout: 45000,
  })
  if (!res.data.success) throw new Error(res.data.message ?? 'Error del servidor')
  return res.data.data
}

type R = Partial<RangoFechas>
export const dashboardsFinanzasApi = {
  resumen: (r: R) => get<DashboardResumenFinanciero>('resumen-financiero', r),
  gastos: (r: R) => get<DashboardGastos>('gastos', r),
  ingresos: (r: R) => get<DashboardIngresos>('ingresos', r),
  prestamos: (r: R) => get<DashboardPrestamos>('prestamos', r),
  impuestos: (r: R) => get<DashboardImpuestos>('impuestos', r),
  pagos: (r: R) => get<DashboardPagos>('pagos', r),
  nomina: (r: R) => get<DashboardNomina>('nomina', r),
}
