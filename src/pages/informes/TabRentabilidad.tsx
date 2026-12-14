import { Banknote, Coins, Gem, Layers, Scale, Truck } from 'lucide-react'
import { Card, KpiTile } from '@/components/ui'
import { dashboardsApi, type DashboardRentabilidad, type RangoFechas } from '@/api/dashboards'
import { EChart, PAL, SERIE, baseOption } from '@/components/charts/EChart'
import { ChartCard, DashboardTab, Grid, Kpis, Seccion, Vacio, fCop, mesCorto, nf } from './dashboardParts'
import { altoLista, barrasH, copAxis, dona, ejes } from './chartOptions'

const CONCEPTOS = [['material', 'Material'], ['flete', 'Flete'], ['cargue', 'Cargue'], ['bascula', 'Báscula'], ['maquila', 'Maquila'], ['adicional', 'Adicional']] as const

function Vista({ d }: { d: DashboardRentabilidad }) {
  const k = d.kpis
  if (k.entradas === 0) return <Card><Vacio /></Card>
  const pm = d.series.por_mes
  const mensual = {
    ...baseOption(), ...ejes(pm.map(m => mesCorto(m.mes)), copAxis),
    tooltip: { ...baseOption().tooltip, valueFormatter: fCop },
    series: [
      ...CONCEPTOS.map(([key, name], i) => ({ name, type: 'bar', stack: 'costo', data: pm.map(m => m[key]), itemStyle: { color: SERIE[i % SERIE.length] } })),
      { name: 'Excedente', type: 'line', symbol: 'circle', data: pm.map(m => m.excedente), itemStyle: { color: PAL.valor }, lineStyle: { width: 3 } },
    ],
  }
  const minas = d.por_mina
  const porGramo = [...minas].filter(m => m.costo_por_gramo != null).sort((a, b) => (b.costo_por_gramo ?? 0) - (a.costo_por_gramo ?? 0)).slice(0, 10)
  const porTon = [...minas].filter(m => m.excedente_por_ton_seca != null).sort((a, b) => (b.excedente_por_ton_seca ?? 0) - (a.excedente_por_ton_seca ?? 0)).slice(0, 10)
  // Área = costo directo de la mina; verde = deja excedente, rojo = pierde.
  const mapa = {
    animation: false,
    tooltip: { confine: true, formatter: (p: { data: { m: typeof minas[number] } }) => { const m = p.data.m; return `<b>${m.mina}</b> · ${m.minero}<br/>Costo directo ${fCop(m.costo_directo)}<br/>Excedente ${fCop(m.excedente)}<br/>${nf(m.ton_secas, 1)} t · ${nf(m.gramos_au, 1)} g Au` } },
    series: [{ type: 'treemap', roam: false, nodeClick: false, breadcrumb: { show: false }, width: '100%', height: '100%',
      label: { show: true, formatter: '{b}', fontSize: 12, color: '#fff' }, itemStyle: { borderColor: '#fff', borderWidth: 2, gapWidth: 2 },
      data: minas.filter(m => m.costo_directo > 0).map(m => ({ name: m.mina, value: m.costo_directo, m, itemStyle: { color: m.excedente >= 0 ? PAL.valor : PAL.rojo } })) }],
  }
  return (
    <>
      <Kpis>
        <KpiTile label="Costo por gramo" value={fCop(k.costo_por_gramo)} icon={<Gem size={16} />} accent="amber" spark={pm.map(m => m.costo_por_gramo)} />
        <KpiTile label="Costo por t seca" value={fCop(k.costo_por_ton_seca)} icon={<Layers size={16} />} accent="green" hint={`Flete ${fCop(k.flete_por_ton_seca ?? null)} por t`} spark={pm.map(m => m.costo_por_ton_seca)} />
        <KpiTile label="Costo directo" value={fCop(k.costo_directo)} icon={<Banknote size={16} />} accent="brown" hint={`${nf(k.ton_secas, 1)} t · ${nf(k.gramos_au, 1)} g de Au`} spark={pm.map(m => m.costo_directo)} />
        <KpiTile label="Excedente" value={fCop(k.excedente)} icon={<Coins size={16} />} spark={pm.map(m => m.excedente)} accent={k.excedente >= 0 ? 'emerald' : 'rose'} hint={k.excedente_pct_costo == null ? undefined : `${nf(k.excedente_pct_costo, 1)} % del costo`} />
        <KpiTile label="Excedente por t seca" value={fCop(k.excedente_por_ton_seca)} icon={<Scale size={16} />} accent="emerald" />
        <KpiTile label="Flete" value={fCop(k.flete)} icon={<Truck size={16} />} accent="brown" hint={`Maquila ${fCop(k.maquila)}`} />
      </Kpis>
      {k.entradas_sin_valorar_excluidas > 0 && (
        <p style={{ margin: '-0.5rem 0 1rem', fontSize: 'var(--fs-sm)', color: 'var(--text-muted)' }}>
          Calculado sobre {nf(k.entradas)} entradas valoradas; <strong className="mono">{nf(k.entradas_sin_valorar_excluidas)}</strong> entradas sin tenor ni humedad quedan fuera.
        </p>
      )}
      <Seccion title="Costos">
        <Grid min="28rem">
          <ChartCard title="Costos y excedente por mes"><EChart option={mensual} height={300} label="Costos apilados y excedente por mes" /></ChartCard>
          <ChartCard title="Desglose de costos"><EChart option={dona(d.desglose_costos.map(c => ({ name: c.concepto, value: c.valor })), fCop)} height={300} label="Desglose de costos" /></ChartCard>
        </Grid>
      </Seccion>
      <Seccion title="Por mina">
        <ChartCard title="Dónde se va el costo (verde = deja excedente · rojo = pierde)"><EChart option={mapa} height={300} label="Mapa de costo directo por mina" /></ChartCard>
        <div style={{ height: '0.75rem' }} />
        <Grid>
          <ChartCard title="Mayor costo por gramo"><EChart height={altoLista(porGramo.length)} label="Costo por gramo por mina"
            option={barrasH(porGramo.map(m => m.mina), porGramo.map(m => ({ value: m.costo_por_gramo ?? 0, color: PAL.au })), fCop,
              i => { const m = porGramo[i]; return `<b>${m.mina}</b> · ${m.minero}<br/>${fCop(m.costo_por_gramo)} por g · ${nf(m.gramos_au, 1)} g<br/>Costo directo ${fCop(m.costo_directo)}` })} /></ChartCard>
          <ChartCard title="Mayor excedente por t seca"><EChart height={altoLista(porTon.length)} label="Excedente por tonelada seca por mina"
            option={barrasH(porTon.map(m => m.mina), porTon.map(m => ({ value: m.excedente_por_ton_seca ?? 0, color: (m.excedente_por_ton_seca ?? 0) >= 0 ? PAL.valor : PAL.rojo })), fCop,
              i => { const m = porTon[i]; return `<b>${m.mina}</b> · ${m.minero}<br/>${fCop(m.excedente_por_ton_seca)} por t · ${nf(m.ton_secas, 1)} t<br/>Excedente ${fCop(m.excedente)}` })} /></ChartCard>
        </Grid>
      </Seccion>
      <Card title="Rentabilidad por mina">
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Mina</th><th style={{ textAlign: 'right' }}>Ton secas</th><th style={{ textAlign: 'right' }}>Au (g)</th><th style={{ textAlign: 'right' }}>Costo directo</th><th style={{ textAlign: 'right' }}>Excedente</th><th style={{ textAlign: 'right' }}>Costo por g</th><th style={{ textAlign: 'right' }}>Excedente por t</th></tr></thead>
            <tbody>
              {minas.map(m => (
                <tr key={m.id_mina}>
                  <td><span style={{ fontWeight: 600 }}>{m.mina}</span><br /><span style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{m.minero}</span></td>
                  <td className="mono" style={{ textAlign: 'right' }}>{nf(m.ton_secas, 1)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{nf(m.gramos_au, 1)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fCop(m.costo_directo)}</td>
                  <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: m.excedente >= 0 ? 'var(--emerald-700)' : 'var(--rose-600)' }}>{fCop(m.excedente)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fCop(m.costo_por_gramo)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fCop(m.excedente_por_ton_seca)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}

export const TabRentabilidad = ({ rango }: { rango: Partial<RangoFechas> }) => <DashboardTab fetcher={dashboardsApi.rentabilidad} rango={rango}>{d => <Vista d={d} />}</DashboardTab>
