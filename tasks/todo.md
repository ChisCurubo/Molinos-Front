# Tareas — mejora Materiales

## Fase 0 — Cierre de lo pendiente
- [x] **T0 Borrar abono de prueba** (DEIMER, $1.000, obs. "PRUEBA claude browser - borrar"). Dep: backend arriba. Verif: historial sin esa fila, saldo DEIMER $4.140.000. (XS)
- [x] **T1 Commit de limpieza (parcial)**: commiteados los 3 archivos muertos (ConcentradoPage, LabModal, PagosMaterialPanel). Pendiente: las ediciones en App.tsx, Sidebar.tsx, format.ts, ViajesAguaApiPage y otras páginas están mezcladas con tu trabajo sin commitear. Verif: `tsc` limpio, `git status` solo con esos archivos. (S)

## Fase 1 — Seguridad de datos y accesibilidad rápida
- [x] **T2 Modal: no cerrar al clic fuera + foco**: quitar `onClick={onClose}` del overlay; mover foco al abrir, devolverlo al cerrar, atrapar Tab. Archivo: `components/ui/Modal.tsx`. Verif: abrir formulario de abono, clic fuera no cierra; Tab no sale; Esc cierra; probar en 3 pantallas. (S)
- [x] **T3 `confirm()` → `ConfirmDeleteModal`** en 8 páginas (15 usos): Catalogos, PagoAgua, PagoFlete, PagoMaterial, PagoMulas, Procesamiento, ViajesMaterial, Volquetas. Verif: `grep "confirm("` en materiales = 0; borrar un abono pide confirmación. (M, hacer en 2 lotes)
- [x] **T4 Doble envío**: auditar cada botón de guardar/abonar/anular; deshabilitar mientras envía. Verif: doble clic rápido crea 1 solo registro. (M)
- [x] **T5 `aria-label` en los 105 botones con solo ícono**; el `title` queda como tooltip. Verif: `grep` de `<Button icon=` sin `aria-label` ni texto = 0. (M, por lotes)

### Checkpoint 1
- [ ] `tsc` limpio · Playwright pasa · abono de prueba hecho y revertido en navegador · revisar con Vicky

## Fase 2 — Base de calidad
- [x] **T6 ErrorBoundary global** en `AppLayout` con botón Reintentar. Verif: forzar un throw en una página y ver el mensaje. (S)
- [x] **T7 `lazy()` + `Suspense` por ruta** en `App.tsx`. Verif: `vite build` genera varios chunks; navegación sigue funcionando. (S)
- [ ] **T8 ESLint + Prettier** (si se aprueba): `react-hooks/exhaustive-deps`, revisar los 22 `eslint-disable`. Verif: `npm run lint` corre y el CI lo ejecuta. (M)
- [ ] **T9 Tablas accesibles**: `<caption>` (sr-only) y `scope="col"` en las 55 tablas. (M, por lotes)
- [ ] **T10 Estado no solo por color**: texto/ícono en los semáforos de pago. (S)

### Checkpoint 2
- [ ] build + chunks · lint · axe sobre Entradas, Viajes de agua y Pago de agua

## Fase 3 — Estructura
- [ ] **T11 Paginación** en Viajes, Procesamiento, Pagos, Análisis con `usePaginado`/`Pagination`. Una página por tarea. (M c/u)
- [ ] **T12 Unificar Pago Agua y Flete** en 3 pasos: (a) `MesCard` + historial compartidos, (b) formulario de abono/edición, (c) envoltorios delgados. Quitar `duenoSaldo`/`registroSaldo`. Dep: backend arriba. (L → 3 tareas M)
- [ ] **T13 TanStack Query** (si se aprueba), empezando por Entradas y Viajes de agua; `AbortController` implícito. (L → por página)
- [ ] **T14 Partir archivos > 900 líneas** (PagoMulas, ViajesMaterial, Procesamiento): un modal/hook por archivo. (M c/u)
- [ ] **T15 Quitar mock de Viajes de Material**. Dep: respuesta del backend sobre cómo se cambia el estado. (M)
- [ ] **T16 Estilos**: pasar `style={{}}` y hex fijos a clases + tokens, página por página. (M c/u, continuo)

### Checkpoint final
- [ ] Definition of Done: tsc, e2e, prueba manual con backend, sin `confirm()`, sin localStorage de negocio
