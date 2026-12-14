import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { DataProvider } from '@/context/DataContext'
import { MaterialesProvider } from '@/context/MaterialesContext'
import { AccessibilityProvider } from '@/context/AccessibilityContext'
import { AppLayout } from '@/components/layout/AppLayout'
import { ChangePasswordPage } from '@/pages/auth/ChangePasswordPage'
import { ProtectedRoute, AuthLoading } from '@/components/layout/ProtectedRoute'
import { LoginPage } from '@/pages/auth/LoginPage'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { NoAccessPage } from '@/pages/NoAccessPage'
import { ConfirmProvider, ToastProvider } from '@/components/ui'
import { lazy, type ReactNode } from 'react'

// Cada pantalla se descarga solo cuando se visita (code splitting por ruta).
const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage').then(m => ({ default: m.DashboardPage })))
const CatalogosApiPage = lazy(() => import('@/pages/materiales/CatalogosApiPage').then(m => ({ default: m.CatalogosApiPage })))
const VolquetasApiPage = lazy(() => import('@/pages/materiales/VolquetasApiPage').then(m => ({ default: m.VolquetasApiPage })))
const EntradasApiPage = lazy(() => import('@/pages/materiales/EntradasApiPage').then(m => ({ default: m.EntradasApiPage })))
const AnalisisApiPage = lazy(() => import('@/pages/materiales/AnalisisApiPage').then(m => ({ default: m.AnalisisApiPage })))
const ViajesAguaApiPage = lazy(() => import('@/pages/materiales/ViajesAguaApiPage').then(m => ({ default: m.ViajesAguaApiPage })))
const ProcesamientoApiPage = lazy(() => import('@/pages/materiales/ProcesamientoApiPage').then(m => ({ default: m.ProcesamientoApiPage })))
const InventarioApiPage = lazy(() => import('@/pages/materiales/InventarioApiPage').then(m => ({ default: m.InventarioApiPage })))
const InventarioProductosApiPage = lazy(() => import('@/pages/materiales/InventarioProductosApiPage').then(m => ({ default: m.InventarioProductosApiPage })))
const ViajesMaterialApiPage = lazy(() => import('@/pages/materiales/ViajesMaterialApiPage').then(m => ({ default: m.ViajesMaterialApiPage })))
const PagoMaterialApiPage = lazy(() => import('@/pages/materiales/PagoMaterialApiPage').then(m => ({ default: m.PagoMaterialApiPage })))
const PagoMulasApiPage = lazy(() => import('@/pages/materiales/PagoMulasApiPage').then(m => ({ default: m.PagoMulasApiPage })))
const PlantillasMaterialPage = lazy(() => import('@/pages/materiales/PlantillasMaterialPage').then(m => ({ default: m.PlantillasMaterialPage })))
const CxPApiPage = lazy(() => import('@/pages/finanzas/CxPApiPage').then(m => ({ default: m.CxPApiPage })))
const CxCApiPage = lazy(() => import('@/pages/finanzas/CxCApiPage').then(m => ({ default: m.CxCApiPage })))
const CombustibleApiPage = lazy(() => import('@/pages/finanzas/CombustibleApiPage').then(m => ({ default: m.CombustibleApiPage })))
const AnticiposApiPage = lazy(() => import('@/pages/finanzas/AnticiposApiPage').then(m => ({ default: m.AnticiposApiPage })))
const ProveedoresApiPage = lazy(() => import('@/pages/finanzas/ProveedoresApiPage').then(m => ({ default: m.ProveedoresApiPage })))
const EmpleadosNominaApiPage = lazy(() => import('@/pages/finanzas/EmpleadosNominaApiPage').then(m => ({ default: m.EmpleadosNominaApiPage })))
const CalendarioTurnosApiPage = lazy(() => import('@/pages/finanzas/CalendarioTurnosApiPage').then(m => ({ default: m.CalendarioTurnosApiPage })))
const PrestamosFinancierosApiPage = lazy(() => import('@/pages/finanzas/PrestamosFinancierosApiPage').then(m => ({ default: m.PrestamosFinancierosApiPage })))
const AlquileresApiPage = lazy(() => import('@/pages/finanzas/AlquileresApiPage').then(m => ({ default: m.AlquileresApiPage })))
const TesoreriaApiPage = lazy(() => import('@/pages/finanzas/TesoreriaApiPage').then(m => ({ default: m.TesoreriaApiPage })))
const ImpuestosApiPage = lazy(() => import('@/pages/finanzas/ImpuestosApiPage').then(m => ({ default: m.ImpuestosApiPage })))
const ImportacionesPage = lazy(() => import('@/pages/importaciones/ImportacionesWip').then(m => ({ default: m.ImportacionesPage })))
const GastosPuertoPage = lazy(() => import('@/pages/importaciones/ImportacionesWip').then(m => ({ default: m.GastosPuertoPage })))
const TransfiguraPage = lazy(() => import('@/pages/importaciones/ImportacionesWip').then(m => ({ default: m.TransfiguraPage })))
const AdelantosImportacionesPage = lazy(() => import('@/pages/importaciones/ImportacionesWip').then(m => ({ default: m.AdelantosImportacionesPage })))
const RegaliasPage = lazy(() => import('@/pages/importaciones/ImportacionesWip').then(m => ({ default: m.RegaliasPage })))
const InversionPlantaPage = lazy(() => import('@/pages/importaciones/InversionPlantaPage').then(m => ({ default: m.InversionPlantaPage })))
const CalendarioPlantaPage = lazy(() => import('@/pages/planta/CalendarioPlantaPage').then(m => ({ default: m.CalendarioPlantaPage })))
const UsuariosPage = lazy(() => import('@/pages/usuarios/UsuariosPage').then(m => ({ default: m.UsuariosPage })))
const InformesPage = lazy(() => import('@/pages/informes/InformesPage').then(m => ({ default: m.InformesPage })))
const TrazabilidadLotePage = lazy(() => import('@/pages/informes/TrazabilidadLotePage').then(m => ({ default: m.TrazabilidadLotePage })))
const GeneradorPowerBIPage = lazy(() => import('@/pages/powerbi/GeneradorPowerBIPage').then(m => ({ default: m.GeneradorPowerBIPage })))

