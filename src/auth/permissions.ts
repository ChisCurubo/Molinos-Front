import type { Role } from '@/types'

// ============================================================
// Control de acceso estricto por rol
// ============================================================
// Administrador (David): solo lectura absoluta.
// Materiales (Vicky): gestión completa de materiales.
// Financiero (Juliana): pagos, turnos, nóminas y finanzas.
// ============================================================

export type ModuleKey =
  | 'dashboard'
  | 'materiales'
  | 'finanzas'
  | 'nomina'
  | 'importaciones'
  | 'usuarios'
  | 'powerbi'
  | 'informes'
  | 'planta'

export interface RoleProfile {
  label: string
  descripcion: string
  /** Módulos visibles en la navegación */
  modules: ModuleKey[]
  /** true = puede crear/editar/eliminar. false = solo lectura. */
  canWrite: (module: ModuleKey) => boolean
}

const ALL_MODULES: ModuleKey[] = [
  'dashboard',
  'materiales',
  'finanzas',
  'nomina',
  'importaciones',
  'usuarios',
  'powerbi',
  'informes',
  'planta',
]

export const ROLES: Record<Role, RoleProfile> = {
  administrador: {
    label: 'Administrador',
    descripcion: 'Lectura total del sistema. Gestión de usuarios y calendario de planta.',
    modules: ALL_MODULES,
    canWrite: (m) => m === 'usuarios' || m === 'planta',
  },
  materiales: {
    label: 'Materiales',
    descripcion: 'Gestión de entradas de material, laboratorio, viajes, producción y pagos de material.',
    modules: ['dashboard', 'materiales', 'powerbi', 'informes'],
    canWrite: (m) => m === 'materiales',
  },
  financiero: {
    label: 'Financiero',
    descripcion: 'Pagos operativos, cuentas, préstamos, turnos y nómina.',
    modules: ['dashboard', 'finanzas', 'nomina', 'powerbi', 'informes'],
    canWrite: (m) => m === 'finanzas' || m === 'nomina',
  },
  valeria: {
    label: 'Agua y volquetas',
    descripcion: 'Viajes de agua, pagos de agua, volquetas y pagos de volquetas. Nada más.',
    modules: ['dashboard', 'materiales', 'informes'],
    canWrite: (m) => m === 'materiales',
  },
  mafe: {
    label: 'Mulas y agua',
    descripcion: 'Pago de mulas, viajes y pagos de agua, y proveedores.',
    modules: ['dashboard', 'materiales', 'finanzas', 'informes'],
    canWrite: (m) => m === 'materiales' || m === 'finanzas',
  },
  importaciones: {
    label: 'Importaciones',
    descripcion: 'Representante legal: importaciones, gastos de puerto, pagos del cliente Transfigura, regalías mineras y adelantos — más acceso completo a Pagos y finanzas (CxP, CxC, nómina).',
    modules: ['dashboard', 'importaciones', 'finanzas', 'nomina', 'powerbi', 'informes'],
    canWrite: (m) => m === 'importaciones' || m === 'finanzas' || m === 'nomina',
  },
}

export function canWrite(role: Role, module: ModuleKey): boolean {
  return ROLES[role].canWrite(module)
}

// Roles restringidos a rutas concretas dentro de un módulo (el resto del módulo se oculta).
const RUTAS_PERMITIDAS: Partial<Record<Role, string[]>> = {
  valeria: ['/materiales/viajes-agua-api', '/materiales/volquetas-api', '/materiales/catalogos-api'],
  mafe: ['/materiales/viajes-agua-api', '/materiales/pago-mulas-api', '/finanzas/proveedores-api'],
}

/** false si el rol está limitado a ciertas rutas y `path` no es una de ellas. */
export function canAccessPath(role: Role, path: string): boolean {
  const ok = RUTAS_PERMITIDAS[role]
  return !ok || !(path.startsWith('/materiales') || path.startsWith('/finanzas')) || ok.some((p) => path.startsWith(p))
}

export function canView(role: Role, module: ModuleKey): boolean {
  return ROLES[role].modules.includes(module)
}
