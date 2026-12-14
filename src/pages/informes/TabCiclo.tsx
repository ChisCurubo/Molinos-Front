import { Link } from 'react-router-dom'
import { CalendarClock, CalendarX, Hourglass, Timer, Warehouse } from 'lucide-react'
import { Card, KpiTile } from '@/components/ui'
import { dashboardsApi, type DashboardCiclo, type RangoFechas } from '@/api/dashboards'
import { EChart, PAL, axisCommon, baseOption } from '@/components/charts/EChart'
import { formatDate } from '@/utils/format'
import { ChartCard, Chip, DashboardTab, Grid, Kpis, Seccion, Vacio, mesCorto, nf } from './dashboardParts'
import { ejes } from './chartOptions'

const dias = (v: number | null | undefined) => (v == null ? '—' : `${nf(v, 1)} d`)
const fecha = (v: string | null) => (v ? formatDate(v) : '—')
const LinkLote = ({ id, codigo }: { id: number; codigo: string }) => <Link to={`/informes/lote/${id}`} style={{ fontWeight: 600 }}>{codigo}</Link>

function Vista({ d }: { d: DashboardCiclo }) {
  const k = d.kpis
  if (k.lotes === 0) return <Card><Vacio /></Card>
  const pm = d.series.por_mes
  const mensual = {
    ...baseOption(), ...ejes(pm.map(m => mesCorto(m.mes)), v => `${nf(v)} d`),
    tooltip: { ...baseOption().tooltip, valueFormatter: dias },
    series: [['Acopio', 'dias_acopio', PAL.tonClaro], ['Proceso', 'dias_proceso', PAL.ton], ['Espera hasta el viaje', 'dias_a_viaje', PAL.ambar]].map(([name, key, color]) => ({
      name, type: 'bar', stack: 'ciclo', itemStyle: { color }, data: pm.map(m => m[key as 'dias_acopio']),
    })),
  }
  const dd = d.distribucion_duracion_proceso
  const duracion = {
    ...baseOption(), legend: { show: false }, ...ejes(dd.map(x => x.rango), v => nf(v)),
    tooltip: { ...baseOption().tooltip, valueFormatter: (v: number) => `${nf(v)} lotes` },
    series: [{ type: 'bar', barCategoryGap: '8%', data: dd.map(x => x.lotes), itemStyle: { color: PAL.ton, borderRadius: [4, 4, 0, 0] } }],
  }
  // Cada barra es un lote: cuántos de sus días se fueron en acopio, proceso o esperando viaje.
  const lentos = [...d.lotes_mas_lentos].reverse()
  const gantt = {
    ...baseOption(), grid: { left: 8, right: 16, top: 8, bottom: 36, containLabel: true },
    tooltip: { ...baseOption().tooltip, axisPointer: { type: 'shadow' }, valueFormatter: dias },
    xAxis: { type: 'value', axisLabel: { ...axisCommon().axisLabel, formatter: (v: number) => `${nf(v)} d` }, splitLine: axisCommon().splitLine },
    yAxis: { type: 'category', data: lentos.map(l => l.codigo), ...axisCommon(), axisLabel: { ...axisCommon().axisLabel, width: 110, overflow: 'truncate' } },
    series: [['Acopio', 'dias_acopio', PAL.tonClaro], ['Proceso', 'dias_proceso', PAL.ton], ['Espera hasta el viaje', 'dias_a_viaje', PAL.ambar]].map(([name, key, color]) => ({
      name, type: 'bar', stack: 'l', barMaxWidth: 20, itemStyle: { color }, data: lentos.map(l => l[key as 'dias_acopio']),
    })),
  }
  return (
    <>
      <Kpis>
        <KpiTile label="Días totales (promedio)" value={dias(k.dias_total_promedio)} icon={<Timer size={16} />} accent="brown" hint={`${nf(k.lotes)} lotes · ${nf(k.lotes_abiertos)} abiertos`} spark={pm.map(m => (m.dias_acopio ?? 0) + (m.dias_proceso ?? 0) + (m.dias_a_viaje ?? 0))} />
        <KpiTile label="Acopio" value={dias(k.dias_acopio_promedio)} icon={<Warehouse size={16} />} accent="green" hint="Llegada del material → inicio del lote" spark={pm.map(m => m.dias_acopio)} />
        <KpiTile label="Proceso" value={dias(k.dias_proceso_promedio)} icon={<CalendarClock size={16} />} accent="green" hint={`Máximo ${dias(k.dias_proceso_max)}`} spark={pm.map(m => m.dias_proceso)} />
        <KpiTile label="Espera hasta el viaje" value={dias(k.dias_a_viaje_promedio)} icon={<Hourglass size={16} />} accent="amber" hint="Fin del lote → primer viaje" spark={pm.map(m => m.dias_a_viaje)} />
        <KpiTile label="Fechas inconsistentes" value={nf(k.fechas_inconsistentes)} icon={<CalendarX size={16} />} accent={k.fechas_inconsistentes > 0 ? 'rose' : 'green'} hint="Excluidas de los promedios" />
      </Kpis>
      <Seccion title="Tiempos">
        <Grid>
          <ChartCard title="Días por etapa y mes (promedio)"><EChart option={mensual} label="Días de acopio, proceso y espera por mes" /></ChartCard>
          <ChartCard title="Duración del proceso (lotes)"><EChart option={duracion} label="Distribución de la duración del proceso" /></ChartCard>
        </Grid>
      </Seccion>
      {lentos.length > 0 && <Seccion title="Lotes más lentos"><ChartCard title="Días por etapa en cada lote"><EChart option={gantt} height={Math.max(220, lentos.length * 32 + 50)} label="Días de acopio, proceso y espera de los lotes más lentos" /></ChartCard></Seccion>}
      <Grid min="30rem">
        <Card title="Lotes más lentos">
          <div className="table-wrap"><table className="data-table">
            <thead><tr><th>Lote</th><th>Inicio</th><th style={{ textAlign: 'right' }}>Acopio</th><th style={{ textAlign: 'right' }}>Proceso</th><th style={{ textAlign: 'right' }}>A viaje</th><th style={{ textAlign: 'right' }}>Total</th></tr></thead>
            <tbody>{d.lotes_mas_lentos.map(l => (
              <tr key={l.id}><td><LinkLote id={l.id} codigo={l.codigo} /></td><td style={{ whiteSpace: 'nowrap' }}>{fecha(l.fecha_inicio)}</td>
                <td className="mono" style={{ textAlign: 'right' }}>{dias(l.dias_acopio)}</td><td className="mono" style={{ textAlign: 'right' }}>{dias(l.dias_proceso)}</td>
                <td className="mono" style={{ textAlign: 'right' }}>{dias(l.dias_a_viaje)}</td><td className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>{dias(l.dias_total)}</td></tr>
            ))}</tbody>
          </table></div>
        </Card>
        <Card title="Lotes abiertos más viejos">
          <div className="table-wrap"><table className="data-table">
            <thead><tr><th>Lote</th><th>Inicio</th><th style={{ textAlign: 'right' }}>Abierto hace</th></tr></thead>
            <tbody>{d.lotes_abiertos_mas_viejos.length === 0
              ? <tr><td colSpan={3} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)' }}>Sin lotes abiertos</td></tr>
              : d.lotes_abiertos_mas_viejos.map(l => (
                <tr key={l.id}><td><LinkLote id={l.id} codigo={l.codigo} /></td><td style={{ whiteSpace: 'nowrap' }}>{fecha(l.fecha_inicio)}</td>
                  <td style={{ textAlign: 'right' }}><Chip tone={l.dias_abierto > 60 ? 'danger' : l.dias_abierto > 30 ? 'warning' : 'neutral'}>{nf(l.dias_abierto)} d</Chip></td></tr>
              ))}</tbody>
          </table></div>
        </Card>
      </Grid>
    </>
  )
}

export const TabCiclo = ({ rango }: { rango: Partial<RangoFechas> }) => <DashboardTab fetcher={dashboardsApi.ciclo} rango={rango}>{d => <Vista d={d} />}</DashboardTab>
