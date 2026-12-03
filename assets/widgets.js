// Small drawing helpers and interactive widgets shared by the modules.
// Everything draws on <canvas>; no external libraries.
const KF = (function () {
  const C = { truth: '#0072bd', meas: '#d95319', est: '#3d8f2f', ink: '#1b2430', muted: '#5d6875', rule: '#d9d4c7', gold: '#b9770e' };

  // Seeded random numbers so a widget shows the same "random" draw until asked for a new one.
  function rng(seed) {
    let a = seed >>> 0;
    const u = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const n = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());   // standard normal
    return { uniform: u, normal: n };
  }
  const pdf = (x, s) => Math.exp(-x * x / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));

  // Canvas sized in CSS pixels, sharp on high-DPI screens.
  function setup(canvas, h) {
    const w = canvas.clientWidth || canvas.parentElement.clientWidth || 600;
    h = h || canvas.clientHeight || 300;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.height = h + 'px';
    const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = '13px "Segoe UI", system-ui, sans-serif'; g.lineJoin = 'round';
    return { g, w, h };
  }
  // A plot area with linear axes. Returns mapping functions.
  function axes(g, box, xr, yr, opt) {
    opt = opt || {};
    const X = x => box.x + (x - xr[0]) / (xr[1] - xr[0]) * box.w;
    const Y = y => box.y + box.h - (y - yr[0]) / (yr[1] - yr[0]) * box.h;
    g.save(); g.strokeStyle = C.rule; g.fillStyle = C.muted; g.lineWidth = 1; g.textAlign = 'center'; g.textBaseline = 'top';
    (opt.xt || []).forEach(v => { g.beginPath(); g.moveTo(X(v), box.y); g.lineTo(X(v), box.y + box.h); g.stroke(); g.fillText(String(v), X(v), box.y + box.h + 4); });
    g.textAlign = 'right'; g.textBaseline = 'middle';
    (opt.yt || []).forEach(v => { g.beginPath(); g.moveTo(box.x, Y(v)); g.lineTo(box.x + box.w, Y(v)); g.stroke(); g.fillText(String(v), box.x - 6, Y(v)); });
    g.strokeStyle = C.muted; g.strokeRect(box.x, box.y, box.w, box.h);
    g.textAlign = 'center'; g.textBaseline = 'bottom';
    if (opt.xl) g.fillText(opt.xl, box.x + box.w / 2, box.y + box.h + 36);
    if (opt.yl) { g.save(); g.translate(box.x - 40, box.y + box.h / 2); g.rotate(-Math.PI / 2); g.fillText(opt.yl, 0, 0); g.restore(); }
    if (opt.title) { g.fillStyle = C.ink; g.font = '600 14px "Segoe UI", system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(opt.title, box.x, box.y - 6); }
    g.restore();
    return { X, Y };
  }
  function line(g, xs, ys, m, color, lw, dots) {
    g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = lw || 2; g.beginPath();
    let pen = false;
    xs.forEach((x, i) => { if (ys[i] === null) { pen = false; return; } const px = m.X(x), py = m.Y(ys[i]); if (pen) g.lineTo(px, py); else g.moveTo(px, py); pen = true; });
    g.stroke();
    if (dots) xs.forEach((x, i) => { if (ys[i] === null) return; g.beginPath(); g.arc(m.X(x), m.Y(ys[i]), dots, 0, 7); g.fill(); });
    g.restore();
  }
  function clipTo(g, box) { g.save(); g.beginPath(); g.rect(box.x, box.y, box.w, box.h); g.clip(); }

  // ---- Widget: the bell curve and the 68 / 95 / 99.7 rule --------------------------
  function bell(canvas, slider, out) {
    function draw() {
      const s = parseFloat(slider.value); out.textContent = s.toFixed(1) + ' m';
      const { g, w, h } = setup(canvas, 330);
      const box = { x: 56, y: 26, w: w - 76, h: h - 74 };
      const m = axes(g, box, [-12, 12], [0, 0.42], { xt: [-12, -9, -6, -3, 0, 3, 6, 9, 12], yt: [0, 0.1, 0.2, 0.3, 0.4], xl: 'error [m]', yl: 'probability density' });
      clipTo(g, box);
      [[3, 'rgba(217,83,25,0.13)'], [2, 'rgba(217,83,25,0.20)'], [1, 'rgba(217,83,25,0.32)']].forEach(([k, col]) => {
        g.fillStyle = col; g.beginPath(); g.moveTo(m.X(-k * s), m.Y(0));
        for (let x = -k * s; x <= k * s + 1e-9; x += s / 40) g.lineTo(m.X(x), m.Y(pdf(x, s)));
        g.lineTo(m.X(k * s), m.Y(0)); g.closePath(); g.fill();
      });
      const xs = [], ys = []; for (let x = -12; x <= 12; x += 0.05) { xs.push(x); ys.push(pdf(x, s)); }
      line(g, xs, ys, m, C.meas, 2.5);
      g.restore();
      g.fillStyle = C.ink; g.textAlign = 'center'; g.font = '600 13px "Segoe UI", sans-serif';
      const lab = [[1, '68.3% within ±1σ = ±' + s.toFixed(1) + ' m'], [2, '95.4% within ±2σ = ±' + (2 * s).toFixed(1) + ' m'], [3, '99.7% within ±3σ = ±' + (3 * s).toFixed(1) + ' m']];
      g.textAlign = 'right';
      lab.forEach(([k, t], i) => g.fillText(t, box.x + box.w - 10, box.y + 20 + i * 20));
    }
    slider.addEventListener('input', draw); draw(); return draw;
  }

  // ---- Widget: take readings of a parked sled, one at a time -------------------------
  function draws(canvas, btn1, btn100, btnReset, readout, sigma) {
    let r = rng(7), data = [];
    function draw() {
      const { g, w, h } = setup(canvas, 300);
      const box = { x: 56, y: 26, w: w - 76, h: h - 74 };
      const m = axes(g, box, [-8, 8], [0, 0.26], { xt: [-8, -6, -4, -2, 0, 2, 4, 6, 8], yt: [0, 0.1, 0.2], xl: 'reading [m]   (the sled is parked at 0 m)', yl: 'share of readings' });
      clipTo(g, box);
      const bw = 1, counts = {};
      data.forEach(v => { const b = Math.floor(v / bw); counts[b] = (counts[b] || 0) + 1; });
      g.fillStyle = 'rgba(217,83,25,0.45)';
      Object.keys(counts).forEach(b => { const d = counts[b] / data.length / bw; g.fillRect(m.X(b * bw) + 1, m.Y(d), m.X(bw) - m.X(0) - 2, m.Y(0) - m.Y(d)); });
      if (data.length >= 30) { const xs = [], ys = []; for (let x = -8; x <= 8; x += 0.1) { xs.push(x); ys.push(pdf(x, sigma)); } line(g, xs, ys, m, C.ink, 2); }
      g.strokeStyle = C.truth; g.lineWidth = 2; g.beginPath(); g.moveTo(m.X(0), box.y); g.lineTo(m.X(0), box.y + box.h); g.stroke();
      if (data.length) { const v = data[data.length - 1]; g.fillStyle = C.meas; g.beginPath(); g.arc(m.X(v), box.y + 14, 6, 0, 7); g.fill(); }
      g.restore();
      const n = data.length, mean = n ? data.reduce((a, b) => a + b, 0) / n : 0;
      const sd = n > 1 ? Math.sqrt(data.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (n - 1)) : 0;
      readout.textContent = n ? 'readings: ' + n + '   latest: ' + data[n - 1].toFixed(2) + ' m   average: ' + mean.toFixed(2) + ' m   spread (std): ' + (n > 1 ? sd.toFixed(2) + ' m' : 'n/a') : 'No readings yet. Take one.';
    }
    btn1.onclick = () => { data.push(sigma * r.normal()); draw(); };
    btn100.onclick = () => { for (let i = 0; i < 100; i++) data.push(sigma * r.normal()); draw(); };
    btnReset.onclick = () => { data = []; draw(); };
    draw(); return draw;
  }

  // ---- Widget: truth + noise = measurement -------------------------------------------
  function addNoise(canvas, slider, out, btn) {
    let seed = 3;
    const sig = t => 6 + 10 / (1 + Math.exp(-(t - 5) * 1.2)) + 4 * Math.sin(t * 0.55);   // some smooth "true" signal
    function draw() {
      const s = parseFloat(slider.value); out.textContent = s.toFixed(1) + ' m';
      const { g, w, h } = setup(canvas, 400);
      const r = rng(seed), ts = [], tr = [], nz = [], zs = [];
      for (let t = 0; t <= 12.001; t += 0.2) { ts.push(t); tr.push(sig(t)); const n = s * r.normal(); nz.push(n); zs.push(sig(t) + n); }
      const bh = (h - 96) / 3, xt = [0, 2, 4, 6, 8, 10, 12];
      const b1 = { x: 56, y: 22, w: w - 76, h: bh }, b2 = { x: 56, y: 22 + bh + 26, w: w - 76, h: bh }, b3 = { x: 56, y: 22 + 2 * (bh + 26), w: w - 76, h: bh };
      let m = axes(g, b1, [0, 12], [-5, 35], { yt: [0, 15, 30], title: 'True position' }); clipTo(g, b1); line(g, ts, tr, m, C.truth, 2.5); g.restore();
      m = axes(g, b2, [0, 12], [-20, 20], { yt: [-15, 0, 15], title: '+  noise (one independent draw per sample)' }); clipTo(g, b2); line(g, ts, nz, m, C.muted, 1, 2.5); g.restore();
      m = axes(g, b3, [0, 12], [-5, 35], { xt: xt, yt: [0, 15, 30], title: '=  what the sensor reports', xl: 'time [s]' }); clipTo(g, b3); line(g, ts, tr, m, C.truth, 1.5); line(g, ts, zs, m, C.meas, 1, 3); g.restore();
    }
    slider.addEventListener('input', draw); btn.onclick = () => { seed++; draw(); }; draw(); return draw;
  }

  // ---- Static picture: white noise beside correlated noise ----------------------------
  function whiteVsCorrelated(canvas) {
    const { g, w, h } = setup(canvas, 330);
    const r = rng(11), n = 150, ts = [], a = [], b = []; let x = 0;
    for (let i = 0; i < n; i++) { ts.push(i); a.push(2 * r.normal()); x = 0.96 * x + Math.sqrt(1 - 0.96 * 0.96) * 2 * r.normal(); b.push(x); }
    const bh = (h - 70) / 2;
    const b1 = { x: 56, y: 24, w: w - 76, h: bh }, b2 = { x: 56, y: 24 + bh + 30, w: w - 76, h: bh };
    let m = axes(g, b1, [0, n], [-7, 7], { yt: [-4, 0, 4], title: 'White noise: every sample is a fresh, independent draw' }); clipTo(g, b1); line(g, ts, a, m, C.meas, 1, 2); g.restore();
    m = axes(g, b2, [0, n], [-7, 7], { yt: [-4, 0, 4], title: 'Not white: same overall spread, but each sample remembers the last one' }); clipTo(g, b2); line(g, ts, b, m, C.gold, 1.5, 2); g.restore();
  }

  // ---- Gallery: what each sensor error does to a signal -------------------------------
  function errorGallery(root) {
    const sig = t => Math.sin(t * 1.1) + 0.5 * Math.sin(t * 0.37 + 1);
    const kinds = {
      white: (t, r) => sig(t) + 0.28 * r.normal(),
      bias: t => sig(t) + 0.6,
      drift: t => sig(t) + 0.09 * t - 0.2 + 0.25 * Math.sin(t * 0.23),
      scale: t => 1.45 * sig(t),
      misalign: t => 0.86 * sig(t) + 0.5 * Math.cos(t * 2.3),
      quant: t => Math.round(sig(t) / 0.5) * 0.5,
      latency: t => sig(t - 1.1),
      dropout: t => ((t > 3.2 && t < 5) || (t > 8.3 && t < 9.2)) ? null : sig(t)
    };
    root.querySelectorAll('canvas[data-kind]').forEach(cv => {
      const { g, w, h } = setup(cv, 92), r = rng(5), ts = [], tr = [], ms = [];
      for (let t = 0; t <= 12; t += 0.12) { ts.push(t); tr.push(sig(t)); ms.push(kinds[cv.dataset.kind](t, r)); }
      const m = { X: x => 4 + x / 12 * (w - 8), Y: y => h / 2 - y * (h / 2 - 6) / 2.4 };
      line(g, ts, tr, m, C.truth, 2); line(g, ts, ms, m, C.meas, 1.6);
    });
  }

  // ---- Widget: averaging N readings narrows the bell curve ----------------------------
  function averaging(canvas, slider, out, sigma) {
    function draw() {
      const N = parseInt(slider.value, 10), sN = sigma / Math.sqrt(N);
      out.textContent = 'N = ' + N;
      const { g, w, h } = setup(canvas, 300);
      const box = { x: 56, y: 26, w: w - 76, h: h - 74 };
      const top = Math.min(2.1, pdf(0, sN) * 1.15);
      const m = axes(g, box, [-7, 7], [0, top], { xt: [-6, -4, -2, 0, 2, 4, 6], xl: 'error of the estimate [m]', yl: 'probability density' });
      clipTo(g, box);
      const xs = [], y1 = [], y2 = []; for (let x = -7; x <= 7; x += 0.02) { xs.push(x); y1.push(pdf(x, sigma)); y2.push(pdf(x, sN)); }
      g.fillStyle = 'rgba(61,143,47,0.18)'; g.beginPath(); g.moveTo(m.X(-7), m.Y(0)); xs.forEach((x, i) => g.lineTo(m.X(x), m.Y(y2[i]))); g.lineTo(m.X(7), m.Y(0)); g.fill();
      line(g, xs, y1, m, C.meas, 2.5); line(g, xs, y2, m, C.est, 2.5);
      g.restore();
      g.font = '600 14px "Segoe UI", sans-serif'; g.textAlign = 'right';
      g.fillStyle = C.meas; g.fillText('one reading:  σ = ' + sigma.toFixed(2) + ' m', box.x + box.w - 10, box.y + 20);
      g.fillStyle = C.est; g.fillText('average of ' + N + ':  σ / √N = ' + sN.toFixed(2) + ' m', box.x + box.w - 10, box.y + 42);
    }
    slider.addEventListener('input', draw); draw(); return draw;
  }

  return { bell, draws, addNoise, whiteVsCorrelated, errorGallery, averaging, colors: C };
})();

