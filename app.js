/* Sea Bunny — tu amiguito en un rincón de mar.
   Personaje por piezas animadas con muelles, mundo marino que cambia con la hora,
   mantener pulsado para hablar y bocadillo sincronizado con la voz. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const svg = $('bunny'), rig = $('rig'), earL = $('earL'), earR = $('earR');
  const eyeL = $('eyeL'), eyeR = $('eyeR'), mouth = $('mouth'), fx = $('fx');
  const petals = [...document.querySelectorAll('.petal')];
  const blushL = $('blushL'), blushR = $('blushR'), shadow = $('shadow');
  const bubble = $('bubble'), caption = $('caption'), statusEl = $('status'), input = $('text');
  const talkBtn = $('talk'), talkLabel = $('talkLabel');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Almacenamiento ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const settings = Object.assign({ voice: 'bunny', lang: 'es-ES' }, store.get('sb_settings', {}));
  if (settings.voice !== 'off') settings.voice = 'bunny'; // ya no hay voz humana: idioma bunny o silencio
  let history = store.get('sb_history', []);

  // ---------- Hora del día: cambia el color del mar ----------
  function timeOfDay(h = new Date().getHours()) {
    if (h >= 6 && h < 9) return 'dawn';
    if (h >= 9 && h < 18) return 'day';
    if (h >= 18 && h < 21) return 'dusk';
    return 'night';
  }
  function applyTod() {
    const tod = timeOfDay();
    if (document.body.dataset.tod !== tod) document.body.dataset.tod = tod;
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = getComputedStyle(document.body).getPropertyValue('--sea-top').trim() || '#071626';
  }

  // ---------- Muelles ----------
  class Spring {
    constructor(x, k = 0.14, d = 0.72) { this.x = x; this.v = 0; this.k = k; this.d = d; }
    step(target, f) {
      this.v = (this.v + (target - this.x) * this.k * f) * Math.pow(this.d, f);
      this.x += this.v * f;
      return this.x;
    }
  }

  // ---------- Emociones ----------
  const MOODS = {
    idle:         { label: 'tranquilo',  ears: [-14, 10], len: 1,    eyes: 'open',     size: 1,    mouth: 'dash',  tilt: 0,  blush: .35, hop: 0,  fx: null,       breath: [1, 3.2],   plume: [4, 1.6] },
    listening:    { label: 'te escucho', ears: [-4, 2],   len: 1.13, eyes: 'open',     size: 1.14, mouth: 'dash',  tilt: 0,  blush: .45, hop: 0,  fx: null,       breath: [1, 2.4],   plume: [6, 2.2], squash: .03 },
    thinking:     { label: 'pensando',   ears: [-20, 16], len: 1,    eyes: 'open',     size: 1,    mouth: 'dash',  tilt: -3, blush: .3,  hop: 0,  fx: 'dots',     breath: [.8, 3.4],  plume: [3, 1.2], look: [.8, -.9] },
    talking:      { label: 'hablando',   ears: [-12, 8],  len: 1.03, eyes: 'open',     size: 1.04, mouth: 'talk',  tilt: 0,  blush: .5,  hop: 0,  fx: null,       breath: [.6, 2.4],  plume: [6, 2.6] },
    happy:        { label: 'contento',   ears: [-8, 5],   len: 1.06, eyes: 'happy',    size: 1,    mouth: 'smile', tilt: 0,  blush: .75, hop: 1,  fx: 'lines',    breath: [1, 2.4],   plume: [10, 4] },
    notification: { label: 'sorprendido',ears: [-2, 1],   len: 1.16, eyes: 'open',     size: 1.24, mouth: 'o',     tilt: 0,  blush: .5,  hop: .6, fx: 'spark',    breath: [1, 2],     plume: [9, 3.6] },
    reminder:     { label: 'aviso',      ears: [-8, 6],   len: 1.08, eyes: 'happy',    size: 1,    mouth: 'smile', tilt: 0,  blush: .6,  hop: .5, fx: 'bell',     breath: [1, 2.2],   plume: [9, 3.4] },
    sleeping:     { label: 'durmiendo',  ears: [-30, 24], len: .95,  eyes: 'closed',   size: 1,    mouth: 'dash',  tilt: 0,  blush: .3,  hop: 0,  fx: 'zzz',      breath: [1.8, 4.8], plume: [2, .7], squash: .04 },
    low_battery:  { label: 'cansado',    ears: [-38, 32], len: .92,  eyes: 'half',     size: 1,    mouth: 'frown', tilt: 0,  blush: .15, hop: 0,  fx: 'battery',  breath: [1.4, 4.4], plume: [2, .8], squash: .03 },
    confused:     { label: 'confundido', ears: [-28, 4],  len: 1,    eyes: 'confused', size: 1,    mouth: 'wavy',  tilt: 7,  blush: .3,  hop: 0,  fx: 'question', breath: [1, 3],     plume: [5, 2] },
  };
  const EMOTION = { happy: 'happy', surprised: 'notification', confused: 'confused', sleepy: 'sleeping', sad: 'low_battery', tired: 'low_battery', thinking: 'thinking', neutral: 'idle' };

  let mood = 'idle', busy = false, listening = false;
  let restTimer = null, tempTimer = null;

  const S = {
    earL: new Spring(-14, .12, .78), earR: new Spring(10, .12, .78), len: new Spring(1, .12, .7),
    tilt: new Spring(0, .06, .8), squash: new Spring(0, .2, .62),
    lookX: new Spring(0, .1, .7), lookY: new Spring(0, .1, .7), size: new Spring(1, .15, .7),
    blush: new Spring(.35, .08, .7), talk: new Spring(0, .35, .55),
  };
  let pointer = { x: 0, y: 0, at: -99 };
  let glance = { x: 0, y: 0, until: -1 };
  let nextBlink = 1.5, blinkStart = -1, doubleBlink = false;
  let hopStart = -9, plumeBoostUntil = -1, nextIdle = 4;
  let prevY = 0, lastT = 0, fxEls = [];
  let speakingUntil = 0, syllables = [];

  function showOnly(group, cls) {
    for (const el of group.children) el.style.display = el.classList.contains(cls) ? '' : 'none';
  }
  function setMood(m) {
    if (!MOODS[m]) m = 'idle';
    mood = m;
    const c = MOODS[m];
    statusEl.textContent = 'Sea Bunny está ' + c.label;
    const eyeShape = c.eyes === 'confused' ? 'open' : c.eyes;
    showOnly(eyeL, eyeShape);
    showOnly(eyeR, eyeShape);
    showOnly(mouth, { dash: 'm-dash', smile: 'm-smile', frown: 'm-frown', wavy: 'm-wavy', o: 'm-open', talk: 'm-open' }[c.mouth]);
    buildFx(c.fx);
  }

  // ---------- Efectos ----------
  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    (parent || fx).appendChild(e);
    return e;
  }
  function buildFx(kind) {
    fx.textContent = '';
    fxEls = [];
    if (kind === 'zzz') {
      for (let i = 0; i < 3; i++) { const t = el('text', { 'font-family': 'Fredoka, Nunito, sans-serif', 'font-weight': 600, fill: '#C9C2DA' }); t.textContent = 'z'; fxEls.push(t); }
    } else if (kind === 'question') {
      const t = el('text', { 'font-family': 'Fredoka, Nunito, sans-serif', 'font-weight': 600, 'font-size': 60, fill: '#B8CCEB', 'text-anchor': 'middle' }); t.textContent = '?'; fxEls.push(t);
    } else if (kind === 'spark') {
      fxEls.push(el('path', { d: 'M0 -16 C2 -4 4 -2 16 0 C4 2 2 4 0 16 C-2 4 -4 2 -16 0 C-4 -2 -2 -4 0 -16 Z', fill: '#FFC24D' }));
      fxEls.push(el('path', { d: 'M0 -8 C1 -2 2 -1 8 0 C2 1 1 2 0 8 C-1 2 -2 1 -8 0 C-2 -1 -1 -2 0 -8 Z', fill: '#FFE3A1' }));
    } else if (kind === 'lines') {
      fxEls.push(el('line', { x1: 0, y1: -14, x2: 0, y2: 8, stroke: '#FBAE5C', 'stroke-width': 7, 'stroke-linecap': 'round' }));
      fxEls.push(el('line', { x1: 0, y1: -8, x2: 0, y2: 6, stroke: '#FBAE5C', 'stroke-width': 7, 'stroke-linecap': 'round' }));
    } else if (kind === 'dots') {
      [5, 8, 12].forEach(r => fxEls.push(el('circle', { r, fill: '#FBF3E6' })));
    } else if (kind === 'bell') {
      const g = el('g', {});
      el('circle', { cx: 0, cy: -18, r: 3.5, fill: 'none', stroke: '#E0A21F', 'stroke-width': 2.5 }, g);
      el('path', { d: 'M-14 8 C-14 -6 -9 -16 0 -16 C9 -16 14 -6 14 8 L19 13 L-19 13 Z', fill: 'url(#gBell)' }, g);
      el('circle', { cx: 0, cy: 16, r: 4.5, fill: '#C98A12' }, g);
      fxEls.push(g);
    } else if (kind === 'battery') {
      const g = el('g', { transform: 'translate(282 96)' });
      el('rect', { x: 0, y: 0, width: 44, height: 22, rx: 5, fill: 'none', stroke: '#CFC6BE', 'stroke-width': 3 }, g);
      el('rect', { x: 45, y: 7, width: 4, height: 8, rx: 1.5, fill: '#CFC6BE' }, g);
      fxEls.push(el('rect', { x: 5, y: 5, width: 9, height: 12, rx: 2, fill: '#E5534B' }, g));
    }
  }
  function animateFx(kind, t) {
    if (!kind) return;
    if (kind === 'zzz') {
      fxEls.forEach((e, i) => {
        const p = (t * .3 + i / 3) % 1;
        e.setAttribute('x', 284 + p * 44 + Math.sin(p * 6) * 4);
        e.setAttribute('y', 150 - p * 92);
        e.setAttribute('font-size', 16 + p * 18);
        e.setAttribute('opacity', Math.sin(p * Math.PI).toFixed(2));
      });
    } else if (kind === 'question') {
      fxEls[0].setAttribute('transform', `translate(306 ${122 + Math.sin(t * 2.4) * 5}) rotate(${Math.sin(t * 1.7) * 9})`);
    } else if (kind === 'spark') {
      const s = 1 + Math.sin(t * 6) * .18;
      fxEls[0].setAttribute('transform', `translate(308 112) rotate(${t * 40}) scale(${s})`);
      fxEls[1].setAttribute('transform', `translate(334 140) rotate(${-t * 60}) scale(${2 - s})`);
    } else if (kind === 'lines') {
      const o = .55 + Math.sin(t * 7) * .45;
      fxEls[0].setAttribute('transform', 'translate(300 118) rotate(18)');
      fxEls[1].setAttribute('transform', 'translate(322 140) rotate(55)');
      fxEls.forEach(e => e.setAttribute('opacity', o.toFixed(2)));
    } else if (kind === 'dots') {
      const pos = [[288, 128], [306, 104], [330, 76]];
      fxEls.forEach((e, i) => {
        const p = ((t * .9 - i * .22) % 1 + 1) % 1;
        const on = p < .7 ? Math.min(1, p * 5) : Math.max(0, 1 - (p - .7) * 4);
        e.setAttribute('cx', pos[i][0]); e.setAttribute('cy', pos[i][1] + Math.sin(t * 2 + i) * 2);
        e.setAttribute('opacity', on.toFixed(2));
      });
    } else if (kind === 'bell') {
      fxEls[0].setAttribute('transform', `translate(308 112) rotate(${Math.sin(t * 9) * 22})`);
    } else if (kind === 'battery') {
      fxEls[0].setAttribute('opacity', (Math.sin(t * 3) > 0 ? 1 : .25));
    }
  }

  // Ondas en el agua mientras le hablas
  const ripplesG = $('ripples');
  const rippleEls = [0, 1, 2].map(() => el('ellipse', { cx: 200, cy: 330, rx: 0, ry: 0, opacity: 0 }, ripplesG));
  function animateRipples(t) {
    rippleEls.forEach((e, i) => {
      if (!listening) { e.setAttribute('opacity', 0); return; }
      const p = ((t * .7 + i / 3) % 1);
      e.setAttribute('rx', (120 + p * 120).toFixed(1));
      e.setAttribute('ry', (10 + p * 14).toFixed(1));
      e.setAttribute('opacity', ((1 - p) * .55).toFixed(2));
    });
  }

  // ---------- Bucle del personaje ----------
  const BASE = { earL: [172, 142], earR: [238, 138], plume: [130, 164], eyeL: [180, 222], eyeR: [254, 220], mouth: [217, 244] };
  const PETAL_ANGLES = [-152, -126, -100, -74, -48];

  function frame(ms) {
    const t = ms / 1000;
    const dt = Math.min(.05, Math.max(.001, t - lastT || .016));
    lastT = t;
    const f = dt * 60;
    const c = MOODS[mood];
    const m = reduced ? .25 : 1;

    const br = Math.sin(t * Math.PI * 2 / c.breath[1]) * c.breath[0] * m;
    let sx = 1 - br * .012, sy = 1 + br * .022 - (c.squash || 0);
    const sq = S.squash.step(0, f);
    sx *= 1 + sq; sy *= 1 - sq;

    let y = 0;
    if (c.hop) {
      const p = (t * 1.5) % 1;
      y -= Math.sin(p * Math.PI) * 16 * c.hop * m;
      if (p < .06 || p > .94) sy -= .035 * c.hop;
    }
    const hp = (t - hopStart) / .45;
    if (hp >= 0 && hp <= 1) y -= Math.sin(hp * Math.PI) * 20 * m;

    let talkTarget = 0;
    if (t * 1000 < speakingUntil || mood === 'talking') {
      if (syllables.length) {
        const now = performance.now();
        for (const s of syllables) {
          const d = (now - s) / 1000;
          if (d >= 0 && d < .11) talkTarget = Math.max(talkTarget, Math.sin((d / .11) * Math.PI));
        }
      } else if (mood === 'talking') {
        talkTarget = .25 + .75 * Math.abs(Math.sin(t * 12.5) * Math.sin(t * 4.3 + 1));
      }
    }
    const talk = S.talk.step(talkTarget, f);
    if (mood === 'talking') y -= talk * 3;

    const vy = (y - prevY) / Math.max(f, .5);
    prevY = y;

    const sway = Math.sin(t * .7) * 1.2 * m;
    const tilt = S.tilt.step(c.tilt + sway, f);
    rig.setAttribute('transform', `translate(200 ${330 + y}) rotate(${tilt.toFixed(2)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(-200 -330)`);
    shadow.setAttribute('rx', (118 * (1 + y / 160)).toFixed(1));
    shadow.setAttribute('opacity', (.45 * (1 + y / 90)).toFixed(2));

    const wigL = Math.sin(t * 1.3) * 1.6 * m, wigR = Math.sin(t * 1.1 + 1.7) * 1.6 * m;
    const aL = S.earL.step(c.ears[0] + vy * 3 + wigL, f);
    const aR = S.earR.step(c.ears[1] - vy * 3 + wigR, f);
    const len = S.len.step(c.len + talk * .03, f);
    earL.setAttribute('transform', `translate(${BASE.earL[0]} ${BASE.earL[1]}) rotate(${aL.toFixed(2)}) scale(1 ${len.toFixed(3)})`);
    earR.setAttribute('transform', `translate(${BASE.earR[0]} ${BASE.earR[1]}) rotate(${aR.toFixed(2)}) scale(1 ${len.toFixed(3)})`);

    const boost = t < plumeBoostUntil ? 2 : 1;
    const amp = c.plume[0] * boost * m, spd = c.plume[1] * boost;
    $('plume').setAttribute('transform', `translate(${BASE.plume[0]} ${BASE.plume[1]})`);
    petals.forEach((p, i) => {
      const a = PETAL_ANGLES[i] + Math.sin(t * spd + i * .7) * amp;
      const s = 1 + Math.sin(t * spd * 1.3 + i) * .04 * boost;
      p.setAttribute('transform', `rotate(${a.toFixed(2)}) scale(1 ${s.toFixed(3)})`);
    });

    let lx = 0, ly = 0;
    if (t - pointer.at < 2.5) { lx = pointer.x; ly = pointer.y; }
    else if (c.look) { lx = c.look[0]; ly = c.look[1]; }
    else if (t < glance.until) { lx = glance.x; ly = glance.y; }
    const gx = S.lookX.step(lx, f), gy = S.lookY.step(ly, f);

    let open = 1;
    if (t > nextBlink && blinkStart < 0) blinkStart = t;
    if (blinkStart >= 0) {
      const p = (t - blinkStart) / .15;
      if (p >= 1) {
        blinkStart = -1;
        if (!doubleBlink && Math.random() < .2) { doubleBlink = true; nextBlink = t + .12; }
        else { doubleBlink = false; nextBlink = t + 2 + Math.random() * 3.5; }
      } else open = 1 - Math.sin(p * Math.PI) * .92;
    }
    if (c.eyes !== 'open' && c.eyes !== 'confused') open = 1;

    const size = S.size.step(c.size, f);
    const ex = gx * 7, ey = gy * 5;
    const rSquint = c.eyes === 'confused' ? .55 : 1;
    eyeL.setAttribute('transform', `translate(${BASE.eyeL[0] + ex} ${BASE.eyeL[1] + ey}) scale(${size.toFixed(3)} ${(size * open).toFixed(3)})`);
    eyeR.setAttribute('transform', `translate(${BASE.eyeR[0] + ex} ${BASE.eyeR[1] + ey}) scale(${size.toFixed(3)} ${(size * open * rSquint).toFixed(3)})`);

    const mo = mouth.querySelector('.m-open');
    if (c.mouth === 'talk') { mo.setAttribute('rx', (4.5 + talk * 2).toFixed(2)); mo.setAttribute('ry', (1.2 + talk * 7).toFixed(2)); }
    else if (c.mouth === 'o') { mo.setAttribute('rx', 5); mo.setAttribute('ry', (6 + Math.sin(t * 5) * .8).toFixed(2)); }
    mouth.setAttribute('transform', `translate(${BASE.mouth[0] + gx * 4} ${BASE.mouth[1] + gy * 3})`);

    const bl = S.blush.step(c.blush, f);
    blushL.setAttribute('opacity', bl.toFixed(2));
    blushR.setAttribute('opacity', bl.toFixed(2));
    blushL.setAttribute('transform', `translate(${gx * 4} ${gy * 3})`);
    blushR.setAttribute('transform', `translate(${gx * 4} ${gy * 3})`);

    animateFx(c.fx, t);
    animateRipples(t);
    idleBehaviour(t);
    requestAnimationFrame(frame);
  }

  function idleBehaviour(t) {
    if (mood !== 'idle' || busy || listening || t < nextIdle) return;
    nextIdle = t + 3 + Math.random() * 5;
    const r = Math.random();
    if (r < .35) glance = { x: Math.random() * 1.6 - .8, y: Math.random() * 1 - .5, until: t + 1.2 + Math.random() };
    else if (r < .6) (Math.random() < .5 ? S.earL : S.earR).v += (Math.random() < .5 ? -1 : 1) * 3.5;
    else if (r < .8) plumeBoostUntil = t + 1.3;
    else { hopStart = t; sea.burst(3); }
  }

  // ---------- El mar (canvas) ----------
  const sea = (() => {
    const cv = $('sea'), ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, colors = null;
    const motes = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), r: .6 + Math.random() * 1.8, s: .002 + Math.random() * .006, ph: Math.random() * 6.28 }));
    const bubbles = [];
    function readColors() {
      const cs = getComputedStyle(document.body);
      colors = { top: cs.getPropertyValue('--sea-top').trim(), mid: cs.getPropertyValue('--sea-mid').trim(), bot: cs.getPropertyValue('--sea-bot').trim(), glow: cs.getPropertyValue('--glow').trim() };
    }
    function resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function origin() {
      const r = svg.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height * .86, w: r.width };
    }
    function burst(n) {
      if (reduced) return;
      const o = origin();
      for (let i = 0; i < n; i++) bubbles.push({ x: o.x + (Math.random() - .5) * o.w * .5, y: o.y - Math.random() * 30, r: 2 + Math.random() * 5, v: .5 + Math.random() * .8, ph: Math.random() * 6.28, life: 1 });
    }
    function draw(ms) {
      const t = ms / 1000;
      if (!colors) readColors();
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, colors.top); g.addColorStop(.55, colors.mid); g.addColorStop(1, colors.bot);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // luz que se filtra desde la superficie
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const x = W * (.2 + .22 * i) + Math.sin(t * .25 + i * 1.7) * W * .06;
        const grad = ctx.createLinearGradient(x, 0, x + W * .1, H * .75);
        grad.addColorStop(0, `rgba(${colors.glow},${(.07 + .03 * Math.sin(t * .6 + i)).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${colors.glow},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x - W * .06, 0); ctx.lineTo(x + W * .06, 0); ctx.lineTo(x + W * .22, H * .75); ctx.lineTo(x - W * .02, H * .75);
        ctx.closePath(); ctx.fill();
      }
      // plancton
      for (const p of motes) {
        if (!reduced) { p.y -= p.s * .25; p.x += Math.sin(t * .4 + p.ph) * .0004; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); } }
        const a = .25 + .35 * (0.5 + 0.5 * Math.sin(t * 1.3 + p.ph));
        ctx.fillStyle = `rgba(${colors.glow},${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x * W, p.y * H, p.r, 0, 6.283); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      // burbujas
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.y -= b.v * 1.6; b.x += Math.sin(t * 3 + b.ph) * .5; b.life -= .004;
        if (b.y < -20 || b.life <= 0) { bubbles.splice(i, 1); continue; }
        ctx.strokeStyle = `rgba(255,255,255,${(.45 * b.life).toFixed(3)})`; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${(.35 * b.life).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(b.x - b.r * .35, b.y - b.r * .35, b.r * .28, 0, 6.283); ctx.fill();
      }
      if (listening && Math.random() < .12) burst(1);
      if (!document.hidden) requestAnimationFrame(draw);
    }
    const ro = new ResizeObserver(resize); ro.observe(cv);
    resize();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) requestAnimationFrame(draw); });
    return { start: () => requestAnimationFrame(draw), burst, recolor: () => { colors = null; } };
  })();

  // ---------- Bocadillo y subtítulo ----------
  let typeTimer = null, bubbleHideTimer = null;
  function showBubble(text, durationMs = 0) {
    clearInterval(typeTimer); clearTimeout(bubbleHideTimer);
    bubble.classList.remove('think', 'hide');
    if (!durationMs || reduced) { bubble.textContent = text; return; }
    const chars = [...text];
    let i = 0;
    const step = Math.max(14, Math.min(70, durationMs / Math.max(1, chars.length)));
    bubble.textContent = '';
    typeTimer = setInterval(() => {
      i = Math.min(chars.length, i + 1);
      bubble.textContent = chars.slice(0, i).join('');
      if (i >= chars.length) clearInterval(typeTimer);
    }, step);
  }
  function thinkingBubble() {
    clearInterval(typeTimer); clearTimeout(bubbleHideTimer);
    bubble.classList.remove('hide'); bubble.classList.add('think');
    bubble.textContent = '···';
  }
  function hideBubbleLater(ms = 9000) {
    clearTimeout(bubbleHideTimer);
    bubbleHideTimer = setTimeout(() => { if (!busy && !listening) bubble.classList.add('hide'); }, ms);
  }
  function setCaption(text, you = false) {
    caption.textContent = text;
    caption.classList.toggle('you', you);
  }
  const HINT = () => (SR ? 'Toca el botón para hablarle' : 'Toca el teclado para escribirle');

  // ---------- Reposo según hora y batería ----------
  let battery = null;
  function resting() {
    const h = new Date().getHours();
    if (battery && !battery.charging && battery.level <= .15) return 'low_battery';
    if (h >= 23 || h < 7) return 'sleeping';
    return 'idle';
  }
  function rest(ms = 5000) {
    clearTimeout(restTimer);
    restTimer = setTimeout(() => { if (!busy && !listening && mood !== 'talking') setMood(resting()); }, ms);
  }
  function tempMood(m, ms) {
    clearTimeout(tempTimer);
    setMood(m);
    tempTimer = setTimeout(() => { if (mood === m && !busy && !listening) setMood(resting()); }, ms);
  }
  if (navigator.getBattery) navigator.getBattery().then(b => { battery = b; if (mood === 'idle') setMood(resting()); }).catch(() => {});
  setInterval(() => {
    applyTod(); sea.recolor();
    if (!busy && !listening && ['idle', 'sleeping', 'low_battery'].includes(mood)) setMood(resting());
  }, 60000);

  // ---------- Sonido ----------
  let actx = null;
  function unlockAudio() {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch {}
  }
  function blip(at, freq, vol = .16) {
    const o1 = actx.createOscillator(), o2 = actx.createOscillator(), g = actx.createGain();
    o1.type = 'triangle'; o2.type = 'sine';
    o1.frequency.setValueAtTime(freq, at);
    o1.frequency.exponentialRampToValueAtTime(freq * 1.12, at + .08);
    o2.frequency.setValueAtTime(freq * 2, at);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + .012);
    g.gain.exponentialRampToValueAtTime(.001, at + .1);
    o1.connect(g); o2.connect(g); g.connect(actx.destination);
    o1.start(at); o2.start(at); o1.stop(at + .12); o2.stop(at + .12);
  }
  function chirp(n, pitch = 1) {
    if (settings.voice === 'off' || !actx) return;
    const t0 = actx.currentTime + .02;
    for (let i = 0; i < n; i++) blip(t0 + i * .07, (620 + i * 90) * pitch, .12);
  }
  function babble(text) {
    return new Promise(resolve => {
      unlockAudio();
      if (!actx) return resolve(0);
      const words = text.replace(/[^\p{L}\p{N}\s?!.,]/gu, '').split(/\s+/).filter(Boolean);
      const t0 = actx.currentTime + .05;
      const start = performance.now() + 50;
      syllables = [];
      let at = 0;
      const question = /\?\s*$/.test(text);
      for (let w = 0; w < words.length && syllables.length < 46; w++) {
        const n = Math.max(1, Math.min(3, Math.round(words[w].length / 3)));
        for (let s = 0; s < n; s++) {
          const last = w === words.length - 1 && s === n - 1;
          blip(t0 + at, 560 + Math.random() * 260 + (question && last ? 260 : 0));
          syllables.push(start + at * 1000);
          at += .085 + Math.random() * .02;
        }
        at += /[.,!?]$/.test(words[w]) ? .16 : .05;
      }
      speakingUntil = start + at * 1000;
      setTimeout(() => { syllables = []; resolve(); }, at * 1000 + 150);
    });
  }
  function guessLang(text) {
    const it = (text.match(/\b(che|non|sono|per|il|della|ciao|anche|sei|questo|perché|molto|grazie|oggi|domani)\b/gi) || []).length;
    const es = (text.match(/\b(que|no|soy|para|el|del|hola|también|eres|esto|porque|muy|gracias|hoy|mañana)\b/gi) || []).length;
    return it > es ? 'it' : 'es';
  }
  function pickVoice(lang) {
    const voices = speechSynthesis.getVoices();
    return voices.find(v => v.lang.toLowerCase().startsWith(lang) && /google|natural|neural/i.test(v.name))
      || voices.find(v => v.lang.toLowerCase().startsWith(lang)) || null;
  }
  if ('speechSynthesis' in window) speechSynthesis.getVoices();

  function speak(text, after) {
    const done = () => { speakingUntil = 0; syllables = []; setMood(after); rest(); hideBubbleLater(); };
    const est = Math.max(900, Math.min(9000, text.length * 62));
    if (settings.voice === 'off') { showBubble(text, Math.min(est, 2200)); return done(); }
    if (settings.voice === 'bunny' || !('speechSynthesis' in window)) {
      setMood('talking');
      const words = text.split(/\s+/).length;
      showBubble(text, Math.min(9000, words * 230));
      return babble(text).then(done);
    }
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const lang = guessLang(text);
      u.lang = lang === 'it' ? 'it-IT' : 'es-ES';
      const v = pickVoice(lang);
      if (v) u.voice = v;
      u.pitch = 1.45; u.rate = 1.06;
      let finished = false;
      const end = () => { if (!finished) { finished = true; done(); } };
      u.onstart = () => { setMood('talking'); showBubble(text, est); };
      u.onend = end; u.onerror = end;
      setMood('talking');
      showBubble(text, est);
      speechSynthesis.speak(u);
      setTimeout(end, 2500 + text.length * 85);
    } catch { showBubble(text); done(); }
  }

  // ---------- Cerebro ----------
  async function ask(text) {
    text = String(text || '').trim();
    if (!text || busy) return;
    unlockAudio();
    busy = true;
    talkBtn.disabled = true; $('send').disabled = true;
    input.value = '';
    clearTimeout(restTimer); clearTimeout(tempTimer);
    setCaption(text, true);
    thinkingBubble();
    setMood('thinking');
    $('chips').hidden = true;
    try {
      const r = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          now: new Date().toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
          nowIso: (() => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16); })(),
          agenda: agendaForAI(),
          history: history.slice(-12).map(h => ({ role: h.role, text: h.text })),
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error('api'), { code: data.error || r.status });
      const reply = String(data.reply || '…');
      addHistory('user', text);
      if (!data.error) addHistory('model', reply);
      const acted = doAction(data.action);
      const after = acted ? 'reminder' : (EMOTION[String(data.emotion || '').toLowerCase()] || 'idle');
      if (after === 'happy' || acted) sea.burst(6);
      busy = false;
      talkBtn.disabled = false; $('send').disabled = false;
      speak(reply, after);
    } catch (e) {
      busy = false;
      talkBtn.disabled = false; $('send').disabled = false;
      setMood('confused');
      showBubble(!navigator.onLine ? 'Ahora mismo no tengo internet. Cuando vuelva la conexión, pregúntame otra vez.' : 'Me he liado un poco. ¿Me lo repites?');
      hideBubbleLater(7000);
      rest(6000);
    }
  }

  // ---------- Agenda: temporizadores y recordatorios ----------
  // Todo vive en el móvil (localStorage). Un temporizador es un recordatorio con kind 'timer'.
  let items = store.get('sb_items', null);
  if (!items) {
    items = store.get('sb_timers', []).map(t => ({ id: t.id, at: t.end, label: t.label, kind: 'timer' }));
    store.set('sb_items', items);
  }
  items = items.filter(t => t.at > Date.now() - 6 * 3600e3);
  const X_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const pending = () => items.filter(t => !t.done).sort((a, b) => a.at - b.at);
  function saveItems() { store.set('sb_items', items); renderTimers(); renderAgenda(); }
  function fmt(ms) {
    const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0');
  }
  function whenText(at) {
    const d = new Date(at), now = new Date();
    const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const diff = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - day0) / 864e5);
    const hm = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    if (diff === 0) return 'hoy ' + hm;
    if (diff === 1) return 'mañana ' + hm;
    if (diff > 1 && diff < 7) return d.toLocaleDateString('es-ES', { weekday: 'long' }) + ' ' + hm;
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) + ' ' + hm;
  }
  // Para la IA: lo que tiene apuntado, con fecha legible
  const agendaForAI = () => pending().slice(0, 30).map(t => (t.kind === 'timer' ? 'temporizador ' : '') + '"' + t.label + '" ' + whenText(t.at));

  function renderTimers() {
    const box = $('timers');
    box.textContent = '';
    // Arriba solo los temporizadores en marcha y lo que suena en la próxima hora
    for (const t of pending().filter(t => t.kind === 'timer' || t.at - Date.now() < 3600e3).slice(0, 2)) {
      const row = document.createElement('div'); row.className = 'timer';
      const name = document.createElement('span'); name.textContent = t.label;
      const left = document.createElement('b'); left.dataset.id = t.id; left.textContent = fmt(t.at - Date.now());
      const x = document.createElement('button'); x.type = 'button'; x.innerHTML = X_ICON; x.setAttribute('aria-label', 'Quitar ' + t.label);
      x.onclick = () => removeItem(t.id);
      row.append(name, left, x); box.append(row);
    }
    const n = pending().length;
    const badge = $('dayCount');
    badge.textContent = n; badge.hidden = !n;
  }
  function renderAgenda() {
    const box = $('agenda');
    if (!box) return;
    box.textContent = '';
    const list = pending();
    if (!list.length) {
      const p = document.createElement('p'); p.className = 'empty';
      p.textContent = 'No tienes nada apuntado. Dile a Sea Bunny, por ejemplo: «Recuérdame mañana a las 9 llamar a Marco».';
      box.append(p);
    }
    let lastDay = '';
    for (const t of list) {
      const d = new Date(t.at);
      const day = whenText(t.at).replace(/ \d.*$/, '');
      if (day !== lastDay) { const s = document.createElement('p'); s.className = 'day'; s.textContent = day; box.append(s); lastDay = day; }
      const row = document.createElement('div'); row.className = 'item';
      const tm = document.createElement('time'); tm.textContent = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
      const name = document.createElement('span'); name.textContent = (t.kind === 'timer' ? 'Temporizador · ' : '') + t.label;
      const x = document.createElement('button'); x.type = 'button'; x.className = 'ibtn small'; x.innerHTML = X_ICON; x.setAttribute('aria-label', 'Borrar ' + t.label);
      x.onclick = () => removeItem(t.id);
      row.append(tm, name, x); box.append(row);
    }
    paintNotify();
  }

  // Avisos del sistema (solo mientras el móvil mantiene viva la app)
  function paintNotify() {
    const b = $('notifyBtn'), hint = $('notifyHint');
    if (!b) return;
    const ok = 'Notification' in window;
    const perm = ok ? Notification.permission : 'unsupported';
    b.hidden = perm === 'granted' || perm === 'unsupported';
    hint.textContent = perm === 'granted' ? (pushInfo && pushInfo.ready ? 'Los avisos están activados, también con la app cerrada.' : 'Los avisos están activados mientras la app sigue abierta.')
      : perm === 'denied' ? 'Los avisos están bloqueados. Actívalos en los ajustes del navegador para esta web.'
      : perm === 'unsupported' ? 'Este navegador no permite avisos.'
      : 'Activa los avisos para que Sea Bunny te llame aunque estés en otra app.';
  }
  async function askNotify() {
    if (!('Notification' in window) || Notification.permission !== 'default') return paintNotify();
    try { await Notification.requestPermission(); } catch {}
    paintNotify();
    if (Notification.permission === 'granted') pending().filter(t => !t.msg).forEach(schedulePush);
  }
  async function notify(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const opts = { body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', vibrate: [200, 100, 200], tag: 'sb-' + Date.now(), requireInteraction: true };
      if (reg) reg.showNotification(title, opts); else new Notification(title, opts);
    } catch {}
  }

  // ---------- Avisos con la app cerrada (Web Push + QStash) ----------
  let pushInfo = null;
  const pushInfoP = fetch('/api/remind').then(r => r.json()).then(j => (pushInfo = j)).catch(() => null);
  function b64ToBytes(b64) {
    const pad = '='.repeat((4 - b64.length % 4) % 4);
    const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, c => c.charCodeAt(0));
  }
  async function getSub() {
    await pushInfoP;
    if (!pushInfo || !pushInfo.ready || !('PushManager' in window) || Notification.permission !== 'granted') return null;
    const reg = await navigator.serviceWorker.ready;
    return (await reg.pushManager.getSubscription())
      || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(pushInfo.publicKey) });
  }
  async function schedulePush(item) {
    try {
      if (item.msg || item.at < Date.now() + 15e3) return;
      const sub = await getSub();
      if (!sub) return;
      const r = await fetch('/api/remind', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub.toJSON(), at: item.at, label: item.label, kind: item.kind, id: item.id }) });
      const j = await r.json();
      if (j.messageId) { const it = items.find(o => o.id === item.id); if (it) { it.msg = j.messageId; store.set('sb_items', items); } }
    } catch {}
  }
  function removeItem(id) {
    const it = items.find(o => o.id === id);
    items = items.filter(o => o.id !== id);
    saveItems();
    if (it && it.msg) fetch('/api/remind', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messageId: it.msg }) }).catch(() => {});
  }

  function doAction(a) {
    if (!a || typeof a !== 'object') return false;
    let at = 0, kind = 'reminder';
    if (a.type === 'timer' && Number(a.seconds) > 0) { at = Date.now() + Math.min(Number(a.seconds), 86400) * 1000; kind = 'timer'; }
    else if (a.type === 'alarm' && Number.isFinite(Number(a.hour))) {
      const d = new Date(); d.setHours(Number(a.hour), Number(a.minute) || 0, 0, 0);
      if (d <= new Date()) d.setDate(d.getDate() + 1);
      at = d.getTime();
    } else if (a.type === 'reminder' && a.at) {
      const m = String(a.at).match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})/);
      if (m) at = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime();
      if (at && at < Date.now() - 60e3) at += 864e5; // si cae en el pasado, al día siguiente
    } else if (a.type === 'cancel' && a.label) {
      const q = String(a.label).toLowerCase();
      const hit = pending().find(t => t.label.toLowerCase().includes(q) || q.includes(t.label.toLowerCase()));
      if (hit) { removeItem(hit.id); return true; }
      return false;
    }
    if (!at) return false;
    const item = { id: String(Date.now()) + Math.random().toString(36).slice(2, 6), at, label: String(a.label || 'Sea Bunny').slice(0, 80), kind };
    items.push(item);
    saveItems();
    (kind === 'reminder' ? askNotify() : Promise.resolve()).then(() => schedulePush(item));
    return true;
  }
  setInterval(() => {
    const now = Date.now();
    const due = items.filter(t => !t.done && t.at <= now);
    if (due.length) {
      items = items.filter(t => !due.includes(t));
      saveItems();
      const line = (due.some(t => t.kind === 'timer') ? '¡Tiempo! ' : '¡Te recuerdo! ') + due.map(t => t.label).join(', ') + '.';
      addHistory('model', line);
      try { navigator.vibrate && navigator.vibrate([200, 100, 200, 100, 300]); } catch {}
      if (document.hidden && !due.some(t => t.msg)) notify('Sea Bunny', line);
      setMood('reminder'); sea.burst(8);
      chirp(6, 1.2);
      setTimeout(() => speak(line, 'reminder'), 500);
    }
    for (const b of document.querySelectorAll('.timer b')) {
      const t = items.find(x => x.id === b.dataset.id);
      if (t) b.textContent = fmt(t.at - now);
    }
  }, 500);

  // ---------- Hablar: toca para hablar, vuelve a tocar para enviar ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, heard = '', interim = '', sendOnEnd = true;
  const MIC_ERRORS = {
    'not-allowed': 'No tengo permiso para el micrófono. Toca el candado junto a la dirección y permite el micrófono.',
    'service-not-allowed': 'Tu navegador no me deja usar su reconocimiento de voz. Prueba con Chrome.',
    'audio-capture': 'No encuentro ningún micrófono. ¿Lo está usando otra app?',
    'network': 'Para entenderte necesito internet y ahora no llego. Prueba otra vez.',
    'language-not-supported': 'Tu móvil no reconoce ese idioma. Cámbialo en Ajustes.',
  };
  function setTalkUi(on) {
    talkBtn.classList.toggle('holding', on);
    talkBtn.setAttribute('aria-pressed', on);
    talkLabel.textContent = on ? 'Te escucho · toca para enviar' : 'Toca para hablar';
  }
  function startListening() {
    if (!SR) { openTyper('Este navegador no me deja oírte. Escríbeme aquí, o abre la app en Chrome.'); return; }
    if (busy || listening) return;
    try { speechSynthesis.cancel(); } catch {}
    heard = ''; interim = ''; sendOnEnd = true;
    try {
      rec = new SR();
      rec.lang = settings.lang;
      rec.interimResults = true;
      rec.continuous = false;   // en Android, continuous da resultados duplicados y se corta
      rec.maxAlternatives = 1;
    } catch { openTyper('No he podido encender el micrófono. Escríbeme aquí.'); return; }
    rec.onstart = () => {
      listening = true;
      setTalkUi(true);
      setMood('listening'); bubble.classList.add('hide');
      setCaption('Te escucho…');
      S.squash.v += .05;
    };
    rec.onresult = e => {
      let fin = '', tmp = '';
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) fin += r[0].transcript; else tmp += r[0].transcript;
      }
      if (fin) heard = fin;
      interim = tmp;
      const live = (heard + ' ' + interim).trim();
      if (live) setCaption(live, true);
    };
    rec.onerror = e => {
      const msg = MIC_ERRORS[e.error];
      if (msg) {
        sendOnEnd = false;
        showBubble(msg); setMood('confused'); hideBubbleLater(9000); rest(6000);
      }
    };
    rec.onend = () => {
      const was = listening;
      listening = false;
      setTalkUi(false);
      const text = (heard || interim).trim();
      if (text && sendOnEnd) ask(text);
      else if (was && sendOnEnd) { setCaption('No te he oído. Toca y habla cerca del móvil.'); setMood(resting()); }
    };
    try { rec.start(); }
    catch { listening = false; setTalkUi(false); }
  }
  function stopListening(send = true) {
    sendOnEnd = send;
    if (rec) { try { rec.stop(); } catch {} }
  }
  // El reconocimiento se arranca directamente dentro del toque (gesto del usuario):
  // así Android pide el permiso y no lo bloquea.
  talkBtn.addEventListener('click', () => {
    unlockAudio();
    if (listening) stopListening(true);
    else startListening();
  });

  // ---------- Mimos: tocar a Sea Bunny ----------
  svg.addEventListener('pointerdown', e => { unlockAudio(); S.squash.v += .07; pokePointer(e); });
  svg.addEventListener('click', () => pet());
  svg.addEventListener('contextmenu', e => e.preventDefault());
  let holding = false;

  let taps = [];
  function pokePointer(e) {
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    pointer = { x: Math.max(-1, Math.min(1, (p.x - 217) / 140)), y: Math.max(-1, Math.min(1, (p.y - 222) / 140)), at: performance.now() / 1000 };
  }
  function pet() {
    hopStart = performance.now() / 1000;
    if (busy) return;
    const now = performance.now();
    taps = taps.filter(x => now - x < 2500);
    taps.push(now);
    if (taps.length >= 6) {
      taps = [];
      tempMood('confused', 2400);
      showBubble('¡Ay, que me mareo!'); hideBubbleLater(2600);
      chirp(4, 1.25);
    } else {
      tempMood('happy', 1400);
      sea.burst(2);
      chirp(2, 1.4);
    }
  }
  $('stage').addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || holding) pokePointer(e); });

  // ---------- Escribir ----------
  function openTyper(msg) {
    $('dock').hidden = true; $('form').hidden = false;
    if (msg) setCaption(msg);
    setTimeout(() => input.focus(), 50);
  }
  function closeTyper() {
    $('form').hidden = true; $('dock').hidden = false;
    setCaption(HINT());
  }
  $('kbBtn').addEventListener('click', () => openTyper());
  $('micBack').addEventListener('click', closeTyper);
  $('form').addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
  $('chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) ask(b.textContent); });

  // ---------- Historial ----------
  function addHistory(role, text) {
    history.push({ role, text, ts: Date.now() });
    if (history.length > 300) history = history.slice(-300);
    store.set('sb_history', history);
  }
  function renderHistory() {
    const box = $('history');
    box.textContent = '';
    if (!history.length) {
      const p = document.createElement('p'); p.className = 'empty';
      p.textContent = 'Todavía no habéis hablado. Cierra esto y mantén pulsado a Sea Bunny.';
      box.append(p); return;
    }
    let lastDay = '';
    for (const h of history) {
      const d = new Date(h.ts);
      const day = d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
      if (day !== lastDay) { const s = document.createElement('p'); s.className = 'day'; s.textContent = day; box.append(s); lastDay = day; }
      const m = document.createElement('div'); m.className = 'msg ' + h.role;
      m.textContent = h.text;
      const tm = document.createElement('time');
      tm.textContent = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
      m.append(tm); box.append(m);
    }
    requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
  }
  $('clearHist').addEventListener('click', () => { history = []; store.set('sb_history', history); renderHistory(); });

  // ---------- Hojas inferiores ----------
  const scrim = $('scrim');
  let openSheetEl = null, lastFocus = null;
  function openSheet(id) {
    const sh = $(id);
    lastFocus = document.activeElement;
    if (id === 'historySheet') renderHistory();
    if (id === 'settingsSheet') paintSettings();
    if (id === 'daySheet') renderAgenda();
    scrim.hidden = false;
    requestAnimationFrame(() => { scrim.classList.add('on'); sh.classList.add('open'); });
    sh.setAttribute('aria-hidden', 'false');
    openSheetEl = sh;
    document.body.classList.add('sheeted');
    setTimeout(() => { const c = sh.querySelector('[data-close]'); c && c.focus(); }, 60);
  }
  function closeSheet() {
    if (!openSheetEl) return;
    const sh = openSheetEl;
    sh.classList.remove('open'); scrim.classList.remove('on');
    sh.setAttribute('aria-hidden', 'true');
    openSheetEl = null;
    document.body.classList.remove('sheeted');
    setTimeout(() => { scrim.hidden = true; }, 320);
    lastFocus && lastFocus.focus && lastFocus.focus();
  }
  $('chatBtn').addEventListener('click', () => openSheet('historySheet'));
  $('dayBtn').addEventListener('click', () => openSheet('daySheet'));
  $('notifyBtn').addEventListener('click', askNotify);
  $('settingsBtn').addEventListener('click', () => { unlockAudio(); openSheet('settingsSheet'); });
  scrim.addEventListener('click', closeSheet);
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeSheet));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  // deslizar hacia abajo para cerrar
  document.querySelectorAll('.sheet-head').forEach(h => {
    let y0 = null;
    h.addEventListener('pointerdown', e => { y0 = e.clientY; });
    h.addEventListener('pointerup', e => { if (y0 !== null && e.clientY - y0 > 60) closeSheet(); y0 = null; });
  });

  // ---------- Ajustes ----------
  function paintSettings() {
    for (const b of $('voiceSeg').children) b.setAttribute('aria-pressed', b.dataset.v === settings.voice);
    for (const b of $('langSeg').children) b.setAttribute('aria-pressed', b.dataset.l === settings.lang);
  }
  $('voiceSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; settings.voice = b.dataset.v; store.set('sb_settings', settings); paintSettings(); });
  $('langSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; settings.lang = b.dataset.l; store.set('sb_settings', settings); paintSettings(); });
  $('testVoice').addEventListener('click', () => {
    unlockAudio();
    closeSheet();
    const line = settings.lang === 'it-IT' ? 'Ciao! Sono Sea Bunny, il tuo amichetto.' : '¡Hola! Soy Sea Bunny, tu amiguito.';
    sea.burst(5);
    speak(line, 'happy');
  });

  // ---------- Arranque ----------
  applyTod();
  if (history.length) $('chips').hidden = true;
  setCaption(HINT());
  renderTimers();
  renderAgenda();
  setMood(resting());
  requestAnimationFrame(frame);
  sea.start();
  // saludo según la hora, solo la primera vez del día
  const today = new Date().toDateString();
  if (store.get('sb_greeted', '') !== today) {
    store.set('sb_greeted', today);
    const h = new Date().getHours();
    const endOfDay = new Date(); endOfDay.setHours(23, 59, 59, 999);
    const todays = pending().filter(t => t.at <= endOfDay.getTime());
    const plan = todays.length === 1 ? ' Hoy tienes: ' + todays[0].label + ', ' + whenText(todays[0].at).replace('hoy ', 'a las ') + '.'
      : todays.length > 1 ? ' Hoy tienes ' + todays.length + ' cosas apuntadas; la primera, ' + todays[0].label + '.' : '';
    const hello = (h < 6 ? 'Shh… es tardísimo. ¿No puedes dormir?' : h < 13 ? '¡Buenos días!' + (plan ? '' : ' ¿Qué hacemos hoy?') : h < 20 ? '¡Hola!' + (plan ? '' : ' ¿Qué tal va el día?') : '¡Buenas noches! ¿Cómo ha ido el día?') + (h >= 6 && h < 20 ? plan : '');
    setTimeout(() => { showBubble(hello, 1600); hideBubbleLater(8000); }, 700);
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});

  // Para pruebas
  window.seaBunny = { mood: setMood, say: t => { showBubble(t); }, caption: setCaption, tod: v => { document.body.dataset.tod = v; sea.recolor(); }, sheet: openSheet, typer: openTyper };
})();
