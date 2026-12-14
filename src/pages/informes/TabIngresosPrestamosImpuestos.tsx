import { AlertTriangle, Banknote, Coins, HandCoins, Landmark, Percent, Receipt, Scale, TrendingUp, Users } from 'lucide-react'
import { Card, KpiTile } from '@/components/ui'
import type { RangoFechas } from '@/api/dashboards'
import { dashboardsFinanzasApi, type DashboardImpuestos, type DashboardIngresos, type DashboardPrestamos } from '@/api/dashboardsFinanzas'
import { EChart, PAL } from '@/components/charts/EChart'
import { formatDate } from '@/utils/format'
import { ChartCard, Chip, DashboardTab, Grid, Kpis, Seccion, Vacio, fCop, fPct, mesCorto, nf } from './dashboardParts'
import { altoLista, barrasH, copAxis, dona } from './chartOptions'
import { Progreso, apilado, porMes } from './finanzasParts'

// ── Ingresos ────────────────────────────────────────────────────────────────
function Ingresos({ d }: { d: DashboardIngresos }) {
  const k = d.kpis
  if (k.ingresos === 0 && k.cxc_saldo === 0) return <Card><Vacio texto="Sin datos en el periodo" /></Card>
  const meses = d.series.meses
  const fuente = dona(d.por_fuente.map(f => ({ name: f.fuente, value: f.total })), fCop)
  const ctas = d.por_cuenta_bancaria
  const ant = d.cuentas_por_cobrar.antiguedad
  const deudores = d.cuentas_por_cobrar.mayores_deudores.slice(0, 8)
  const cobros = d.cobros_por_categoria
  return (
    <>
      <Kpis>
        <KpiTile label="Ingresos" value={fCop(k.ingresos)} spark={d.series.total_por_mes.map(m => m.ingresos)} icon={<Banknote size={16} />} accent="emerald" hint={`Tesorería ${fCop(k.tesoreria)} · Cobros ${fCop(k.cobros_cxc)}`} />
        <KpiTile label="Ventas" value={fPct(k.pct_ventas)} icon={<TrendingUp size={16} />} accent="green" hint={fCop(k.ventas)} />
        <KpiTile label="Financiación (préstamos)" value={fPct(k.pct_financiacion)} icon={<Landmark size={16} />} accent="rose" hint={fCop(k.financiacion)} />
        <KpiTile label="Capital de socios" value={fPct(k.pct_capital_socios)} icon={<Users size={16} />} accent="brown" hint={fCop(k.capital_socios)} />
        <KpiTile label="Promedio mensual" value={fCop(k.promedio_mensual)} icon={<Coins size={16} />} accent="amber" hint={k.mes_pico ? `Pico ${mesCorto(k.mes_pico.mes)}: ${fCop(k.mes_pico.ingresos)}` : undefined} />
        <KpiTile label="Por cobrar" value={fCop(k.cxc_saldo)} icon={<HandCoins size={16} />} accent="amber" hint={`${nf(k.cxc_cuentas)} cuentas · vencido ${fCop(k.cxc_saldo_vencido)}`} />
      </Kpis>
      <Seccion title="De dónde viene la plata">
        <Grid min="22rem">
          <ChartCard title="Por fuente">{d.por_fuente.length ? <EChart option={fuente} height={260} label="Ingresos por fuente" /> : <Vacio />}</ChartCard>
          <ChartCard title="Por mes y origen"><EChart option={apilado(meses, d.series.por_origen.map(o => ({ name: o.origen, data: o.valores })))} height={260} label="Ingresos por mes y origen" /></ChartCard>
          <ChartCard title="Por cuenta bancaria">{ctas.length ? <EChart option={barrasH(ctas.map(c => c.cuenta), ctas.map(c => ({ value: c.total, color: PAL.valor })), copAxis)} height={Math.max(260, altoLista(ctas.length))} label="Ingresos por cuenta bancaria" /> : <Vacio />}</ChartCard>
        </Grid>
      </Seccion>
      <Seccion title="Cuentas por cobrar">
        <Grid min="22rem">
          <ChartCard title="Antigüedad del saldo">{ant.length ? <EChart option={barrasH(ant.map(a => a.rango), ant.map(a => ({ value: a.saldo, color: /Vencida/.test(a.rango) ? PAL.rojo : PAL.ton })), copAxis)} height={altoLista(ant.length)} label="Antigüedad de cuentas por cobrar" /> : <Vacio />}</ChartCard>
          <ChartCard title="Mayores deudores">{deudores.length ? <EChart option={barrasH(deudores.map(x => x.tercero), deudores.map(x => ({ value: x.saldo, color: PAL.au })), copAxis)} height={altoLista(deudores.length)} label="Mayores deudores" /> : <Vacio />}</ChartCard>
          <ChartCard title="Cobros por categoría">{cobros.length ? <EChart option={barrasH(cobros.map(c => c.categoria), cobros.map(c => ({ value: c.total, color: PAL.valor })), copAxis)} height={altoLista(cobros.length)} label="Cobros por categoría" /> : <Vacio />}</ChartCard>
        </Grid>
      </Seccion>
    </>
  )
}
export const TabIngresos = ({ rango }: { rango: Partial<RangoFechas> }) => <DashboardTab fetcher={dashboardsFinanzasApi.ingresos} rango={rango}>{d => <Ingresos d={d} />}</DashboardTab>