// ---------------------------------------------------------------------------------
// Module 2 widgets
// ---------------------------------------------------------------------------------
const KF2 = (function () {
  const C = KF.colors;
  const rng = seed => { let a = seed >>> 0; const u = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; return { normal: () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()) }; };
  function setup(canvas, h) {
    const w = canvas.clientWidth || canvas.parentElement.clientWidth || 600, dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.height = h + 'px';
    const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = '13px "Segoe UI", system-ui, sans-serif'; return { g, w, h };
  }
  function frame(g, box, xr, yr, xt, yt, xl, yl) {
    const X = x => box.x + (x - xr[0]) / (xr[1] - xr[0]) * box.w, Y = y => box.y + box.h - (y - yr[0]) / (yr[1] - yr[0]) * box.h;
    g.save(); g.strokeStyle = C.rule; g.fillStyle = C.muted; g.lineWidth = 1;
    g.textAlign = 'center'; g.textBaseline = 'top';
    xt.forEach(v => { g.beginPath(); g.moveTo(X(v), box.y); g.lineTo(X(v), box.y + box.h); g.stroke(); g.fillText(String(v), X(v), box.y + box.h + 4); });
    g.textAlign = 'right'; g.textBaseline = 'middle';
    yt.forEach(v => { g.beginPath(); g.moveTo(box.x, Y(v)); g.lineTo(box.x + box.w, Y(v)); g.stroke(); g.fillText(String(v), box.x - 6, Y(v)); });
    g.strokeStyle = C.muted; g.strokeRect(box.x, box.y, box.w, box.h);
    g.textAlign = 'center'; g.textBaseline = 'bottom';
    if (xl) g.fillText(xl, box.x + box.w / 2, box.y + box.h + 34);
    if (yl) { g.save(); g.translate(box.x - 40, box.y + box.h / 2); g.rotate(-Math.PI / 2); g.fillText(yl, 0, 0); g.restore(); }
    g.restore(); return { X, Y };
  }
  function path(g, xs, ys, m, col, lw, dots) {
    g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = lw; g.beginPath();
    xs.forEach((x, i) => i ? g.lineTo(m.X(x), m.Y(ys[i])) : g.moveTo(m.X(x), m.Y(ys[i]))); g.stroke();
    if (dots) xs.forEach((x, i) => { g.beginPath(); g.arc(m.X(x), m.Y(ys[i]), dots, 0, 7); g.fill(); });
    g.restore();
  }
  function clip(g, b) { g.save(); g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip(); }
  const lp = (z, a) => { const x = [z[0]]; for (let k = 1; k < z.length; k++) x.push(x[k - 1] + a * (z[k] - x[k - 1])); return x; };

  // One step of the update, drawn as a number line: old estimate, new reading, gain slider.
  function oneStep(canvas, slider, out) {
    const old = 40, z = 52;
    function draw() {
      const a = parseFloat(slider.value), nu = old + a * (z - old);
      out.textContent = 'K = ' + a.toFixed(2);
      const { g, w, h } = setup(canvas, 230);
      const x0 = 60, x1 = w - 60, X = v => x0 + (v - 36) / (56 - 36) * (x1 - x0), y = 120;
      g.strokeStyle = C.muted; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
      g.fillStyle = C.muted; g.textAlign = 'center'; g.textBaseline = 'top';
      for (let v = 36; v <= 56; v += 2) { g.fillRect(X(v) - 0.5, y - 5, 1, 10); g.fillText(v + ' m', X(v), y + 10); }
      // residual bracket
      g.strokeStyle = C.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(old), y - 62); g.lineTo(X(z), y - 62); g.stroke();
      g.fillStyle = C.ink; g.textBaseline = 'bottom'; g.font = '600 14px "Segoe UI", sans-serif';
      g.fillText('measurement − prediction = ' + (z - old).toFixed(1) + ' m', (X(old) + X(z)) / 2, y - 66);
      // move arrow
      g.strokeStyle = C.est; g.lineWidth = 4; g.beginPath(); g.moveTo(X(old), y - 28); g.lineTo(X(nu), y - 28); g.stroke();
      g.fillStyle = C.est; g.beginPath(); g.moveTo(X(nu), y - 28); g.lineTo(X(nu) - 10 * Math.sign(nu - old + 1e-9), y - 34); g.lineTo(X(nu) - 10 * Math.sign(nu - old + 1e-9), y - 22); g.fill();
      g.fillText('K × ' + (z - old).toFixed(1) + ' = ' + (nu - old).toFixed(1) + ' m', (X(old) + X(nu)) / 2, y - 34);
      const dot = (v, col, lab, below) => { g.fillStyle = col; g.beginPath(); g.arc(X(v), y, 9, 0, 7); g.fill(); g.textBaseline = 'top'; g.fillText(lab, X(v), y + (below ? 46 : 30)); };
      g.font = '600 14px "Segoe UI", sans-serif';
      dot(old, C.gold, 'previous estimate 40.0 m', true); dot(z, C.meas, 'new reading 52.0 m', true);
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.fillStyle = C.est; g.beginPath(); g.arc(X(nu), y, 8, 0, 7); g.fill(); g.stroke();
      g.fillStyle = C.est; g.textBaseline = 'top'; g.fillText('new estimate ' + nu.toFixed(1) + ' m', X(nu), y + 76);
    }
    slider.addEventListener('input', draw); draw(); return draw;
  }

  // The trade-off on a toy track: rest, then a ramp. Slide alpha, watch lag and noise.
  function tradeoff(canvas, slider, out, btn) {
    let seed = 4;
    const dt = 0.2, n = 76, ts = [], tr = [];
    for (let k = 0; k < n; k++) { const t = k * dt; ts.push(t); tr.push(t < 5 ? 0 : 0.5 * 2 * Math.min(t - 5, 6) ** 2 + (t > 11 ? 12 * (t - 11) : 0)); }
    function draw() {
      const a = parseFloat(slider.value); out.textContent = 'α = ' + a.toFixed(2);
      const r = rng(seed), z = tr.map(v => v + 2 * r.normal()), x = lp(z, a);
      const { g, w, h } = setup(canvas, 330);
      const b = { x: 56, y: 18, w: w - 76, h: h - 70 };
      const m = frame(g, b, [0, 15], [-10, 120], [0, 3, 6, 9, 12, 15], [0, 40, 80, 120], 'time [s]   (sled parked for 5 s, then pushed)', 'position [m]');
      clip(g, b); path(g, ts, tr, m, C.truth, 2); path(g, ts, z, m, C.meas, 0.6, 2.2); path(g, ts, x, m, C.est, 2.6); g.restore();
      let se = 0; x.forEach((v, i) => se += (v - tr[i]) ** 2);
      const restN = ts.filter(t => t < 5).length; let sr = 0; for (let i = 0; i < restN; i++) sr += x[i] ** 2;
      g.font = '600 14px "Segoe UI", sans-serif'; g.textAlign = 'left'; g.fillStyle = C.est;
      g.fillText('RMS error: ' + Math.sqrt(se / n).toFixed(2) + ' m overall,  ' + Math.sqrt(sr / restN).toFixed(2) + ' m while parked', b.x + 10, b.y + 20);
    }
    slider.addEventListener('input', draw); btn.onclick = () => { seed++; draw(); }; draw(); return draw;
  }
  return { oneStep, tradeoff };
})();

