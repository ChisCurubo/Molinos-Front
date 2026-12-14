import { Fragment, useState } from 'react'
import { Banknote, ChevronDown, ChevronRight, Hourglass, PiggyBank, Receipt, Scale, TrendingUp, Wallet } from 'lucide-react'
import { Card, KpiTile } from '@/components/ui'
import type { RangoFechas } from '@/api/dashboards'
import { dashboardsFinanzasApi, type DashboardGastos, type DashboardResumenFinanciero } from '@/api/dashboardsFinanzas'
import { EChart, PAL, baseOption } from '@/components/charts/EChart'
import { formatDate } from '@/utils/format'
import { ChartCard, Chip, DashboardTab, Grid, Kpis, Seccion, Vacio, fCop, fPct, mesCorto, nf } from './dashboardParts'
import { altoLista, barrasH, copAxis, dona } from './chartOptions'
import { Indicador, NATURALEZA_COLOR, NATURALEZA_LABEL, Progreso, Variacion, apilado, porMes } from './finanzasParts'

// ── Resumen ejecutivo ───────────────────────────────────────────────────────
function Resumen({ d }: { d: DashboardResumenFinanciero }) {
  const p = d.posicion, r = d.razones
  const posicion = barrasH(
    ['Caja', 'Por cobrar', 'Por pagar', 'Deuda financiera', 'Saldos a favor', 'Anticipos'],
    [[p.saldo_caja_al_cierre, PAL.valor], [p.por_cobrar, PAL.ton], [p.por_pagar, PAL.ambar], [p.deuda_financiera, PAL.rojo], [p.saldos_a_favor, PAL.tonClaro], [p.anticipos_disponibles, PAL.neutro]].map(([value, color]) => ({ value: value as number, color: color as string })),
    copAxis)
  const venc = dona([
    { name: 'Por pagar vigente', value: Math.max(0, p.por_pagar - p.por_pagar_vencido), color: PAL.ambar },
    { name: 'Por pagar vencido', value: p.por_pagar_vencido, color: PAL.rojo },
  ], fCop)
  return (
    <>
      <Kpis>
        {d.indicadores.map(i => (
          <Indicador key={i.clave} nombre={i.nombre} valor={fCop(i.valor)} v={i.variacion_pct} buenoSi={i.bueno_si} anterior={fCop(i.anterior)} />
        ))}
      </Kpis>
      <Seccion title="Al día de hoy">
        <Grid min="22rem">
          <ChartCard title="Dónde está la plata"><EChart option={posicion} height={altoLista(6)} label="Caja, cuentas por cobrar, por pagar y deuda" /></ChartCard>
          <ChartCard title={`Por pagar: ${fCop(p.por_pagar)}`}><EChart option={venc} height={altoLista(6)} label="Por pagar vigente contra vencido" /></ChartCard>
        </Grid>
        <Kpis>
          <KpiTile label="Meses de caja" value={nf(r.meses_de_caja, 1)} icon={<Hourglass size={16} />} accent="green" />
          <KpiTile label="Liquidez" value={nf(r.liquidez, 2)} icon={<Scale size={16} />} accent="emerald" />
          <KpiTile label="Deuda vs. caja" value={nf(r.deuda_financiera_vs_caja, 2)} icon={<Banknote size={16} />} accent="rose" />
          <KpiTile label="Pagado de lo causado" value={fPct(r.pct_pagado_de_lo_causado)} icon={<Receipt size={16} />} accent="amber" />
          <KpiTile label="Nómina del gasto" value={fPct(r.pct_nomina_del_gasto)} icon={<Wallet size={16} />} accent="brown" />
        </Kpis>
      </Seccion>
    </>
  )
}
export const TabResumen = ({ rango }: { rango: Partial<RangoFechas> }) => <DashboardTab fetcher={dashboardsFinanzasApi.resumen} rango={rango}>{d => <Resumen d={d} />}</DashboardTab>

