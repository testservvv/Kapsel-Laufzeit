/*
 * niere.js – Kapitel „Nierenkapsel mit Laufzeitglied“.
 *
 * Modell (Zeit in d/c, Weg in d; d = akustisch wirksamer Abstand Membran–Öffnung):
 *   Ebene Welle aus Winkel θ (0° = von vorn). Membranvorderseite F und Öffnung R liegen auf der Achse.
 *   Ankunft vorn        tF = −½·cos θ
 *   Ankunft Öffnung     tR = +½·cos θ
 *   Ankunft hinten      tH = tR + τi          (τi: Laufzeitglied, Niere τi = d/c)
 *   Membranantrieb      Δp(t) = p(t − tF) − p(t − tH)
 *   Tieffrequent ist die Kraft proportional zu Δt = tH − tF = d/c·cos θ + τi.
 */
(function () {
  'use strict';
  const M = window.Mic;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  const PATTERNS = [
    { name: 'Niere', B: 1 },
    { name: 'Superniere', B: 0.577 },
    { name: 'Hyperniere', B: 1 / 3 },
    { name: 'Acht, ohne Laufzeitglied', B: 0 },
  ];
  const SIGMA = 0.12; // Impulsbreite in d/c
  const PERIOD = 8;   // Periode des Dauertons in d/c (λ = 8·d, also ein tiefer Ton)
  const EPS = 0.012;  // Toleranz für „gleichzeitig“

  // B = τi / (d/c)
  const state = { th: 180, mode: 'pulse', B: 1, run: !M.reducedMotion.matches, slow: false, t: -2.4, T0: -2.4, T1: 2.6 };

  const scene = $('#nScene'), sg = scene.getContext('2d');
  const scope = $('#nScope'), og = scope.getContext('2d');

  const cosT = () => Math.cos(M.rad(state.th));
  const sinT = () => Math.sin(M.rad(state.th));
  const tF = () => -0.5 * cosT();
  const tR = () => 0.5 * cosT();
  const tH = () => 0.5 * cosT() + state.B;
  const nullAngle = () => Math.round(Math.acos(-Math.min(1, state.B)) * 180 / Math.PI);

  function sig(t) {
    if (state.mode === 'pulse') {
      const u = t / SIGMA;
      return Math.exp(-0.5 * u * u);
    }
    return Math.sin(2 * Math.PI * t / PERIOD);
  }

  function geom() {
    const W = scene.clientWidth, H = scene.clientHeight, k = 0.42 * Math.min(W, H);
    return { W, H, k, ox: W * 0.42, oy: H * 0.5 };
  }

  /** Start und Ende eines Impulsdurchlaufs */
  function cycle() {
    const { W, H, k, ox, oy } = geom();
    if (!k) return;
    const Lh = Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy)) / k;
    state.T0 = -Lh - 0.1;
    state.T1 = Math.max(Lh + 0.3, Math.max(tF(), tH()) + 1.1);
  }

  // ---------- Szene: Kapsel im Querschnitt ----------
  function drawScene() {
    const { W, H, k, ox, oy } = geom();
    if (!k) return;
    const g = sg, c = cosT(), s = sinT(), n = [s, c], e = [c, -s];
    const t = state.t, pulse = state.mode === 'pulse', B = state.B, ink = M.rgba('ink', 1);
    g.clearRect(0, 0, W, H);

    const L = M.planeWave(g, W, H, ox, oy, n, sd => sig(t - sd / k), 120, 0.5);
    const front = (sd, color, dash) => {
      const px = ox + n[0] * sd * k, py = oy + n[1] * sd * k;
      g.strokeStyle = color;
      g.lineWidth = 1.5;
      g.setLineDash(dash || []);
      M.line(g, px - e[0] * L, py - e[1] * L, px + e[0] * L, py + e[1] * L);
      g.setLineDash([]);
    };
    if (pulse) {
      // Momentaufnahmen der Wellenfront an Membran (Tinte) und Öffnung (violett)
      if (t >= tF()) front(-0.5 * c, M.rgba('ink', 0.5), [6, 5]);
      if (t >= tR()) front(0.5 * c, M.rgba('vio', 0.85), [6, 5]);
      front(t, M.rgba('ink', 0.6));
    } else {
      for (let m = -4; m <= 4; m++) {
        const sd = t - PERIOD / 4 - m * PERIOD;
        if (Math.abs(sd) * k < L) front(sd, M.rgba('ink', 0.3));
      }
    }

    // Geometrie der Kapsel
    const hw = 0.31 * k, top = oy - 0.5 * k, bot = oy + 0.5 * k, w = Math.max(3, 0.05 * k);
    const xa = ox - hw + w, xb = ox + hw - w;
    const gap = top + 0.06 * k;       // Luftspalt hinter der Membran
    const lgBottom = top + 0.48 * k;  // Unterkante des Laufzeitglieds
    const cb = bot - w;               // Innenboden
    const op = 0.1 * k;               // halbe Breite der Öffnung
    const pF = sig(t - tF()), pR = sig(t - tR()), pH = sig(t - tH()), dp = pF - pH;

    // Innenraum: Rückraum mit dem Druck der Öffnung, Laufzeitglied verzögert, Luftspalt mit Druck hinten
    g.fillStyle = M.rgba('bg', 1);
    g.fillRect(xa, top, xb - xa, cb - top);
    g.fillStyle = M.pressureColor(pR, 0.6);
    g.fillRect(xa, lgBottom, xb - xa, cb - lgBottom);
    g.fillStyle = M.pressureColor(pH, 0.6);
    g.fillRect(xa, top, xb - xa, gap - top);
    const hL = lgBottom - gap;
    const lg = g.createLinearGradient(0, lgBottom, 0, gap);
    for (let j = 0; j <= 30; j++) {
      const u = j / 30;
      lg.addColorStop(u, M.pressureColor(B > 0 ? sig(t - tR() - u * B) : pR, 0.6));
    }
    g.fillStyle = lg;
    g.fillRect(xa, gap, xb - xa, hL);
    if (B > 0) {
      // Filz-Schraffur
      g.save();
      g.beginPath();
      g.rect(xa, gap, xb - xa, hL);
      g.clip();
      g.fillStyle = M.rgba('felt', 0.14);
      g.fillRect(xa, gap, xb - xa, hL);
      g.strokeStyle = M.rgba('felt', 0.6);
      g.lineWidth = 1;
      for (let x = xa - hL; x < xb; x += 6) M.line(g, x, lgBottom, x + hL, gap);
      g.restore();
    } else {
      g.strokeStyle = M.rgba('mut', 0.9);
      g.lineWidth = 1;
      g.setLineDash([4, 4]);
      g.strokeRect(xa + 3, gap + 3, xb - xa - 6, hL - 6);
      g.setLineDash([]);
    }
    g.strokeStyle = M.rgba('steel', 1);
    g.lineWidth = 1.5;
    g.setLineDash([3, 3]);
    M.line(g, xa, gap, xb, gap);
    M.line(g, xa, lgBottom, xb, lgBottom);
    g.setLineDash([]);

    // Gehäuse
    g.fillStyle = M.rgba('case', 1);
    g.strokeStyle = M.rgba('steel', 1);
    g.lineWidth = 1;
    const wall = (x, y, ww, hh) => { g.fillRect(x, y, ww, hh); g.strokeRect(x + 0.5, y + 0.5, ww - 1, hh - 1); };
    wall(ox - hw, top - 0.04 * k, w, k + 0.04 * k);
    wall(ox + hw - w, top - 0.04 * k, w, k + 0.04 * k);
    wall(ox - hw, cb, hw - op, w);
    wall(ox + op, cb, hw - op, w);

    // Membran, ausgelenkt um Δp
    const sag = Math.max(-1.6, Math.min(1.6, dp)) * 0.065 * k;
    g.strokeStyle = M.rgba('amb', 1);
    g.lineWidth = Math.max(2.5, 0.026 * k);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(xa, top);
    g.quadraticCurveTo(ox, top + 2 * sag, xb, top);
    g.stroke();

    // Druckpfeile auf Vorder- und Rückseite
    const aL = 0.3 * k, y0 = top - 0.05 * k, y1 = top + 0.08 * k;
    if (Math.abs(pF) > 0.05) {
      const l = aL * Math.min(1, Math.abs(pF));
      if (pF > 0) M.arrow(g, ox, y0 - l, ox, y0, ink); else M.arrow(g, ox, y0, ox, y0 - l, ink);
    }
    if (Math.abs(pH) > 0.05) {
      const l = aL * Math.min(1, Math.abs(pH)), v = M.rgba('vio', 1);
      if (pH > 0) M.arrow(g, ox, y1 + l, ox, y1, v); else M.arrow(g, ox, y1, ox, y1 + l, v);
    }

    // Ankunftsmarken
    const ring = (x, y, te, key) => {
      const a = t - te;
      if (pulse && a >= 0 && a < 0.7) {
        g.strokeStyle = M.rgba(key, 1 - a / 0.7);
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, 5 + a / 0.7 * 0.22 * k, 0, 2 * Math.PI);
        g.stroke();
      }
    };
    ring(ox, top, tF(), 'ink');
    ring(ox, bot, tR(), 'vio');
    ring(ox, top + 0.03 * k, tH(), 'vio');
    g.fillStyle = M.rgba('vio', 1);
    g.beginPath();
    g.arc(ox, bot, 3.5, 0, 2 * Math.PI);
    g.fill();

    // Beschriftung
    const lx = ox + hw + 0.13 * k;
    const lead = (x0, ya, yb, text) => {
      g.strokeStyle = M.rgba('mut', 0.85);
      g.lineWidth = 1;
      M.line(g, x0, ya, lx - 5, yb);
      M.label(g, text, lx, yb, ink);
    };
    lead(ox + hw * 0.5, top, top - 0.13 * k, 'Membran');
    lead(ox + hw * 0.5, (gap + lgBottom) / 2, (gap + lgBottom) / 2, B > 0 ? 'Laufzeitglied' : 'kein Laufzeitglied');
    lead(ox + hw * 0.5, (lgBottom + cb) / 2, (lgBottom + cb) / 2, 'Rückraum');
    lead(ox + op * 0.6, bot, bot + 0.13 * k, 'Öffnung hinten');

    M.source(g, W, H, ox, oy, state.th);
    if (Math.abs(c + B) <= EPS && (!pulse || Math.abs(pF) > 0.2)) M.badge(g, W, 'Δp = 0: Membran bleibt in Ruhe', 10, 10);
  }

  // ---------- Zeitdiagramm ----------
  function scopeMap() {
    const W = scope.clientWidth, pulse = state.mode === 'pulse';
    const t0 = pulse ? -1.6 : 0, t1 = pulse ? 2.6 : 2 * PERIOD, pl = 30, pr = 12;
    return {
      t0, t1,
      X: v => pl + (v - t0) / (t1 - t0) * (W - pl - pr),
      V: x => t0 + (x - pl) / (W - pl - pr) * (t1 - t0),
    };
  }

  /** Zeitpfeil „außen“ bzw. „innen“ über den Kurven */
  function bracket(g, x1, x2, y, dash, text) {
    if (Math.abs(x2 - x1) < 2) return;
    const v = M.rgba('vio', 1), ink = M.rgba('ink', 1), bg = M.rgba('bg', 1);
    g.strokeStyle = v;
    g.fillStyle = v;
    g.lineWidth = 2;
    g.setLineDash(dash);
    M.line(g, x1, y, x2 - Math.sign(x2 - x1) * 6, y);
    g.setLineDash([]);
    M.line(g, x1, y - 5, x1, y + 5);
    M.arrowHead(g, x2, y, x2 > x1 ? 0 : Math.PI, 8);
    g.font = '600 13px Figtree, system-ui, sans-serif';
    const tw = g.measureText(text).width;
    if (Math.abs(x2 - x1) > tw + 22) M.label(g, text, (x1 + x2) / 2, y, ink, 'center', bg);
    else M.label(g, text, Math.max(x1, x2) + 6, y, ink, 'left', bg);
  }

  function drawScope() {
    const W = scope.clientWidth, H = scope.clientHeight;
    if (!W) return;
    const g = og, pulse = state.mode === 'pulse', c = cosT(), B = state.B, dt = c + B, { t0, t1, X } = scopeMap();
    g.clearRect(0, 0, W, H);
    const yT = pulse ? 48 : 16, yAx = H - 26;
    const aTop = yT, aBot = yT + (yAx - yT) * 0.56, bTop = aBot + 12, bBot = yAx - 2;
    const lo = pulse ? -0.2 : -1.15, hi = 1.15;
    const YA = p => aBot - (p - lo) / (hi - lo) * (aBot - aTop);
    const dm = pulse ? 1.15 : 1.6, bm = (bTop + bBot) / 2;
    const YB = d => bm - d / dm * (bBot - bTop) / 2;
    let cur = state.t - tF();
    if (!pulse) cur = ((cur % (2 * PERIOD)) + 2 * PERIOD) % (2 * PERIOD);
    const xc = Math.max(0, Math.min(W, X(cur)));

    g.strokeStyle = M.rgba('rule', 1);
    g.lineWidth = 1;
    M.line(g, 30, YA(0), W - 12, YA(0));
    M.line(g, 30, bm, W - 12, bm);

    const fFront = v => sig(v), fOpen = v => sig(v - c), fBack = v => sig(v - c - B), fDiff = v => sig(v) - sig(v - c - B);
    const N = Math.max(160, Math.round(W * 1.5));
    const path = (f, Y) => {
      g.beginPath();
      for (let i = 0; i <= N; i++) {
        const v = t0 + (t1 - t0) * i / N, x = X(v), y = Y(f(v));
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
    };
    // bis zum Cursor kräftig, danach blass
    const trace = (f, Y, key, width, dash) => {
      g.setLineDash(dash || []);
      g.lineWidth = width;
      g.strokeStyle = M.rgba(key, 0.25);
      path(f, Y);
      g.stroke();
      g.save();
      g.beginPath();
      g.rect(0, 0, xc, H);
      g.clip();
      g.strokeStyle = M.rgba(key, 1);
      path(f, Y);
      g.stroke();
      g.restore();
      g.setLineDash([]);
    };
    path(fDiff, YB);
    g.lineTo(X(t1), bm);
    g.lineTo(X(t0), bm);
    g.closePath();
    g.fillStyle = M.rgba('amb', 0.2);
    g.fill();

    if (pulse) {
      const r1 = 14, r2 = 33;
      g.setLineDash([2, 3]);
      g.lineWidth = 1;
      g.strokeStyle = M.rgba('ink', 0.45);
      M.line(g, X(0), r1, X(0), bBot);
      g.strokeStyle = M.rgba('vio', 0.55);
      M.line(g, X(c), r1, X(c), aBot);
      M.line(g, X(dt), r2, X(dt), bBot);
      g.setLineDash([]);
      bracket(g, X(0), X(c), r1, [6, 4], 'außen');
      bracket(g, X(c), X(dt), r2, [], 'innen');
    }
    trace(fDiff, YB, 'amb', 2);
    trace(fOpen, YA, 'vio', 1.6, [5, 4]);
    trace(fBack, YA, 'vio', 3);
    trace(fFront, YA, 'ink', 1.8);

    const mu = M.rgba('mut', 1);
    const vLabel = (text, yc) => {
      g.save();
      g.translate(14, yc);
      g.rotate(-Math.PI / 2);
      g.font = '600 13px Figtree, system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = mu;
      g.fillText(text, 0, 0);
      g.restore();
    };
    vLabel('Druck', (aTop + aBot) / 2);
    vLabel('Δp', bm);

    g.font = '500 13px Figtree, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = mu;
    g.strokeStyle = M.rgba('rule', 1);
    g.lineWidth = 1;
    const ticks = pulse ? [[-1, '−d/c'], [0, '0'], [1, 'd/c'], [2, '2·d/c']] : [[0, '0'], [PERIOD, 'T'], [2 * PERIOD, '2T']];
    for (const [v, l] of ticks) {
      const x = X(v);
      M.line(g, x, yAx, x, yAx + 4);
      g.fillText(l, Math.min(W - 22, Math.max(16, x)), H - 7);
    }
    if (cur >= t0 && cur <= t1) {
      g.strokeStyle = M.rgba('ink', 0.7);
      g.lineWidth = 1.25;
      M.line(g, xc, aTop - 6, xc, bBot);
    }
  }

  // ---------- Bildunterschrift ----------
  let lastCaption = '';
  function caption() {
    const c = cosT(), B = state.B, dt = c + B, th = state.th;
    const r = Math.abs(dt) / (1 + B), pct = Math.round(r * 100), db = r > 0.005 ? M.dB(r) + ' dB' : '';
    const eR = Math.abs(c) <= EPS ? 0 : c, eH = Math.abs(dt) <= EPS ? 0 : dt;
    let h;
    if (state.mode === 'sine') {
      h = eH === 0
        ? 'Vorn und hinten liegt in jedem Moment <b>derselbe Druck</b> an, über und unter der Membran dieselbe Farbe. Die Kräfte heben sich auf: <b>Auslöschung</b>.'
        : `Hinten kommt jede Welle ${M.fmt(Math.abs(dt))} · d/c ${dt > 0 ? 'später' : 'früher'} an als vorn. Die Druckdifferenz bewegt die Membran${dt < 0 ? ', gegenphasig' : ''}.`;
    } else {
      const tp = state.t - tF(), a = tp >= -1e-9, b = tp >= eR - 1e-9, hh = tp >= eH - 1e-9;
      if (!a && !b) h = `Ein Schallimpuls aus ${th}° läuft auf die Kapsel zu.`;
      else if (a && !b) h = `Der Impuls trifft zuerst die <b>Vorderseite</b> der Membran. Bis zur Öffnung braucht er außen noch ${M.fmt(c)} · d/c.`;
      else if (!a && !hh) h = `Zuerst erreicht er die <b>Öffnung hinten</b>. Außen fehlen ihm noch ${M.fmt(-c)} · d/c bis vorn, innen bremst ihn das Laufzeitglied ${M.fmt(B)} · d/c.`;
      else if (!a) h = `Hinten ist er schon ${M.fmt(-dt)} · d/c <b>vor</b> der Vorderseite da und drückt die Membran nach außen.`;
      else if (!hh) {
        h = eR === 0
          ? 'Vorderseite und Öffnung werden <b>gleichzeitig</b> getroffen. Nur das Laufzeitglied verzögert den Weg nach hinten.'
          : c > 0
            ? `Jetzt ist die <b>Öffnung</b> erreicht. Das Laufzeitglied hält ihn noch ${M.fmt(B)} · d/c zurück.`
            : `Vorn ist er angekommen, hinten steckt er noch im Laufzeitglied: ${M.fmt(dt)} · d/c Rückstand.`;
      } else {
        h = eH === 0
          ? '<b>Gleichzeitig</b> vorn und hinten: gleicher Druck auf beiden Seiten, keine Kraft auf die Membran. <b>Auslöschung.</b>'
          : dt > 0
            ? `Die <b>Rückseite</b> folgt ${M.fmt(dt)} · d/c nach der Vorderseite. Dieser Versatz bewegt die Membran: ${pct} % (${db}).`
            : `Vorn kommt er ${M.fmt(-dt)} · d/c später an. Ergebnis: gegenphasiges Signal, ${pct} % (${db}).`;
      }
    }
    if (h !== lastCaption) {
      $('#nCap').innerHTML = h;
      lastCaption = h;
    }
  }

  // ---------- Bausteine: Wegunterschied und Polardiagramm ----------
  const f1 = v => v.toFixed(1);

  function drawGeo() {
    const c = cosT(), s = sinT(), n = [s, c], e = [c, -s], F = [150, 50], R = [150, 130], D = 80, L = 170;
    const wl = (P, key) => `<line x1="${f1(P[0] - e[0] * L)}" y1="${f1(P[1] - e[1] * L)}" x2="${f1(P[0] + e[0] * L)}" y2="${f1(P[1] + e[1] * L)}" style="stroke:var(--${key})" stroke-width="1.5" stroke-dasharray="6 5"/>`;
    let h = '<line x1="150" y1="50" x2="150" y2="130" style="stroke:var(--mut)" stroke-width="1.5" stroke-dasharray="2 3"/>' + wl(F, 'ink') + wl(R, 'vio');
    const first = c >= 0 ? F : R, len = D * Math.abs(c);
    if (len > 4) {
      const A = [first[0] + n[0] * len, first[1] + n[1] * len], hb = [A[0] - n[0] * 10, A[1] - n[1] * 10];
      h += `<line x1="${f1(first[0])}" y1="${f1(first[1])}" x2="${f1(hb[0])}" y2="${f1(hb[1])}" style="stroke:var(--vio)" stroke-width="3"/>`;
      h += `<path d="M${f1(A[0])} ${f1(A[1])}L${f1(hb[0] + e[0] * 5.5)} ${f1(hb[1] + e[1] * 5.5)}L${f1(hb[0] - e[0] * 5.5)} ${f1(hb[1] - e[1] * 5.5)}Z" style="fill:var(--vio)"/>`;
      const e2 = e[0] > 0.05 ? e : (e[0] < -0.05 ? [-e[0], -e[1]] : [1, 0]);
      const Mx = first[0] + n[0] * len / 2 + e2[0] * 14, My = first[1] + n[1] * len / 2 + e2[1] * 14;
      h += `<text x="${f1(Mx)}" y="${f1(My + 4)}">${M.fmt(Math.abs(c))} · d</text>`;
    }
    h += '<circle cx="150" cy="50" r="5" style="fill:var(--amb)"/><circle cx="150" cy="130" r="5" style="fill:var(--vio)"/>';
    h += '<text x="160" y="40">Membran</text><text x="160" y="152">Öffnung</text><text x="140" y="94" text-anchor="end">d</text>';
    const O = [36, 34];
    h += `<line x1="${f1(O[0] - n[0] * 14)}" y1="${f1(O[1] - n[1] * 14)}" x2="${f1(O[0] + n[0] * 8)}" y2="${f1(O[1] + n[1] * 8)}" style="stroke:var(--ink)" stroke-width="2"/>`;
    h += `<path d="M${f1(O[0] + n[0] * 16)} ${f1(O[1] + n[1] * 16)}L${f1(O[0] + n[0] * 6 + e[0] * 5)} ${f1(O[1] + n[1] * 6 + e[1] * 5)}L${f1(O[0] + n[0] * 6 - e[0] * 5)} ${f1(O[1] + n[1] * 6 - e[1] * 5)}Z" style="fill:var(--ink)"/>`;
    h += '<text x="36" y="70" text-anchor="middle">Schall</text>';
    $('#nGeo').innerHTML = h;
    $('#nGeoTxt').textContent = Math.abs(c) <= EPS
      ? `Bei ${state.th}° erreicht die Welle Membran und Öffnung gleichzeitig.`
      : c > 0
        ? `Bei ${state.th}° erreicht die Welle die Öffnung ${M.fmt(c)} · d/c nach der Membran.`
        : `Bei ${state.th}° ist die Öffnung ${M.fmt(-c)} · d/c vor der Membran dran.`;
  }

  function drawPolar() {
    const B = state.B, R = 92, O = 120, ph0 = B >= 1 ? Math.PI : Math.acos(-B);
    const pt = f => { const r = Math.abs(B + Math.cos(f)) / (1 + B) * R; return [O - r * Math.sin(f), O - r * Math.cos(f)]; };
    const lobe = (a, b) => {
      let d = '';
      for (let i = 0; i <= 144; i++) { const p = pt(a + (b - a) * i / 144); d += (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1]); }
      return d + 'Z';
    };
    const th = M.rad(state.th), pm = pt(th), frontLobe = B + Math.cos(th) >= -1e-9;
    let h = `<circle cx="${O}" cy="${O}" r="${R}" class="gl"/><circle cx="${O}" cy="${O}" r="${R / 2}" class="gl"/>`;
    h += `<line x1="${O}" y1="${O - R}" x2="${O}" y2="${O + R}" class="gl"/><line x1="${O - R}" y1="${O}" x2="${O + R}" y2="${O}" class="gl"/>`;
    h += `<path d="${lobe(-ph0, ph0)}" class="lf"/>`;
    if (B < 1) h += `<path d="${lobe(ph0, 2 * Math.PI - ph0)}" class="lr"/>`;
    for (const f of [ph0, -ph0]) h += `<line x1="${O}" y1="${O}" x2="${f1(O - R * Math.sin(f))}" y2="${f1(O - R * Math.cos(f))}" class="nl"/>`;
    h += `<line x1="${O}" y1="${O}" x2="${f1(pm[0])}" y2="${f1(pm[1])}" style="stroke:var(--ink)" stroke-width="1.5"/>`;
    h += `<circle cx="${f1(pm[0])}" cy="${f1(pm[1])}" r="6" style="fill:var(${frontLobe ? '--amb' : '--blue'});stroke:var(--ink)" stroke-width="1.5"/>`;
    h += `<text x="${O}" y="16" text-anchor="middle">0°</text><text x="${O}" y="238" text-anchor="middle">180°</text><text x="4" y="${O - 8}">90°</text><text x="${O + 40}" y="${O + 62}">−6 dB</text>`;
    $('#nPol').innerHTML = h;
    const r = Math.abs(B + Math.cos(th)) / (1 + B);
    $('#nPolTxt').textContent = `Bei ${state.th}°: ` + (r < 0.005 ? '0 %, Auslöschung' : `${Math.round(r * 100)} % · ${M.dB(r)} dB` + (frontLobe ? '' : ' · gegenphasig'));
  }

  // ---------- Zustand ändern ----------
  function update() {
    const c = cosT(), B = state.B, dt = c + B, r = Math.abs(dt) / (1 + B), zero = Math.abs(dt) <= EPS;
    $('#nAng').value = state.th;
    $('#nAngOut').textContent = state.th + '°';
    $$('#nAngChips .chip').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.a === state.th)));
    $('#nPulse').setAttribute('aria-pressed', String(state.mode === 'pulse'));
    $('#nSine').setAttribute('aria-pressed', String(state.mode === 'sine'));
    $('#nVA').textContent = M.fmt(c, 2, true) + ' · d/c';
    $('#nVI').textContent = M.fmt(B, 2, true) + ' · d/c';
    $('#nVD').textContent = M.fmt(zero ? 0 : dt, 2, true) + ' · d/c';
    const vm = $('#nVM');
    vm.textContent = zero ? '0 % · Auslöschung' : `${Math.round(r * 100)} % · ${M.dB(r)} dB` + (dt < 0 ? ' · gegenphasig' : '');
    vm.classList.toggle('hit', zero);
    $$('#nPats .chip').forEach(b => b.setAttribute('aria-pressed', String(PATTERNS[+b.dataset.i].B === B)));
    $('#nNull').textContent = nullAngle() + '°';
    drawGeo();
    drawPolar();
    cycle();
  }

  function restart() {
    update();
    if (state.mode === 'pulse') state.t = state.run ? state.T0 : Math.max(tF(), tH());
    else state.t = 0;
  }

  // ---------- Bedienung ----------
  $$('#nAngChips .chip').forEach(b => b.addEventListener('click', () => { state.th = +b.dataset.a; restart(); }));
  $('#nAng').addEventListener('input', ev => { state.th = +ev.target.value; update(); });
  $('#nAng').addEventListener('change', () => restart());
  $('#nPulse').addEventListener('click', () => { state.mode = 'pulse'; restart(); });
  $('#nSine').addEventListener('click', () => { state.mode = 'sine'; restart(); });
  $('#nPlay').addEventListener('click', () => {
    state.run = !state.run;
    if (state.run && state.mode === 'pulse' && state.t >= state.T1 - 0.05) state.t = state.T0;
    M.setPlayIcon($('#nPlay'), state.run);
  });
  $('#nSlow').addEventListener('click', ev => {
    state.slow = !state.slow;
    ev.currentTarget.setAttribute('aria-pressed', String(state.slow));
  });
  $('#nPats').innerHTML = PATTERNS.map((p, i) => `<button class="chip" data-i="${i}" aria-pressed="false">${p.name}</button>`).join('');
  $$('#nPats .chip').forEach(b => b.addEventListener('click', () => { state.B = PATTERNS[+b.dataset.i].B; restart(); }));
  $('#nToNull').addEventListener('click', () => {
    state.th = nullAngle();
    restart();
    $('#nStage').scrollIntoView({ behavior: M.reducedMotion.matches ? 'auto' : 'smooth', block: 'center' });
  });

  // Zeit im Diagramm von Hand steuern
  M.scrubber(scope,
    () => { if (state.run) { state.run = false; M.setPlayIcon($('#nPlay'), false); } },
    ev => {
      const r = scope.getBoundingClientRect(), { t0, t1, V } = scopeMap();
      state.t = Math.max(t0, Math.min(t1, V(ev.clientX - r.left))) + tF();
    });

  const ro = new ResizeObserver(() => { M.fitCanvas(scene, sg); M.fitCanvas(scope, og); cycle(); });
  ro.observe(scene);
  ro.observe(scope);

  M.animate($('#nLab'), dt => {
    if (state.run) {
      let f = state.mode === 'sine' ? 1.8 : 0.8;
      if (state.mode === 'pulse') {
        // kurz langsamer, wenn der Impuls vorn, an der Öffnung oder hinten ankommt
        let m = 0;
        for (const te of [tF(), tR(), tH()]) { const u = (state.t - te) / 0.2; m = Math.max(m, Math.exp(-u * u)); }
        f *= 1 - 0.6 * m;
      }
      state.t += dt * f * (state.slow ? 0.35 : 1);
      if (state.mode === 'pulse' && state.t > state.T1) state.t = state.T0;
      if (state.mode === 'sine' && state.t > 2 * PERIOD) state.t -= 2 * PERIOD;
    }
    drawScene();
    drawScope();
    caption();
  });

  M.setPlayIcon($('#nPlay'), state.run);
  restart();
})();
