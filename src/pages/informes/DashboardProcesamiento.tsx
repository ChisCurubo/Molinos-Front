import { Link } from 'react-router-dom'
import { Beaker, CircleDollarSign, Factory, Gem, Layers, Percent, ReceiptText } from 'lucide-react'
import { Card, KpiTile } from '@/components/ui'
import type { DashboardProcesamiento } from '@/api/dashboards'
import { EChart, PAL, SERIE, baseOption, axisCommon } from '@/components/charts/EChart'
import { formatDate } from '@/utils/format'
import { AlertasBand, ChartCard, Chip, Grid, Seccion, Vacio, fCop, fGr, fTon, mesCorto, nf } from './dashboardParts'
import { concentradoOpt } from './MaterialPagosEmbudo'

const copAxis = (v: number) => (Math.abs(v) >= 1e6 ? `${nf(v / 1e6, 1)} M` : nf(v))
const ESTADO_LOTE: Record<string, string> = { en_proceso: 'En proceso', en_canoa: 'En canoa', parcialmente_enviado: 'Parcialmente enviado', enviado_completo: 'Enviado completo' }
const ORDEN_ESTADO = Object.keys(ESTADO_LOTE)
const tenorTxt = (v: number | null) => (v == null ? '—' : `${nf(v, 2)} g/t`)

