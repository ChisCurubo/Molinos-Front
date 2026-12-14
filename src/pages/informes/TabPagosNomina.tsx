import { Banknote, Clock, HandCoins, Hourglass, Landmark, Percent, Users, Wallet } from 'lucide-react'
import { Card, KpiTile } from '@/components/ui'
import type { RangoFechas } from '@/api/dashboards'
import { dashboardsFinanzasApi, type DashboardNomina, type DashboardPagos } from '@/api/dashboardsFinanzas'
import { EChart, PAL, axisCommon, baseOption } from '@/components/charts/EChart'
import { formatDate } from '@/utils/format'
import { ChartCard, Chip, DashboardTab, Grid, Kpis, Seccion, Vacio, fCop, fPct, mesCorto, nf } from './dashboardParts'
import { altoLista, barrasH, copAxis, dona, ejes } from './chartOptions'
import { Progreso, apilado, porMes } from './finanzasParts'

// Antigüedad: gris sin fecha, verde vigente, naranja → rojo según días vencidos.
const colorAntiguedad = (r: string) => r.startsWith('Sin') ? PAL.neutro : r === 'Vigente' ? PAL.valor : /1 a 30/.test(r) ? '#e8a13a' : /31 a 60/.test(r) ? '#d9732b' : /61 a 90/.test(r) ? '#c8472b' : PAL.rojo

const medidor = (pct: number | null) => ({
  animation: false,
  series: [{ type: 'gauge', startAngle: 200, endAngle: -20, min: 0, max: 100, radius: '95%', center: ['50%', '62%'],
    progress: { show: true, width: 12, itemStyle: { color: PAL.valor } }, axisLine: { lineStyle: { width: 12, color: [[1, '#e4e7e2']] } },
    axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false }, pointer: { show: false },
    detail: { valueAnimation: false, fontSize: 22, fontWeight: 700, offsetCenter: [0, '5%'], formatter: () => fPct(pct, 0) },
    data: [{ value: pct ?? 0 }] }],
})

