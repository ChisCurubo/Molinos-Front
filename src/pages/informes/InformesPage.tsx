import { useState } from 'react'
import { PageHeader } from '@/components/common/Page'
import { dashboardsApi } from '@/api/dashboards'
import { useAuth } from '@/context/AuthContext'
import { canView } from '@/auth/permissions'
import { TabResumen, TabGastos } from './TabResumenGastos'
import { TabIngresos, TabPrestamos, TabImpuestos } from './TabIngresosPrestamosImpuestos'
import { TabPagos, TabNomina } from './TabPagosNomina'
import { DashboardMaterialView } from './DashboardMaterial'
import { DashboardProcesamientoView } from './DashboardProcesamiento'
import { TabViajes } from './TabViajes'
import { TabCalidad } from './TabCalidad'
import { TabRentabilidad } from './TabRentabilidad'
import { TabCiclo } from './TabCiclo'
import { TabLaboratorio } from './TabLaboratorio'
import { TabOro } from './TabOro'
import { ErrorEstado, PanelSeguro, RangoSelector, Skeleton, rangoDe, useDashboard, type Preset } from './dashboardParts'

type Tab = 'material' | 'procesamiento' | 'viajes' | 'calidad' | 'rentabilidad' | 'ciclo' | 'laboratorio'
  | 'resumen' | 'gastos' | 'ingresos' | 'prestamos' | 'impuestos' | 'pagos' | 'nomina' | 'oro'
const TAB_ORO: [Tab, string] = ['oro', 'Precio del oro']
const TABS_FINANZAS: [Tab, string][] = [['resumen', 'Resumen'], ['gastos', 'Gastos'], ['ingresos', 'Ingresos'], ['prestamos', 'Préstamos'], ['impuestos', 'Impuestos'], ['pagos', 'Pagos y caja'], ['nomina', 'Nómina']]
const TABS_MATERIAL: [Tab, string][] = [['material', 'Material y viajes'], ['procesamiento', 'Procesamiento y análisis'], ['viajes', 'Cumplimiento de viajes'], ['calidad', 'Calidad'], ['rentabilidad', 'Rentabilidad'], ['ciclo', 'Tiempo de ciclo'], ['laboratorio', 'Laboratorio']]

export function InformesPage() {
  const { user } = useAuth()
  const verFinanzas = !!user && canView(user.role, 'finanzas')
  const verMaterial = !!user && canView(user.role, 'materiales')
  // El precio del oro es solo para el administrador (David).
  // Valeria y Mafe solo ven el informe de material y viajes.
  const limitado = user?.role === 'valeria' || user?.role === 'mafe'
  const tabsMaterial = limitado ? TABS_MATERIAL.slice(0, 1) : TABS_MATERIAL
  // Mafe (mulas y agua): de finanzas solo "Pagos y caja" (desglose material/flete/agua). Valeria no ve finanzas.
  const tabsFinanzas = user?.role === 'mafe' ? TABS_FINANZAS.filter(([v]) => v === 'pagos') : TABS_FINANZAS
  const TABS = [...(verFinanzas ? tabsFinanzas : []), ...(verMaterial ? tabsMaterial : []), ...(user?.role === 'administrador' ? [TAB_ORO] : [])]
  const [tab, setTab] = useState<Tab>(TABS[0]?.[0] ?? 'material')
  const [preset, setPreset] = useState<Preset>('6m')
  const [custom, setCustom] = useState({ desde: '', hasta: '' })
  // En personalizado solo se consulta con ambas fechas y en orden; si no, se conserva el rango anterior.
  const completo = preset !== 'custom' || (!!custom.desde && !!custom.hasta && custom.desde <= custom.hasta)
  const [rango, setRango] = useState(rangoDe('6m', custom))
  const rangoActual = completo ? rangoDe(preset, custom) : rango
  if (rangoActual.desde !== rango.desde || rangoActual.hasta !== rango.hasta) setRango(rangoActual)

  // Ambos dashboards se piden en paralelo; cambiar de pestaña no vuelve a consultar.
  const material = useDashboard(dashboardsApi.material, rango, verMaterial)
  const proc = useDashboard(dashboardsApi.procesamiento, rango, verMaterial)
  const activo = tab === 'procesamiento' ? proc : material

  return (
    <div className="page informes">
      <PageHeader title="Informes" subtitle="Indicadores gráficos para decidir: finanzas, material y procesamiento." />
      <div className="segment" role="tablist" style={{ marginBottom: '1rem' }}>
        {TABS.map(([v, l]) => (
          <button key={v} role="tab" aria-selected={tab === v} className={`segment__btn ${tab === v ? 'segment__btn--active' : ''}`} onClick={() => setTab(v)}>{l}</button>
        ))}
      </div>
      {tab !== 'oro' && <RangoSelector preset={preset} custom={custom} onPreset={setPreset} onCustom={setCustom} generado={tab === 'material' ? material.data?.generado_en : tab === 'procesamiento' ? proc.data?.generado_en : undefined} />}

      <PanelSeguro key={tab}>
        {tab === 'oro' ? <TabOro />
          : tab === 'resumen' ? <TabResumen rango={rango} />
          : tab === 'gastos' ? <TabGastos rango={rango} />
          : tab === 'ingresos' ? <TabIngresos rango={rango} />
          : tab === 'prestamos' ? <TabPrestamos rango={rango} />
          : tab === 'impuestos' ? <TabImpuestos rango={rango} />
          : tab === 'pagos' ? <TabPagos rango={rango} />
          : tab === 'nomina' ? <TabNomina rango={rango} />
          : tab === 'viajes' ? <TabViajes rango={rango} />
          : tab === 'calidad' ? <TabCalidad rango={rango} />
          : tab === 'rentabilidad' ? <TabRentabilidad rango={rango} />
          : tab === 'ciclo' ? <TabCiclo rango={rango} />
          : tab === 'laboratorio' ? <TabLaboratorio rango={rango} />
          : activo.loading && !activo.data ? <Skeleton />
          : activo.error ? <ErrorEstado mensaje={activo.error} onRetry={activo.reload} />
          : tab === 'material' && material.data ? <DashboardMaterialView d={material.data} />
          : tab === 'procesamiento' && proc.data ? <DashboardProcesamientoView d={proc.data} /> : null}
      </PanelSeguro>
    </div>
  )
}
