// node --experimental-strip-types tests/unit/periodo.check.ts
import assert from 'node:assert/strict'
import { periodoDe, moverPeriodo, semanaALunes, fechaASemana } from '../../src/utils/periodo.ts'

// semana lunes–domingo; 2026-12-13 es domingo → semana 7–13 dic
assert.deepEqual(periodoDe('semana', '2026-12-13'), { desde: '2026-12-07', hasta: '2026-12-13', label: '7–13 dic 2026' })
// semana que cruza de mes y de año
assert.deepEqual(periodoDe('semana', '2026-12-31'), { desde: '2026-12-28', hasta: '2027-01-03', label: '28 dic – 3 ene 2027' })
// mes con 28/29/31 días
assert.equal(periodoDe('mes', '2026-02-10').hasta, '2026-02-28')
assert.equal(periodoDe('mes', '2028-02-10').hasta, '2028-02-29')
assert.equal(periodoDe('mes', '2026-12-05').label, 'Diciembre 2026')
// año
assert.deepEqual(periodoDe('anio', '2026-06-15'), { desde: '2026-01-01', hasta: '2026-12-31', label: '2026' })
// mover: 31 de marzo -1 mes no debe saltar a marzo otra vez; año -1/+1; semana ±1
assert.equal(moverPeriodo('mes', '2026-03-31', -1), '2026-02-28')
assert.equal(moverPeriodo('mes', '2026-01-15', -1), '2025-12-15')
assert.equal(moverPeriodo('anio', '2026-06-15', -1), '2025-06-15')
assert.equal(moverPeriodo('anio', '2028-02-29', 1), '2029-02-28')
assert.equal(moverPeriodo('mes', '2026-12-13', 1), '2027-01-13')
assert.equal(moverPeriodo('semana', '2026-12-31', 1), '2027-01-07')
// semana ISO ida y vuelta (2026-W53 no existe; 2020 sí tiene 53)
assert.equal(fechaASemana('2026-12-31'), '2026-W53')
assert.equal(semanaALunes('2026-W53'), '2026-12-28')
assert.equal(fechaASemana('2027-01-01'), '2026-W53')
assert.equal(semanaALunes('2026-W01'), '2025-12-29')
assert.equal(fechaASemana('2026-01-01'), '2026-W01')
assert.equal(semanaALunes('basura'), null)
console.log('OK')
