import { useCallback, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, TriangleAlert } from 'lucide-react'
import { Card, KpiTile } from '@/components/ui'
import { PageHeader } from '@/components/common/Page'
import { formatDate } from '@/utils/format'
import { dashboardsApi, type FilaLibre, type TrazabilidadLote } from '@/api/dashboards'
import { EChart, PAL, baseOption } from '@/components/charts/EChart'
import { ChartCard, Chip, ErrorEstado, Grid, Seccion, Skeleton, fCop, fGr, fHumedad, fPct, fTon, nf, useDashboard } from './dashboardParts'
import { dona, ejes } from './chartOptions'

const ESTADO_LOTE: Record<string, string> = { en_proceso: 'En proceso', en_canoa: 'En canoa', parcialmente_enviado: 'Parcialmente enviado', enviado_completo: 'Enviado completo' }
const titulo = (k: string) => { const t = k.replace(/_/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1) }
const celda = (v: string | number | boolean | null) =>
  v == null ? '—' : typeof v === 'boolean' ? (v ? 'Sí' : 'No') : typeof v === 'number' ? nf(v, 2) : /^\d{4}-\d{2}-\d{2}/.test(v) ? formatDate(v) : v

/** volquetas[] y reparto[] no tienen campos fijos documentados: las columnas salen de las llaves del primer registro. */
function TablaLibre({ filas, vacio }: { filas: FilaLibre[]; vacio: string }) {
  if (!filas.length) return <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem 0', margin: 0 }}>{vacio}</p>
  const cols = Object.keys(filas[0])
  return (
    <div className="table-wrap"><table className="data-table">
      <thead><tr>{cols.map(c => <th key={c}>{titulo(c)}</th>)}</tr></thead>
      <tbody>{filas.map((f, i) => <tr key={i}>{cols.map(c => <td key={c} className={typeof f[c] === 'number' ? 'mono' : undefined} style={typeof f[c] === 'number' ? { textAlign: 'right' } : undefined}>{celda(f[c])}</td>)}</tr>)}</tbody>
    </table></div>
  )
}

function Linea({ t }: { t: TrazabilidadLote['tiempos'] }) {
  const hitos = [['Primera llegada', t.primera_llegada], ['Última llegada', t.ultima_llegada], ['Inicio del lote', t.inicio_lote], ['Fin del lote', t.fin_lote], ['Primer viaje', t.primer_viaje]] as const
  const dias = (l: string, v: number | null) => <Chip tone="neutral">{l}: {v == null ? '—' : `${nf(v, 1)} d`}</Chip>
  return (
    <>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(8rem, 1fr))', position: 'relative', gap: '0.5rem' }}>
        {hitos.map(([l, f]) => (
          <li key={l} style={{ textAlign: 'center', position: 'relative', paddingTop: '1.25rem' }}>
            <span aria-hidden="true" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: f ? PAL.ton : 'var(--border-default)' }} />
            <span aria-hidden="true" style={{ position: 'absolute', top: -4, left: 'calc(50% - 5px)', width: 10, height: 10, borderRadius: '50%', background: f ? PAL.au : 'var(--border-default)' }} />
            <span style={{ display: 'block', fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{l}</span>
            <strong style={{ fontSize: 'var(--fs-sm)' }}>{f ? formatDate(f) : '—'}</strong>
          </li>
        ))}
      </ol>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '1rem' }}>
        {dias('Acopio', t.dias_acopio)}{dias('Proceso', t.dias_proceso)}{dias('Hasta el viaje', t.dias_a_viaje)}{dias('Total', t.dias_total)}
      </div>
    </>
  )
}