// ---------------------------------------------------------------------------------
// Module 3 widgets
// ---------------------------------------------------------------------------------
const KF3 = (function () {
  const C = KF.colors;
  const rng = seed => { let a = seed >>> 0; const u = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; return { normal: () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()) }; };
  function setup(canvas, h) {
    const w = canvas.clientWidth || canvas.parentElement.clientWidth || 600, dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.height = h + 'px';
    const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = '13px "Segoe UI", system-ui, sans-serif'; return { g, w, h };
  }
  function frame(g, box, xr, yr, xt, yt, xl, yl) {
    const X = x => box.x + (x - xr[0]) / (xr[1] - xr[0]) * box.w, Y = y => box.y + box.h - (y - yr[0]) / (yr[1] - yr[0]) * box.h;
    g.save(); g.strokeStyle = C.rule; g.fillStyle = C.muted; g.lineWidth = 1;
    g.textAlign = 'center'; g.textBaseline = 'top';
    xt.forEach(v => { g.beginPath(); g.moveTo(X(v), box.y); g.lineTo(X(v), box.y + box.h); g.stroke(); g.fillText(String(v), X(v), box.y + box.h + 4); });
    g.textAlign = 'right'; g.textBaseline = 'middle';
    yt.forEach(v => { g.beginPath(); g.moveTo(box.x, Y(v)); g.lineTo(box.x + box.w, Y(v)); g.stroke(); g.fillText(String(v), box.x - 6, Y(v)); });
    g.strokeStyle = C.muted; g.strokeRect(box.x, box.y, box.w, box.h);
    g.textAlign = 'center'; g.textBaseline = 'bottom';
    if (xl) g.fillText(xl, box.x + box.w / 2, box.y + box.h + 34);
    if (yl) { g.save(); g.translate(box.x - 42, box.y + box.h / 2); g.rotate(-Math.PI / 2); g.fillText(yl, 0, 0); g.restore(); }
    g.restore(); return { X, Y };
  }
  function clip(g, b) { g.save(); g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip(); }

  // Differencing noisy positions: faster sampling makes the velocity noisier.
  function differencing(canvas, slider, out) {
    const vt = t => t < 2 ? 0 : (t < 6 ? 3 * (t - 2) : 12);          // true velocity [m/s]
    const pt = t => t < 2 ? 0 : (t < 6 ? 1.5 * (t - 2) ** 2 : 24 + 12 * (t - 6));
    function draw() {
      const fs = parseFloat(slider.value), dt = 1 / fs, sig = 2, sv = Math.SQRT2 * sig / dt;
      out.textContent = fs.toFixed(0) + ' Hz';
      const r = rng(9), ts = [], zs = [];
      for (let t = 0; t <= 10 + 1e-9; t += dt) { ts.push(t); zs.push(pt(t) + sig * r.normal()); }
      const { g, w, h } = setup(canvas, 330);
      const b = { x: 60, y: 18, w: w - 80, h: h - 70 };
      const m = frame(g, b, [0, 10], [-60, 70], [0, 2, 4, 6, 8, 10], [-60, -30, 0, 30, 60], 'time [s]', 'velocity [m/s]');
      clip(g, b);
      g.fillStyle = C.meas;
      for (let k = 1; k < ts.length; k++) { const v = (zs[k] - zs[k - 1]) / dt; g.beginPath(); g.arc(m.X(ts[k] - dt / 2), m.Y(v), 2.6, 0, 7); g.fill(); }
      g.strokeStyle = C.truth; g.lineWidth = 2.5; g.beginPath();
      for (let t = 0; t <= 10; t += 0.05) { const p = [m.X(t), m.Y(vt(t))]; t ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke();
      g.restore();
      g.font = '600 14px "Segoe UI", sans-serif'; g.fillStyle = C.ink; g.textAlign = 'left';
      g.fillText('Δt = ' + dt.toFixed(2) + ' s    noise of (zₖ − zₖ₋₁)/Δt:  √2 × 2 m / Δt = ' + sv.toFixed(1) + ' m/s', b.x + 10, b.y + 20);
    }
    slider.addEventListener('input', draw); draw(); return draw;
  }

  // One predict-and-correct step in the position-time plane.
  function oneStep(canvas, slA, slB, outA, outB, readout) {
    const x0 = 100, v0 = 15, dt = 0.2, z = 104.5;
    function draw() {
      const a = parseFloat(slA.value), be = parseFloat(slB.value);
      outA.textContent = 'α = ' + a.toFixed(2); outB.textContent = 'β = ' + be.toFixed(3);
      const xp = x0 + v0 * dt, r = z - xp, x1 = xp + a * r, v1 = v0 + (be / dt) * r;
      const { g, w, h } = setup(canvas, 320);
      const b = { x: 62, y: 16, w: w - 82, h: h - 64 };
      const m = frame(g, b, [-0.05, 0.45], [99, 108], [0, 0.1, 0.2, 0.3, 0.4], [99, 101, 103, 105, 107], 'time [s]', 'position [m]');
      clip(g, b);
      const line = (t0, y0, t1, y1, col, lw, dash) => { g.save(); g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.beginPath(); g.moveTo(m.X(t0), m.Y(y0)); g.lineTo(m.X(t1), m.Y(y1)); g.stroke(); g.restore(); };
      const dot = (t, y, col, rad, ring) => { g.fillStyle = col; g.beginPath(); g.arc(m.X(t), m.Y(y), rad, 0, 7); g.fill(); if (ring) { g.strokeStyle = C.ink; g.lineWidth = 1.5; g.stroke(); } };
      line(0, x0, dt, xp, C.ink, 2, [6, 5]);                          // predict along old velocity
      line(dt, xp, dt, z, C.ink, 1.5, [2, 4]);                         // residual
      line(dt, x1, 2 * dt, x1 + v1 * dt, C.est, 2.5, [6, 5]);          // next prediction with new velocity
      dot(0, x0, C.gold, 8, true);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(m.X(dt) - 7, m.Y(xp) - 7, 14, 14);
      dot(dt, z, C.meas, 7);
      dot(dt, x1, C.est, 8, true);
      g.restore();
      g.font = '600 13px "Segoe UI", sans-serif'; g.textAlign = 'left';
      g.fillStyle = C.gold; g.fillText('previous estimate: 100.0 m at 15.0 m/s', m.X(0) + 12, m.Y(x0) + 18);
      g.fillStyle = C.est;  g.fillText('corrected: ' + x1.toFixed(2) + ' m at ' + v1.toFixed(2) + ' m/s', m.X(dt) + 14, Math.min(m.Y(x1) + 16, m.Y(xp) + 2));
      g.fillStyle = C.ink;  g.fillText('prediction: ' + xp.toFixed(1) + ' m', m.X(dt) + 14, Math.max(m.Y(xp) + 34, m.Y(x1) + 34));
      g.textAlign = 'right';
      g.fillStyle = C.meas; g.fillText('reading: ' + z.toFixed(1) + ' m', m.X(dt) - 14, m.Y(z) + 4);
      readout.innerHTML = 'residual r = 104.5 − ' + xp.toFixed(1) + ' = <b>' + r.toFixed(1) + ' m</b> &nbsp;|&nbsp; position + αr = <b>' + x1.toFixed(2) +
        ' m</b> &nbsp;|&nbsp; velocity + (β/Δt)r = <b>' + v1.toFixed(2) + ' m/s</b>';
    }
    slA.addEventListener('input', draw); slB.addEventListener('input', draw); draw(); return draw;
  }
  return { differencing, oneStep };
})();
