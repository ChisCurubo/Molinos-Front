import { ClipboardCheck, Clock, FileQuestion, FlaskConical, Gem, Repeat } from 'lucide-react'
import { Card, KpiTile } from '@/components/ui'
import { dashboardsApi, type DashboardLaboratorio, type RangoFechas } from '@/api/dashboards'
import { EChart, PAL, axisCommon, baseOption } from '@/components/charts/EChart'
import { formatDate } from '@/utils/format'
import { ChartCard, DashboardTab, Grid, Kpis, Seccion, Vacio, fGr, fPct, fTon, mesCorto, nf } from './dashboardParts'
import { altoLista, barrasH, ejes } from './chartOptions'
import { gaugeOpt } from './MaterialPagosEmbudo'

const tenor = (v: number | null | undefined) => (v == null ? '—' : `${nf(v, 2)} g/t`)

function Vista({ d }: { d: DashboardLaboratorio }) {
  const k = d.kpis
  const b = d.brecha_tenor.sin_atipicos // lectura principal: los análisis atípicos distorsionan el promedio
  if (k.analisis === 0 && k.entradas === 0) return <Card><Vacio /></Card>
  const bm = d.series.brecha_por_mes
  const mensual = {
    ...baseOption(), ...ejes(bm.map(m => mesCorto(m.mes)), v => `${nf(v, 1)}`),
    yAxis: [
      { type: 'value', name: 'g/t', nameTextStyle: { fontSize: 11 }, axisLabel: { color: 'inherit', fontSize: 11 }, splitLine: { lineStyle: { type: 'dashed', color: '#e4e6e1' } } },
      { type: 'value', name: 'g Au', nameTextStyle: { fontSize: 11 }, axisLabel: { color: 'inherit', fontSize: 11, formatter: (v: number) => nf(v) }, splitLine: { show: false } },
    ],
    tooltip: { ...baseOption().tooltip },
    series: [
      { name: 'Tenor pagado', type: 'bar', data: bm.map(m => m.tenor_pagado), itemStyle: { color: PAL.ton, borderRadius: [4, 4, 0, 0] }, tooltip: { valueFormatter: tenor } },
      { name: 'Tenor analizado', type: 'bar', data: bm.map(m => m.tenor_analizado), itemStyle: { color: PAL.au, borderRadius: [4, 4, 0, 0] }, tooltip: { valueFormatter: tenor } },
      { name: 'Diferencia (g Au)', type: 'line', yAxisIndex: 1, symbol: 'circle', data: bm.map(m => m.gramos_diferencia), itemStyle: { color: PAL.rojo }, tooltip: { valueFormatter: fGr } },
    ],
  }
  const minas = d.brecha_por_mina
  // Cada punto es una entrada: bajo la diagonal se pagó con menos ley de la que midió el laboratorio.
  const pts = d.mayores_brechas.filter(m => m.tenor_pagado != null && m.tenor_analizado != null)
  const umbral = b.umbral_atipico_gr_t
  const tope = Math.max(1, ...pts.flatMap(m => [m.tenor_pagado ?? 0, m.tenor_analizado ?? 0])) * 1.05
  const dispersion = {
    ...baseOption(), legend: { show: false },
    tooltip: { trigger: 'item', confine: true, formatter: (p: { data: { m: typeof pts[number] } }) => { const m = p.data.m; return `<b>${m.numero_volqueta}</b> · ${m.mina}<br/>Pagado ${tenor(m.tenor_pagado)} · Analizado ${tenor(m.tenor_analizado)}<br/>Diferencia ${fGr(m.gramos_diferencia)}` } },
    xAxis: { type: 'value', name: 'Tenor pagado (g/t)', nameLocation: 'middle', nameGap: 26, max: tope, axisLabel: axisCommon().axisLabel, splitLine: axisCommon().splitLine },
    yAxis: { type: 'value', name: 'Analizado (g/t)', max: tope, axisLabel: axisCommon().axisLabel, splitLine: axisCommon().splitLine },
    series: [
      { type: 'line', silent: true, symbol: 'none', data: [[0, 0], [tope, tope]], lineStyle: { type: 'dashed', color: PAL.neutro, width: 1.5 }, tooltip: { show: false } },
      { type: 'scatter', symbolSize: (v: number[]) => Math.min(30, 8 + Math.sqrt(Math.abs(v[2])) * 0.6),
        data: pts.map(m => ({ value: [m.tenor_pagado, m.tenor_analizado, m.gramos_diferencia ?? 0], m, itemStyle: { color: (m.tenor_analizado ?? 0) > umbral ? PAL.rojo : PAL.au, opacity: 0.8 } })) },
    ],
  }
  return (
    <>
      <Kpis>
        <KpiTile label="Brecha de tenor" value={b.brecha_pct == null ? '—' : `${b.brecha_pct > 0 ? '+' : ''}${nf(b.brecha_pct, 1)} %`} icon={<FlaskConical size={16} />} accent={(b.brecha_gr_t ?? 0) > 0 ? 'rose' : 'green'} hint={`Analizado − pagado: ${tenor(b.brecha_gr_t)}`} />
        <KpiTile label="Tenor pagado" value={tenor(b.tenor_pagado)} spark={bm.map(m => m.tenor_pagado)} icon={<Gem size={16} />} accent="brown" hint={`${nf(b.entradas)} entradas · ${fTon(b.ton_secas)}`} />
        <KpiTile label="Tenor analizado" value={tenor(b.tenor_analizado)} spark={bm.map(m => m.tenor_analizado)} icon={<Gem size={16} />} accent="amber" hint={`Sin ${nf(b.entradas_atipicas)} atípicos (> ${nf(b.umbral_atipico_gr_t)} g/t)`} />
        <KpiTile label="Oro de diferencia" value={fGr(b.gramos_diferencia)} spark={bm.map(m => m.gramos_diferencia)} icon={<Gem size={16} />} accent={(b.gramos_diferencia ?? 0) > 0 ? 'rose' : 'green'} hint="Brecha × toneladas secas" />
        <KpiTile label="Pagadas con menos ley" value={nf(d.brecha_tenor.entradas_pagadas_con_menos)} icon={<ClipboardCheck size={16} />} accent="rose" hint={`${nf(d.brecha_tenor.entradas_pagadas_con_mas)} con más · ${nf(d.brecha_tenor.entradas_iguales)} iguales`} />
        <KpiTile label="Análisis sin laboratorio" value={`${nf(k.analisis_sin_laboratorio)} de ${nf(k.analisis)}`} icon={<FileQuestion size={16} />} accent={k.analisis_sin_laboratorio > 0 ? 'amber' : 'green'} hint={`${nf(k.analisis_sin_numero)} sin número`} />
        <KpiTile label="Reanalizadas" value={nf(k.entradas_reanalizadas)} icon={<Repeat size={16} />} accent="green" hint={`Dispersión ${tenor(k.dispersion_reanalisis_promedio)}`} />
        <KpiTile label="Respuesta del laboratorio" value={k.dias_respuesta_promedio == null ? '—' : `${nf(k.dias_respuesta_promedio, 1)} d`} icon={<Clock size={16} />} accent="green" hint={`Máximo ${k.dias_respuesta_max == null ? '—' : `${nf(k.dias_respuesta_max)} d`}`} />
      </Kpis>

      <Seccion title="Cobertura de análisis">
        <Grid min="18rem">
          <ChartCard title="Entradas con análisis de cabeza">
            <EChart option={gaugeOpt(k.pct_cobertura_cabeza)} height={170} label={`Cobertura de cabeza ${fPct(k.pct_cobertura_cabeza)}`} />
            <p style={{ textAlign: 'center', margin: 0, fontSize: 'var(--fs-sm)', color: 'var(--text-muted)' }}><strong className="mono">{nf(k.entradas_sin_cabeza)}</strong> entradas sin análisis ({fTon(k.ton_sin_cabeza)})</p>
          </ChartCard>
          <ChartCard title="Lotes cerrados con análisis de concentrado">
            <EChart option={gaugeOpt(k.pct_cobertura_concentrado)} height={170} label={`Cobertura de concentrado ${fPct(k.pct_cobertura_concentrado)}`} />
            <p style={{ textAlign: 'center', margin: 0, fontSize: 'var(--fs-sm)', color: 'var(--text-muted)' }}><strong className="mono">{nf(k.lotes_sin_concentrado)}</strong> de {nf(k.lotes_cerrados)} lotes sin análisis</p>
          </ChartCard>
        </Grid>
      </Seccion>

      <Seccion title="Tenor pagado vs. analizado">
        <Grid>
          <ChartCard title="Por mes"><EChart option={mensual} label="Tenor pagado y analizado por mes, con diferencia en gramos" /></ChartCard>
          <ChartCard title="Oro de diferencia por mina (g)">
            <EChart height={altoLista(minas.length)} label="Gramos de diferencia por mina"
              option={barrasH(minas.map(m => m.mina), minas.map(m => ({ value: m.gramos_diferencia ?? 0, color: (m.gramos_diferencia ?? 0) >= 0 ? PAL.rojo : PAL.valor })), v => `${nf(v)} g`,
                i => { const m = minas[i]; return `<b>${m.mina}</b><br/>Pagado ${tenor(m.tenor_pagado)} · Analizado ${tenor(m.tenor_analizado)}<br/>${fGr(m.gramos_diferencia)} · ${fTon(m.ton_secas)}` })} />
          </ChartCard>
        </Grid>
      </Seccion>

      {pts.length > 0 && (
        <Seccion title="Entradas con mayor brecha">
          <ChartCard title="Pagado vs. analizado (rojo = atípico · tamaño = oro de diferencia)"><EChart option={dispersion} height={300} label="Dispersión de tenor pagado contra tenor analizado" /></ChartCard>
        </Seccion>
      )}
      <Card title="Mayores brechas (incluye atípicos)">
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Entrada</th><th>Fecha</th><th>Mina</th><th>Análisis</th><th style={{ textAlign: 'right' }}>Pagado</th><th style={{ textAlign: 'right' }}>Analizado</th><th style={{ textAlign: 'right' }}>Brecha</th><th style={{ textAlign: 'right' }}>Ton secas</th><th style={{ textAlign: 'right' }}>Diferencia</th></tr></thead>
            <tbody>
              {d.mayores_brechas.map(m => {
                const atipico = m.tenor_analizado != null && m.tenor_analizado > d.brecha_tenor.sin_atipicos.umbral_atipico_gr_t
                return (
                  <tr key={m.id_entrada}>
                    <td style={{ fontWeight: 600 }}>{m.numero_volqueta}</td><td style={{ whiteSpace: 'nowrap' }}>{formatDate(m.fecha)}</td><td>{m.mina}</td><td>{m.numero_analisis ?? '—'}</td>
                    <td className="mono" style={{ textAlign: 'right' }}>{tenor(m.tenor_pagado)}</td>
                    <td className="mono" style={{ textAlign: 'right', fontWeight: atipico ? 700 : 400, color: atipico ? 'var(--rose-600)' : undefined }}>{tenor(m.tenor_analizado)}{atipico && <span className="badge badge--danger" style={{ marginLeft: 6 }}>Atípico</span>}</td>
                    <td className="mono" style={{ textAlign: 'right' }}>{tenor(m.brecha)}</td>
                    <td className="mono" style={{ textAlign: 'right' }}>{fTon(m.ton_secas)}</td>
                    <td className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>{fGr(m.gramos_diferencia)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}

export const TabLaboratorio = ({ rango }: { rango: Partial<RangoFechas> }) => <DashboardTab fetcher={dashboardsApi.laboratorio} rango={rango}>{d => <Vista d={d} />}</DashboardTab>
