import { Boxes, CircleDollarSign, FlaskConical, Gem, Layers, Mountain, Scale, TrendingUp } from 'lucide-react'
import { Card, KpiTile } from '@/components/ui'
import type { DashboardMaterial } from '@/api/dashboards'
import { EChart, PAL, SERIE, baseOption, axisCommon } from '@/components/charts/EChart'
import { formatDate } from '@/utils/format'
import { AlertasBand, ChartCard, Chip, Grid, Seccion, Vacio, fCop, fGr, fTon, mesCorto, nf } from './dashboardParts'
import { MaterialEmbudo, MaterialPagos } from './MaterialPagosEmbudo'

const copAxis = (v: number) => (Math.abs(v) >= 1e6 ? `${nf(v / 1e6, 1)} M` : nf(v))
const colorTenor = (t: number | null) => (t == null ? PAL.neutro : t >= 6 ? PAL.au : t >= 4 ? '#d9a95a' : t >= 2 ? PAL.tonClaro : PAL.ton)

type Serie = Record<string, unknown>
function mensual<T extends { mes: string }>(rows: T[], series: Serie[], eje2?: { nombre: string; formato: (v: number) => string }, fmtY1?: (v: number) => string) {
  const c = axisCommon()
  return {
    ...baseOption(),
    xAxis: { type: 'category', data: rows.map(r => mesCorto(r.mes)), ...c },
    yAxis: [
      { type: 'value', axisLabel: { ...c.axisLabel, formatter: fmtY1 ?? nf }, splitLine: c.splitLine },
      ...(eje2 ? [{ type: 'value', name: eje2.nombre, nameTextStyle: { fontSize: 11 }, axisLabel: { ...c.axisLabel, formatter: eje2.formato }, splitLine: { show: false } }] : []),
    ],
    series,
  }
}

const dona = (data: { name: string; value: number }[], unidad: (v: number) => string) => ({
  ...baseOption(), tooltip: { trigger: 'item', confine: true, valueFormatter: unidad }, grid: undefined,
  series: [{
    type: 'pie', radius: ['48%', '72%'], center: ['50%', '45%'], data, label: { show: false },
    itemStyle: { borderColor: '#fff', borderWidth: 2 },
  }],
})

const horizontal = (nombres: string[], valores: { value: number; color: string }[], tip: (i: number) => string) => ({
  ...baseOption(), legend: { show: false }, grid: { left: 8, right: 24, top: 8, bottom: 8, containLabel: true },
  tooltip: { ...baseOption().tooltip, trigger: 'item', formatter: (p: { dataIndex: number }) => tip(p.dataIndex) },
  xAxis: { type: 'value', axisLabel: { ...axisCommon().axisLabel, formatter: (v: number) => `${nf(v)} t` }, splitLine: axisCommon().splitLine },
  yAxis: { type: 'category', inverse: true, data: nombres, ...axisCommon(), axisLabel: { ...axisCommon().axisLabel, width: 120, overflow: 'truncate' } },
  series: [{ type: 'bar', barMaxWidth: 18, data: valores.map(v => ({ value: v.value, itemStyle: { color: v.color, borderRadius: [0, 4, 4, 0] } })) }],
})

