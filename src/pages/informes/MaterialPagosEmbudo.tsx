import { useState } from 'react'
import type { DashboardMaterial, BloquePago, Concentrado } from '@/api/dashboards'
import { EChart, PAL, baseOption, axisCommon } from '@/components/charts/EChart'
import { ChartCard, Grid, Vacio, fCop, fPct, fTon, mesCorto, nf } from './dashboardParts'

type Concepto = 'material' | 'flete' | 'agua'
const CONCEPTOS: { v: Concepto; l: string }[] = [{ v: 'material', l: 'Material' }, { v: 'flete', l: 'Flete' }, { v: 'agua', l: 'Agua' }]
const copAxis = (v: number) => (Math.abs(v) >= 1e6 ? `${nf(v / 1e6, 1)} M` : nf(v))

export function gaugeOpt(pct: number | null) {
  const v = pct ?? 0
  return {
    animation: false,
    series: [{
      type: 'gauge', min: 0, max: 100, startAngle: 200, endAngle: -20, radius: '95%', center: ['50%', '62%'],
      progress: { show: true, width: 14, itemStyle: { color: v >= 80 ? PAL.valor : v >= 40 ? PAL.ambar : PAL.rojo } },
      axisLine: { lineStyle: { width: 14, color: [[1, '#e4e6e1']] } },
      pointer: { show: false }, axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false },
      detail: { offsetCenter: [0, '-4%'], fontSize: 24, fontWeight: 700, formatter: () => (pct == null ? '—' : `${nf(v, 1)} %`), color: 'inherit' },
      data: [{ value: v }],
    }],
  }
}