function Pagos({ d }: { d: DashboardPagos }) {
  const k = d.kpis
  const flujo = d.series.flujo_por_mes, meses = flujo.map(f => f.mes)
  const gc = d.gastos_por_categoria, ic = d.ingresos_por_categoria, ac = d.mayores_acreedores
  const ctas = d.gastos_por_cuenta_bancaria, ant = d.antiguedad_saldos
  const flujoOpt = {
    ...porMes(meses, [{ name: 'Ingresos', data: flujo.map(f => f.ingresos), color: PAL.valor }, { name: 'Gastos', data: flujo.map(f => f.gastos), color: PAL.rojo }, { name: 'Saldo acumulado', data: flujo.map(f => f.saldo_acumulado), color: PAL.au, tipo: 'line' }]),
  }
  return (
    <>
      <Kpis>
        <KpiTile label="Saldo de caja" value={fCop(k.saldo_final)} spark={flujo.map(f => f.saldo_acumulado)} icon={<Wallet size={16} />} accent={k.saldo_final >= 0 ? 'emerald' : 'rose'} hint={`Inicio ${fCop(k.saldo_inicial)}`} />
        <KpiTile label="Ingresos" value={fCop(k.ingresos)} spark={flujo.map(f => f.ingresos)} icon={<Banknote size={16} />} accent="green" />
        <KpiTile label="Gastos" value={fCop(k.gastos)} spark={flujo.map(f => f.gastos)} icon={<Banknote size={16} />} accent="brown" hint={`Compensaciones internas ${fCop(k.compensaciones_internas)}`} />
        <KpiTile label="Por pagar (hoy)" value={fCop(k.cxp_saldo)} icon={<Hourglass size={16} />} accent="amber" hint={`${fPct(k.cxp_pct_pagado)} pagado · por vencer 30 d ${fCop(k.cxp_saldo_por_vencer_30d)}`} />
        <KpiTile label="Vencido (hoy)" value={fCop(k.cxp_saldo_vencido)} icon={<Clock size={16} />} accent="rose" hint={`${nf(k.cxp_cuentas_vencidas)} cuentas`} />
        <KpiTile label="Por cobrar (hoy)" value={fCop(k.cxc_saldo)} icon={<HandCoins size={16} />} accent="emerald" hint={`Vencido ${fCop(k.cxc_saldo_vencido)}`} />
        <KpiTile label="Deuda financiera (hoy)" value={fCop(k.prestamos_saldo)} icon={<Landmark size={16} />} accent="rose" />
      </Kpis>

      <Seccion title="Flujo de caja">
        <ChartCard title="Ingresos vs. gastos y saldo acumulado"><EChart option={flujoOpt} label="Ingresos, gastos y saldo acumulado por mes" /></ChartCard>
      </Seccion>

      <Seccion title="En qué entra y sale">
        <Grid min="22rem">
          <ChartCard title="Gastos por categoría">{gc.length ? <EChart option={dona(gc.map(g => ({ name: g.categoria, value: g.total, color: g.color })), fCop)} height={250} label="Gastos por categoría" /> : <Vacio />}</ChartCard>
          <ChartCard title="Ingresos por categoría">{ic.length ? <EChart option={dona(ic.map(g => ({ name: g.categoria, value: g.total })), fCop)} height={250} label="Ingresos por categoría" /> : <Vacio />}</ChartCard>
          <ChartCard title="Gastos por cuenta bancaria">{ctas.length ? <EChart option={barrasH(ctas.map(c => c.cuenta), ctas.map(c => ({ value: c.total, color: c.cuenta.startsWith('Sin') ? PAL.neutro : PAL.ton })), copAxis)} height={Math.max(250, altoLista(ctas.length))} label="Gastos por cuenta bancaria" /> : <Vacio />}</ChartCard>
        </Grid>
      </Seccion>

      <Seccion title="Lo que debemos (al día de hoy)">
        <Grid min="22rem">
          <ChartCard title="Antigüedad del saldo">{ant.length ? <EChart option={barrasH(ant.map(a => a.rango), ant.map(a => ({ value: a.saldo, color: colorAntiguedad(a.rango) })), copAxis)} height={altoLista(ant.length)} label="Antigüedad de saldos por pagar" /> : <Vacio />}</ChartCard>
          <ChartCard title="Mayores acreedores">{ac.length ? <EChart option={barrasH(ac.map(a => a.tercero), ac.map(a => ({ value: a.saldo, color: PAL.au })), copAxis, i => `<b>${ac[i].tercero}</b> (${ac[i].tipo})<br/>Saldo ${fCop(ac[i].saldo)} de ${fCop(ac[i].valor_total)}`)} height={altoLista(ac.length)} label="Mayores acreedores" /> : <Vacio />}</ChartCard>
        </Grid>
        <Card title="Próximos vencimientos">
          {d.proximos_vencimientos.length === 0 ? <Vacio texto="Sin cuentas con fecha límite" /> : (
            <div className="table-wrap"><table className="data-table">
              <thead><tr><th>Concepto</th><th>Tercero</th><th>Límite</th><th style={{ textAlign: 'right' }}>Saldo</th><th>Estado</th></tr></thead>
              <tbody>{d.proximos_vencimientos.map(v => (
                <tr key={v.id}><td style={{ fontWeight: 600 }}>{v.concepto}<div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{v.categoria}</div></td><td>{v.tercero}</td><td>{formatDate(v.fecha_limite)}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fCop(v.saldo)}</td>
                  <td>{v.vencida ? <Chip tone="danger">Vencida hace {nf(Math.abs(v.dias_para_vencer))} d</Chip> : <Chip tone={v.dias_para_vencer <= 7 ? 'warning' : 'success'}>En {nf(v.dias_para_vencer)} d</Chip>}</td></tr>
              ))}</tbody></table></div>
          )}
        </Card>
      </Seccion>

      <Seccion title="Pagos operativos">
        <Grid min="14rem">
          {(['material', 'flete', 'agua'] as const).map(n => {
            const b = d.pagos_operativos[n]
            return <ChartCard key={n} title={`${n[0].toUpperCase()}${n.slice(1)} · saldo ${fCop(b.saldo)}`}><EChart option={medidor(b.pct_pagado)} height={150} label={`Porcentaje pagado de ${n}`} /></ChartCard>
          })}
        </Grid>
        <Grid min="22rem">
          {(['material', 'flete', 'agua'] as const).map(n => {
            const pm = d.pagos_operativos[n].por_mes
            return <ChartCard key={n} title={`${n[0].toUpperCase()}${n.slice(1)}: pagado y saldo por mes`}>{pm.length ? <EChart option={apilado(pm.map(m => m.mes), [{ name: 'Pagado', data: pm.map(m => m.pagado), color: PAL.valor }, { name: 'Saldo', data: pm.map(m => m.saldo), color: PAL.ambar }])} height={220} label={`Pagado y saldo de ${n} por mes`} /> : <Vacio />}</ChartCard>
          })}
        </Grid>
      </Seccion>

      <Card title="Préstamos financieros">
        {d.prestamos_financieros.length === 0 ? <Vacio /> : (
          <div className="table-wrap"><table className="data-table">
            <thead><tr><th>Préstamo</th><th style={{ textAlign: 'right' }}>Principal</th><th style={{ textAlign: 'right' }}>Saldo</th><th>Pendiente</th></tr></thead>
            <tbody>{d.prestamos_financieros.map(p => (
              <tr key={p.id}><td style={{ fontWeight: 600 }}>{p.nombre}</td><td className="mono" style={{ textAlign: 'right' }}>{fCop(p.monto_principal)}</td>
                <td className="mono" style={{ textAlign: 'right' }}>{fCop(p.saldo_pendiente)}</td><td><Progreso pct={p.pct_pendiente} color={PAL.rojo} /></td></tr>
            ))}</tbody></table></div>
        )}
      </Card>
    </>
  )
}
export const TabPagos = ({ rango }: { rango: Partial<RangoFechas> }) => <DashboardTab fetcher={dashboardsFinanzasApi.pagos} rango={rango}>{d => <Pagos d={d} />}</DashboardTab>

