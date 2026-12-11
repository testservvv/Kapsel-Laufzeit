/*
 * common.js – gemeinsame Helfer für beide Kapitel.
 *
 * Stellt window.Mic bereit: Farben aus den CSS-Variablen, Zahlenformat,
 * Zeichenhelfer für Canvas und eine Animationsschleife, die nur läuft,
 * solange das Kapitel sichtbar ist. Muss vor niere.js und rohr.js geladen werden.
 */
(function () {
  'use strict';

  // ---------- Farben ----------
  // Die Farben stehen als light-dark()-Werte im CSS. Über ein verstecktes
  // Element lässt sich der aufgelöste Wert für das aktuelle Thema auslesen.
  const COLOR_KEYS = ['bg', 'ink', 'mut', 'rule', 'pan', 'red', 'blue', 'amb', 'vio', 'steel', 'case', 'felt'];
  const C = {};
  const probe = document.createElement('i');
  probe.style.display = 'none';
  document.body.append(probe);

  function readColors() {
    for (const key of COLOR_KEYS) {
      probe.style.color = 'var(--' + key + ')';
      const s = getComputedStyle(probe).color;
      const m = (s.match(/-?[\d.]+/g) || ['0', '0', '0']).map(Number);
      const f = s.startsWith('color(') ? 255 : 1;
      C[key] = [m[0] * f, m[1] * f, m[2] * f];
    }
  }

  /** Farbe mit Deckkraft, z. B. rgba('red', 0.5) */
  const rgba = (key, a) =>
    'rgba(' + Math.round(C[key][0]) + ',' + Math.round(C[key][1]) + ',' + Math.round(C[key][2]) + ',' + a + ')';

  /** Schalldruck als Farbe: Überdruck rot, Unterdruck blau, Deckkraft wächst mit |p| */
  const pressureColor = (p, a) => rgba(p >= 0 ? 'red' : 'blue', a * Math.min(1, Math.abs(p)));

  const rad = deg => deg * Math.PI / 180;

  // ---------- Zahlen ----------
  /** Zahl im deutschen Format (Komma, echtes Minus), wahlweise mit Pluszeichen */
  function fmt(x, digits = 2, sign = false) {
    if (Math.abs(x) < 0.5 * Math.pow(10, -digits)) x = 0;
    const s = Math.abs(x).toFixed(digits).replace('.', ',');
    return (x < 0 ? '−' : (sign && x > 0 ? '+' : '')) + s;
  }

  /** Amplitudenverhältnis als dB-Text mit einer Nachkommastelle */
  const dB = r => fmt(20 * Math.log10(r), 1);

  // ---------- Zeichnen ----------
  function line(g, x1, y1, x2, y2) {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  }

  function arrowHead(g, x, y, angle, size) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - Math.cos(angle - 0.5) * size, y - Math.sin(angle - 0.5) * size);
    g.lineTo(x - Math.cos(angle + 0.5) * size, y - Math.sin(angle + 0.5) * size);
    g.closePath();
    g.fill();
  }

  /** Pfeil mit hellem Rand, damit er über dem Schallfeld lesbar bleibt */
  function arrow(g, x1, y1, x2, y2, color) {
    const a = Math.atan2(y2 - y1, x2 - x1), h = 9;
    const ex = x2 - Math.cos(a) * h * 0.7, ey = y2 - Math.sin(a) * h * 0.7;
    g.lineCap = 'round';
    g.strokeStyle = rgba('pan', 0.8);
    g.lineWidth = 6;
    line(g, x1, y1, ex, ey);
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = 2.5;
    line(g, x1, y1, ex, ey);
    arrowHead(g, x2, y2, a, h);
  }

  /** Beschriftung mit Hintergrundrand */
  function label(g, text, x, y, color, align = 'left', halo = null) {
    g.font = '600 13px Figtree, system-ui, sans-serif';
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 4;
    g.strokeStyle = halo || rgba('pan', 0.92);
    g.strokeText(text, x, y);
    g.fillStyle = color;
    g.fillText(text, x, y);
  }

  /** Hinweisschild mit Bernsteinrand; x < 0 richtet am rechten Rand aus */
  function badge(g, W, text, x, y) {
    g.font = '700 13px Figtree, system-ui, sans-serif';
    const w = g.measureText(text).width + 20;
    const bx = x < 0 ? W + x - w : x;
    g.fillStyle = rgba('pan', 0.95);
    g.strokeStyle = rgba('amb', 1);
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(bx, y, w, 30, 9);
    g.fill();
    g.stroke();
    g.fillStyle = rgba('ink', 1);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(text, bx + 10, y + 15.5);
  }

  /** Ebene Welle als Farbverlauf. field(s) liefert den Druck im Abstand s (Pixel) entlang n. */
  function planeWave(g, W, H, ox, oy, n, field, steps = 160, alpha = 0.5) {
    const L = Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy)) + 2;
    const gr = g.createLinearGradient(ox - n[0] * L, oy - n[1] * L, ox + n[0] * L, oy + n[1] * L);
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      gr.addColorStop(f, pressureColor(field((2 * f - 1) * L), alpha));
    }
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    return L;
  }

  /** Lautsprecher am Rand, auf (ox, oy) ausgerichtet, mit Winkelangabe. Quelle liegt links (0° oben). */
  function source(g, W, H, ox, oy, thetaDeg) {
    const th = rad(thetaDeg);
    const n = [Math.sin(th), Math.cos(th)];  // Ausbreitungsrichtung
    const u = [-n[0], -n[1]];                // Richtung zur Quelle
    let r = 1e9;
    if (u[0] < -1e-6) r = Math.min(r, (ox - 26) / -u[0]);
    if (u[0] > 1e-6) r = Math.min(r, (W - ox - 26) / u[0]);
    if (u[1] < -1e-6) r = Math.min(r, (oy - 26) / -u[1]);
    if (u[1] > 1e-6) r = Math.min(r, (H - oy - 26) / u[1]);
    const px = ox + u[0] * r, py = oy + u[1] * r, ink = rgba('ink', 1);
    g.save();
    g.translate(px, py);
    g.rotate(Math.atan2(n[1], n[0]));
    g.fillStyle = ink;
    g.fillRect(-13, -6, 9, 12);
    g.beginPath();
    g.moveTo(-4, -6);
    g.lineTo(7, -13);
    g.lineTo(7, 13);
    g.lineTo(-4, 6);
    g.closePath();
    g.fill();
    g.restore();
    const side = Math.abs(u[0]) > 0.7;
    if (side) label(g, 'θ = ' + thetaDeg + '°', px - 12, py - 26, ink);
    else label(g, 'θ = ' + thetaDeg + '°', px - 20, py, ink, 'right');
  }

  /** Canvas auf Gerätepixel einstellen; danach wird in CSS-Pixeln gezeichnet */
  function fitCanvas(c, g) {
    const d = Math.min(2.5, window.devicePixelRatio || 1);
    const w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d);
    if (w > 0 && h > 0 && (c.width !== w || c.height !== h)) {
      c.width = w;
      c.height = h;
    }
    g.setTransform(d, 0, 0, d, 0, 0);
  }

  /** Animationsschleife, die nur rechnet, solange el (mit Rand) sichtbar ist */
  function animate(el, step) {
    let visible = true, last = 0;
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        visible = entries.some(e => e.isIntersecting);
      }, { rootMargin: '120px' });
      io.observe(el);
    }
    function frame(now) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (visible) step(dt);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /** Wiedergabe-Knopf: Symbol und Beschriftung */
  function setPlayIcon(btn, running) {
    btn.setAttribute('aria-label', running ? 'Pause' : 'Abspielen');
    btn.innerHTML = running
      ? '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="3" y="2" width="4" height="14" rx="1" fill="currentColor"/><rect x="11" y="2" width="4" height="14" rx="1" fill="currentColor"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 2l12 7-12 7z" fill="currentColor"/></svg>';
  }

  /**
   * Ziehen oder Tippen auf einem Diagramm. Mit der Maus sofort, mit dem Finger erst
   * nach einer seitlichen Bewegung oder beim Loslassen, damit senkrechtes Scrollen frei bleibt.
   */
  function scrubber(el, onGrab, onMove) {
    let pd = null;
    const grab = ev => {
      pd.on = true;
      onGrab();
      try { el.setPointerCapture(ev.pointerId); } catch (_) { /* nicht unterstützt */ }
    };
    el.addEventListener('pointerdown', ev => {
      pd = { x: ev.clientX, y: ev.clientY, on: false };
      if (ev.pointerType === 'mouse') { grab(ev); onMove(ev); }
    });
    el.addEventListener('pointermove', ev => {
      if (!pd) return;
      if (!pd.on) {
        const dx = ev.clientX - pd.x, dy = ev.clientY - pd.y;
        if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) grab(ev);
        else return;
      }
      onMove(ev);
    });
    el.addEventListener('pointerup', ev => {
      if (pd) {
        if (!pd.on) grab(ev);
        onMove(ev);
      }
      pd = null;
    });
    el.addEventListener('pointercancel', () => { pd = null; });
  }

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  window.Mic = {
    C, rgba, pressureColor, rad, fmt, dB,
    line, arrowHead, arrow, label, badge, planeWave, source,
    fitCanvas, animate, setPlayIcon, scrubber, reducedMotion,
  };

  readColors();
  new MutationObserver(readColors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readColors);
})();
