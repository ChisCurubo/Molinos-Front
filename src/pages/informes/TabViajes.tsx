import { CircleDollarSign, Gem, PackageCheck, Percent, ShieldCheck, TrendingDown, Truck, Wallet } from 'lucide-react'
import { Card, KpiTile } from '@/components/ui'
import { dashboardsApi, type DashboardViajes } from '@/api/dashboards'
import type { RangoFechas } from '@/api/dashboards'
import { EChart, PAL, axisCommon, baseOption } from '@/components/charts/EChart'
import { formatDate } from '@/utils/format'
import { ChartCard, Chip, DashboardTab, Grid, Kpis, SEMAFORO_UI, Seccion, Vacio, fCop, fGr, fPct, fTon, mesCorto, nf } from './dashboardParts'
import { dona, ejes } from './chartOptions'

// El backend no fija el formato de advertencias: puede ser texto o lista.
const textoAdvertencia = (a: unknown) => (Array.isArray(a) ? a.join(' · ') : typeof a === 'string' ? a : undefined)
const COLOR_SEM = { ok: PAL.valor, revisar: PAL.ambar, critico: PAL.rojo, sin_datos: PAL.neutro }

function Vista({ d }: { d: DashboardViajes }) {
  const k = d.kpis
  if (k.viajes === 0) return <Card><Vacio /></Card>
  const v = d.viajes
  const porViaje = {
    ...baseOption(), ...ejes(v.map(x => x.numero_viaje), x => `${nf(x)} g`, v.length > 8 ? 30 : 0),
    tooltip: { ...baseOption().tooltip, valueFormatter: fGr },
    series: [
      { name: 'Au comprado', type: 'bar', data: v.map(x => x.gramos_au_comprados), itemStyle: { color: PAL.ton, borderRadius: [4, 4, 0, 0] } },
      { name: 'Au vendido', type: 'bar', data: v.map(x => x.gramos_au_vendidos), itemStyle: { color: PAL.au, borderRadius: [4, 4, 0, 0] } },
    ],
  }
  const pm = d.series.por_mes
  const recup = {
    ...baseOption(), legend: { show: false }, ...ejes(pm.map(m => mesCorto(m.mes)), x => `${nf(x)} %`),
    tooltip: { ...baseOption().tooltip, valueFormatter: (x: number | null) => fPct(x) },
    series: [{
      name: 'Recuperación', type: 'line', symbol: 'circle', data: pm.map(m => m.pct_recuperacion_au), itemStyle: { color: PAL.au },
      markArea: { silent: true, itemStyle: { color: 'rgba(18,161,80,0.12)' }, label: { show: true, position: 'insideTopLeft', color: PAL.valor, fontSize: 11 }, data: [[{ yAxis: 98, name: 'Objetivo 98–102 %' }, { yAxis: 102 }]] },
    }],
  }
  // Cada viaje: sobre la diagonal vendió más oro del que compró; debajo, perdió.
  const conOro = v.filter(x => x.gramos_au_comprados != null && x.gramos_au_vendidos != null)
  const tope = Math.max(1, ...conOro.flatMap(x => [x.gramos_au_comprados ?? 0, x.gramos_au_vendidos ?? 0])) * 1.05
  const dispersion = {
    ...baseOption(), legend: { show: false },
    tooltip: { trigger: 'item', confine: true, formatter: (p: { data: { x: typeof v[number] } }) => { const x = p.data.x; return `<b>${x.numero_viaje}</b><br/>Comprado ${fGr(x.gramos_au_comprados)} · Vendido ${fGr(x.gramos_au_vendidos)}<br/>Recuperación ${fPct(x.pct_recuperacion_au)}` } },
    xAxis: { type: 'value', name: 'Au comprado (g)', nameLocation: 'middle', nameGap: 26, max: tope, axisLabel: axisCommon().axisLabel, splitLine: axisCommon().splitLine },
    yAxis: { type: 'value', name: 'Au vendido (g)', max: tope, axisLabel: axisCommon().axisLabel, splitLine: axisCommon().splitLine },
    series: [
      { type: 'line', silent: true, symbol: 'none', data: [[0, 0], [tope, tope]], lineStyle: { type: 'dashed', color: PAL.neutro, width: 1.5 }, tooltip: { show: false } },
      { type: 'scatter', symbolSize: 12, data: conOro.map(x => ({ value: [x.gramos_au_comprados, x.gramos_au_vendidos], x, itemStyle: { color: COLOR_SEM[x.semaforo], borderColor: '#fff', borderWidth: 1 } })) },
    ],
  }
  const sem = dona(d.semaforo_resumen.map(s => ({ name: SEMAFORO_UI[s.semaforo].label, value: s.viajes, color: COLOR_SEM[s.semaforo] })), x => `${nf(x)} viajes`)
  return (
    <>
      <Kpis>
        <KpiTile label="Viajes" value={nf(k.viajes)} spark={pm.map(m => m.viajes)} icon={<Truck size={16} />} accent="brown" hint={`${nf(k.viajes_despachados)} despachados · ${nf(k.viajes_con_sgs)} con SGS`} />
        <KpiTile label="Concentrado" value={fTon(k.ton_concentrado_secas)} icon={<PackageCheck size={16} />} accent="green" />
        <KpiTile label="Au comprado" value={fGr(k.gramos_au_comprados)} icon={<Gem size={16} />} accent="amber" />
        <KpiTile label="Au vendido" value={fGr(k.gramos_au_vendidos)} spark={pm.map(m => m.gramos_au_vendidos)} icon={<Gem size={16} />} accent="amber" />
        <KpiTile label="Merma de Au" value={fPct(k.pct_merma_au)} icon={<TrendingDown size={16} />} accent="rose" />
        <KpiTile label="Recuperación de Au" value={fPct(k.pct_recuperacion_au)} spark={pm.map(m => m.pct_recuperacion_au)} icon={<Percent size={16} />} accent="emerald" />
        <KpiTile label="Costo total" value={fCop(k.costo_total)} spark={pm.map(m => m.costo_total)} icon={<CircleDollarSign size={16} />} accent="emerald" hint={`Excedente ${fCop(k.excedente)}`} />
        <KpiTile label="Costo por g vendido" value={fCop(k.costo_por_gramo_vendido)} icon={<Wallet size={16} />} accent="green" hint={`Maquila ${fCop(k.maquila)}`} />
      </Kpis>

      <Seccion title="Oro comprado vs. vendido">
        <ChartCard title="Por viaje"><EChart option={porViaje} label="Gramos de Au comprados y vendidos por viaje" /></ChartCard>
        <div style={{ height: '0.75rem' }} />
        <Grid min="22rem">
          <ChartCard title="Comprado vs. vendido (sobre la línea = ganó oro)"><EChart option={dispersion} height={280} label="Dispersión de oro comprado contra oro vendido por viaje" /></ChartCard>
          <ChartCard title="Recuperación de Au por mes"><EChart option={recup} height={250} label="Recuperación de Au por mes" /></ChartCard>
          <ChartCard title="Semáforo de merma"><EChart option={sem} height={250} label="Viajes por semáforo" /></ChartCard>
        </Grid>
      </Seccion>

      <Card title="Viajes">
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Viaje</th><th>Fecha</th><th>Semáforo</th><th style={{ textAlign: 'right' }}>Ton secas</th><th style={{ textAlign: 'right' }}>Au comprado</th><th style={{ textAlign: 'right' }}>Au vendido</th><th style={{ textAlign: 'right' }}>Merma</th><th style={{ textAlign: 'right' }}>Recuperación</th><th style={{ textAlign: 'right' }}>Costo por g</th><th>SGS</th></tr></thead>
            <tbody>
              {v.map(x => (
                <tr key={x.id} title={textoAdvertencia(x.advertencias)}>
                  <td style={{ fontWeight: 600 }}>{x.numero_viaje}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDate(x.fecha)}</td>
                  <td><Chip tone={SEMAFORO_UI[x.semaforo].tone}>{SEMAFORO_UI[x.semaforo].label}</Chip></td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fTon(x.ton_secas)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fGr(x.gramos_au_comprados)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fGr(x.gramos_au_vendidos)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fPct(x.pct_merma_au)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fPct(x.pct_recuperacion_au)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fCop(x.costo_por_gramo_vendido)}</td>
                  <td>{x.con_sgs ? <Chip tone="success"><ShieldCheck size={13} aria-hidden="true" /> Con SGS</Chip> : <span style={{ color: 'var(--text-faint)' }}>—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}

export const TabViajes = ({ rango }: { rango: Partial<RangoFechas> }) => <DashboardTab fetcher={dashboardsApi.viajes} rango={rango}>{d => <Vista d={d} />}</DashboardTab>
