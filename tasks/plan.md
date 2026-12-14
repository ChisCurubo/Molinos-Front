# Plan de mejora — módulo Materiales (Vicky)

Fuente: revisión de código del 2026-11-28. Verificación base: `npx tsc --noEmit` (hoy limpio) y `npx playwright test` (CI).

## Resumen
Mejorar calidad y accesibilidad del módulo Materiales sin cambiar el comportamiento de negocio. Primero lo que evita pérdida de datos y de dinero, luego la base de calidad, y al final la refactorización estructural.

## Decisiones de arquitectura
- **Modal compartido (`components/ui/Modal.tsx`)** es el punto único de arreglo: lo usan 88 sitios.
- **Sin dependencias nuevas hasta la Fase 3.** ESLint y TanStack Query son decisión del usuario.
- **El backend es la fuente de verdad** de saldos y reparto; el front deja de calcular donde el backend ya entrega el dato.
- Cada tarea deja la app compilando (`tsc` limpio). Commits atómicos por tarea.

## Riesgos
| Riesgo | Impacto | Mitigación |
|---|---|---|
| Cambiar `Modal` rompe 88 usos | Alto | Cambio de comportamiento mínimo y probado en 3 pantallas antes de seguir |
| Unificar Agua/Flete rompe pagos | Alto | Solo con la app abierta y backend arriba; un paso por vez |
| Backend caído (500 el 2026-11-28) | Medio | Las tareas de Fase 1-2 no lo necesitan; la T0 sí |
| Working tree con ~61 archivos sin commitear | Medio | T1: commit de limpieza separado antes de tocar más |

## Preguntas abiertas
- ¿Se instala ESLint + Prettier + Vitest (T8)? 
- ¿TanStack Query sí/no (T13)?
- ¿Cómo se cambia el estado de un viaje en el backend (para quitar el mock, T15)?
- ¿Vicky acepta que el abono cuenta en el mes de la cuenta, no en el de la fecha?