export function DashboardMaterialView({ d }: { d: DashboardMaterial }) {
  const k = d.kpis
  if (k.entradas === 0) return (<><AlertasBand alertas={d.alertas} /><Card><Vacio /></Card></>)
  const { entradas_por_mes: em, viajes_por_mes: vm } = d.series
  const { top_minas, top_mineros } = d.rankings
  const dist = d.distribuciones

  const entradasMes = mensual(em, [
    { name: 'Ton secas', type: 'bar', data: em.map(r => r.ton_secas), itemStyle: { color: PAL.ton, borderRadius: [4, 4, 0, 0] }, tooltip: { valueFormatter: fTon } },
    { name: 'Tenor ponderado', type: 'line', yAxisIndex: 1, data: em.map(r => r.tenor_ponderado), connectNulls: false, symbol: 'circle', itemStyle: { color: PAL.au }, tooltip: { valueFormatter: (v: number | null) => (v == null ? '—' : `${nf(v, 2)} g/t`) } },
  ], { nombre: 'g/t', formato: v => nf(v, 1) }, v => `${nf(v)} t`)
  const valorMes = mensual(em, [
    { name: 'Valor material', type: 'line', areaStyle: { opacity: 0.18 }, data: em.map(r => r.valor_material), itemStyle: { color: PAL.valor }, symbol: 'none', tooltip: { valueFormatter: fCop } },
  ], undefined, copAxis)
  const viajesMes = mensual(vm, [
    { name: 'Total viaje', type: 'bar', data: vm.map(r => r.total_viaje), itemStyle: { color: PAL.valor, borderRadius: [4, 4, 0, 0] }, tooltip: { valueFormatter: fCop } },
    { name: 'Au vendido', type: 'line', yAxisIndex: 1, data: vm.map(r => r.gramos_au_venta), symbol: 'circle', itemStyle: { color: PAL.au }, tooltip: { valueFormatter: fGr } },
  ], { nombre: 'g Au', formato: v => nf(v) }, copAxis)

  const zonas = dist.por_zona
  const porZona = { ...baseOption(), legend: { show: false },
    xAxis: { type: 'category', data: zonas.map(z => z.zona), ...axisCommon(), axisLabel: { ...axisCommon().axisLabel, interval: 0, rotate: zonas.length > 5 ? 30 : 0 } },
    yAxis: { type: 'value', axisLabel: { ...axisCommon().axisLabel, formatter: (v: number) => `${nf(v)} t` }, splitLine: axisCommon().splitLine },
    tooltip: { ...baseOption().tooltip, formatter: (p: { dataIndex: number }[]) => { const z = zonas[p[0].dataIndex]; return `${z.zona}<br/>${fTon(z.ton_secas)} · ${nf(z.entradas)} entradas<br/>Flete: ${fCop(z.flete)}` } },
    series: [{ type: 'bar', barMaxWidth: 40, data: zonas.map(z => z.ton_secas), itemStyle: { color: PAL.ton, borderRadius: [4, 4, 0, 0] } }] }
  const tenor = { ...baseOption(), legend: { show: false },
    xAxis: { type: 'category', data: dist.por_tenor.map(t => t.rango), ...axisCommon() },
    yAxis: { type: 'value', axisLabel: { ...axisCommon().axisLabel, formatter: (v: number) => `${nf(v)} t` }, splitLine: axisCommon().splitLine },
    tooltip: { ...baseOption().tooltip, formatter: (p: { dataIndex: number }[]) => { const t = dist.por_tenor[p[0].dataIndex]; return `Tenor ${t.rango} g/t<br/>${fTon(t.ton_secas)} · ${nf(t.entradas)} entradas` } },
    series: [{ type: 'bar', barCategoryGap: '8%', data: dist.por_tenor.map(t => ({ value: t.ton_secas, itemStyle: { color: t.rango === 'Sin tenor' ? PAL.neutro : PAL.au, borderRadius: [4, 4, 0, 0] } })) }] }

  const condiciones = ['Humedo', 'Seco'] as const
  const estadosLote = [...new Set(dist.inventario_lotes.map(i => i.estado))]
  const inventario = { ...baseOption(), tooltip: { ...baseOption().tooltip, valueFormatter: fTon },
    xAxis: { type: 'category', data: condiciones.map(c => (c === 'Humedo' ? 'Húmedo' : 'Seco')), ...axisCommon() },
    yAxis: { type: 'value', axisLabel: { ...axisCommon().axisLabel, formatter: (v: number) => `${nf(v)} t` }, splitLine: axisCommon().splitLine },
    series: estadosLote.map((e, i) => ({ name: e.replace('_', ' '), type: 'bar', stack: 'inv', barMaxWidth: 70, itemStyle: { color: SERIE[i % SERIE.length] },
      data: condiciones.map(c => dist.inventario_lotes.find(x => x.condicion === c && x.estado === e)?.ton_disponibles ?? 0) })) }

  return (
    <>
      <AlertasBand alertas={d.alertas} />
      <div className="grid grid--kpi" style={{ marginBottom: '1.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))' }}>
        <KpiTile label="Entradas" value={nf(k.entradas)} icon={<Boxes size={16} />} accent="brown" hint={`${nf(k.minas_activas)} minas activas`} spark={em.map(r => r.entradas)} />
        <KpiTile label="Ton secas" value={fTon(k.ton_secas)} icon={<Layers size={16} />} accent="green" spark={em.map(r => r.ton_secas)} />
        <KpiTile label="Gramos Au" value={fGr(k.gramos_au)} icon={<Gem size={16} />} accent="amber" spark={em.map(r => r.gramos_au)} />
        <KpiTile label="Tenor ponderado" value={k.tenor_ponderado == null ? '—' : `${nf(k.tenor_ponderado, 2)} g/t`} icon={<FlaskConical size={16} />} accent="amber" spark={em.map(r => r.tenor_ponderado)} />
        <KpiTile label="Valor material" value={fCop(k.valor_material)} icon={<CircleDollarSign size={16} />} accent="emerald" hint={`${fCop(k.valor_por_ton_seca)} por t seca`} spark={em.map(r => r.valor_material)} />
        <KpiTile label="Excedente" value={fCop(k.excedente)} icon={<TrendingUp size={16} />} accent={k.excedente >= 0 ? 'emerald' : 'rose'} />
        <KpiTile label="Stock húmedo" value={fTon(k.stock_humedo_ton)} icon={<Mountain size={16} />} accent="green" />
        <KpiTile label="Stock seco" value={fTon(k.stock_seco_ton)} icon={<Scale size={16} />} accent="green" hint={`${nf(k.viajes_despachados)} de ${nf(k.viajes)} viajes despachados`} />
      </div>

      <Seccion title="Tendencia">
        <Grid>
          <ChartCard title="Toneladas secas y tenor por mes"><EChart option={entradasMes} label="Toneladas secas y tenor ponderado por mes" /></ChartCard>
          <ChartCard title="Valor del material por mes"><EChart option={valorMes} label="Valor del material por mes" /></ChartCard>
        </Grid>
        <ChartCard title="Viajes: valor total y Au vendido por mes"><EChart option={viajesMes} height={260} label="Valor de viajes y gramos de Au vendidos por mes" /></ChartCard>
      </Seccion>

      <Seccion title="Minas y mineros">
        <Grid>
          <ChartCard title="Top minas (t secas)" note="Color según tenor: más oro = más tenor.">
            <EChart height={Math.max(220, top_minas.length * 30)} label="Top minas por toneladas secas"
              option={horizontal(top_minas.map(m => m.mina), top_minas.map(m => ({ value: m.ton_secas, color: colorTenor(m.tenor_ponderado) })),
                i => { const m = top_minas[i]; return `<b>${m.mina}</b> · ${m.minero}<br/>${fTon(m.ton_secas)} · tenor ${m.tenor_ponderado == null ? '—' : nf(m.tenor_ponderado, 2)} g/t<br/>${fCop(m.valor_material)}` })} />
          </ChartCard>
          <ChartCard title="Top mineros (t secas)">
            <EChart height={Math.max(220, top_mineros.length * 30)} label="Top mineros por toneladas secas"
              option={horizontal(top_mineros.map(m => m.minero), top_mineros.map(m => ({ value: m.ton_secas, color: colorTenor(m.tenor_ponderado) })),
                i => { const m = top_mineros[i]; return `<b>${m.minero}</b><br/>${fTon(m.ton_secas)} · ${nf(m.minas)} minas<br/>${fCop(m.valor_material)}` })} />
          </ChartCard>
        </Grid>
      </Seccion>

      <Seccion title="Distribución">
        <Grid min="18rem">
          <ChartCard title="Por tipo de material"><EChart height={250} label="Toneladas por tipo de material" option={dona(dist.por_tipo_material.map(t => ({ name: t.tipo_material, value: t.ton_secas })), fTon)} /></ChartCard>
          <ChartCard title="Por zona"><EChart height={250} label="Toneladas por zona" option={porZona} /></ChartCard>
          <ChartCard title="Por tenor (g/t)"><EChart height={250} label="Toneladas por rango de tenor" option={tenor} /></ChartCard>
          <ChartCard title="Entradas por estado"><EChart height={250} label="Entradas por estado" option={dona(dist.entradas_por_estado.map(e => ({ name: e.estado, value: e.entradas })), v => `${nf(v)} entradas`)} /></ChartCard>
        </Grid>
        <ChartCard title="Inventario de lotes hoy (t disponibles)"><EChart height={250} label="Inventario de lotes por condición y estado" option={inventario} /></ChartCard>
      </Seccion>

      <Seccion title="Pagos"><MaterialPagos pagos={d.pagos} /></Seccion>
      <Seccion title="Del material al viaje"><MaterialEmbudo embudo={d.embudo} /></Seccion>

      <Card title="Últimos viajes">
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Viaje</th><th>Fecha</th><th>Estado</th><th style={{ textAlign: 'right' }}>Total</th><th style={{ textAlign: 'right' }}>Maquila</th><th style={{ textAlign: 'right' }}>Tenor venta</th><th style={{ textAlign: 'right' }}>Au vendido</th></tr></thead>
            <tbody>
              {d.ultimos_viajes.length === 0 ? <tr><td colSpan={7} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)' }}>Sin viajes</td></tr>
                : d.ultimos_viajes.map(v => (
                  <tr key={v.id}>
                    <td style={{ fontWeight: 600 }}>{v.numero_viaje}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDate(v.fecha)}</td>
                    <td><Chip tone={v.estado === 'despachado' ? 'success' : 'warning'}>{v.estado === 'despachado' ? 'Despachado' : 'Almacenado'}</Chip></td>
                    <td className="mono" style={{ textAlign: 'right' }}>{fCop(v.total_viaje)}</td>
                    <td className="mono" style={{ textAlign: 'right' }}>{fCop(v.maquila)}</td>
                    <td className="mono" style={{ textAlign: 'right' }}>{v.tenor_au_venta == null ? '—' : `${nf(v.tenor_au_venta, 2)} g/t`}</td>
                    <td className="mono" style={{ textAlign: 'right' }}>{fGr(v.total_grs_au_venta)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}
