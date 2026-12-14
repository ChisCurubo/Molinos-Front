import { useMemo } from 'react'
import ReactEChartsCore from 'echarts-for-react/lib/core'
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart, FunnelChart, GaugeChart, RadarChart, ScatterChart, SankeyChart, HeatmapChart, TreemapChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent, RadarComponent, AriaComponent, MarkAreaComponent, MarkLineComponent, VisualMapComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { EChartsCoreOption } from 'echarts/core'

// Solo los módulos que se usan: el bundle completo de ECharts pesa ~1 MB.
echarts.use([BarChart, LineChart, PieChart, FunnelChart, GaugeChart, RadarChart, ScatterChart, SankeyChart, HeatmapChart, TreemapChart,
  GridComponent, TooltipComponent, LegendComponent, RadarComponent, AriaComponent, MarkAreaComponent, MarkLineComponent, VisualMapComponent, CanvasRenderer])

// Paleta única de los dashboards: oro = tenor/Au, azul = toneladas, verde = valor, gris = neutro.
export const PAL = {
  au: '#c88e34', ton: '#2f6f9f', tonClaro: '#7fa8c9', valor: '#12a150', neutro: '#8a8f98',
  rojo: '#b82c2c', ambar: '#e39a1c', info: '#2f6f9f',
}
export const SERIE = [PAL.ton, PAL.au, PAL.valor, PAL.tonClaro, PAL.neutro, PAL.ambar, '#1f7a7a']

const css = (v: string, fallback: string) => {
  if (typeof document === 'undefined') return fallback
  return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || fallback
}

/** Opción base común: tipografía, tooltip y ejes alineados con el sistema de diseño. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function baseOption(): Record<string, any> {
  const texto = css('--text-muted', '#5b6157')
  return {
    color: SERIE,
    animation: false,
    textStyle: { fontFamily: css('--font-body', 'inherit'), color: texto },
    tooltip: { trigger: 'axis', confine: true, borderColor: css('--border-default', '#ddd'), textStyle: { color: css('--text', '#222'), fontSize: 13 } },
    legend: { bottom: 0, itemWidth: 12, itemHeight: 8, textStyle: { color: texto, fontSize: 12 } },
    grid: { left: 8, right: 12, top: 28, bottom: 36, containLabel: true },
  }
}

export const axisCommon = () => ({
  axisLine: { lineStyle: { color: css('--border-default', '#ddd') } },
  axisLabel: { color: css('--text-muted', '#5b6157'), fontSize: 11 },
  splitLine: { lineStyle: { color: css('--border-subtle', '#eee'), type: 'dashed' as const } },
})

interface EChartProps { option: EChartsCoreOption; height?: number; label: string }

export function EChart({ option, height = 288, label }: EChartProps) {
  // El aria-label lo lleva el contenedor; ECharts además genera la descripción del canvas.
  const merged = useMemo(() => ({ ...option, aria: { enabled: true } }), [option])
  return (
    <div role="img" aria-label={label} style={{ width: '100%', height }}>
      <ReactEChartsCore echarts={echarts} option={merged} notMerge lazyUpdate style={{ height: '100%', width: '100%' }} opts={{ renderer: 'canvas' }} />
    </div>
  )
}
