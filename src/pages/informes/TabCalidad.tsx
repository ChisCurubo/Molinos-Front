import { Droplets, FlaskConical, Mountain, Ruler, Waves } from 'lucide-react'
import { Card, KpiTile } from '@/components/ui'
import { dashboardsApi, type Consistencia, type DashboardCalidad, type RangoFechas } from '@/api/dashboards'
import { EChart, PAL, SERIE, baseOption, axisCommon } from '@/components/charts/EChart'
import { ChartCard, Chip, DashboardTab, Grid, Kpis, Seccion, Vacio, fHumedad, fTon, mesCorto, nf } from './dashboardParts'
import { altoLista, ejes } from './chartOptions'

const CONSIST = {
  estable: { label: 'Estable', tone: 'success', color: PAL.valor }, moderada: { label: 'Moderada', tone: 'warning', color: PAL.ambar },
  volatil: { label: 'Volátil', tone: 'danger', color: PAL.rojo }, pocos_datos: { label: 'Pocos datos', tone: 'neutral', color: PAL.neutro },
} as const
const tenor = (v: number | null) => (v == null ? '—' : `${nf(v, 2)} g/t`)

function Vista({ d }: { d: DashboardCalidad }) {
  const k = d.kpis
  if (k.entradas === 0) return <Card><Vacio /></Card>
  const c = axisCommon()
  const minas = d.por_mina
  const grupos = (Object.keys(CONSIST) as Consistencia[]).filter(g => minas.some(m => m.consistencia === g))

  const dispersion = {
    ...baseOption(), tooltip: { trigger: 'item', confine: true, formatter: (p: { data: { m: typeof minas[number] } }) => { const m = p.data.m; return `<b>${m.mina}</b> · ${m.minero}<br/>${fTon(m.ton_secas)} · ${nf(m.entradas_con_tenor)} entradas con tenor<br/>Tenor ${tenor(m.tenor_ponderado)} (${tenor(m.tenor_min)} a ${tenor(m.tenor_max)})` } },
    xAxis: { type: 'value', name: 't secas', nameTextStyle: { fontSize: 11 }, axisLabel: c.axisLabel, splitLine: c.splitLine },
    yAxis: { type: 'value', name: 'g/t', nameTextStyle: { fontSize: 11 }, axisLabel: c.axisLabel, splitLine: c.splitLine },
    series: grupos.map(g => ({
      name: CONSIST[g].label, type: 'scatter', itemStyle: { color: CONSIST[g].color, opacity: 0.8 },
      symbolSize: (v: number[]) => Math.min(44, 8 + Math.sqrt(v[2]) * 3),
      data: minas.filter(m => m.consistencia === g && m.tenor_ponderado != null).map(m => ({ value: [m.ton_secas, m.tenor_ponderado, m.entradas], m })),
    })),
  }

  const t = d.tendencia_tenor
  const tendencia = {
    ...baseOption(), ...ejes(t.meses.map(mesCorto), x => nf(x, 1)),
    tooltip: { ...baseOption().tooltip, valueFormatter: (x: number | null) => tenor(x) },
    series: t.series.map((s, i) => ({ name: s.mina, type: 'line', symbol: 'circle', connectNulls: false, data: s.tenor_ponderado, itemStyle: { color: SERIE[i % SERIE.length] } })),
  }

  // Mapa de calor mina × mes: de un vistazo se ve qué mina cae o sube de ley.
  const celdas = t.series.flatMap((s, y) => s.tenor_ponderado.map((v, x) => (v == null ? null : [x, y, v])).filter(Boolean))
  const todos = celdas.map(c => (c as number[])[2])
  const calor = {
    animation: false,
    tooltip: { confine: true, formatter: (p: { data: number[] }) => `<b>${t.series[p.data[1]].mina}</b> · ${mesCorto(t.meses[p.data[0]])}<br/>Tenor ${tenor(p.data[2])}` },
    grid: { left: 8, right: 16, top: 8, bottom: 56, containLabel: true },
    xAxis: { type: 'category', data: t.meses.map(mesCorto), splitArea: { show: true }, axisLabel: c.axisLabel },
    yAxis: { type: 'category', data: t.series.map(s => s.mina), inverse: true, axisLabel: { ...c.axisLabel, width: 110, overflow: 'truncate' } },
    visualMap: { min: Math.min(...todos), max: Math.max(...todos), calculable: false, orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 12, itemHeight: 120, text: ['Más oro', 'Menos'], inRange: { color: ['#dfe9f2', PAL.tonClaro, PAL.au] }, textStyle: { fontSize: 11 } },
    series: [{ type: 'heatmap', data: celdas, itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 3 }, label: { show: t.meses.length <= 8, formatter: (p: { data: number[] }) => nf(p.data[2], 1), fontSize: 11 } }],
  }

  // Rango min–max por mina: base transparente + tramo visible; el punto marca el tenor ponderado.
  const top = minas.filter(m => m.tenor_min != null && m.tenor_max != null).slice(0, 12)
  const rango = {
    ...baseOption(), legend: { show: false }, grid: { left: 8, right: 24, top: 8, bottom: 8, containLabel: true },
    tooltip: { trigger: 'item', confine: true, formatter: (p: { dataIndex: number; seriesType: string }) => { const m = top[p.dataIndex]; return `<b>${m.mina}</b><br/>Mín ${tenor(m.tenor_min)} · Pond. ${tenor(m.tenor_ponderado)} · Máx ${tenor(m.tenor_max)}<br/>Desv. ${tenor(m.tenor_desv)} · ${CONSIST[m.consistencia].label}` } },
    xAxis: { type: 'value', axisLabel: { ...c.axisLabel, formatter: (v: number) => nf(v, 1) }, splitLine: c.splitLine },
    yAxis: { type: 'category', inverse: true, data: top.map(m => m.mina), ...c, axisLabel: { ...c.axisLabel, width: 110, overflow: 'truncate' } },
    series: [
      { type: 'bar', stack: 'r', silent: false, itemStyle: { color: 'transparent' }, data: top.map(m => m.tenor_min) },
      { type: 'bar', stack: 'r', barMaxWidth: 14, data: top.map(m => ({ value: (m.tenor_max ?? 0) - (m.tenor_min ?? 0), itemStyle: { color: CONSIST[m.consistencia].color, opacity: 0.35, borderRadius: 4 } })) },
      { type: 'scatter', symbolSize: 9, itemStyle: { color: PAL.au, borderColor: '#fff', borderWidth: 1 }, data: top.map(m => [m.tenor_ponderado, m.mina]) },
    ],
  }

  const hum = d.distribucion_humedad
  const humedad = {
    ...baseOption(), legend: { show: false }, ...ejes(hum.map(h => h.rango), x => `${nf(x)} t`),
    tooltip: { ...baseOption().tooltip, formatter: (p: { dataIndex: number }[]) => { const h = hum[p[0].dataIndex]; return `Humedad ${h.rango}<br/>${fTon(h.ton_secas)} · ${nf(h.entradas)} entradas` } },
    series: [{ type: 'bar', barCategoryGap: '8%', data: hum.map(h => h.ton_secas), itemStyle: { color: PAL.ton, borderRadius: [4, 4, 0, 0] } }],
  }

  return (
    <>
      <Kpis>
        <KpiTile label="Tenor ponderado" value={tenor(k.tenor_ponderado)} icon={<FlaskConical size={16} />} accent="amber" hint={`Desv. ${tenor(k.tenor_desv)}`} />
        <KpiTile label="Rango de tenor" value={`${nf(k.tenor_min, 1)} – ${nf(k.tenor_max, 1)}`} icon={<Ruler size={16} />} accent="amber" hint="g/t, mínimo y máximo" />
        <KpiTile label="Humedad promedio" value={fHumedad(k.humedad_promedio)} icon={<Droplets size={16} />} accent="green" hint={`Máxima ${fHumedad(k.humedad_max)}`} />
        <KpiTile label="Entradas con tenor" value={`${nf(k.entradas_con_tenor)} de ${nf(k.entradas)}`} icon={<Mountain size={16} />} accent="brown" />
        <KpiTile label="Minas volátiles" value={nf(k.minas_volatiles)} icon={<Waves size={16} />} accent={k.minas_volatiles > 0 ? 'rose' : 'green'} />
      </Kpis>

      <Seccion title="Tenor por mina">
        <Grid>
          <ChartCard title="Toneladas vs. tenor (tamaño = entradas)"><EChart option={dispersion} label="Dispersión de tenor y toneladas por mina" /></ChartCard>
          <ChartCard title="Tendencia mensual de las 5 mayores minas"><EChart option={tendencia} label="Tendencia mensual del tenor por mina" /></ChartCard>
        </Grid>
        {celdas.length > 0 && <ChartCard title="Tenor por mina y mes (las 5 mayores)"><EChart option={calor} height={Math.max(200, t.series.length * 44 + 70)} label="Mapa de calor del tenor por mina y mes" /></ChartCard>}
        <div style={{ height: '0.75rem' }} />
        <Grid>
          <ChartCard title="Rango de tenor por mina (mín – máx)"><EChart option={rango} height={altoLista(top.length)} label="Rango de tenor por mina" /></ChartCard>
          <ChartCard title="Humedad de las entradas"><EChart option={humedad} height={Math.max(250, altoLista(top.length) / 2)} label="Distribución de humedad" /></ChartCard>
        </Grid>
      </Seccion>

      <Card title="Por mina">
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Mina</th><th>Minero</th><th style={{ textAlign: 'right' }}>Ton secas</th><th style={{ textAlign: 'right' }}>Entradas</th><th style={{ textAlign: 'right' }}>Tenor</th><th style={{ textAlign: 'right' }}>Mín – máx</th><th style={{ textAlign: 'right' }}>Humedad</th><th>Consistencia</th></tr></thead>
            <tbody>
              {minas.map(m => (
                <tr key={m.id_mina}>
                  <td style={{ fontWeight: 600 }}>{m.mina}</td><td>{m.minero}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fTon(m.ton_secas)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{nf(m.entradas_con_tenor)} / {nf(m.entradas)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{tenor(m.tenor_ponderado)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{nf(m.tenor_min, 1)} – {nf(m.tenor_max, 1)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fHumedad(m.humedad_promedio)}</td>
                  <td><Chip tone={CONSIST[m.consistencia].tone}>{CONSIST[m.consistencia].label}</Chip></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div style={{ height: '0.75rem' }} />
      <Card title="Por minero">
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Minero</th><th style={{ textAlign: 'right' }}>Minas</th><th style={{ textAlign: 'right' }}>Ton secas</th><th style={{ textAlign: 'right' }}>Tenor</th><th style={{ textAlign: 'right' }}>Mín – máx</th><th>Consistencia</th></tr></thead>
            <tbody>
              {d.por_minero.map(m => (
                <tr key={m.id_minero}>
                  <td style={{ fontWeight: 600 }}>{m.minero}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{nf(m.minas)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fTon(m.ton_secas)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{tenor(m.tenor_ponderado)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{nf(m.tenor_min, 1)} – {nf(m.tenor_max, 1)}</td>
                  <td><Chip tone={CONSIST[m.consistencia].tone}>{CONSIST[m.consistencia].label}</Chip></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}

export const TabCalidad = ({ rango }: { rango: Partial<RangoFechas> }) => <DashboardTab fetcher={dashboardsApi.calidad} rango={rango}>{d => <Vista d={d} />}</DashboardTab>