/** Redirige al panel si ya hay sesión (para /login, /recuperar, etc.). */
function PublicOnly({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth()
  if (initializing) return <AuthLoading />
  return user ? <Navigate to="/" replace /> : <>{children}</>
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/recuperar" element={<PublicOnly><ForgotPasswordPage /></PublicOnly>} />
      <Route path="/reset-password" element={<PublicOnly><ResetPasswordPage /></PublicOnly>} />
      <Route path="/restablecer" element={<Navigate to="/reset-password" replace />} />
      <Route path="/cambiar-password" element={<ChangePasswordPage />} />

      <Route element={<AppLayout />}>
        <Route path="/" element={<ProtectedRoute module="dashboard"><DashboardPage /></ProtectedRoute>} />

        {/* Materiales */}
        <Route path="/materiales" element={<Navigate to="/materiales/entradas-api" replace />} />
        <Route path="/materiales/catalogos-api" element={<ProtectedRoute module="materiales"><CatalogosApiPage /></ProtectedRoute>} />
        <Route path="/materiales/volquetas-api" element={<ProtectedRoute module="materiales"><VolquetasApiPage /></ProtectedRoute>} />
        <Route path="/materiales/entradas-api" element={<ProtectedRoute module="materiales"><EntradasApiPage /></ProtectedRoute>} />
        <Route path="/materiales/analisis-api" element={<ProtectedRoute module="materiales"><AnalisisApiPage /></ProtectedRoute>} />
        <Route path="/materiales/concentrado"    element={<Navigate to="/materiales/procesamiento-api" replace />} />
        <Route path="/materiales/viajes-agua-api" element={<ProtectedRoute module="materiales"><ViajesAguaApiPage /></ProtectedRoute>} />
        <Route path="/materiales/procesamiento-api" element={<ProtectedRoute module="materiales"><ProcesamientoApiPage /></ProtectedRoute>} />
        <Route path="/materiales/inventario-api" element={<ProtectedRoute module="materiales"><InventarioApiPage /></ProtectedRoute>} />
        <Route path="/materiales/inventario-productos-api" element={<ProtectedRoute module="materiales"><InventarioProductosApiPage /></ProtectedRoute>} />
        <Route path="/materiales/viajes-material-api" element={<ProtectedRoute module="materiales"><ViajesMaterialApiPage /></ProtectedRoute>} />
        <Route path="/materiales/pago-material-api" element={<ProtectedRoute module="materiales"><PagoMaterialApiPage /></ProtectedRoute>} />
        <Route path="/materiales/pago-mulas-api" element={<ProtectedRoute module="materiales"><PagoMulasApiPage /></ProtectedRoute>} />
        <Route path="/materiales/reporte-viaje" element={<Navigate to="/materiales/plantillas" replace />} />
        <Route path="/materiales/plantillas" element={<ProtectedRoute module="materiales"><PlantillasMaterialPage /></ProtectedRoute>} />
        <Route path="/materiales/pago-agua-api" element={<Navigate to="/materiales/viajes-agua-api" replace />} />
        <Route path="/materiales/pago-flete-api" element={<Navigate to="/materiales/volquetas-api" replace />} />

        {/* Pagos y finanzas */}
        <Route path="/finanzas" element={<Navigate to="/finanzas/cxp-api" replace />} />
        <Route path="/finanzas/cxp-api" element={<ProtectedRoute module="finanzas"><CxPApiPage /></ProtectedRoute>} />
        <Route path="/finanzas/cxc-api" element={<ProtectedRoute module="finanzas"><CxCApiPage /></ProtectedRoute>} />
        <Route path="/finanzas/combustible-api" element={<ProtectedRoute module="finanzas"><CombustibleApiPage /></ProtectedRoute>} />
        <Route path="/finanzas/anticipos-api" element={<ProtectedRoute module="finanzas"><AnticiposApiPage /></ProtectedRoute>} />
        <Route path="/finanzas/proveedores-api" element={<ProtectedRoute module="finanzas"><ProveedoresApiPage /></ProtectedRoute>} />
        <Route path="/finanzas/nominas-api" element={<ProtectedRoute module="finanzas"><EmpleadosNominaApiPage /></ProtectedRoute>} />
        <Route path="/finanzas/calendario-turnos-api" element={<ProtectedRoute module="finanzas"><CalendarioTurnosApiPage /></ProtectedRoute>} />
        <Route path="/finanzas/prestamos-api" element={<ProtectedRoute module="finanzas"><PrestamosFinancierosApiPage /></ProtectedRoute>} />
        <Route path="/finanzas/alquileres-api" element={<ProtectedRoute module="finanzas"><AlquileresApiPage /></ProtectedRoute>} />
        <Route path="/finanzas/tesoreria-api" element={<ProtectedRoute module="finanzas"><TesoreriaApiPage /></ProtectedRoute>} />
        <Route path="/finanzas/impuestos-api" element={<ProtectedRoute module="finanzas"><ImpuestosApiPage /></ProtectedRoute>} />

        {/* Importaciones (Angela) */}
        <Route path="/importaciones" element={<ProtectedRoute module="importaciones"><ImportacionesPage /></ProtectedRoute>} />
        <Route path="/importaciones/puerto" element={<ProtectedRoute module="importaciones"><GastosPuertoPage /></ProtectedRoute>} />
        <Route path="/importaciones/transfigura" element={<ProtectedRoute module="importaciones"><TransfiguraPage /></ProtectedRoute>} />
        <Route path="/importaciones/adelantos" element={<ProtectedRoute module="importaciones"><AdelantosImportacionesPage /></ProtectedRoute>} />
        <Route path="/importaciones/regalias" element={<ProtectedRoute module="importaciones"><RegaliasPage /></ProtectedRoute>} />
        <Route path="/importaciones/inversion-planta" element={<ProtectedRoute module="importaciones"><InversionPlantaPage /></ProtectedRoute>} />

        {/* Nómina: rutas viejas (mock) redirigen a la versión con API */}
        <Route path="/nomina" element={<Navigate to="/finanzas/nominas-api" replace />} />
        <Route path="/nomina/calendario" element={<Navigate to="/finanzas/calendario-turnos-api" replace />} />
        <Route path="/nomina/informes" element={<Navigate to="/finanzas/nominas-api" replace />} />
        <Route path="/nomina/empleados-api" element={<Navigate to="/finanzas/nominas-api" replace />} />

        {/* Planta y producción */}
        <Route path="/planta/calendario" element={<ProtectedRoute module="planta"><CalendarioPlantaPage /></ProtectedRoute>} />

        {/* Administración */}
        <Route path="/usuarios" element={<ProtectedRoute module="usuarios"><UsuariosPage /></ProtectedRoute>} />
        <Route path="/informes" element={<ProtectedRoute module="informes"><InformesPage /></ProtectedRoute>} />
        <Route path="/informes/lote/:id" element={<ProtectedRoute module="informes"><TrazabilidadLotePage /></ProtectedRoute>} />
        <Route path="/powerbi/generador" element={<ProtectedRoute module="powerbi"><GeneradorPowerBIPage /></ProtectedRoute>} />
        <Route path="/sin-acceso" element={<NoAccessPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AccessibilityProvider>
      <ToastProvider>
        <ConfirmProvider>
        <AuthProvider>
          <DataProvider>
            <MaterialesProvider>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </MaterialesProvider>
          </DataProvider>
        </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </AccessibilityProvider>
  )
}