// ── Préstamos ───────────────────────────────────────────────────────────────
function Prestamos({ d }: { d: DashboardPrestamos }) {
  const k = d.kpis
  const meses = d.series.meses
  const fin = d.prestamos_financieros, emp = d.prestamos_empleados
  const deben = dona([{ name: 'Lo que debemos', value: k.deuda_financiera, color: PAL.rojo }, { name: 'Lo que nos deben', value: k.por_cobrar_empleados, color: PAL.valor }], fCop)
  return (
    <>
      <Kpis>
        <KpiTile label="Deuda financiera" value={fCop(k.deuda_financiera)} icon={<Landmark size={16} />} accent="rose" hint={`${nf(k.prestamos_financieros_activos)} préstamos · tasa ${fPct(k.tasa_promedio_ponderada)}`} />
        <KpiTile label="Por cobrar a empleados" value={fCop(k.por_cobrar_empleados)} icon={<HandCoins size={16} />} accent="amber" hint={`Recuperado ${fPct(k.pct_recuperado_empleados)}`} />
        <KpiTile label="Posición neta" value={fCop(k.posicion_neta)} icon={<Scale size={16} />} accent={k.posicion_neta >= 0 ? 'emerald' : 'rose'} hint="Lo que nos deben − lo que debemos" />
        <KpiTile label="Intereses en el rango" value={fCop(k.intereses_en_rango)} spark={d.series.financieros_por_mes.map(m => m.intereses)} icon={<Percent size={16} />} accent="brown" hint={`Abonos ${fCop(k.abonos_en_rango)}`} />
        <KpiTile label="Anticipos disponibles" value={fCop(k.anticipos_disponibles)} icon={<Coins size={16} />} accent="green" hint={`Saldos a favor ${fCop(k.saldos_a_favor)}`} />
      </Kpis>
      {k.prestamos_empleados_sin_seguimiento > 0 && (
        <p role="status" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', margin: '0 0 1rem', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--amber-50)', color: 'var(--amber-700)', fontSize: 'var(--fs-sm)' }}>
          <AlertTriangle size={16} aria-hidden="true" />{nf(k.prestamos_empleados_sin_seguimiento)} préstamos a empleados sin cuotas ni cobro registrados ({fCop(k.valor_sin_seguimiento)}).
        </p>
      )}
      <Seccion title="Lo que debemos y lo que nos deben">
        <Grid min="22rem">
          <ChartCard title="Balance"><EChart option={deben} height={250} label="Deuda financiera contra préstamos por cobrar a empleados" /></ChartCard>
          <ChartCard title="Intereses y abonos por mes"><EChart option={porMes(meses, [{ name: 'Intereses', data: d.series.financieros_por_mes.map(m => m.intereses), color: PAL.rojo }, { name: 'Abonos', data: d.series.financieros_por_mes.map(m => m.abonos), color: PAL.valor }])} height={250} label="Intereses y abonos de préstamos financieros por mes" /></ChartCard>
          <ChartCard title="Empleados: prestado vs. descontado en nómina"><EChart option={porMes(meses, [{ name: 'Prestado', data: d.series.empleados_por_mes.map(m => m.prestado), color: PAL.au }, { name: 'Descontado', data: d.series.empleados_por_mes.map(m => m.descontado_nomina), color: PAL.ton }])} height={250} label="Préstamos a empleados por mes" /></ChartCard>
        </Grid>
      </Seccion>
      <Grid min="30rem">
        <Card title="Préstamos financieros">
          {fin.length === 0 ? <Vacio /> : (
            <div className="table-wrap"><table className="data-table">
              <thead><tr><th>Préstamo</th><th style={{ textAlign: 'right' }}>Principal</th><th style={{ textAlign: 'right' }}>Saldo</th><th>Pendiente</th><th style={{ textAlign: 'right' }}>Sin movimiento</th></tr></thead>
              <tbody>{fin.map(p => (
                <tr key={p.id}><td style={{ fontWeight: 600 }}>{p.nombre}<div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{formatDate(p.fecha)} · {fPct(p.tasa_interes)}</div></td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fCop(p.monto_principal)}</td><td className="mono" style={{ textAlign: 'right' }}>{fCop(p.saldo_pendiente)}</td>
                  <td><Progreso pct={p.pct_pendiente} color={PAL.rojo} /></td>
                  <td className="mono" style={{ textAlign: 'right' }}>{p.dias_sin_movimiento == null ? '—' : `${nf(p.dias_sin_movimiento)} d`}</td></tr>
              ))}</tbody></table></div>
          )}
        </Card>
        <Card title="Préstamos a empleados">
          {emp.length === 0 ? <Vacio /> : (
            <div className="table-wrap"><table className="data-table">
              <thead><tr><th>Empleado</th><th style={{ textAlign: 'right' }}>Valor</th><th style={{ textAlign: 'right' }}>Saldo</th><th>Cobrado</th><th>Estado</th></tr></thead>
              <tbody>{emp.map(p => (
                <tr key={p.id}><td style={{ fontWeight: 600 }}>{p.empleado}<div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{p.concepto} · {formatDate(p.fecha)}</div></td>
                  <td className="mono" style={{ textAlign: 'right' }}>{fCop(p.valor)}</td><td className="mono" style={{ textAlign: 'right' }}>{fCop(p.saldo)}</td>
                  <td><Progreso pct={p.pct_cobrado} color={PAL.valor} /></td><td><Chip tone="neutral">{p.estado}</Chip></td></tr>
              ))}</tbody></table></div>
          )}
        </Card>
      </Grid>
    </>
  )
}
export const TabPrestamos = ({ rango }: { rango: Partial<RangoFechas> }) => <DashboardTab fetcher={dashboardsFinanzasApi.prestamos} rango={rango}>{d => <Prestamos d={d} />}</DashboardTab>

