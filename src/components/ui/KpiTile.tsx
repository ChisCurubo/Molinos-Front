import type { ReactNode } from 'react'

type Accent = 'green' | 'brown' | 'emerald' | 'rose' | 'amber'

interface KpiTileProps {
  label: string
  value: ReactNode
  hint?: string
  icon?: ReactNode
  accent?: Accent
  /** Serie mensual: dibuja la tendencia y el cambio del último período contra el anterior. */
  spark?: (number | null)[]
}

const W = 100, H = 28

function Spark({ data }: { data: (number | null)[] }) {
  const pts = data.map((v, i) => [i, v] as const).filter((p): p is readonly [number, number] => p[1] != null)
  if (pts.length < 2) return null
  const vals = pts.map(p => p[1])
  const min = Math.min(...vals), span = Math.max(...vals) - min || 1
  const x = (i: number) => (i / (data.length - 1)) * W
  const y = (v: number) => H - 3 - ((v - min) / span) * (H - 6)
  const line = pts.map(([i, v], k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')
  const [li, lv] = pts[pts.length - 1]
  // shortcut: el cambio compara los dos últimos puntos con dato; un mes parcial puede exagerarlo.
  const prev = pts[pts.length - 2][1]
  const delta = prev !== 0 ? ((lv - prev) / Math.abs(prev)) * 100 : null
  return (
    <span className="kpi__trend">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" className="kpi__spark">
        <path d={`${line} L${x(li).toFixed(1)} ${H} L${x(pts[0][0]).toFixed(1)} ${H} Z`} className="kpi__spark-area" />
        <path d={line} className="kpi__spark-line" vectorEffect="non-scaling-stroke" />
        <circle cx={x(li)} cy={y(lv)} r="2.2" className="kpi__spark-dot" />
      </svg>
      {delta != null && <span className="kpi__delta">{delta >= 0 ? '▲' : '▼'} {Math.abs(delta).toLocaleString('es-CO', { maximumFractionDigits: 0 })} % vs. mes anterior</span>}
    </span>
  )
}

export function KpiTile({ label, value, hint, icon, accent = 'green', spark }: KpiTileProps) {
  return (
    <div className={`kpi kpi--${accent}`}>
      <span className="kpi__label">
        {icon}
        {label}
      </span>
      <span className="kpi__value">{value}</span>
      {hint && <span className="kpi__hint">{hint}</span>}
      {spark && <Spark data={spark} />}
    </div>
  )
}