function PagoGauges({ pagos }: { pagos: DashboardMaterial['pagos'] }) {
  return (
    <Grid min="14rem">
      {CONCEPTOS.map(c => {
        const b = pagos[c.v]
        return (
          <ChartCard key={c.v} title={`${c.l} pagado`}>
            <EChart option={gaugeOpt(b.pct_pagado)} height={150} label={`${c.l}: ${fPct(b.pct_pagado)} pagado`} />
            <p style={{ textAlign: 'center', margin: 0 }}>
              <span style={{ display: 'block', fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>Sin pagar</span>
              <strong className="mono" style={{ fontSize: '1.25rem', color: b.saldo > 0 ? 'var(--rose-600)' : 'var(--emerald-700)' }}>{fCop(b.saldo)}</strong>
            </p>
          </ChartCard>
        )
      })}
    </Grid>
  )
}

function PagoDetalle({ b, nombre }: { b: BloquePago; nombre: string }) {
  const porMes = {
    ...baseOption(),
    xAxis: { type: 'category', data: b.por_mes.map(m => mesCorto(m.mes)), ...axisCommon() },
    yAxis: { type: 'value', axisLabel: { ...axisCommon().axisLabel, formatter: copAxis }, splitLine: axisCommon().splitLine },
    tooltip: { ...baseOption().tooltip, valueFormatter: (v: number) => fCop(v) },
    series: [
      { name: 'Pagado', type: 'bar', stack: 'p', data: b.por_mes.map(m => m.pagado), itemStyle: { color: PAL.valor } },
      { name: 'Sin pagar', type: 'bar', stack: 'p', data: b.por_mes.map(m => m.saldo), itemStyle: { color: PAL.rojo } },
    ],
  }
  const top = [...b.mayores_saldos].reverse()
  const saldos = {
    ...baseOption(), legend: { show: false }, grid: { left: 8, right: 24, top: 8, bottom: 8, containLabel: true },
    xAxis: { type: 'value', axisLabel: { ...axisCommon().axisLabel, formatter: copAxis }, splitLine: axisCommon().splitLine },
    yAxis: { type: 'category', data: top.map(t => t.tercero), ...axisCommon(), axisLabel: { ...axisCommon().axisLabel, width: 130, overflow: 'truncate' } },
    tooltip: { ...baseOption().tooltip, trigger: 'item', formatter: (p: { dataIndex: number }) => {
      const t = top[p.dataIndex]; return `<b>${t.tercero}</b><br/>Sin pagar: ${fCop(t.saldo)}<br/>Valor: ${fCop(t.valor)} · ${t.registros} registros`
    } },
    series: [{ type: 'bar', data: top.map(t => t.saldo), itemStyle: { color: PAL.rojo, borderRadius: [0, 4, 4, 0] }, barMaxWidth: 18 }],
  }
  return (
    <Grid>
      <ChartCard title={`${nombre}: pagado vs. sin pagar por mes`}>
        {b.por_mes.length ? <EChart option={porMes} label={`${nombre} pagado y sin pagar por mes`} /> : <Vacio />}
      </ChartCard>
      <ChartCard title={`${nombre}: a quién se le debe más`}>
        {top.length ? <EChart option={saldos} label={`Mayores saldos de ${nombre}`} /> : <Vacio texto="Sin saldos pendientes" />}
      </ChartCard>
    </Grid>
  )
}

export function MaterialPagos({ pagos }: { pagos: DashboardMaterial['pagos'] }) {
  const [c, setC] = useState<Concepto>('material')
  return (
    <>
      <PagoGauges pagos={pagos} />
      <div className="segment" role="tablist" style={{ marginBottom: '0.75rem' }}>
        {CONCEPTOS.map(x => (
          <button key={x.v} role="tab" aria-selected={c === x.v} className={`segment__btn ${c === x.v ? 'segment__btn--active' : ''}`} onClick={() => setC(x.v)}>{x.l}</button>
        ))}
      </div>
      <PagoDetalle b={pagos[c]} nombre={CONCEPTOS.find(x => x.v === c)!.l} />
      {pagos.entradas_sin_cuenta_por_pagar > 0 && (
        <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)', margin: '0 0 0.75rem' }}>
          <strong className="mono">{nf(pagos.entradas_sin_cuenta_por_pagar)}</strong> entradas aún no tienen cuenta por pagar de material.
        </p>
      )}
    </>
  )
}

export function concentradoOpt(c: Concentrado) {
  return {
    ...baseOption(), tooltip: { ...baseOption().tooltip, trigger: 'item', valueFormatter: (v: number) => fPct(v) },
    grid: { left: 8, right: 16, top: 8, bottom: 40, containLabel: true },
    xAxis: { type: 'value', max: 100, axisLabel: { ...axisCommon().axisLabel, formatter: '{value} %' }, splitLine: axisCommon().splitLine },
    yAxis: { type: 'category', data: ['Concentrado'], axisLine: { show: false }, axisTick: { show: false } },
    series: ([['Despachado', c.pct_despachado, PAL.valor], ['En viaje armado', c.pct_en_viaje_armado, PAL.ambar], ['Sin viaje (en canoa)', c.pct_sin_viaje, PAL.neutro]] as const).map(([name, v, color]) => ({
      name, type: 'bar', stack: 'c', data: [v ?? 0], itemStyle: { color }, barMaxWidth: 44,
      label: { show: (v ?? 0) >= 6, formatter: `${nf(v, 0)} %`, color: '#fff', fontSize: 12 },
    })),
  }
}

export function MaterialEmbudo({ embudo }: { embudo: DashboardMaterial['embudo'] }) {
  const { crudo, concentrado: c, antiguedad_sin_procesar: ant } = embudo
  const pasos = [
    { name: 'Recibido', value: crudo.recibido_ton_seco },
    { name: 'En lotes', value: crudo.procesado_ton_seco },
    { name: 'Producido', value: c.producido_ton_seco },
    { name: 'En viaje armado', value: c.en_viaje_armado_ton_seco },
    { name: 'Despachado', value: c.despachado_ton_seco },
  ]
  const embudoOpt = {
    animation: false,
    tooltip: { trigger: 'item', confine: true, formatter: (p: { name: string; value: number }) => `${p.name}: ${fTon(p.value)}` },
    series: [{
      type: 'funnel', sort: 'none', minSize: '6%', left: '8%', right: '8%', top: 8, bottom: 8, gap: 3,
      label: { position: 'inside', color: '#fff', fontSize: 12, formatter: (p: { name: string; value: number }) => `${p.name} · ${fTon(p.value)}` },
      data: pasos.map((p, i) => ({ ...p, itemStyle: { color: [PAL.ton, PAL.tonClaro, PAL.au, PAL.ambar, PAL.valor][i] } })),
    }],
  }
  const apilada = concentradoOpt(c)
  const antig = {
    ...baseOption(), legend: { show: false },
    xAxis: { type: 'category', data: ant.map(a => a.rango), ...axisCommon() },
    yAxis: { type: 'value', axisLabel: { ...axisCommon().axisLabel, formatter: (v: number) => `${nf(v)} t` }, splitLine: axisCommon().splitLine },
    tooltip: { ...baseOption().tooltip, formatter: (p: { dataIndex: number }[]) => { const a = ant[p[0].dataIndex]; return `${a.rango}<br/>${fTon(a.ton_secas)} · ${nf(a.entradas)} entradas` } },
    series: [{ type: 'bar', barMaxWidth: 48, data: ant.map((a, i) => ({ value: a.ton_secas, itemStyle: { color: i >= 2 ? PAL.rojo : PAL.ton, borderRadius: [4, 4, 0, 0] } })) }],
  }
  return (
    <Grid>
      <ChartCard title="Material → lote → viaje (t secas)" note={`Sin procesar: ${fTon(crudo.sin_procesar_ton_seco)} (${fPct(crudo.pct_sin_procesar)}) · ${nf(crudo.entradas_sin_lote)} entradas sin lote`}>
        <EChart option={embudoOpt} label="Embudo de material recibido a despachado" />
      </ChartCard>
      <div style={{ display: 'grid', gap: '0.75rem', alignContent: 'start' }}>
        <ChartCard title="Destino del concentrado" note={c.diferencia_ton_seco !== 0 ? `Diferencia frente a lo producido: ${nf(c.diferencia_ton_seco, 2)} t (merma, lotes abiertos o dato descuadrado).` : undefined}>
          <EChart option={apilada} height={130} label="Concentrado: despachado, en viaje armado y sin viaje" />
        </ChartCard>
        <ChartCard title="Antigüedad del material sin procesar">
          <EChart option={antig} height={190} label="Antigüedad del material sin procesar" />
        </ChartCard>
      </div>
    </Grid>
  )
}
