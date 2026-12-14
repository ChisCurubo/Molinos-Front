import { useEffect, useState } from 'react'
import { AlertTriangle, Download } from 'lucide-react'
import { Button, Drawer, KpiTile, useToast } from '@/components/ui'
import { apiError } from '@/api/client'
import { reporteViajeApi, type Detallado, type ReporteViajes } from '@/api/reporteViaje'
import { descargarReporteViajes } from '@/api/plantillasExcel'
import { cop } from '@/utils/format'
import './reporteViaje.css'

const n = (v: number | null | undefined, d = 2) => (v == null ? '—' : v.toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d }))
const dia = (s: string) => s.slice(0, 10)

/** Reporte completo de un viaje: cifras, lotes que salieron y los materiales de cada lote. */
export function ViajeReporteDrawer({ viaje, onClose }: { viaje: { id: number; numero_viaje: string } | null; onClose: () => void }) {
  const toast = useToast()
  const [rep, setRep] = useState<ReporteViajes | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [bajando, setBajando] = useState(false)
  const id = viaje?.id

  useEffect(() => {
    if (id == null) return
    let vivo = true
    setRep(null); setError(null)
    reporteViajeApi.viajes({ ids: [id], maquila: 'proporcional', detallado: true })
      .then(r => { if (vivo) setRep(r) }).catch(e => { if (vivo) setError(apiError(e).message) })
    return () => { vivo = false }
  }, [id])

  const descargar = async () => {
    if (id == null) return
    setBajando(true)
    try { await descargarReporteViajes({ ids: [id], maquila: 'proporcional' }) }
    catch (e) { toast.error(apiError(e).message) }
    finally { setBajando(false) }
  }

  const k = rep?.consolidado.costeo, v = rep?.viajes[0]
  return (
    <Drawer wide open={!!viaje} onClose={onClose} title={`Reporte del viaje ${viaje?.numero_viaje ?? ''}`} subtitle={v && dia(v.viaje.fecha)}
      actions={<Button size="sm" variant="secondary" icon={<Download size={14} />} disabled={bajando || !rep} onClick={descargar}>{bajando ? 'Descargando…' : 'Descargar Excel'}</Button>}>
      {error ? <p role="alert" style={{ color: 'var(--rose-600)', margin: 0 }}>No se pudo generar el reporte: {error}</p>
        : !rep || !k || !v ? <div className="rv-skel" role="status" aria-busy="true" aria-label="Generando reporte"><i /><i /><i /></div> : <>
          {v.advertencias.length > 0 && (
            <div className="rv-warn" role="alert">{v.advertencias.map(a => <div key={a}><AlertTriangle size={16} aria-hidden="true" /><span>{a}</span></div>)}</div>
          )}
          <div className="rv-kpis">
            <KpiTile label="Concentrado seco (t)" value={n(k.concentrado_t, 3)} accent="emerald" />
            <KpiTile label="Material con gastos" value={cop(k.valor_con_gastos)} />
            <KpiTile label="Maquila" value={cop(k.maquila)} accent="brown" />
            <KpiTile label="Total del viaje" value={cop(k.total)} accent="brown" />
            <KpiTile label="Gramos Au vendidos" value={n(k.gramos_au_venta)} hint={`Recuperación ${n(rep.consolidado.inf.conciliacion.pct_recuperacion_au, 1)} %`} accent="amber" />
          </div>

          <section aria-labelledby="rv-lotes">
            <h3 id="rv-lotes" className="rv-h">Lotes que salieron ({v.costeo.filas.length})</h3>
            <div className="table-wrap rv"><table className="data-table">
              <thead><tr><th>Lote</th><th className="num">Seco (t)</th><th className="num">Tenor Au</th><th className="num">Gramos Au</th><th className="num">Maquila</th><th className="num">Total</th></tr></thead>
              <tbody>{v.costeo.filas.map(f => (
                <tr key={f.codigo_lote}><td><strong>{f.codigo_lote}</strong></td><td className="num">{n(f.concentrado_t, 3)}</td><td className="num">{n(f.tenor_au_venta)}</td>
                  <td className="num">{n(f.gramos_au_venta)}</td><td className="num">{cop(f.maquila)}</td><td className="num">{cop(f.total)}</td></tr>
              ))}</tbody>
              <tfoot><tr><th>Total</th><th className="num">{n(v.costeo.totales.concentrado_t, 3)}</th><th></th><th className="num">{n(v.costeo.totales.gramos_au_venta)}</th>
                <th className="num">{cop(v.costeo.totales.maquila)}</th><th className="num">{cop(v.costeo.totales.total_viaje)}</th></tr></tfoot>
            </table></div>
          </section>

          <section aria-labelledby="rv-mats">
            <h3 id="rv-mats" className="rv-h">Materiales de cada lote</h3>
            <div style={{ display: 'grid', gap: '0.5rem' }}>
              {(rep.detallados ?? []).map((d, i) => <LoteMateriales key={d.lote.id} d={d} abierto={i === 0} />)}
            </div>
          </section>
        </>}
    </Drawer>
  )
}

function LoteMateriales({ d, abierto }: { d: Detallado; abierto: boolean }) {
  const t = d.totales_volquetas, m = d.merma
  return (
    <details className="rv-acc" open={abierto}>
      <summary>{d.lote.codigo} · {d.volquetas.length} volquetas · {n(t.ton_seca, 3)} t secas</summary>
      <div className="rv">
        <div className="table-wrap"><table className="data-table">
          <thead><tr><th>Vol.</th><th>Fecha</th><th>Minero</th><th className="num">Peso (t)</th><th className="num">Tenor</th><th className="num">Seco (t)</th><th className="num">Total material</th></tr></thead>
          <tbody>{d.volquetas.map(x => (
            <tr key={x.numero_volqueta}><td>{x.numero_volqueta}</td><td>{dia(x.fecha)}</td><td>{x.minero}</td><td className="num">{n(x.peso)}</td>
              <td className="num">{n(x.tenor)}</td><td className="num">{n(x.ton_seca, 3)}</td><td className="num">{cop(x.total_material)}</td></tr>
          ))}</tbody>
          <tfoot><tr><th colSpan={3}>Total</th><th className="num">{n(t.peso)}</th><th></th><th className="num">{n(t.ton_seca, 3)}</th><th className="num">{cop(t.total_material)}</th></tr></tfoot>
        </table></div>
        <p className="rv-note">
          <span>Au comprado <b>{n(m.gramos_au_comprados)} g</b></span><span>Vendido <b>{n(m.gramos_au_vendidos)} g</b></span>
          <span>Merma <b>{n(m.merma_au)} g ({n(m.pct_merma_au, 1)} %)</b></span>
          {d.analisis && <span>Análisis <b>{d.analisis.numero_analisis ?? '—'} · {n(d.analisis.au_gr_t)} g/t</b></span>}
        </p>
      </div>
    </details>
  )
}
