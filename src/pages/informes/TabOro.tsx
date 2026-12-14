import { useEffect, useMemo, useState } from 'react'
import { ArrowDownRight, ArrowRight, ArrowUpRight, FlaskConical, Target } from 'lucide-react'
import { Card, Input } from '@/components/ui'
import { EChart, PAL, axisCommon, baseOption } from '@/components/charts/EChart'
import { cargarOro, precioEnVivo, type OroEnVivo, type OroMercado, type OroPunto } from '@/api/oro'
import { ErrorEstado, Grid, Seccion, Skeleton, nf } from './dashboardParts'

const ORO_LONDRES = PAL.au
const ORO_USA = '#1f7a7a'
const OZ_A_GRAMO = 31.1035
const usd = (v: number) => `$ ${nf(v, 2)}`
const RANGOS = [[7, '7 días'], [30, '1 mes'], [90, '3 meses'], [365, '1 año']] as const
const KEY_OBJETIVO = 'oro.objetivo'

type Mercado = 'londres' | 'usa'
const MERCADOS: Record<Mercado, { titulo: string; sub: string; color: string }> = {
  londres: { titulo: 'Bolsa de Londres', sub: 'Oro en dólares por onza (precio LBMA)', color: ORO_LONDRES },
  usa: { titulo: 'Bolsa de Estados Unidos', sub: 'Oro en dólares por onza (COMEX Nueva York)', color: ORO_USA },
}

/** Todo lo que se necesita para decidir, calculado del rango elegido. */
function analizar(serie: OroPunto[], m: Mercado) {
  const v = serie.map(p => p[m])
  const ultimo = v[v.length - 1], previo = v[v.length - 2] ?? ultimo, primero = v[0]
  const max = Math.max(...v), min = Math.min(...v)
  const cambioRango = ((ultimo - primero) / primero) * 100
  return {
    ultimo, max, min,
    cambioDia: ultimo - previo, cambioDiaPct: ((ultimo - previo) / previo) * 100,
    cambioRango, promedio: v.reduce((a, b) => a + b, 0) / v.length,
    // 0 = en el piso del rango, 100 = en el techo.
    posicion: max === min ? 50 : ((ultimo - min) / (max - min)) * 100,
    tendencia: cambioRango > 1 ? 'sube' as const : cambioRango < -1 ? 'baja' as const : 'estable' as const,
  }
}

const TEND = {
  sube: { texto: 'SUBIENDO', Icon: ArrowUpRight, color: PAL.valor },
  baja: { texto: 'BAJANDO', Icon: ArrowDownRight, color: PAL.rojo },
  estable: { texto: 'ESTABLE', Icon: ArrowRight, color: PAL.neutro },
}

function frasePosicion(p: number) {
  if (p >= 85) return 'Está cerca del precio más ALTO de este período.'
  if (p <= 15) return 'Está cerca del precio más BAJO de este período.'
  return 'Está a mitad de camino entre su precio más bajo y más alto.'
}

function TarjetaMercado({ m, serie, trm, dias }: { m: Mercado; serie: OroPunto[]; trm: number; dias: number }) {
  const a = useMemo(() => analizar(serie, m), [serie, m])
  const { titulo, sub, color } = MERCADOS[m]
  const t = TEND[a.tendencia]
  const signo = a.cambioDia >= 0 ? '+' : '−'
  return (
    <Card>
      <h3 style={{ margin: 0, fontSize: '1.25rem', color }}>{titulo}</h3>
      <p style={{ margin: '0.15rem 0 0.75rem', fontSize: '0.95rem', color: 'var(--text-muted)' }}>{sub}</p>
      <div className="mono" style={{ fontSize: '3.25rem', fontWeight: 800, lineHeight: 1.1 }}>{usd(a.ultimo)}</div>
      <p style={{ margin: '0.25rem 0 0.75rem', fontSize: '1.1rem' }}>
        Hoy: <strong>{signo} {usd(Math.abs(a.cambioDia))}</strong> ({signo} {nf(Math.abs(a.cambioDiaPct), 2)} %) frente a ayer
      </p>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.6rem 0.9rem', borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)', borderLeft: `6px solid ${t.color}` }}>
        <t.Icon size={36} color={t.color} aria-hidden="true" />
        <div>
          <div style={{ fontSize: '1.4rem', fontWeight: 800, color: t.color }}>{t.texto}</div>
          <div style={{ fontSize: '1rem' }}>{a.cambioRango >= 0 ? 'Subió' : 'Bajó'} {nf(Math.abs(a.cambioRango), 1)} % en {RANGOS.find(r => r[0] === dias)?.[1]}</div>
        </div>
      </div>
      <p style={{ margin: '1rem 0 0.4rem', fontSize: '1.05rem' }}>{frasePosicion(a.posicion)}</p>
      <div role="img" aria-label={`El precio está al ${nf(a.posicion)} % entre el mínimo y el máximo del período`}
        style={{ position: 'relative', height: 14, borderRadius: 7, background: `linear-gradient(90deg, ${PAL.rojo}55, ${PAL.ambar}55, ${PAL.valor}55)` }}>
        <span style={{ position: 'absolute', left: `${a.posicion}%`, top: -5, width: 6, height: 24, marginLeft: -3, borderRadius: 3, background: 'var(--text)' }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.35rem', fontSize: '0.95rem' }}>
        <span>Más bajo<br /><strong>{usd(a.min)}</strong></span>
        <span style={{ textAlign: 'right' }}>Más alto<br /><strong>{usd(a.max)}</strong></span>
      </div>
      <p style={{ margin: '1rem 0 0', fontSize: '1.05rem' }}>
        Por gramo: <strong>$ {nf((a.ultimo * trm) / OZ_A_GRAMO)} pesos</strong>
        <span style={{ color: 'var(--text-muted)' }}> (dólar a $ {nf(trm)})</span>
      </p>
    </Card>
  )
}

