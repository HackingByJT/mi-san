/* Mi SAN · interfaz: ruleta, plan quincenal y PDF. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const KEY = 'miSan.v3';
  const PALETTE = ['#ff5d73', '#ffb347', '#ffe066', '#3ee6b5', '#4cc9f0', '#7b6cff', '#c77dff', '#ff8fab'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- Estado ---------------- */
  const fresh = () => ({ title: 'Mi SAN', names: [], results: [], cuota: 2000, start: San.paymentDates(San.todayISO(), 1)[0], sound: true });
  let state = load();
  let spinning = false, rotO = 0, rotI = 0, lastNew = null;

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.names) && Array.isArray(s.results)) return { ...fresh(), ...s };
    } catch { /* datos dañados: empezar de nuevo */ }
    return fresh();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch { $('error').textContent = 'No se pudo guardar en este navegador. Descarga el PDF antes de salir.'; }
  }
  const started = () => state.results.length > 0;
  const finished = () => state.names.length > 1 && state.results.length === state.names.length;

  /* ---------------- Dibujo de la ruleta ---------------- */
  const outer = $('outer'), inner = $('inner');
  function luminance(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }
  function colorFor(i, n) {
    if (n > 1 && i === n - 1 && n % PALETTE.length === 1) return PALETTE[1];
    return PALETTE[i % PALETTE.length];
  }
  function sizeCanvas(c) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const s = Math.round(c.getBoundingClientRect().width * dpr);
    if (c.width !== s) { c.width = s; c.height = s; }
    return s;
  }
  function fit(ctx, text, max) {
    if (ctx.measureText(text).width <= max) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
    return t + '…';
  }
  function drawRing(c, labels, kind) {
    const S = sizeCanvas(c), R = S / 2, ctx = c.getContext('2d');
    const placeholder = !labels.length;
    const items = placeholder ? Array(8).fill('?') : labels;
    const n = items.length, seg = (Math.PI * 2) / n;
    ctx.clearRect(0, 0, S, S);
    ctx.save(); ctx.translate(R, R);
    for (let i = 0; i < n; i++) {
      const a0 = -Math.PI / 2 + i * seg, a1 = a0 + seg;
      let fill;
      if (placeholder) fill = i % 2 ? '#3a3170' : '#2e265e';
      else if (kind === 'outer') fill = colorFor(i, n);
      else fill = i % 2 ? '#241b54' : '#33287a';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a0, a1); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
      if (n > 1) { ctx.strokeStyle = kind === 'outer' ? 'rgba(20,12,50,.35)' : 'rgba(255,201,77,.35)'; ctx.lineWidth = Math.max(1, S / 400); ctx.stroke(); }

      ctx.save(); ctx.rotate(a0 + seg / 2);
      if (kind === 'outer') {
        let size = Math.max(10, Math.min(R * 0.075, R * 0.5 * seg * 0.8));
        ctx.font = `700 ${size}px Outfit, system-ui, sans-serif`;
        const w = ctx.measureText(items[i]).width;
        if (w > R * 0.46) { // nombres largos: reducir la letra antes de recortar
          size = Math.max(10, size * 0.65, size * R * 0.46 / w);
          ctx.font = `700 ${size}px Outfit, system-ui, sans-serif`;
        }
        ctx.fillStyle = placeholder ? '#8a80c0' : (luminance(fill) > 0.6 ? '#1d1440' : '#ffffff');
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.fillText(fit(ctx, items[i], R * 0.46), R * 0.92, 0);
      } else {
        const size = Math.max(10, Math.min(R * 0.22, R * 0.76 * seg * 0.62));
        ctx.font = `900 ${size}px Outfit, system-ui, sans-serif`;
        ctx.fillStyle = placeholder ? '#8a80c0' : '#ffc94d';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.translate(R * 0.76, 0); ctx.rotate(Math.PI / 2);
        const label = String(items[i]);
        ctx.fillText(label, 0, 0);
        if (/^[0689]+$/.test(label) && /[69]/.test(label)) { // subrayado para distinguir 6 de 9
          const w = ctx.measureText(label).width;
          ctx.fillRect(-w / 2, size * 0.48, w, Math.max(1.5, size * 0.08));
        }
      }
      ctx.restore();
    }
    ctx.restore();
    // brillo sutil
    const g = ctx.createRadialGradient(R * 0.7, R * 0.5, 0, R, R, R);
    g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(0.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.25)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(R, R, R, 0, Math.PI * 2); ctx.fill();
  }
  function setRot() {
    outer.style.transform = `translate(-50%,-50%) rotate(${rotO}deg)`;
    inner.style.transform = `translate(-50%,-50%) rotate(${rotI}deg)`;
  }
  function drawWheel() {
    if (finished()) {
      // Sorteo completo: la ruleta muestra el resultado final (cada nombre frente a su número).
      const byNum = [...state.results].sort((a, b) => a.number - b.number);
      drawRing(outer, byNum.map(r => r.name), 'outer');
      drawRing(inner, byNum.map(r => r.number), 'inner');
    } else {
      const left = San.remaining(state);
      drawRing(outer, left.names, 'outer');
      drawRing(inner, left.names.length ? left.numbers : [], 'inner');
    }
    setRot();
  }
  function placeLights() {
    const box = $('lights'); const r = box.getBoundingClientRect().width / 2;
    if (!box.children.length) for (let i = 0; i < 28; i++) box.appendChild(document.createElement('i'));
    [...box.children].forEach((el, i) => { el.style.transform = `rotate(${i * 360 / 28}deg) translateY(${-r + 4}px)`; });
  }

  /* ---------------- Sonido ---------------- */
  let audio;
  function tone(freq, dur, type = 'square', vol = 0.05, delay = 0) {
    if (!state.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur);
    } catch { /* sin audio */ }
  }
  const tick = () => tone(1400, 0.03, 'square', 0.03);
  const fanfare = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.08, i * 0.11));

  /* ---------------- Giro ---------------- */
  const ease = t => 1 - Math.pow(1 - t, 4);

  function spin() {
    if (spinning || finished() || state.names.length < 2) return;
    if (audio && audio.state === 'suspended') audio.resume();
    const p = San.pick(state);
    if (!p) return;
    // El resultado se guarda antes de la animación: recargar la página no permite repetir el giro.
    state = San.commit(state, p); lastNew = p.number; save();

    const nN = p.left.names.length, nM = p.left.numbers.length;
    const fromO = rotO, fromI = rotI;
    const toO = San.spinTarget(fromO, p.nameIndex, nN, San.randFloat(), 1, 10);
    const toI = San.spinTarget(fromI, p.numberIndex, nM, San.randFloat(), -1, 7);
    const dur = reduced ? 900 : 10000;
    const t0 = performance.now();
    let lastSeg = San.segmentAt(rotO, nN);

    spinning = true; document.body.classList.add('spinning'); $('wheel').classList.add('spinning'); renderControls();
    const frame = now => {
      const k = Math.min(1, (now - t0) / dur), e = ease(k);
      rotO = fromO + (toO - fromO) * e; rotI = fromI + (toI - fromI) * e; setRot();
      const seg = San.segmentAt(rotO, nN);
      if (seg !== lastSeg && nN > 1) {
        lastSeg = seg; tick();
        const ptr = document.querySelector('.pointer'); ptr.classList.remove('tick'); void ptr.offsetWidth; ptr.classList.add('tick');
      }
      if (k < 1) requestAnimationFrame(frame); else landed(p);
    };
    requestAnimationFrame(frame);
  }

  function landed(p) {
    spinning = false; $('wheel').classList.remove('spinning'); document.body.classList.remove('spinning');
    const pl = San.plan(state);
    const turn = pl.turns[p.number - 1];
    $('mStep').textContent = `Turno ${state.results.length} de ${state.names.length}`;
    $('mNumber').textContent = p.number;
    $('mName').textContent = p.name;
    $('mDate').textContent = turn && turn.date ? `Recibe el ${San.formatDate(turn.date)}` : '';
    $('mAmount').textContent = San.money(pl.pot);
    $('live').textContent = `${p.name} obtiene el número ${p.number}`;
    $('modal').hidden = false; $('mClose').focus();
    fanfare(); confetti();
    // Prepara la ruleta con lo que queda detrás del aviso.
    rotO = 0; rotI = 0; drawWheel(); renderAll();
  }
  function closeModal() {
    $('modal').hidden = true; $('spin').focus();
    if (finished()) { confetti(); $('live').textContent = 'Sorteo completo'; }
  }

  /* ---------------- Confeti ---------------- */
  function confetti() {
    if (reduced) return;
    const c = $('confetti'), ctx = c.getContext('2d');
    c.width = innerWidth; c.height = innerHeight;
    const parts = Array.from({ length: 160 }, () => ({
      x: innerWidth / 2, y: innerHeight * 0.45, vx: (Math.random() - 0.5) * 18, vy: -Math.random() * 16 - 4,
      r: Math.random() * 6 + 4, c: PALETTE[(Math.random() * PALETTE.length) | 0], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4
    }));
    let frames = 0;
    (function step() {
      ctx.clearRect(0, 0, c.width, c.height);
      for (const p of parts) {
        p.vy += 0.45; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
      }
      if (++frames < 200) requestAnimationFrame(step); else ctx.clearRect(0, 0, c.width, c.height);
    })();
  }

  /* ---------------- Render de paneles ---------------- */
  function renderControls() {
    const spinBtn = $('spin');
    spinBtn.disabled = spinning || finished() || state.names.length < 2;
    spinBtn.firstElementChild.textContent = spinning ? '…' : finished() ? 'LISTO' : 'GIRAR';
    const lock = started() || spinning;
    $('nameInput').disabled = lock;
    $('addForm').querySelector('button').disabled = lock;
    $('lockTip').textContent = started() ? 'La lista se bloquea al empezar el sorteo. Para cambiarla usa «Repetir sorteo».' : 'También puedes pegar varios nombres separados por líneas o comas.';
    for (const b of ['pdf', 'copy', 'restart', 'clear']) $(b).disabled = spinning;
    $('pdf').disabled = spinning || state.names.length < 2;
    $('copy').disabled = spinning || !started();
    $('restart').disabled = spinning || !started();
  }

  function renderPeople() {
    const ul = $('people'), used = new Set(state.results.map(r => r.name));
    ul.replaceChildren();
    if (!state.names.length) {
      const li = document.createElement('li'); li.className = 'empty';
      li.textContent = 'Aún no hay participantes. Agrega al menos dos para girar la ruleta.';
      ul.append(li);
    }
    state.names.forEach((name, i) => {
      const li = document.createElement('li'), span = document.createElement('span');
      span.textContent = name; li.append(span);
      if (used.has(name)) li.className = 'out';
      if (!started()) {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = '×'; b.title = 'Quitar a ' + name; b.setAttribute('aria-label', 'Quitar a ' + name);
        b.onclick = () => { state.names.splice(i, 1); save(); renderAll(); drawWheel(); };
        li.append(b);
      }
      li.style.animationDelay = Math.min(i * 25, 300) + 'ms';
      ul.append(li);
    });
    const n = state.names.length;
    $('count').textContent = n ? `${n} · números 1–${n}` : '0';
  }

  function renderPlan() {
    const pl = San.plan(state);
    $('brandTitle').textContent = state.title || 'Mi SAN';
    document.title = (state.title || 'Mi SAN') + ' · Ruleta de turnos';
    $('pot').textContent = pl.count ? San.money(pl.pot) : '—';
    $('first').textContent = pl.first ? San.formatDate(pl.first, 'medium') : '—';
    $('last').textContent = pl.last ? San.formatDate(pl.last, 'medium') : '—';
    return pl;
  }

  function renderResults(pl) {
    const ol = $('results');
    ol.replaceChildren();
    for (const t of pl.turns) {
      const li = document.createElement('li');
      li.className = t.name ? (t.number === lastNew ? 'new' : '') : 'pending';
      const num = document.createElement('span'); num.className = 'num'; num.textContent = t.number;
      const who = document.createElement('span'); who.className = 'who'; who.textContent = t.name || 'Por sortear';
      const time = document.createElement('time'); time.dateTime = t.date; time.textContent = San.formatDate(t.date, 'medium');
      li.append(num, who, time); ol.append(li);
    }
    if (!pl.turns.length) {
      const li = document.createElement('li'); li.className = 'pending';
      li.innerHTML = '<span class="num">?</span><span class="who">Agrega participantes</span><time></time>';
      ol.append(li);
    }
    const n = state.names.length, d = state.results.length;
    $('done').textContent = `${d} de ${n}`;
    $('bar').style.width = n ? (d / n * 100) + '%' : '0';
    $('progressText').textContent = n < 2 ? 'Agrega al menos 2 participantes para empezar.'
      : finished() ? '🎉 ¡Sorteo completo! Descarga el PDF con el calendario.'
      : d ? `Quedan ${n - d} nombres y ${n - d} números por salir.` : `Listo para sortear ${n} turnos.`;
  }

  function renderAll() {
    renderPeople();
    renderResults(renderPlan());
    renderControls();
    $('sound').textContent = state.sound ? '🔊' : '🔇';
    $('sound').setAttribute('aria-pressed', String(state.sound));
  }

  /* ---------------- PDF ---------------- */
  function makePDF() {
    if (!window.jspdf) { alert('No se pudo cargar el generador de PDF. Recarga la página.'); return; }
    const { jsPDF } = window.jspdf;
    const pl = San.plan(state), title = state.title || 'Mi SAN';
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const W = doc.internal.pageSize.getWidth(), M = 40;
    const violet = [42, 26, 110], gold = [255, 185, 50], ink = [30, 24, 60], muted = [110, 104, 140];
    const now = new Date();
    const stamp = `${San.formatDate(San.todayISO(now))}, ${now.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' }).replace(/\s/g, ' ')}`;

    doc.setFillColor(...violet); doc.rect(0, 0, W, 100, 'F');
    doc.setFillColor(...gold); doc.rect(0, 100, W, 5, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(26);
    doc.text(title, M, 50);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(220, 214, 255);
    doc.text('Calendario de pagos quincenales y orden de turnos', M, 72);
    doc.setFontSize(9); doc.text(`Generado: ${stamp}`, W - M, 72, { align: 'right' });

    const boxes = [
      ['Fecha de inicio', San.formatDate(state.start)],
      ['Último pago', San.formatDate(pl.last)],
      ['Participantes', `${pl.count} (números 1 al ${pl.count})`],
      ['Cuota quincenal', San.money(pl.cuota)],
      ['Cada turno recibe', San.money(pl.pot)],
      ['Días de pago', '15 y 30 de cada mes']
    ];
    const bw = (W - 2 * M - 20) / 3, bh = 50;
    boxes.forEach(([label, value], i) => {
      const x = M + (i % 3) * (bw + 10), y = 125 + Math.floor(i / 3) * (bh + 10);
      doc.setFillColor(245, 243, 255); doc.setDrawColor(225, 220, 245); doc.roundedRect(x, y, bw, bh, 8, 8, 'FD');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...muted); doc.text(label, x + 12, y + 18);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...ink); doc.text(value, x + 12, y + 37);
    });

    doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(...ink);
    doc.text('Orden de turnos', M, 262);
    doc.autoTable({
      startY: 272, margin: { left: M, right: M },
      head: [['Turno', 'Participante', 'Fecha en que recibe', 'Monto a recibir']],
      body: pl.turns.map(t => [t.number, t.name || 'Por sortear', San.formatDate(t.date), San.money(pl.pot)]),
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 10.5, cellPadding: 7, textColor: ink, lineColor: [225, 220, 245], lineWidth: 0.6 },
      headStyles: { fillColor: violet, textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [249, 248, 255] },
      columnStyles: { 0: { halign: 'center', fontStyle: 'bold', cellWidth: 50 }, 3: { halign: 'right' } },
      didParseCell: d => { if (d.section === 'body' && d.column.index === 1 && d.cell.raw === 'Por sortear') { d.cell.styles.textColor = muted; d.cell.styles.fontStyle = 'italic'; } }
    });

    let y = doc.lastAutoTable.finalY + 22;
    const H = doc.internal.pageSize.getHeight();
    const notes = [
      `Cada participante aporta ${San.money(pl.cuota)} los días 15 y 30 de cada mes (en febrero, el último día del mes).`,
      `En cada fecha, quien tiene ese turno recibe el total de ${San.money(pl.pot)} (${pl.count} cuotas de ${San.money(pl.cuota)}).`,
      `Turnos asignados por sorteo con ruleta: ${state.results.length} de ${pl.count}. Nombres y números no se repiten.`
    ];
    if (y + 130 > H - 40) { doc.addPage(); y = 60; }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...muted);
    notes.forEach(t => { doc.text(doc.splitTextToSize('• ' + t, W - 2 * M), M, y); y += 15; });
    y += 40;
    doc.setDrawColor(...muted);
    doc.line(M, y, M + 200, y); doc.line(W - M - 200, y, W - M, y);
    doc.text('Organizador(a)', M, y + 14); doc.text('Fecha', W - M - 200, y + 14);

    // Página 2: control de pagos (participante x quincena)
    doc.addPage('letter', 'landscape');
    const W2 = doc.internal.pageSize.getWidth();
    doc.setFillColor(...violet); doc.rect(0, 0, W2, 60, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(18);
    doc.text('Control de pagos quincenales', M, 38);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    doc.text(`${title} · ${San.money(pl.cuota)} por quincena · marca cada casilla al recibir el pago`, W2 - M, 38, { align: 'right' });

    const byName = new Map(state.results.map(r => [r.name, r.number]));
    const people = [...state.names].sort((a, b) => (byName.get(a) || 1e9) - (byName.get(b) || 1e9) || a.localeCompare(b, 'es'));
    doc.autoTable({
      startY: 80, margin: { left: M, right: M },
      head: [['Participante', ...pl.turns.map(t => `${San.formatDate(t.date, 'short')}\n${t.name ? t.name.split(' ')[0] : 'Turno ' + t.number}`)]],
      body: people.map(n => [byName.has(n) ? `${byName.get(n)}. ${n}` : n, ...pl.turns.map(() => '')]),
      foot: [['Total quincena', ...pl.turns.map(() => (pl.pot).toLocaleString('en-US'))]],
      theme: 'grid', horizontalPageBreak: true, horizontalPageBreakRepeat: 0,
      styles: { font: 'helvetica', fontSize: 8, cellPadding: 5, textColor: ink, lineColor: [215, 210, 240], lineWidth: 0.6, halign: 'center', valign: 'middle', minCellHeight: 22 },
      headStyles: { fillColor: violet, textColor: 255, fontStyle: 'bold', fontSize: 7.5 },
      footStyles: { fillColor: [245, 243, 255], textColor: ink, fontStyle: 'bold' },
      columnStyles: { 0: { halign: 'left', fontStyle: 'bold', cellWidth: 130 } },
      didDrawCell: d => {
        if (d.section === 'body' && d.column.index > 0) {
          const s = 10; doc.setDrawColor(150, 140, 190); doc.setLineWidth(0.8);
          doc.rect(d.cell.x + d.cell.width / 2 - s / 2, d.cell.y + d.cell.height / 2 - s / 2, s, s);
        }
      }
    });

    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      const pw = doc.internal.pageSize.getWidth(), ph = doc.internal.pageSize.getHeight();
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...muted);
      doc.text(`${title} · Página ${i} de ${pages}`, pw / 2, ph - 20, { align: 'center' });
    }
    const slug = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mi-san';
    doc.save(`${slug}-calendario.pdf`);
    return doc;
  }

  function whatsapp() {
    const pl = San.plan(state);
    return [`*${state.title || 'Mi SAN'}* · Orden de turnos`,
      `Inicio: ${San.formatDate(state.start)} · Cuota ${San.money(pl.cuota)} los 15 y 30`,
      `Cada turno recibe ${San.money(pl.pot)}`, '',
      ...pl.turns.map(t => `${t.number}. ${t.name || '(por sortear)'} — ${San.formatDate(t.date, 'medium')}`)].join('\n');
  }

  /* ---------------- Eventos ---------------- */
  $('addForm').addEventListener('submit', e => { e.preventDefault(); addText($('nameInput').value); });
  function addText(text) {
    if (started()) return;
    const r = San.addNames(state.names, text);
    if (!r.added.length && !r.skipped.length) return;
    state.names = r.names; save();
    $('error').textContent = r.skipped.length ? `Ya está en la lista: ${r.skipped.join(', ')}. Agrega un apellido o inicial para distinguirlo.` : '';
    $('nameInput').value = ''; $('nameInput').focus();
    renderAll(); drawWheel();
  }
  $('nameInput').addEventListener('paste', e => {
    // Un <input> elimina los saltos de línea: los nombres pegados en lista se agregan directamente.
    const text = (e.clipboardData || window.clipboardData).getData('text');
    if (/[\n,;]/.test(text)) { e.preventDefault(); addText($('nameInput').value + '\n' + text); }
  });
  $('title').addEventListener('input', e => { state.title = San.cleanName(e.target.value).slice(0, 50); save(); renderPlan(); });
  $('cuota').addEventListener('input', e => { const v = Math.max(0, Math.round(+e.target.value || 0)); state.cuota = v; save(); renderResults(renderPlan()); });
  $('start').addEventListener('change', e => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { state.start = e.target.value; save(); renderResults(renderPlan()); } });
  $('spin').addEventListener('click', spin);
  $('mClose').addEventListener('click', closeModal);
  document.addEventListener('keydown', e => {
    if (!$('modal').hidden && (e.key === 'Escape' || e.key === 'Enter')) { e.preventDefault(); closeModal(); }
  });
  $('sound').addEventListener('click', () => { state.sound = !state.sound; save(); renderAll(); });
  $('pdf').addEventListener('click', () => {
    if (state.cuota < 1) { $('cuota').focus(); return alert('Escribe la cuota quincenal.'); }
    if (!finished() && !confirm('Aún faltan turnos por sortear. ¿Descargar el PDF con los turnos pendientes marcados como "Por sortear"?')) return;
    makePDF();
  });
  $('copy').addEventListener('click', async () => {
    const text = whatsapp();
    try { await navigator.clipboard.writeText(text); $('copy').textContent = '✓ Copiado'; }
    catch { prompt('Copia el texto:', text); }
    setTimeout(() => { $('copy').textContent = 'Copiar para WhatsApp'; }, 1800);
  });
  $('restart').addEventListener('click', () => {
    if (!confirm('¿Borrar los turnos sorteados y volver a sortear con los mismos participantes?')) return;
    state.results = []; lastNew = null; save(); renderAll(); drawWheel();
  });
  $('clear').addEventListener('click', () => {
    if (!confirm('¿Empezar un SAN nuevo? Se borrarán participantes y turnos.')) return;
    state = { ...fresh(), sound: state.sound }; lastNew = null; save(); fillInputs(); renderAll(); drawWheel();
  });
  function fillInputs() { $('title').value = state.title; $('cuota').value = state.cuota; $('start').value = state.start; }

  let resizeT;
  addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { placeLights(); drawWheel(); }, 120); });

  fillInputs(); renderAll(); placeLights(); drawWheel();
  if (document.fonts) document.fonts.ready.then(drawWheel);
  window.__miSan = { makePDF, addText, get state() { return state; } };
})();