// ── Impuestos ───────────────────────────────────────────────────────────────
function Impuestos({ d }: { d: DashboardImpuestos }) {
  const k = d.kpis
  const meses = d.series.meses
  const ctas = d.por_cuenta_bancaria
  const composicion = dona([
    { name: '4x1000', value: k.impuesto_4x1000, color: PAL.ton }, { name: 'ReteFuente', value: k.retencion_fuente, color: PAL.au },
    { name: 'ReteIVA', value: k.reteiva, color: PAL.valor }, { name: 'IVA', value: k.iva_total, color: PAL.neutro },
  ].filter(x => x.value > 0), fCop)
  const hayDatos = k.impuesto_4x1000 + k.retenido_total + k.iva_total > 0
  return (
    <>
      <Kpis>
        <KpiTile label="4x1000" value={fCop(k.impuesto_4x1000)} spark={d.series.impuestos_por_mes.map(m => m['4x1000'])} icon={<Receipt size={16} />} accent="brown" hint={`${fPct(k.pct_impuesto_sobre_pagado, 2)} de lo pagado`} />
        <KpiTile label="Retenido (fuente + IVA)" value={fCop(k.retenido_total)} icon={<Percent size={16} />} accent="amber" hint={`${fPct(k.pct_retenido_sobre_causado, 2)} de lo causado`} />
        <KpiTile label="IVA" value={fCop(k.iva_total)} icon={<Landmark size={16} />} accent="green" hint={`Compras ${fCop(k.iva_compras)} · Alquileres ${fCop(k.iva_alquileres)}`} />
        <KpiTile label="UVT vigente" value={fCop(k.uvt_vigente)} icon={<Scale size={16} />} accent="emerald" hint={k.uvt_anio ? `Año ${k.uvt_anio}` : undefined} />
      </Kpis>
      {!hayDatos ? <Card><Vacio texto="Sin datos en el periodo" /></Card> : (
        <Grid min="22rem">
          <ChartCard title="Qué impuestos pagamos"><EChart option={composicion} height={260} label="Composición de impuestos y retenciones" /></ChartCard>
          <ChartCard title="4x1000 por mes"><EChart option={porMes(meses, [{ name: '4x1000', data: d.series.impuestos_por_mes.map(m => m['4x1000']), color: PAL.ton }])} height={260} label="4x1000 por mes" /></ChartCard>
          <ChartCard title="Retenciones por mes"><EChart option={porMes(meses, [{ name: 'ReteFuente', data: d.series.retenciones_por_mes.map(m => m.fuente), color: PAL.au }, { name: 'ReteIVA', data: d.series.retenciones_por_mes.map(m => m.iva), color: PAL.valor }])} height={260} label="Retenciones por mes" /></ChartCard>
          <ChartCard title="4x1000 por cuenta (gris = exenta)">{ctas.length ? <EChart option={barrasH(ctas.map(c => c.exenta ? `${c.cuenta} (exenta)` : c.cuenta), ctas.map(c => ({ value: c.valor, color: c.exenta ? PAL.neutro : PAL.ton })), copAxis)} height={Math.max(260, altoLista(ctas.length))} label="Impuesto 4x1000 por cuenta bancaria" /> : <Vacio />}</ChartCard>
        </Grid>
      )}
      {k.retenciones_ajustadas_a_mano > 0 && <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)' }}>{nf(k.retenciones_ajustadas_a_mano)} retenciones se ajustaron a mano.</p>}
    </>
  )
}
export const TabImpuestos = ({ rango }: { rango: Partial<RangoFechas> }) => <DashboardTab fetcher={dashboardsFinanzasApi.impuestos} rango={rango}>{d => <Impuestos d={d} />}</DashboardTab>