// ── Gastos por sección ──────────────────────────────────────────────────────
function Gastos({ d }: { d: DashboardGastos }) {
  const [soloOperacion, setSoloOperacion] = useState(false)
  const [abiertas, setAbiertas] = useState<Set<string>>(new Set())
  const k = d.kpis
  if (d.por_seccion.length === 0) return <Card><Vacio texto="Sin datos en el periodo" /></Card>
  const secciones = soloOperacion ? d.por_seccion.filter(s => s.naturaleza === 'operacion') : d.por_seccion
  const valores = new Set(secciones.map(s => s.seccion))
  const pm = d.series.por_seccion.filter(s => valores.has(s.seccion))
  const color = (n: keyof typeof NATURALEZA_COLOR) => NATURALEZA_COLOR[n]

  const donaSec = dona(secciones.map(s => ({ name: s.seccion, value: s.causado })), fCop)
  const naturaleza = dona([
    { name: 'Operación', value: k.gasto_operativo, color: color('operacion') },
    { name: 'Inversión', value: k.inversion, color: color('inversion') },
    { name: 'Financiero', value: k.financiero, color: color('financiero') },
  ], fCop)
  const treemap = {
    ...baseOption(), legend: { show: false }, tooltip: { trigger: 'item', confine: true, valueFormatter: fCop },
    series: [{ type: 'treemap', roam: false, nodeClick: false, breadcrumb: { show: false }, width: '100%', height: '100%', top: 0, bottom: 0,
      label: { show: true, formatter: '{b}', fontSize: 11 }, upperLabel: { show: true, height: 20, color: '#fff', fontSize: 11 },
      itemStyle: { borderColor: '#fff', borderWidth: 2, gapWidth: 2 },
      data: secciones.map(s => ({ name: s.seccion, value: s.causado, itemStyle: { color: color(s.naturaleza) },
        children: s.categorias.map(c => ({ name: c.categoria, value: c.causado, itemStyle: { color: c.color } })) })) }],
  }
  const meses = d.series.meses
  const porMesApilado = apilado(meses, pm.map(s => ({ name: s.seccion, data: s.valores })))
  const causadoVsPagado = porMes(meses, [
    { name: 'Causado', data: d.series.por_mes_total.map(m => m.causado), color: PAL.ton },
    { name: 'Pagado', data: d.series.pagado_por_mes.map(m => m.pagado), color: PAL.valor },
  ])
  const terceros = d.mayores_terceros.slice(0, 8)
  const mayores = d.mayores_gastos.slice(0, 8)
  const tog = (s: string) => setAbiertas(a => { const n = new Set(a); if (n.has(s)) n.delete(s); else n.add(s); return n })

  return (
    <>
      <Kpis>
        <KpiTile label="Causado (deuda generada)" value={fCop(k.gasto_causado)} spark={d.series.por_mes_total.map(m => m.causado)} icon={<Receipt size={16} />} accent="brown" hint={`${nf(k.cuentas)} cuentas · ${fPct(k.variacion_pct)} vs. periodo anterior`} />
        <KpiTile label="Pagado (dinero que salió)" value={fCop(k.gasto_pagado)} spark={d.series.pagado_por_mes.map(m => m.pagado)} icon={<Banknote size={16} />} accent="emerald" />
        <KpiTile label="Saldo por pagar" value={fCop(k.saldo_por_pagar)} icon={<Hourglass size={16} />} accent="amber" />
        <KpiTile label="Promedio mensual" value={fCop(k.promedio_mensual)} icon={<TrendingUp size={16} />} accent="green" hint={k.mes_pico ? `Pico ${mesCorto(k.mes_pico.mes)}: ${fCop(k.mes_pico.valor)}` : undefined} />
        <KpiTile label="Mayor sección" value={k.mayor_seccion ? fPct(k.mayor_seccion.pct) : '—'} icon={<PiggyBank size={16} />} accent="rose" hint={k.mayor_seccion?.seccion} />
        <KpiTile label="Top 3 concentran" value={fPct(k.concentracion_top3_pct)} icon={<Scale size={16} />} accent="rose" hint={k.mayor_categoria ? `Mayor categoría: ${k.mayor_categoria.categoria}` : undefined} />
      </Kpis>

      <div style={{ marginBottom: '1rem' }}>
        <div className="segment" role="group" aria-label="Qué gastos mostrar">
          {([[false, 'Todo'], [true, 'Solo operación']] as const).map(([v, l]) => (
            <button key={l} type="button" aria-pressed={soloOperacion === v} className={`segment__btn ${soloOperacion === v ? 'segment__btn--active' : ''}`} onClick={() => setSoloOperacion(v)}>{l}</button>
          ))}
        </div>
      </div>

      <Seccion title="¿En qué se va la plata?">
        <Grid min="20rem">
          <ChartCard title="Por sección"><EChart option={donaSec} height={260} label="Gasto causado por sección" /></ChartCard>
          <ChartCard title="Operación · Inversión · Financiero"><EChart option={naturaleza} height={260} label="Gasto por naturaleza" /></ChartCard>
          <ChartCard title="Sección → categoría"><EChart option={treemap} height={260} label="Mapa de gasto por sección y categoría" /></ChartCard>
        </Grid>
      </Seccion>

      <Seccion title="Mes a mes">
        <Grid min="24rem">
          <ChartCard title="Causado por sección"><EChart option={porMesApilado} label="Gasto causado por mes y sección" /></ChartCard>
          <ChartCard title="Causado vs. pagado"><EChart option={causadoVsPagado} label="Gasto causado contra pagado por mes" /></ChartCard>
        </Grid>
      </Seccion>

      <Seccion title="Quién y cuánto">
        <Grid min="24rem">
          <ChartCard title="Mayores terceros">
            {terceros.length === 0 ? <Vacio /> : <EChart option={barrasH(terceros.map(t => t.tercero), terceros.map(t => ({ value: t.causado, color: PAL.ton })), copAxis, i => `<b>${terceros[i].tercero}</b><br/>${fCop(terceros[i].causado)} · ${fPct(terceros[i].pct_causado)}`)} height={altoLista(terceros.length)} label="Mayores terceros por gasto causado" />}
          </ChartCard>
          <ChartCard title="Mayores gastos">
            {mayores.length === 0 ? <Vacio /> : <EChart option={barrasH(mayores.map(g => g.concepto), mayores.map(g => ({ value: g.valor_total, color: PAL.au })), copAxis, i => `<b>${mayores[i].concepto}</b><br/>${mayores[i].tercero} · ${formatDate(mayores[i].fecha)}<br/>${fCop(mayores[i].valor_total)} (${fPct(mayores[i].pct_del_gasto)}) · pagado ${fCop(mayores[i].valor_pagado)}`)} height={altoLista(mayores.length)} label="Mayores gastos individuales" />}
          </ChartCard>
        </Grid>
      </Seccion>

      <Card title="Secciones y categorías">
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Sección</th><th>Tipo</th><th style={{ textAlign: 'right' }}>Causado</th><th>% del total</th><th style={{ textAlign: 'right' }}>Pagado</th><th style={{ textAlign: 'right' }}>Saldo</th><th style={{ textAlign: 'right' }}>Vs. anterior</th></tr></thead>
            <tbody>
              {secciones.map(s => (
                <Fragment key={s.seccion}>
                  <tr>
                    <td><button type="button" className="btn-link" aria-expanded={abiertas.has(s.seccion)} onClick={() => tog(s.seccion)} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600, background: 'none', border: 0, cursor: 'pointer', color: 'inherit', padding: 0 }}>
                      {abiertas.has(s.seccion) ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}{s.seccion}</button></td>
                    <td><Chip tone={s.naturaleza === 'operacion' ? 'info' : s.naturaleza === 'inversion' ? 'warning' : 'danger'}>{NATURALEZA_LABEL[s.naturaleza]}</Chip></td>
                    <td className="mono" style={{ textAlign: 'right' }}>{fCop(s.causado)}</td>
                    <td><Progreso pct={s.pct_causado} color={color(s.naturaleza)} /></td>
                    <td className="mono" style={{ textAlign: 'right' }}>{fCop(s.pagado)}</td>
                    <td className="mono" style={{ textAlign: 'right' }}>{fCop(s.saldo)}</td>
                    <td style={{ textAlign: 'right' }}><Variacion v={s.variacion_pct} buenoSi="baja" /></td>
                  </tr>
                  {abiertas.has(s.seccion) && s.categorias.map(c => (
                    <tr key={c.categoria} style={{ background: 'var(--surface-sunken)' }}>
                      <td style={{ paddingLeft: '2rem' }}><span aria-hidden="true" style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: c.color, marginRight: 6 }} />{c.categoria}</td>
                      <td />
                      <td className="mono" style={{ textAlign: 'right' }}>{fCop(c.causado)}</td>
                      <td><Progreso pct={c.pct_en_seccion} color={c.color} /></td>
                      <td className="mono" style={{ textAlign: 'right' }}>{fCop(c.pagado)}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{fCop(c.saldo)}</td>
                      <td style={{ textAlign: 'right' }}><Variacion v={c.variacion_pct} buenoSi="baja" /></td>
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}
export const TabGastos = ({ rango }: { rango: Partial<RangoFechas> }) => <DashboardTab fetcher={dashboardsFinanzasApi.gastos} rango={rango}>{d => <Gastos d={d} />}</DashboardTab>
