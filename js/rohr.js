/*
 * rohr.js – Kapitel „Interferenzrohr-Mikrofon“.
 *
 * Modell (Weg in Rohrlängen L, Zeit in L/c):
 *   N = 24 Einlässe bei x_i = i/N vor der Kapsel (23 Schlitze, i = N ist die vordere Öffnung).
 *   Teilwelle i ist außen um x_i·cos θ früher dran und braucht innen x_i bis zur Kapsel,
 *   kommt also um t_i = x_i·(1 − cos θ) verzögert an.
 *   Signal an der Kapsel:  p(t) = (1/N)·Σ s(t − t_i)
 *   Rohrfaktor:            R = |Σ exp(−j·2π·(L/λ)·t_i)| / N
 *   Alle Teilwellen laufen ohne Verluste und Reflexionen zur Kapsel; Beugung am Rohr wird vernachlässigt.
 */
(function () {
  'use strict';
  const M = window.Mic;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  const SOUND = 343;          // Schallgeschwindigkeit in m/s (20 °C)
  const N = 24;               // Einlässe
  const XS = Array.from({ length: N }, (_, i) => (i + 1) / N);
  const SIGMA = 0.035;        // Impulsbreite in L/c
  const F_MIN = 100, F_MAX = 8000;
  const SUPER = 0.577;        // Kapsel hinter dem Rohr: Superniere (τi / (d/c))

  const state = { th: 90, f: 2000, L: 0.25, mode: 'sine', run: !M.reducedMotion.matches, slow: false, tau: 0, T0: -1.5, T1: 3 };

  const scene = $('#rScene'), sg = scene.getContext('2d');
  const svgPh = $('#rPhasor'), svgPol = $('#rPolar'), svgFr = $('#rFreqChart');

  const q = () => state.L * state.f / SOUND;             // Rohrlänge in Wellenlängen
  const spread = th => 1 - Math.cos(M.rad(th));         // (1 − cos θ)
  const delays = () => XS.map(x => x * spread(state.th));
  const fLow = () => SOUND / (2 * state.L);             // erste Nullstelle erreicht 180°
  const toDb = r => 20 * Math.log10(Math.max(r, 1e-6));
  const sliderToF = v => F_MIN * Math.pow(F_MAX / F_MIN, v / 1000);
  const fToSlider = f => Math.round(1000 * Math.log(f / F_MIN) / Math.log(F_MAX / F_MIN));
  const fmtFreq = f => (f < 1000 ? Math.round(f / 10) * 10 + ' Hz' : M.fmt(f / 1000, 1) + ' kHz');
  const fmtMs = s => M.fmt(s * 1000, 2) + ' ms';
  const f1 = v => v.toFixed(1);

  function sig(tau) {
    if (state.mode === 'pulse') {
      const u = tau / SIGMA;
      return Math.exp(-0.5 * u * u);
    }
    return Math.cos(2 * Math.PI * q() * tau);
  }

  /** Betrag der Summe aller Teilwellen für Winkel (rad) und Rohrlänge in Wellenlängen */
  function tubeFactor(thRad, qq) {
    const k = 2 * Math.PI * qq * (1 - Math.cos(thRad));
    let re = 0, im = 0;
    for (const x of XS) { re += Math.cos(k * x); im -= Math.sin(k * x); }
    return Math.hypot(re, im) / N;
  }
  const capsuleFactor = thRad => Math.abs(SUPER + Math.cos(thRad)) / (1 + SUPER);

  /** Winkel, bei dem das Rohr 6 dB dämpft; null, wenn es so weit gar nicht dämpft */
  function beamHalf() {
    const qq = q();
    for (let a = 0; a <= 180; a += 0.5) if (tubeFactor(M.rad(a), qq) < 0.5) return Math.round(a);
    return null;
  }

  // ---------- Szene: Rohr im Längsschnitt ----------
  function geom() {
    const W = scene.clientWidth, H = scene.clientHeight;
    const Lpx = Math.min(0.56 * H, 1.3 * W);
    const top = 0.17 * H, cap = top + Lpx;
    return { W, H, Lpx, top, cap, ox: 0.4 * W, tw: Math.max(6, Math.min(13, 0.032 * W)) };
  }

  function cycle() {
    const { W, H, Lpx, cap, ox } = geom();
    if (!Lpx) return;
    const Lh = Math.hypot(Math.max(ox, W - ox), Math.max(cap, H - cap)) / Lpx;
    state.T0 = -Lh - 0.1;
    state.T1 = Math.max(Lh + 0.2, Math.max(...delays()) + 0.9);
  }

  /** Druck im Rohr im Abstand x (in L) vor der Kapsel: alle Teilwellen, die weiter vorn eingetreten sind */
  function insidePressure(x, tau, c) {
    let sum = 0;
    for (const xi of XS) if (xi >= x - 1e-9) sum += sig(tau + xi * c - xi + x);
    return sum / N;
  }

  function capsuleSignal(tau, ds) {
    let sum = 0;
    for (const d of ds) sum += sig(tau - d);
    return sum / N;
  }

  function drawScene() {
    const { W, H, Lpx, top, cap, ox, tw } = geom();
    if (!Lpx) return;
    const g = sg, th = M.rad(state.th), c = Math.cos(th), s = Math.sin(th), n = [s, c], e = [c, -s];
    const tau = state.tau, pulse = state.mode === 'pulse', ink = M.rgba('ink', 1), ds = delays();
    g.clearRect(0, 0, W, H);

    // Schallfeld außen, Bezugspunkt ist die Rohrmündung an der Kapsel
    const L = M.planeWave(g, W, H, ox, cap, n, sd => sig(tau - sd / Lpx), 220, 0.5);
    const front = (sd, color) => {
      const px = ox + n[0] * sd * Lpx, py = cap + n[1] * sd * Lpx;
      g.strokeStyle = color;
      g.lineWidth = 1.5;
      M.line(g, px - e[0] * L, py - e[1] * L, px + e[0] * L, py + e[1] * L);
    };
    if (pulse) front(tau, M.rgba('ink', 0.6));
    else {
      const per = 1 / q(), R = L / Lpx;
      for (let m = Math.ceil((tau - R) / per); m <= Math.floor((tau + R) / per); m++) front(tau - m * per, M.rgba('ink', 0.22));
    }

    // Rohr innen: Summe der Teilwellen
    const x0 = ox - tw, x1 = ox + tw, wall = 3;
    g.fillStyle = M.rgba('bg', 1);
    g.fillRect(x0, top, x1 - x0, cap - top);
    const gr = g.createLinearGradient(0, top, 0, cap);
    for (let j = 0; j <= 120; j++) {
      const u = j / 120, p = insidePressure(1 - u, tau, c);
      // leicht gestaucht, damit auch einzelne Teilwellen (1/N) sichtbar bleiben
      gr.addColorStop(u, M.pressureColor(Math.sign(p) * Math.pow(Math.abs(p), 0.6), 0.8));
    }
    g.fillStyle = gr;
    g.fillRect(x0, top, x1 - x0, cap - top);

    // Rohrwände mit bedämpften Schlitzen
    const slotH = Math.max(3, 0.45 * Lpx / N);
    g.fillStyle = M.rgba('steel', 1);
    g.fillRect(x0 - wall, top, wall, cap - top);
    g.fillRect(x1, top, wall, cap - top);
    for (let i = 1; i < N; i++) {
      const y = cap - (i / N) * Lpx - slotH / 2;
      for (const x of [x0 - wall, x1]) {
        g.fillStyle = M.rgba('bg', 1);
        g.fillRect(x, y, wall, slotH);
        g.fillStyle = M.rgba('felt', 0.7);
        g.fillRect(x, y, wall, slotH);
      }
    }

    // Kapsel mit Membran
    const cw = 2.4 * tw, ch = 0.09 * H;
    g.fillStyle = M.rgba('case', 1);
    g.strokeStyle = M.rgba('steel', 1);
    g.lineWidth = 1.2;
    g.beginPath();
    g.roundRect(ox - cw, cap, 2 * cw, ch, [2, 2, 8, 8]);
    g.fill();
    g.stroke();
    const pc = capsuleSignal(tau, ds);
    const sag = Math.max(-1, Math.min(1, pc)) * 0.025 * H;
    g.strokeStyle = M.rgba('amb', 1);
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ox - cw + 5, cap + 4);
    g.quadraticCurveTo(ox, cap + 4 + 2 * sag, ox + cw - 5, cap + 4);
    g.stroke();

    // Beschriftung
    const lx = ox + cw + 16;
    const lead = (xa, ya, yb, text) => {
      g.strokeStyle = M.rgba('mut', 0.85);
      g.lineWidth = 1;
      M.line(g, xa, ya, lx - 5, yb);
      M.label(g, text, lx, yb, ink);
    };
    lead(x1 + wall + 1, top + 1, top, 'vordere Öffnung');
    const ys = cap - (15 / N) * Lpx;
    lead(x1 + wall + 1, ys, ys, 'Schlitze, bedämpft');
    lead(ox + cw, cap + ch / 2, cap + ch / 2, 'Kapsel');

    M.source(g, W, H, ox, (top + cap) / 2, state.th);
    if (!pulse) M.badge(g, W, 'Pegel gegen 0°: ' + M.dB(tubeFactor(th, q())) + ' dB', -10, 10);

    // kleines Oszillogramm: Signal an der Kapsel, gestrichelt der Pegel von vorn
    const bw = Math.min(180, W - lx + 4), bh = 58, bx = W - bw - 10, by = H - bh - 10;
    g.fillStyle = M.rgba('pan', 0.92);
    g.strokeStyle = M.rgba('rule', 1);
    g.lineWidth = 1;
    g.beginPath();
    g.roundRect(bx, by, bw, bh, 8);
    g.fill();
    g.stroke();
    const t0 = pulse ? -0.25 : 0, span = pulse ? 2.5 : 2 / q();
    const cur = pulse ? tau : ((tau % span) + span) % span;
    const X = v => bx + 8 + (v - t0) / span * (bw - 16);
    const Y = pulse ? p => by + bh - 8 - p * (bh - 30) : p => by + 34 - p * (bh - 40) / 2;
    g.setLineDash([3, 3]);
    g.strokeStyle = M.rgba('mut', 0.7);
    M.line(g, bx + 8, Y(1), bx + bw - 8, Y(1));
    if (!pulse) M.line(g, bx + 8, Y(-1), bx + bw - 8, Y(-1));
    g.setLineDash([]);
    const tracePath = () => {
      g.beginPath();
      for (let i = 0; i <= 140; i++) {
        const v = t0 + span * i / 140, x = X(v), y = Y(capsuleSignal(v, ds));
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
    };
    g.lineWidth = 2;
    g.strokeStyle = M.rgba('amb', 0.3);
    tracePath();
    g.stroke();
    g.save();
    g.beginPath();
    g.rect(bx, by, Math.max(0, Math.min(bw, X(cur) - bx)), bh);
    g.clip();
    g.strokeStyle = M.rgba('amb', 1);
    tracePath();
    g.stroke();
    g.restore();
    M.label(g, 'an der Kapsel', bx + 8, by + 11, M.rgba('mut', 1), 'left', M.rgba('pan', 0.92));
  }

  // ---------- Bildunterschrift ----------
  let lastCaption = '';
  function caption() {
    const th = state.th, sp = state.L * spread(th) / SOUND, T = 1 / state.f, r = tubeFactor(M.rad(th), q());
    let h;
    if (state.mode === 'pulse') {
      h = th < 1
        ? 'Von vorn laufen alle Teilimpulse innen im <b>Gleichschritt</b> mit der Welle außen. Sie erreichen die Kapsel zur selben Zeit, als ein starker Impuls.'
        : `Aus ${th}° erreicht der Impuls die Schlitze nacheinander. An der Kapsel kommt statt eines Impulses eine <b>${fmtMs(sp)} lange Folge</b> kleiner Impulse an: Tiefe Frequenzen bleiben erhalten, hohe löschen sich aus.`;
    } else if (th < 1) {
      h = 'Von vorn laufen alle Teilwellen innen im <b>Gleichschritt</b> mit der Welle außen. Sie kommen gleichphasig an der Kapsel an und addieren sich voll.';
    } else {
      const turns = sp / T;
      const verdict = turns < 0.3 ? `Sie bleiben fast gleichphasig, das Rohr dämpft kaum (${M.dB(r)} dB).`
        : turns < 0.8 ? `Sie löschen sich teilweise aus: ${M.dB(r)} dB.`
          : `Sie löschen sich weitgehend aus: <b>${M.dB(r)} dB</b>.`;
      h = `Aus ${th}° kommen die ${N} Teilwellen über ${fmtMs(sp)} verteilt an, das sind ${M.fmt(turns, 2)} Perioden bei ${fmtFreq(state.f)}. ${verdict}`;
    }
    if (h !== lastCaption) {
      $('#rCap').innerHTML = h;
      lastCaption = h;
    }
  }

  // ---------- Zeigerdiagramm mit Laufzeitspreizung ----------
  function arrowSvg(x1, y1, x2, y2, color, width, head, opacity = 1) {
    const a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1), hh = Math.min(head, len * 0.6);
    const bx = x2 - Math.cos(a) * hh * 0.8, by = y2 - Math.sin(a) * hh * 0.8;
    const p1 = [x2 - Math.cos(a - 0.45) * hh, y2 - Math.sin(a - 0.45) * hh];
    const p2 = [x2 - Math.cos(a + 0.45) * hh, y2 - Math.sin(a + 0.45) * hh];
    return `<g style="opacity:${opacity}"><line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(bx)}" y2="${f1(by)}" style="stroke:${color}" stroke-width="${width}" stroke-linecap="round"/>` +
      `<path d="M${f1(x2)} ${f1(y2)}L${f1(p1[0])} ${f1(p1[1])}L${f1(p2[0])} ${f1(p2[1])}Z" style="fill:${color}"/></g>`;
  }

  function drawPhasor() {
    const W = svgPh.clientWidth, H = svgPh.clientHeight;
    if (!W) return;
    const stripH = 80, chainH = H - stripH;
    const k = 2 * Math.PI * q() * spread(state.th);
    // Maßstab: von vorn füllt die gestreckte Kette die Breite; gekrümmte Ketten werden bis 4-fach vergrößert
    const seg = (W - 40) / N;
    const pts = [[0, 0]];
    for (const x of XS) {
      const ph = -k * x, p = pts[pts.length - 1];
      pts.push([p[0] + seg * Math.cos(ph), p[1] - seg * Math.sin(ph)]);
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    const sc = Math.min(4, (W - 40) / Math.max(1, maxX - minX), (chainH - 24) / Math.max(1, maxY - minY));
    const cx = W / 2 - sc * (minX + maxX) / 2, cy = chainH / 2 - sc * (minY + maxY) / 2;
    const P = p => [cx + sc * p[0], cy + sc * p[1]];

    let h = '';
    for (let i = 0; i < N; i++) {
      const a = P(pts[i]), b = P(pts[i + 1]);
      h += arrowSvg(a[0], a[1], b[0], b[1], 'var(--vio)', 1.6, 5, 0.85);
    }
    const s0 = P(pts[0]), s1 = P(pts[N]);
    if (Math.hypot(s1[0] - s0[0], s1[1] - s0[1]) > 6) h += arrowSvg(s0[0], s0[1], s1[0], s1[1], 'var(--amb)', 3.5, 11);
    h += `<circle cx="${f1(s0[0])}" cy="${f1(s0[1])}" r="3.5" style="fill:var(--ink)"/>`;
    if (sc > 1.15) h += `<text x="${W - 6}" y="16" text-anchor="end" class="m">vergrößert ×${M.fmt(sc, 1)}</text>`;

    // Zeitleiste: Ankunft der Teilwellen gegen eine Periode
    const T = 1 / state.f, sp = state.L * spread(state.th) / SOUND, tmax = Math.max(2 * state.L / SOUND, 1.15 * T);
    const xL = 14, xR = W - 14, Xt = t => xL + t / tmax * (xR - xL);
    const yA = chainH + 30, yP = yA + 14;
    h += `<line x1="${xL}" y1="${yA}" x2="${xR}" y2="${yA}" class="gl"/>`;
    for (const d of delays()) {
      const x = Xt(d * state.L / SOUND);
      h += `<line x1="${f1(x)}" y1="${yA - 12}" x2="${f1(x)}" y2="${yA}" style="stroke:var(--vio)" stroke-width="1.5"/>`;
    }
    h += `<text x="${xL}" y="${yA - 17}">Ankunft der Teilwellen: ${fmtMs(sp)}</text>`;
    h += `<line x1="${f1(Xt(0))}" y1="${yP}" x2="${f1(Xt(T))}" y2="${yP}" style="stroke:var(--amb)" stroke-width="2.5"/>`;
    h += `<line x1="${f1(Xt(0))}" y1="${yP - 5}" x2="${f1(Xt(0))}" y2="${yP + 5}" style="stroke:var(--amb)" stroke-width="2"/>`;
    h += `<line x1="${f1(Xt(T))}" y1="${yP - 5}" x2="${f1(Xt(T))}" y2="${yP + 5}" style="stroke:var(--amb)" stroke-width="2"/>`;
    h += `<text x="${xL}" y="${yP + 20}" class="m">1 Periode: ${fmtMs(T)}</text>`;
    svgPh.innerHTML = h;

    const r = tubeFactor(M.rad(state.th), q());
    $('#rPhasorTxt').innerHTML = state.th < 1
      ? 'Von vorn zeigen alle 24 Zeiger in dieselbe Richtung: volle Summe, 0 dB.'
      : `Die Summe (Bernstein) ist ${Math.round(r * 100)} % so lang wie von vorn, also ${M.dB(r)} dB. Die Teilwellen verteilen sich über ${fmtMs(sp)}, eine Periode dauert ${fmtMs(T)}.`;
  }

  // ---------- Polardiagramm in dB ----------
  function drawPolar() {
    const W = svgPol.clientWidth, H = svgPol.clientHeight;
    if (!W) return;
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 26;
    const rOf = db => R * Math.max(0, (db + 30) / 30);
    const pt = (phi, r) => [cx - r * Math.sin(phi), cy - r * Math.cos(phi)];
    const curve = fn => {
      let d = '';
      for (let i = 0; i <= 360; i++) {
        const phi = M.rad(i), p = pt(phi, rOf(toDb(fn(phi))));
        d += (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1]);
      }
      return d + 'Z';
    };
    let h = '';
    for (const db of [0, -10, -20]) h += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(rOf(db))}" class="gl"/>`;
    h += `<line x1="${f1(cx)}" y1="${f1(cy - R)}" x2="${f1(cx)}" y2="${f1(cy + R)}" class="gl"/><line x1="${f1(cx - R)}" y1="${f1(cy)}" x2="${f1(cx + R)}" y2="${f1(cy)}" class="gl"/>`;
    h += `<path d="${curve(capsuleFactor)}" class="ref"/>`;
    const qq = q();
    h += `<path d="${curve(phi => tubeFactor(phi, qq))}" class="lf"/>`;
    const thr = M.rad(state.th), r = tubeFactor(thr, qq), pm = pt(thr, rOf(toDb(r)));
    h += `<line x1="${f1(cx)}" y1="${f1(cy)}" x2="${f1(pm[0])}" y2="${f1(pm[1])}" style="stroke:var(--ink)" stroke-width="1.5"/>`;
    h += `<circle cx="${f1(pm[0])}" cy="${f1(pm[1])}" r="5.5" style="fill:var(--amb);stroke:var(--ink)" stroke-width="1.5"/>`;
    h += `<text x="${f1(cx)}" y="${f1(cy - R - 8)}" text-anchor="middle">0°</text>`;
    h += `<text x="${f1(cx)}" y="${f1(cy + R + 19)}" text-anchor="middle">180°</text>`;
    h += `<text x="${f1(cx - R + 2)}" y="${f1(cy - 7)}">90°</text>`;
    for (const db of [-10, -20]) {
      const rr = rOf(db);
      h += `<text x="${f1(cx + rr * 0.707 + 3)}" y="${f1(cy + rr * 0.707 + 12)}" class="m">${M.fmt(db, 0)} dB</text>`;
    }
    svgPol.innerHTML = h;

    const cap = capsuleFactor(thr), beam = beamHalf();
    $('#rPolarTxt').innerHTML = `Bei ${state.th}°: Rohr ${M.dB(r)} dB, Kapsel allein (gestrichelt, Superniere) ` +
      (cap < 0.003 ? 'in der Nullstelle' : M.dB(cap) + ' dB') + '. ' +
      (beam === null ? 'Bei dieser Frequenz verengt das Rohr die Keule noch nicht auf −6 dB.' : `Die Keule fällt bei ±${beam}° auf −6 dB ab.`);
  }

  // ---------- Dämpfung über der Frequenz ----------
  const FR = { l: 46, r: 14, t: 16, b: 28 };
  function drawFreq() {
    const W = svgFr.clientWidth, H = svgFr.clientHeight;
    if (!W) return;
    const pw = W - FR.l - FR.r, ph = H - FR.t - FR.b;
    const X = f => FR.l + (Math.log10(f) - 2) / 2 * pw;
    const Y = db => FR.t + Math.min(1, Math.max(0, -db / 30)) * ph;
    const th = M.rad(state.th);
    let h = '';
    for (const db of [0, -10, -20, -30]) {
      h += `<line x1="${FR.l}" y1="${f1(Y(db))}" x2="${W - FR.r}" y2="${f1(Y(db))}" class="gl"/>`;
      h += `<text x="${FR.l - 6}" y="${f1(Y(db) + 4)}" text-anchor="end" class="m">${db === 0 ? '0 dB' : M.fmt(db, 0)}</text>`;
    }
    const ticks = W < 440
      ? [[100, '100 Hz'], [1000, '1 kHz'], [10000, '10 kHz']]
      : [[100, '100 Hz'], [200, '200'], [500, '500'], [1000, '1 kHz'], [2000, '2'], [5000, '5'], [10000, '10 kHz']];
    ticks.forEach(([f, txt], i) => {
      const anchor = i === 0 ? 'start' : (i === ticks.length - 1 ? 'end' : 'middle');
      h += `<line x1="${f1(X(f))}" y1="${FR.t}" x2="${f1(X(f))}" y2="${FR.t + ph}" class="gl"/>`;
      h += `<text x="${f1(X(f))}" y="${H - 8}" text-anchor="${anchor}" class="m">${txt}</text>`;
    });
    // Kapsel allein als Bezug
    const cdb = toDb(capsuleFactor(th));
    if (cdb > -30) {
      h += `<line x1="${FR.l}" y1="${f1(Y(cdb))}" x2="${W - FR.r}" y2="${f1(Y(cdb))}" class="ref"/>`;
      h += `<text x="${W - FR.r - 2}" y="${f1(Y(cdb) - 6)}" text-anchor="end" class="m">Kapsel allein</text>`;
    }
    // Grenze c/(2L)
    const xu = X(fLow());
    h += `<line x1="${f1(xu)}" y1="${FR.t}" x2="${f1(xu)}" y2="${FR.t + ph}" style="stroke:var(--ink)" stroke-width="1.2" stroke-dasharray="4 4"/>`;
    h += `<text x="${f1(xu + 5)}" y="${FR.t + 13}">c/2L ≈ ${fmtFreq(fLow())}</text>`;
    // Kurve
    let d = '';
    for (let i = 0; i <= 240; i++) {
      const f = Math.pow(10, 2 + 2 * i / 240), db = toDb(tubeFactor(th, state.L * f / SOUND));
      d += (i ? 'L' : 'M') + f1(X(f)) + ' ' + f1(Y(db));
    }
    h += `<path d="${d}" style="fill:none;stroke:var(--amb)" stroke-width="2.5" stroke-linejoin="round"/>`;
    // aktuelle Frequenz
    const dbNow = toDb(tubeFactor(th, q())), xn = X(state.f), yn = Y(dbNow);
    h += `<circle cx="${f1(xn)}" cy="${f1(yn)}" r="6" style="fill:var(--amb);stroke:var(--ink)" stroke-width="1.5"/>`;
    const lbl = `${fmtFreq(state.f)}: ${M.dB(tubeFactor(th, q()))} dB`;
    const right = xn + 10 + lbl.length * 7.4 > W - 4;
    h += `<text x="${f1(right ? xn - 10 : xn + 10)}" y="${f1(Math.min(FR.t + ph - 4, Math.max(FR.t + 12, yn + 4)))}" text-anchor="${right ? 'end' : 'start'}">${lbl}</text>`;
    svgFr.innerHTML = h;
  }

  // ---------- Zustand ändern ----------
  function update() {
    $('#rAng').value = state.th;
    $('#rAngOut').textContent = state.th + '°';
    $$('#rAngChips .chip').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.a === state.th)));
    $('#rFreq').value = fToSlider(state.f);
    $('#rFreqOut').textContent = fmtFreq(state.f);
    $('#rLen').value = Math.round(state.L * 100);
    $('#rLenOut').textContent = Math.round(state.L * 100) + ' cm';
    $('#rPulse').setAttribute('aria-pressed', String(state.mode === 'pulse'));
    $('#rSine').setAttribute('aria-pressed', String(state.mode === 'sine'));
    $('#rFreqTitle').textContent = 'Dämpfung durch das Rohr bei θ = ' + state.th + '°';
    drawPhasor();
    drawPolar();
    drawFreq();
    cycle();
  }

  function restart() {
    update();
    if (state.mode === 'pulse') state.tau = state.run ? state.T0 : (state.th < 1 ? -0.4 : 0.6 * Math.max(...delays()));
    else state.tau = 0;
  }

  // ---------- Bedienung ----------
  $$('#rAngChips .chip').forEach(b => b.addEventListener('click', () => { state.th = +b.dataset.a; restart(); }));
  $('#rAng').addEventListener('input', ev => { state.th = +ev.target.value; update(); });
  $('#rAng').addEventListener('change', () => { if (state.mode === 'pulse') restart(); });
  $('#rFreq').addEventListener('input', ev => { state.f = sliderToF(+ev.target.value); update(); });
  $('#rLen').addEventListener('input', ev => { state.L = +ev.target.value / 100; update(); });
  $('#rPulse').addEventListener('click', () => { state.mode = 'pulse'; restart(); });
  $('#rSine').addEventListener('click', () => { state.mode = 'sine'; restart(); });
  $('#rPlay').addEventListener('click', () => {
    state.run = !state.run;
    if (state.run && state.mode === 'pulse' && state.tau >= state.T1 - 0.05) state.tau = state.T0;
    M.setPlayIcon($('#rPlay'), state.run);
  });
  $('#rSlow').addEventListener('click', ev => {
    state.slow = !state.slow;
    ev.currentTarget.setAttribute('aria-pressed', String(state.slow));
  });

  // Frequenz im Diagramm wählen
  M.scrubber(svgFr, () => {}, ev => {
    const r = svgFr.getBoundingClientRect(), v = (ev.clientX - r.left - FR.l) / (r.width - FR.l - FR.r);
    state.f = Math.min(F_MAX, Math.max(F_MIN, Math.pow(10, 2 + 2 * v)));
    update();
  });

  const ro = new ResizeObserver(() => { M.fitCanvas(scene, sg); cycle(); drawPhasor(); drawPolar(); drawFreq(); });
  [scene, svgPh, svgPol, svgFr].forEach(el => ro.observe(el));

  M.animate($('#rLab'), dt => {
    if (state.run) {
      const rate = (state.mode === 'pulse' ? 1 / 1.8 : 1 / (1.4 * q())) * (state.slow ? 0.35 : 1);
      state.tau += dt * rate;
      if (state.mode === 'pulse' && state.tau > state.T1) state.tau = state.T0;
      if (state.mode === 'sine') { const per = 1 / q(); if (state.tau > 40 * per) state.tau -= 40 * per; }
    }
    drawScene();
    caption();
  });

  M.setPlayIcon($('#rPlay'), state.run);
  restart();
})();
