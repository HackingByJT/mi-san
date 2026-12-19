/* Mi SAN · lógica pura (sin DOM). Se usa en el navegador y en las pruebas de Node. */
(function (root) {
  'use strict';
  const cryptoObj = typeof crypto !== 'undefined' ? crypto : require('node:crypto').webcrypto;

  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
    'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  /* Entero uniforme en [0, n) con Web Crypto y muestreo por rechazo (sin sesgo). */
  function randInt(n) {
    if (!Number.isInteger(n) || n < 1) throw new RangeError('n debe ser un entero positivo');
    const buf = new Uint32Array(1);
    const limit = 4294967296 - (4294967296 % n);
    do cryptoObj.getRandomValues(buf); while (buf[0] >= limit);
    return buf[0] % n;
  }
  function randFloat() {
    const buf = new Uint32Array(1);
    cryptoObj.getRandomValues(buf);
    return buf[0] / 4294967296;
  }

  const cleanName = s => String(s).normalize('NFC').replace(/\s+/g, ' ').trim();
  const nameKey = s => cleanName(s).toLocaleLowerCase('es');

  /* Divide texto pegado (líneas o comas) y devuelve {added, skipped} sin duplicados. */
  function addNames(current, text) {
    const seen = new Set(current.map(nameKey));
    const added = [], skipped = [];
    for (const raw of String(text).split(/[\n,;]+/)) {
      const name = cleanName(raw).slice(0, 40);
      if (!name) continue;
      const k = nameKey(name);
      if (seen.has(k)) { skipped.push(name); continue; }
      seen.add(k); added.push(name);
    }
    return { names: current.concat(added), added, skipped };
  }

  /* Nombres y números que todavía no han salido. */
  function remaining(state) {
    const usedNames = new Set(state.results.map(r => r.name));
    const usedNums = new Set(state.results.map(r => r.number));
    return {
      names: state.names.filter(n => !usedNames.has(n)),
      numbers: state.names.map((_, i) => i + 1).filter(n => !usedNums.has(n))
    };
  }

  /* Elige al azar un nombre y un número disponibles. No modifica el estado. */
  function pick(state) {
    const left = remaining(state);
    if (!left.names.length) return null;
    const nameIndex = randInt(left.names.length);
    const numberIndex = randInt(left.numbers.length);
    return { nameIndex, numberIndex, name: left.names[nameIndex], number: left.numbers[numberIndex], left };
  }

  function commit(state, p) {
    return { ...state, results: state.results.concat({ name: p.name, number: p.number, at: new Date().toISOString() }) };
  }

  /* ---- Fechas (siempre como 'YYYY-MM-DD', sin zonas horarias) ---- */
  const pad = n => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const parse = s => s.split('-').map(Number);
  const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

  /* Fechas de pago quincenal: días 15 y 30 de cada mes (en febrero, el último día),
     empezando en la primera quincena igual o posterior a la fecha de inicio. */
  function paymentDates(startISO, count) {
    const [y, m, d] = parse(startISO);
    const out = [];
    let Y = y, M = m;
    while (out.length < count) {
      for (const day of [15, Math.min(30, lastDay(Y, M))]) {
        if (out.length < count && (Y > y || M > m || day >= d)) out.push(iso(Y, M, day));
      }
      if (++M > 12) { M = 1; Y++; }
    }
    return out;
  }

  function todayISO(date = new Date()) {
    return iso(date.getFullYear(), date.getMonth() + 1, date.getDate());
  }

  function formatDate(s, style = 'long') {
    if (!s) return '';
    const [y, m, d] = parse(s);
    if (style === 'short') return `${pad(d)}/${pad(m)}/${String(y).slice(2)}`;
    if (style === 'medium') return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
    return `${d} de ${MONTHS[m - 1]} de ${y}`;
  }

  function money(n) {
    return 'RD$ ' + (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /* Resumen del plan: cuota, monto por turno y calendario. */
  function plan(state) {
    const n = state.names.length;
    const dates = n && state.start ? paymentDates(state.start, n) : [];
    const byNumber = new Map(state.results.map(r => [r.number, r]));
    return {
      count: n,
      cuota: state.cuota,
      pot: state.cuota * n,
      totalPerPerson: state.cuota * n,
      dates,
      first: dates[0] || '',
      last: dates[dates.length - 1] || '',
      turns: dates.map((date, i) => ({ number: i + 1, date, name: byNumber.has(i + 1) ? byNumber.get(i + 1).name : null }))
    };
  }

  /* ---- Geometría de la ruleta (grados, sentido horario, puntero arriba) ---- */
  const mod = (a, m) => ((a % m) + m) % m;
  /* Segmento que queda bajo el puntero cuando la rueda está girada `rot` grados. */
  const segmentAt = (rot, n) => Math.floor(mod(-rot, 360) / (360 / n)) % n;
  /* Rotación final para que el segmento `index` (de n) quede bajo el puntero.
     u ∈ [0,1) es la posición dentro del segmento; dir = 1 horario, -1 antihorario. */
  function spinTarget(from, index, n, u, dir, turns) {
    const t = (index + 0.2 + 0.6 * u) * (360 / n);
    return dir > 0 ? from + 360 * turns + mod(-t - from, 360) : from - 360 * turns - mod(from + t, 360);
  }

  const API = { segmentAt, spinTarget, randInt, randFloat, cleanName, nameKey, addNames, remaining, pick, commit,
    paymentDates, todayISO, formatDate, money, plan, lastDay };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.San = API;
})(typeof self !== 'undefined' ? self : this);
