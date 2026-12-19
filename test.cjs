// Ejecuta: node test.cjs
const assert = require('node:assert/strict');
const San = require('./san.js');

// 1) Sorteo completo: nombres y números salen una sola vez.
for (let round = 0; round < 500; round++) {
  const n = 2 + (round % 39);
  let state = { names: Array.from({ length: n }, (_, i) => 'Persona ' + i), results: [], cuota: 2000, start: '2027-01-01' };
  for (let k = 0; k < n; k++) {
    const p = San.pick(state);
    assert.ok(p.left.names.includes(p.name) && p.left.numbers.includes(p.number));
    state = San.commit(state, p);
  }
  assert.equal(San.pick(state), null, 'no quedan giros');
  assert.deepEqual(new Set(state.results.map(r => r.name)), new Set(state.names));
  assert.deepEqual(new Set(state.results.map(r => r.number)), new Set(state.names.map((_, i) => i + 1)));
}

// 2) Uniformidad aproximada del primer número con 10 participantes.
const counts = Array(10).fill(0);
const base = { names: Array.from({ length: 10 }, (_, i) => 'P' + i), results: [] };
for (let i = 0; i < 20000; i++) counts[San.pick(base).number - 1]++;
for (const c of counts) assert.ok(c > 1700 && c < 2300, 'distribución sesgada: ' + counts);

// 3) La ruleta se detiene en el segmento elegido.
for (let i = 0; i < 5000; i++) {
  const n = 1 + (i % 40), idx = San.randInt(n), from = (San.randFloat() - 0.5) * 1e5, dir = i % 2 ? 1 : -1;
  const to = San.spinTarget(from, idx, n, San.randFloat(), dir, 5);
  assert.equal(San.segmentAt(to, n), idx);
  assert.ok(dir > 0 ? to - from >= 1800 : from - to >= 1800);
}

// 4) Fechas quincenales: 15 y 30 (febrero: último día).
assert.deepEqual(San.paymentDates('2027-01-01', 10), [
  '2027-01-15', '2027-01-30', '2027-02-15', '2027-02-28', '2027-03-15',
  '2027-03-30', '2027-04-15', '2027-04-30', '2027-05-15', '2027-05-30']);
assert.deepEqual(San.paymentDates('2028-02-16', 3), ['2028-02-29', '2028-03-15', '2028-03-30']);
assert.deepEqual(San.paymentDates('2026-12-31', 2), ['2027-01-15', '2027-01-30']);
assert.deepEqual(San.paymentDates('2027-01-15', 1), ['2027-01-15']);

// 5) Nombres duplicados (sin importar mayúsculas ni espacios) se rechazan.
const r = San.addNames(['Juan'], 'juan ,  María\nmaría\n\nPedro');
assert.deepEqual(r.names, ['Juan', 'María', 'Pedro']);
assert.deepEqual(r.skipped, ['juan', 'maría']);

// 6) Plan: 10 participantes x RD$2,000 = RD$20,000 por turno.
const pl = San.plan({ names: base.names, results: [{ name: 'P3', number: 6 }], cuota: 2000, start: '2027-01-01' });
assert.equal(pl.pot, 20000);
assert.equal(San.money(pl.pot), 'RD$ 20,000.00');
assert.equal(pl.turns[5].name, 'P3');
assert.equal(San.formatDate('2027-02-28'), '28 de febrero de 2027');

console.log('✓ Todas las pruebas pasaron');