/** Precio del oro al momento; se refresca solo cada minuto. */
function AlMomento({ cierre, trm }: { cierre: number | null; trm: number }) {
  const [v, setV] = useState<OroEnVivo | null>(null)
  const [falla, setFalla] = useState(false)
  useEffect(() => {
    let vivo = true
    const leer = () => precioEnVivo().then(r => { if (vivo) { setV(r); setFalla(false) } }).catch(() => vivo && setFalla(true))
    leer()
    const id = setInterval(leer, 60000)
    return () => { vivo = false; clearInterval(id) }
  }, [])
  if (!v) return <Card><p role="status" style={{ margin: 0, fontSize: '1.1rem' }}>{falla ? 'No se pudo leer el precio al momento. Se reintenta solo.' : 'Leyendo el precio al momento…'}</p></Card>
  const dif = cierre ? v.precio - cierre : null
  return (
    <div style={{ marginBottom: '1rem' }}>
      <Card>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 2rem', alignItems: 'baseline' }}>
          <div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: '50%', background: PAL.valor }} /> AL MOMENTO · oro en el mundo
            </div>
            <div className="mono" style={{ fontSize: '3.75rem', fontWeight: 800, lineHeight: 1.1 }}>{usd(v.precio)}</div>
            <div style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>dólares por onza · $ {nf((v.precio * trm) / OZ_A_GRAMO)} pesos por gramo</div>
          </div>
          <div style={{ fontSize: '1.1rem' }}>
            {dif != null && <p style={{ margin: 0 }}>Frente al último cierre: <strong>{dif >= 0 ? '▲ +' : '▼ −'}{usd(Math.abs(dif))}</strong></p>}
            <p style={{ margin: '0.25rem 0 0', color: 'var(--text-muted)' }}>Actualizado {new Date(v.actualizado).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })} · se renueva cada minuto</p>
          </div>
        </div>
      </Card>
    </div>
  )
}

