import { baseOption, axisCommon, SERIE } from '@/components/charts/EChart'
import { nf } from './dashboardParts'

export const copAxis = (v: number) => (Math.abs(v) >= 1e6 ? `${nf(v / 1e6, 1)} M` : nf(v))

/** Eje de categorías (meses, nombres) + eje de valores con formato propio. */
export function ejes(categorias: string[], fmtY: (v: number) => string = v => nf(v), rotar = 0) {
  const c = axisCommon()
  return {
    xAxis: { type: 'category', data: categorias, ...c, axisLabel: { ...c.axisLabel, interval: 0, rotate: rotar } },
    yAxis: { type: 'value', axisLabel: { ...c.axisLabel, formatter: fmtY }, splitLine: c.splitLine },
  }
}

export function dona(data: { name: string; value: number; color?: string }[], fmt: (v: number) => string) {
  return {
    animation: false, color: SERIE, tooltip: { trigger: 'item', confine: true, valueFormatter: fmt },
    series: [{ type: 'pie', radius: ['48%', '72%'], center: ['50%', '45%'], label: { show: false }, itemStyle: { borderColor: '#fff', borderWidth: 2 },
      data: data.map(d => ({ name: d.name, value: d.value, ...(d.color ? { itemStyle: { color: d.color } } : {}) })) }],
  }
}

/** Barras horizontales de ranking (el primero arriba). */
export function barrasH(nombres: string[], valores: { value: number; color: string }[], fmt: (v: number) => string, tip?: (i: number) => string) {
  const c = axisCommon()
  return {
    ...baseOption(), legend: { show: false }, grid: { left: 8, right: 28, top: 8, bottom: 8, containLabel: true },
    tooltip: { ...baseOption().tooltip, trigger: 'item', ...(tip ? { formatter: (p: { dataIndex: number }) => tip(p.dataIndex) } : { valueFormatter: fmt }) },
    xAxis: { type: 'value', axisLabel: { ...c.axisLabel, formatter: fmt }, splitLine: c.splitLine },
    yAxis: { type: 'category', inverse: true, data: nombres, ...c, axisLabel: { ...c.axisLabel, width: 120, overflow: 'truncate' } },
    series: [{ type: 'bar', barMaxWidth: 18, data: valores.map(v => ({ value: v.value, itemStyle: { color: v.color, borderRadius: v.value >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4] } })) }],
  }
}

export const altoLista = (n: number) => Math.max(200, n * 30 + 20)