function Vista({ d }: { d: TrazabilidadLote }) {
  const e = d.etapas, o = d.oro, c = d.costos
  const positivo = (v: number | null) => v != null && v > 0
  // Sankey en toneladas secas: solo enlaces con valor, para no dibujar flujos vacíos.
  const enlaces = [
    ['Recibido', 'Aportado al lote', e.aportado_al_lote_ton_secas], ['Aportado al lote', 'Concentrado', e.concentrado_producido_ton_secas],
    ['Concentrado', 'Despachado', e.vendido.despachado_ton_secas], ['Concentrado', 'En viaje armado', e.vendido.en_viaje_armado_ton_secas], ['Concentrado', 'En canoa', e.queda_en_canoa_ton_secas],
  ].filter(l => positivo(l[2] as number | null)) as [string, string, number][]
  const nodos = [...new Set(enlaces.flatMap(l => [l[0], l[1]]))]
  const sankey = {
    animation: false, tooltip: { trigger: 'item', confine: true, valueFormatter: fTon },
    series: [{ type: 'sankey', left: 8, right: 90, top: 8, bottom: 8, nodeWidth: 14, nodeGap: 14, emphasis: { focus: 'adjacency' }, lineStyle: { color: 'gradient', opacity: 0.4 },
      label: { fontSize: 12, color: 'inherit' }, data: nodos.map(name => ({ name, itemStyle: { color: name === 'Despachado' ? PAL.valor : name === 'En viaje armado' ? PAL.ambar : name === 'En canoa' ? PAL.neutro : PAL.ton } })),
      links: enlaces.map(([source, target, value]) => ({ source, target, value })) }],
  }
  const oroBarras = useMemo(() => ({
    ...baseOption(), legend: { show: false }, ...ejes(['Comprado', 'Vendido', 'Queda', 'Merma'], v => `${nf(v)} g`),
    tooltip: { ...baseOption().tooltip, valueFormatter: fGr },
    series: [{ type: 'bar', barMaxWidth: 56, data: [[o.comprado_g, PAL.ton], [o.vendido_g, PAL.au], [o.queda_g, PAL.neutro], [o.merma_g, PAL.rojo]].map(([v, color]) => ({ value: v ?? 0, itemStyle: { color, borderRadius: [4, 4, 0, 0] } })) }],
  }), [o])
  const costos = dona([['Material', c.material], ['Flete', c.flete], ['Cargue', c.cargue], ['Pesada', c.pesada], ['Maquila', c.maquila_lote]].filter(x => positivo(x[1] as number | null)).map(x => ({ name: x[0] as string, value: x[1] as number })), fCop)
  // Un residuo menor a 10 kg es redondeo, no un descuadre real.
  const hayDif = e.diferencia_ton_secas != null && Math.abs(e.diferencia_ton_secas) >= 0.01

  return (
    <>
      {(d.advertencias.length > 0 || hayDif) && (
        <ul role="list" style={{ listStyle: 'none', margin: '0 0 1rem', padding: 0, display: 'grid', gap: '0.4rem' }}>
          {[...d.advertencias, ...(hayDif ? [`Diferencia de ${nf(e.diferencia_ton_secas, 2)} t secas entre lo aportado y lo producido o vendido.`] : [])].map(a => (
            <li key={a} style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--amber-50)', color: 'var(--amber-700)', fontSize: 'var(--fs-sm)' }}>
              <TriangleAlert size={16} aria-hidden="true" style={{ flexShrink: 0 }} /><span>{a}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid--kpi" style={{ marginBottom: '1.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))' }}>
        <KpiTile label="Lote" value={d.lote.codigo} accent="brown" hint={`${ESTADO_LOTE[d.lote.estado] ?? d.lote.estado} · humedad ${fHumedad(d.lote.humedad)}`} />
        <KpiTile label="Recibido" value={fTon(e.recibido.ton_secas)} accent="green" hint={`${nf(e.recibido.volquetas)} volquetas · ${fGr(e.recibido.gramos_au)}`} />
        <KpiTile label="Concentrado" value={fTon(e.concentrado_producido_ton_secas)} accent="amber" hint={e.relacion_concentracion == null ? undefined : `Relación ${nf(e.relacion_concentracion, 2)} : 1`} />
        <KpiTile label="Merma de Au" value={fGr(o.merma_g)} accent={positivo(o.merma_g) ? 'rose' : 'green'} hint={`${fPct(o.pct_merma)} · manual ${fGr(o.merma_manual_registrada_g)}`} />
        <KpiTile label="Análisis" value={d.analisis?.au_gr_t == null ? '—' : `${nf(d.analisis.au_gr_t, 2)} g/t`} accent="amber" hint={d.analisis ? `${d.analisis.numero_analisis ?? 's/n'} · ${d.analisis.laboratorio ?? 'sin laboratorio'}` : 'Sin análisis'} />
      </div>

      <Seccion title="Material y oro">
        <Grid>
          <ChartCard title="Toneladas secas, de la volqueta al viaje">
            {enlaces.length ? <EChart option={sankey} label="Flujo de toneladas secas: recibido, aportado, concentrado y destino" /> : <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '3rem 0' }}>Sin flujo de toneladas</p>}
          </ChartCard>
          <ChartCard title="Oro (g)"><EChart option={oroBarras} label="Oro comprado, vendido, que queda y merma" /></ChartCard>
        </Grid>
      </Seccion>

      <Seccion title="Tiempos"><Card><Linea t={d.tiempos} /></Card></Seccion>

      <Seccion title="Costos">
        <Grid min="22rem">
          <ChartCard title="Composición del costo"><EChart option={costos} height={250} label="Composición del costo del lote" /></ChartCard>
          <Card title="Resumen">
            <table className="data-table"><tbody>
              {([['Material', c.material], ['Excedente', c.excedente], ['Flete', c.flete], ['Cargue', c.cargue], ['Pesada', c.pesada], ['Maquila del lote', c.maquila_lote], ['Costo del material del lote', c.costo_material_lote]] as const).map(([l, v]) => (
                <tr key={l}><td>{l}</td><td className="mono" style={{ textAlign: 'right' }}>{fCop(v)}</td></tr>
              ))}
            </tbody></table>
          </Card>
        </Grid>
      </Seccion>

      <Card title={`Volquetas aportantes (${d.volquetas.length})`}><TablaLibre filas={d.volquetas} vacio="Sin volquetas" /></Card>
      <div style={{ height: '0.75rem' }} />
      <Card title={`Viajes (${d.viajes.length})`}>
        <div className="table-wrap"><table className="data-table">
          <thead><tr><th>Viaje</th><th>Fecha</th><th>Estado</th><th style={{ textAlign: 'right' }}>Concentrado seco</th><th>Remanente</th></tr></thead>
          <tbody>{d.viajes.length === 0 ? <tr><td colSpan={5} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)' }}>Sin viajes</td></tr>
            : d.viajes.map(v => (
              <tr key={v.id_viaje}><td style={{ fontWeight: 600 }}>{v.numero_viaje}</td><td>{formatDate(v.fecha)}</td>
                <td><Chip tone={v.estado === 'despachado' ? 'success' : 'warning'}>{v.estado === 'despachado' ? 'Despachado' : 'Almacenado'}</Chip></td>
                <td className="mono" style={{ textAlign: 'right' }}>{fTon(v.concentrado_seco)}</td><td>{v.es_remanente ? 'Sí' : 'No'}</td></tr>
            ))}</tbody>
        </table></div>
      </Card>
      {d.reparto.length > 0 && (<><div style={{ height: '0.75rem' }} /><Card title="Reparto"><TablaLibre filas={d.reparto} vacio="" /></Card></>)}
    </>
  )
}

export function TrazabilidadLotePage() {
  const { id } = useParams()
  const idNum = Number(id)
  const valido = Number.isInteger(idNum) && idNum > 0
  const fetcher = useCallback(() => (valido ? dashboardsApi.trazabilidadLote(idNum) : Promise.reject(new Error('El lote indicado no es válido.'))), [valido, idNum])
  const { data, loading, error, reload } = useDashboard(fetcher, {})
  return (
    <div className="page informes">
      <PageHeader title={data ? `Trazabilidad del lote ${data.lote.codigo}` : 'Trazabilidad del lote'} subtitle="De las volquetas al viaje."
        actions={<Link to="/informes" className="btn btn--secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><ArrowLeft size={16} aria-hidden="true" />Informes</Link>} />
      {loading && !data ? <Skeleton /> : error ? <ErrorEstado mensaje={error} onRetry={reload} /> : data ? <Vista d={data} /> : null}
    </div>
  )
}