function Vista({ d }: { d: OroMercado }) {
  const [dias, setDias] = useState<number>(30)
  const [objetivo, setObjetivo] = useState(() => { try { return localStorage.getItem(KEY_OBJETIVO) ?? '' } catch { return '' } })
  useEffect(() => { try { localStorage.setItem(KEY_OBJETIVO, objetivo) } catch { /* sin almacenamiento: solo no se recuerda */ } }, [objetivo])

  const serie = useMemo(() => d.serie.slice(-dias), [d.serie, dias])
  const lon = useMemo(() => analizar(serie, 'londres'), [serie])
  const objNum = Number(objetivo.replace(',', '.')) || null

  if (serie.length < 2) return <Card><p role="status" style={{ textAlign: 'center', padding: '2rem 0' }}>Todavía no hay suficientes datos del oro.</p></Card>

  const ult = serie[serie.length - 1]
  const dif = ult.usa - ult.londres
  const c = axisCommon()
  const fuente = { ...c.axisLabel, fontSize: 14 }
  const fechas = serie.map(p => p.fecha.slice(5).replace('-', '/'))
  const comparacion = {
    ...baseOption(), legend: { bottom: 0, textStyle: { fontSize: 15 } }, grid: { left: 8, right: 16, top: 24, bottom: 44, containLabel: true },
    tooltip: { ...baseOption().tooltip, valueFormatter: usd, textStyle: { fontSize: 15 } },
    xAxis: { type: 'category', data: fechas, ...c, axisLabel: { ...fuente, hideOverlap: true } },
    yAxis: { type: 'value', scale: true, axisLabel: { ...fuente, formatter: (v: number) => `$ ${nf(v)}` }, splitLine: c.splitLine },
    series: (['londres', 'usa'] as Mercado[]).map((m, i) => ({
      name: MERCADOS[m].titulo, type: 'line', showSymbol: false, smooth: 0.2, lineStyle: { width: 4 }, itemStyle: { color: MERCADOS[m].color },
      data: serie.map(p => p[m]),
      ...(i === 0 && { areaStyle: { color: ORO_LONDRES, opacity: 0.12 } }),
      ...(i === 0 && objNum && { markLine: { symbol: 'none', silent: true, lineStyle: { color: PAL.rojo, type: 'dashed', width: 2 }, label: { formatter: `Mi objetivo ${usd(objNum)}`, fontSize: 14 }, data: [{ yAxis: objNum }] } }),
    })),
  }
  const diferencia = {
    ...baseOption(), legend: { show: false }, grid: { left: 8, right: 16, top: 16, bottom: 28, containLabel: true },
    tooltip: { ...baseOption().tooltip, valueFormatter: usd, textStyle: { fontSize: 15 } },
    xAxis: { type: 'category', data: fechas, ...c, axisLabel: { ...fuente, hideOverlap: true } },
    yAxis: { type: 'value', axisLabel: { ...fuente, formatter: (v: number) => `$ ${nf(v)}` }, splitLine: c.splitLine },
    series: [{ name: 'EE. UU. menos Londres', type: 'bar', itemStyle: { color: ORO_USA }, data: serie.map(p => +(p.usa - p.londres).toFixed(2)) }],
  }
  const faltan = objNum ? objNum - lon.ultimo : null

  return (
    <>
      {d.simulado && (
        <div role="status" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', padding: '0.7rem 1rem', marginBottom: '1rem', borderRadius: 'var(--radius-md)', background: 'var(--amber-50)', color: 'var(--amber-700)', fontSize: '1rem' }}>
          <FlaskConical size={22} aria-hidden="true" /> <strong>DATOS DE EJEMPLO.</strong> Los precios reales aparecerán cuando el servidor esté conectado al mercado del oro.
        </div>
      )}
      {/* Con datos de ejemplo no se compara contra el cierre: sería un número sin sentido. */}
      <AlMomento cierre={d.simulado ? null : d.serie[d.serie.length - 1]?.londres ?? null} trm={d.trm} />
      <div className="segment" role="group" aria-label="Período a mostrar" style={{ marginBottom: '1rem' }}>
        {RANGOS.map(([n, l]) => (
          <button key={n} type="button" aria-pressed={dias === n} onClick={() => setDias(n)}
            className={`segment__btn ${dias === n ? 'segment__btn--active' : ''}`} style={{ fontSize: '1.1rem', minHeight: 48, padding: '0 1.25rem' }}>{l}</button>
        ))}
      </div>

      <Grid min="26rem">
        <TarjetaMercado m="londres" serie={serie} trm={d.trm} dias={dias} />
        <TarjetaMercado m="usa" serie={serie} trm={d.trm} dias={dias} />
      </Grid>

      <Seccion title="Londres contra Estados Unidos">
        <Card>
          <p style={{ margin: '0 0 0.75rem', fontSize: '1.1rem' }}>
            Hoy el oro vale <strong>{usd(Math.abs(dif))} {dif >= 0 ? 'más' : 'menos'}</strong> en Estados Unidos que en Londres
            ({nf((Math.abs(dif) / ult.londres) * 100, 2)} %). Si las dos líneas se separan mucho, algo raro está pasando en el mercado.
          </p>
          <EChart option={comparacion} height={380} label="Precio del oro en Londres y Estados Unidos en el período elegido" />
        </Card>
      </Seccion>

      <Grid min="26rem">
        <Card title="Diferencia diaria (EE. UU. menos Londres)">
          <EChart option={diferencia} height={260} label="Diferencia diaria de precio entre Estados Unidos y Londres" />
        </Card>
        <Card>
          <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}><Target size={24} aria-hidden="true" /> Mi precio objetivo</h3>
          <p style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Escriba el precio por onza al que quiere vender o comprar. Se dibuja como línea roja en la gráfica.</p>
          <Input label="Dólares por onza" type="number" inputMode="decimal" value={objetivo} onChange={e => setObjetivo(e.target.value)} style={{ fontSize: '1.4rem', minHeight: 52 }} />
          {faltan != null && (
            <p style={{ margin: '0.75rem 0 0', fontSize: '1.2rem', fontWeight: 700 }}>
              {faltan > 0 ? `Londres necesita subir ${usd(faltan)} para llegar a su objetivo.` : `Londres ya superó su objetivo por ${usd(-faltan)}.`}
            </p>
          )}
        </Card>
      </Grid>
    </>
  )
}

export function TabOro() {
  const [d, setD] = useState<OroMercado | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let vivo = true
    setError(null)
    cargarOro().then(r => vivo && setD(r)).catch(e => vivo && setError(e instanceof Error ? e.message : 'No se pudo cargar el precio del oro'))
    return () => { vivo = false }
  }, [tick])
  if (error) return <ErrorEstado mensaje={error} onRetry={() => setTick(t => t + 1)} />
  return d ? <Vista d={d} /> : <Skeleton />
}