export function DashboardProcesamientoView({ d }: { d: DashboardProcesamiento }) {
  const k = d.kpis
  if (k.lotes === 0) return (<><AlertasBand alertas={d.alertas} /><Card><Vacio /></Card></>)
  const { lotes_por_mes: lm, analisis_por_mes: am } = d.series
  const dist = d.distribuciones
  const c = axisCommon()

  const lotesMes = {
    ...baseOption(),
    xAxis: { type: 'category', data: lm.map(r => mesCorto(r.mes)), ...c },
    yAxis: [
      { type: 'value', axisLabel: { ...c.axisLabel, formatter: (v: number) => `${nf(v)} t` }, splitLine: c.splitLine },
      { type: 'value', axisLabel: { ...c.axisLabel, formatter: copAxis }, splitLine: { show: false } },
    ],
    series: [
      { name: 'Ton procesadas', type: 'bar', data: lm.map(r => r.ton_procesadas), itemStyle: { color: PAL.ton, borderRadius: [4, 4, 0, 0] }, tooltip: { valueFormatter: fTon } },
      { name: 'Ton concentrado seco', type: 'bar', data: lm.map(r => r.ton_concentrado_seco), itemStyle: { color: PAL.au, borderRadius: [4, 4, 0, 0] }, tooltip: { valueFormatter: fTon } },
      { name: 'Maquila', type: 'line', yAxisIndex: 1, data: lm.map(r => r.maquila_total), symbol: 'circle', itemStyle: { color: PAL.valor }, tooltip: { valueFormatter: fCop } },
    ],
  }

  const estados = ORDEN_ESTADO.map(e => dist.lotes_por_estado.find(x => x.estado === e)).filter(Boolean) as DashboardProcesamiento['distribuciones']['lotes_por_estado']
  const pipeline = {
    ...baseOption(), legend: { show: false }, grid: { left: 8, right: 24, top: 8, bottom: 8, containLabel: true },
    tooltip: { ...baseOption().tooltip, trigger: 'item', formatter: (p: { dataIndex: number }) => { const e = estados[p.dataIndex]; return `<b>${ESTADO_LOTE[e.estado] ?? e.estado}</b><br/>${nf(e.lotes)} lotes<br/>Concentrado seco: ${fTon(e.ton_concentrado_seco)}<br/>Disponible: ${fTon(e.ton_disponibles)}` } },
    xAxis: { type: 'value', minInterval: 1, axisLabel: c.axisLabel, splitLine: c.splitLine },
    yAxis: { type: 'category', inverse: true, data: estados.map(e => ESTADO_LOTE[e.estado] ?? e.estado), ...c },
    series: [{ type: 'bar', barMaxWidth: 26, data: estados.map((e, i) => ({ value: e.lotes, itemStyle: { color: [PAL.ton, PAL.ambar, PAL.tonClaro, PAL.valor][i % 4], borderRadius: [0, 4, 4, 0] } })), label: { show: true, position: 'right', color: 'inherit' } }],
  }

  const p = dist.procesos_usados
  const procesos = [['Molienda', p.molienda], ['Flotación', p.flotacion], ['Relave', p.relave], ['Filtro prensa', p.filtroprensa]] as const
  const maxProc = Math.max(1, ...procesos.map(x => x[1]))
  const radar = {
    animation: false, tooltip: { trigger: 'item', confine: true },
    radar: { radius: '62%', center: ['50%', '50%'], indicator: procesos.map(([name]) => ({ name, max: maxProc })), axisName: { color: 'inherit', fontSize: 12 } },
    series: [{ type: 'radar', data: [{ name: 'Lotes', value: procesos.map(x => x[1]) }], itemStyle: { color: PAL.ton }, areaStyle: { opacity: 0.2 }, tooltip: { valueFormatter: (v: number) => `${nf(v)} lotes` } }],
  }

  const analisisMes = {
    ...baseOption(),
    xAxis: { type: 'category', data: am.map(r => mesCorto(r.mes)), ...c },
    yAxis: [
      { type: 'value', name: 'Cabeza', nameTextStyle: { fontSize: 11 }, axisLabel: c.axisLabel, splitLine: c.splitLine },
      { type: 'value', name: 'Concentrado', nameTextStyle: { fontSize: 11 }, axisLabel: c.axisLabel, splitLine: { show: false } },
    ],
    series: [
      { name: 'Au cabeza (g/t)', type: 'line', data: am.map(r => r.au_cabeza_promedio), symbol: 'circle', itemStyle: { color: PAL.ton }, tooltip: { valueFormatter: tenorTxt } },
      { name: 'Au concentrado (g/t)', type: 'line', yAxisIndex: 1, data: am.map(r => r.au_concentrado_promedio), symbol: 'circle', itemStyle: { color: PAL.au }, tooltip: { valueFormatter: tenorTxt } },
    ],
  }

  const tipos = dist.analisis_por_tipo
  const porTipo = {
    ...baseOption(), legend: { show: false },
    xAxis: { type: 'category', data: tipos.map(t => t.tipo), ...c },
    yAxis: { type: 'value', axisLabel: c.axisLabel, splitLine: c.splitLine },
    tooltip: { ...baseOption().tooltip, formatter: (x: { dataIndex: number }[]) => { const t = tipos[x[0].dataIndex]; return `<b>${t.tipo}</b><br/>${nf(t.analisis)} análisis<br/>Au: ${tenorTxt(t.au_gr_x_ton_promedio)}<br/>Costo: ${fCop(t.costo)}` } },
    series: [{ type: 'bar', barMaxWidth: 44, data: tipos.map(t => t.au_gr_x_ton_promedio ?? 0), itemStyle: { color: PAL.au, borderRadius: [4, 4, 0, 0] } }],
  }
  const labs = {
    animation: false, color: SERIE, tooltip: { trigger: 'item', confine: true, valueFormatter: fCop },
    series: [{ type: 'pie', radius: ['48%', '72%'], center: ['50%', '45%'], label: { show: false }, itemStyle: { borderColor: '#fff', borderWidth: 2 },
      data: dist.analisis_por_laboratorio.map(l => ({ name: l.laboratorio, value: l.costo })) }],
  }

  return (
    <>
      <AlertasBand alertas={d.alertas} />
      <div className="grid grid--kpi" style={{ marginBottom: '1.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))' }}>
        <KpiTile label="Lotes" value={nf(k.lotes)} icon={<Factory size={16} />} accent="brown" spark={lm.map(r => r.lotes)} />
        <KpiTile label="Ton procesadas" value={fTon(k.ton_procesadas)} icon={<Layers size={16} />} accent="green" spark={lm.map(r => r.ton_procesadas)} />
        <KpiTile label="Concentrado seco" value={fTon(k.ton_concentrado_seco)} icon={<Beaker size={16} />} accent="amber" hint={`${fTon(k.ton_disponibles_canoa)} en canoa`} spark={lm.map(r => r.ton_concentrado_seco)} />
        <KpiTile label="Relación de concentración" value={k.relacion_concentracion == null ? '—' : `${nf(k.relacion_concentracion, 2)} : 1`} icon={<Percent size={16} />} accent="green" />
        <KpiTile label="Maquila total" value={fCop(k.maquila_total)} icon={<CircleDollarSign size={16} />} accent="emerald" spark={lm.map(r => r.maquila_total)} />
        <KpiTile label="Maquila por t concentrado" value={fCop(k.maquila_por_ton_concentrado)} icon={<CircleDollarSign size={16} />} accent="emerald" />
        <KpiTile label="Merma Au" value={fGr(k.merma_au_g)} icon={<Gem size={16} />} accent={k.merma_au_g > 0 ? 'rose' : 'green'} hint={`Ag: ${fGr(k.merma_ag_g)}`} />
        <KpiTile label="Análisis sin pagar" value={nf(k.analisis_sin_pagar)} icon={<ReceiptText size={16} />} accent={k.analisis_sin_pagar > 0 ? 'amber' : 'green'} hint={`${fCop(k.valor_analisis_sin_pagar)} · ${nf(k.analisis)} análisis en total`} />
      </div>

      <Seccion title="Producción">
        <ChartCard title="Toneladas procesadas, concentrado y maquila por mes"><EChart option={lotesMes} label="Toneladas procesadas, concentrado y maquila por mes" /></ChartCard>
        <div style={{ height: '0.75rem' }} />
        <Grid min="20rem">
          <ChartCard title="Lotes por estado (hoy)"><EChart option={pipeline} height={230} label="Lotes por estado" /></ChartCard>
          <ChartCard title="Procesos usados (lotes)"><EChart option={radar} height={230} label="Lotes por proceso" /></ChartCard>
          <ChartCard title="Destino del concentrado"><EChart option={concentradoOpt(dist.destino_concentrado)} height={230} label="Destino del concentrado" /></ChartCard>
        </Grid>
      </Seccion>

      <Seccion title="Análisis de laboratorio">
        <Grid>
          <ChartCard title="Au promedio por mes (g/t)"><EChart option={analisisMes} label="Au de cabeza y de concentrado por mes" /></ChartCard>
          <ChartCard title="Au promedio por tipo de análisis"><EChart option={porTipo} label="Au promedio por tipo de análisis" /></ChartCard>
        </Grid>
        <ChartCard title="Costo por laboratorio"><EChart option={labs} height={250} label="Costo de análisis por laboratorio" /></ChartCard>
      </Seccion>

      <Card title="Lotes recientes">
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Lote</th><th>Estado</th><th>Fecha</th><th style={{ textAlign: 'right' }}>Procesado</th><th style={{ textAlign: 'right' }}>Concentrado</th><th style={{ textAlign: 'right' }}>Maquila</th><th style={{ textAlign: 'right' }}>Merma Au</th><th>Procesos</th></tr></thead>
            <tbody>
              {d.lotes_recientes.map(l => {
                const procs: [string, string, boolean][] = [['M', 'Molienda', !!l.hizo_molienda], ['F', 'Flotación', !!l.hizo_flotacion], ['R', 'Relave', !!l.hizo_relave], ['P', 'Filtro prensa', !!l.hizo_filtroprensa]]
                return (
                  <tr key={l.id}>
                    <td><Link to={`/informes/lote/${l.id}`} style={{ fontWeight: 600 }}>{l.codigo}</Link></td>
                    <td><Chip tone={l.estado === 'enviado_completo' ? 'success' : l.estado === 'en_proceso' ? 'info' : 'warning'}>{ESTADO_LOTE[l.estado] ?? l.estado}</Chip></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{l.fecha_fin ?? l.fecha_inicio ? formatDate((l.fecha_fin ?? l.fecha_inicio)!) : '—'}</td>
                    <td className="mono" style={{ textAlign: 'right' }}>{fTon(l.material_seco_procesado)}</td>
                    <td className="mono" style={{ textAlign: 'right' }}>{fTon(l.toneladas_seco)}</td>
                    <td className="mono" style={{ textAlign: 'right' }}>{fCop(l.maquila_total)}</td>
                    <td className="mono" style={{ textAlign: 'right', fontWeight: l.merma_au > 0 ? 700 : 400, color: l.merma_au > 0 ? 'var(--rose-600)' : undefined }}>{fGr(l.merma_au)}</td>
                    <td><span style={{ display: 'inline-flex', gap: 4 }}>{procs.map(([s, t, on]) => (
                      <abbr key={s} title={`${t}: ${on ? 'sí' : 'no'}`} style={{ textDecoration: 'none', width: 22, height: 22, display: 'inline-grid', placeItems: 'center', borderRadius: 4, fontSize: 11, fontWeight: 700, background: on ? 'var(--emerald-50)' : 'var(--surface-sunken)', color: on ? 'var(--emerald-700)' : 'var(--text-faint)' }}>{s}</abbr>
                    ))}</span></td>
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
