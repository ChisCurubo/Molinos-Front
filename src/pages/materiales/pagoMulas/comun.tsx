import { FileText } from 'lucide-react'
import { abrirUrl } from '@/utils/safeUrl'

const METODOS: Record<string, string> = {
  transferencia: 'Transferencia', nequi: 'Nequi', consignacion: 'Consignación',
  efectivo: 'Efectivo', descuento_nomina: 'Descuento de nómina', otro: 'Otro',
}
export const METODO_LABEL = (m: string | null | undefined) => (m && METODOS[m]) || (m ?? '—')

/** Comprobante: chip clicable (abre en pestaña nueva) o texto atenuado si no hay. */
export function ComprobanteLink({ url }: { url?: string | null }) {
  if (!url) return <span style={{ color: 'var(--text-faint)', fontSize: 'var(--fs-xs)' }}>Sin comprobante</span>
  return (
    <button
      type="button"
      onClick={() => abrirUrl(url)}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 4,
        padding: '0.2rem 0.55rem', borderRadius: 999,
        border: '1px solid #fde68a', background: '#fffbeb',
        color: 'var(--amber-700)', fontSize: 'var(--fs-xs)', fontWeight: 600,
        cursor: 'pointer', lineHeight: 1.4, whiteSpace: 'nowrap',
      }}
    >
      <FileText size={12} /> Ver comprobante
    </button>
  )
}