// ── Nómina ──────────────────────────────────────────────────────────────────
/** Cascada: el último concepto (Neto) es el total; los descuentos vienen negativos. */
function cascada(items: { concepto: string; valor: number }[]) {
  let acum = 0
  const base: number[] = [], alto: { value: number; itemStyle: { color: string } }[] = []
  items.forEach((it, i) => {
    const total = i === items.length - 1
    if (total) { base.push(0); alto.push({ value: it.valor, itemStyle: { color: PAL.ton } }); return }
    if (it.valor >= 0) { base.push(acum); acum += it.valor } else { acum += it.valor; base.push(acum) }
    alto.push({ value: Math.abs(it.valor), itemStyle: { color: it.valor >= 0 ? PAL.valor : PAL.rojo } })
  })
  return {
    ...baseOption(), legend: { show: false }, ...ejes(items.map(i => i.concepto), copAxis),
    tooltip: { ...baseOption().tooltip, formatter: (p: { dataIndex: number }[]) => `${items[p[0].dataIndex].concepto}: ${fCop(items[p[0].dataIndex].valor)}` },
    series: [{ type: 'bar', stack: 'c', data: base, itemStyle: { color: 'transparent' }, silent: true }, { type: 'bar', stack: 'c', data: alto }],
  }
}

function Nomina({ d }: { d: DashboardNomina }) {
  const k = d.kpis, s = d.series, x = d.distribuciones
  const q = s.por_quincena
  const sinLiq = k.liquidaciones === 0
  const quincenas = {
    ...baseOption(), ...ejes(q.map(i => i.quincena), copAxis),
    tooltip: { ...baseOption().tooltip, valueFormatter: fCop },
    series: [
      { name: 'Bruto', type: 'bar', stack: 'd', data: q.map(i => i.bruto), itemStyle: { color: PAL.ton } },
      { name: 'Bonos', type: 'bar', stack: 'd', data: q.map(i => i.bonos), itemStyle: { color: PAL.au } },
      { name: 'Neto', type: 'line', symbol: 'circle', data: q.map(i => i.neto), itemStyle: { color: PAL.valor }, lineStyle: { width: 2.5 } },
    ],
  }
  const t = s.turnos_por_mes, c = axisCommon()
  const turnos = {
    ...baseOption(), ...ejes(t.map(i => mesCorto(i.mes))),
    yAxis: [{ type: 'value', axisLabel: c.axisLabel, splitLine: c.splitLine }, { type: 'value', axisLabel: c.axisLabel, splitLine: { show: false } }],
    series: [
      { name: 'Ausencias', type: 'bar', data: t.map(i => i.ausencias), itemStyle: { color: PAL.rojo } },
      { name: 'Turnos', type: 'line', symbol: 'circle', data: t.map(i => i.turnos), itemStyle: { color: PAL.ton } },
      { name: 'Horas', type: 'line', yAxisIndex: 1, symbol: 'circle', data: t.map(i => i.horas), itemStyle: { color: PAL.au } },
    ],
  }
  const tt = x.turnos_por_tipo
  const top = d.top_empleados
  return (
    <>
      <Kpis>
        <KpiTile label="Neto del rango" value={fCop(k.neto)} spark={q.map(i => i.neto)} icon={<Wallet size={16} />} accent="emerald" hint={`${nf(k.liquidaciones)} liquidaciones`} />
        <KpiTile label="Devengado" value={fCop(k.devengado)} icon={<Banknote size={16} />} accent="green" hint={`Bruto ${fCop(k.bruto)} + bonos ${fCop(k.bonos)}`} />
        <KpiTile label="Descuentos" value={fCop(k.descuentos)} icon={<Percent size={16} />} accent="rose" />
        <KpiTile label="Nómina pagada" value={fPct(k.pct_nomina_pagada)} icon={<Hourglass size={16} />} accent="amber" hint={`Saldo ${fCop(k.cxp_nomina_saldo)}`} />
        <KpiTile label="Turnos" value={nf(k.turnos)} spark={t.map(i => i.turnos)} icon={<Users size={16} />} accent="brown" hint={`${nf(k.horas_trabajadas)} horas`} />
        <KpiTile label="Ausentismo" value={fPct(k.ausentismo_pct)} icon={<Clock size={16} />} accent="rose" hint={`${nf(k.ausencias)} ausencias`} />
        <KpiTile label="Préstamos por cobrar" value={fCop(k.prestamos_saldo_por_cobrar)} icon={<HandCoins size={16} />} accent="amber" hint={`${nf(k.empleados_con_prestamo_pendiente)} empleados`} />
      </Kpis>

      {sinLiq
        ? <Card><Vacio texto="Sin liquidaciones en este rango" /></Card>
        : (
          <Seccion title="Liquidaciones">
            <Grid min="24rem">
              <ChartCard title="Por quincena"><EChart option={quincenas} label="Bruto, bonos y neto por quincena" /></ChartCard>
              <ChartCard title="De bruto a neto"><EChart option={cascada(x.composicion_neto)} label="Cascada de bruto a neto" /></ChartCard>
              <ChartCard title="Por tipo de pago"><EChart option={dona(x.por_tipo_pago.map(p => ({ name: p.tipo_pago.replace('_', ' ').toLowerCase(), value: p.neto })), fCop)} height={250} label="Neto por tipo de pago" /></ChartCard>
            </Grid>
          </Seccion>
        )}

      <Seccion title="Turnos y bonos">
        <Grid min="24rem">
          <ChartCard title="Turnos, horas y ausencias por mes">{t.length ? <EChart option={turnos} label="Turnos, horas y ausencias por mes" /> : <Vacio />}</ChartCard>
          <ChartCard title="Turnos por tipo (recargo)">{tt.length ? <EChart option={barrasH(tt.map(i => `${i.tipo_turno}${i.recargo_porcentaje == null ? '' : ` (+${nf(i.recargo_porcentaje)} %)`}`), tt.map(i => ({ value: i.turnos, color: PAL.ton })), v => nf(v))} height={altoLista(tt.length)} label="Turnos por tipo" /> : <Vacio />}</ChartCard>
          <ChartCard title="Bonos por mes"><EChart option={porMes(s.bonos_por_mes.map(b => b.mes), [{ name: 'Bonos', data: s.bonos_por_mes.map(b => b.valor), color: PAL.au }])} height={250} label="Bonos por mes" /></ChartCard>
        </Grid>
      </Seccion>

      {top.length > 0 && (
        <Card title="Mayores pagos por empleado">
          <div className="table-wrap"><table className="data-table">
            <thead><tr><th>Empleado</th><th>Labor</th><th style={{ textAlign: 'right' }}>Quincenas</th><th style={{ textAlign: 'right' }}>Bruto</th><th style={{ textAlign: 'right' }}>Neto</th></tr></thead>
            <tbody>{top.map(e => (
              <tr key={e.id_empleado}><td style={{ fontWeight: 600 }}>{e.empleado}</td><td>{e.labor ?? '—'}</td><td className="mono" style={{ textAlign: 'right' }}>{nf(e.liquidaciones)}</td>
                <td className="mono" style={{ textAlign: 'right' }}>{fCop(e.bruto)}</td><td className="mono" style={{ textAlign: 'right' }}>{fCop(e.neto)}</td></tr>
            ))}</tbody></table></div>
        </Card>
      )}
    </>
  )
}
export const TabNomina = ({ rango }: { rango: Partial<RangoFechas> }) => <DashboardTab fetcher={dashboardsFinanzasApi.nomina} rango={rango}>{d => <Nomina d={d} />}</DashboardTab>
