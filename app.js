/* Sea Bunny — tu amiguito en un acuario de bolsillo.
   Personaje por piezas (cuerpo, orejas, penacho, ojos, bocas, accesorios) movidas con muelles.
   Se le puede acariciar, reacciona a la inclinación del móvil, al tiempo y a la hora del día. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  let GROW = { size: 1, plume: 1 };
  const svg = $('bunny'), rig = $('rig'), earL = $('earL'), earR = $('earR'), plume = $('plume');
  const eyeL = $('eyeL'), eyeR = $('eyeR'), mouth = $('mouth'), fx = $('fx'), heartsG = $('hearts');
  const blushL = $('blushL'), blushR = $('blushR'), shadow = $('shadow');
  const bubble = $('bubble'), caption = $('caption'), statusEl = $('status'), input = $('text');
  const talkBtn = $('talk'), talkLabel = $('talkLabel'), moodLine = $('moodLine');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const DIMS = {"body":[1009.0,794.0],"body-squash":[574.0,413.0],"body-stretch":[510.0,550.0],"ear":[380.0,681.0],"plume":[645.0,526.0],"e-open-l":[122.0,128.0],"e-open-r":[122.0,124.0],"e-side-l":[117.0,112.0],"e-side-r":[122.0,114.0],"e-look-l":[123.0,117.0],"e-look-r":[125.0,120.0],"e-big-l":[129.0,130.0],"e-big-r":[126.0,127.0],"e-star-l":[126.0,117.0],"e-star-r":[117.0,121.0],"e-heart-l":[122.0,124.0],"e-heart-r":[119.0,118.0],"e-sleep-l":[117.0,79.0],"e-sleep-r":[113.0,75.0],"e-tear-l":[123.0,111.9],"e-tear-r":[125.7,112.9],"e-squeeze-l":[108.2,108.2],"e-squeeze-r":[101.8,108.2],"e-dizzy-l":[121.4,111.9],"e-dizzy-r":[120.3,110.3],"e-half-l":[126.7,86.4],"e-half-r":[120.3,83.2],"e-worry-l":[117.2,129.4],"e-worry-r":[111.9,129.4],"e-happy-l":[121.9,72.6],"e-happy-r":[123.0,69.5],"e-angry-l":[115.6,89.1],"e-angry-r":[109.2,86.9],"e-sly-l":[122.5,86.4],"e-sly-r":[121.9,86.4],"m-dash":[147.0,55.0],"m-smile":[180.0,99.0],"m-laugh":[244.0,165.0],"m-cat":[179.0,81.0],"m-o":[115.0,109.0],"m-shout":[200.0,226.0],"m-blep":[248.0,188.0],"m-wobble":[217.0,85.0],"m-frown":[219.0,114.0],"m-grin":[246.0,132.0],"m-kiss":[133.0,201.0],"m-wavy":[229.0,92.0],"m-talk":[252.0,149.0],"m-laugh2":[296.0,160.0],"m-sly":[248.0,132.0],"x-blush":[154.0,129.0],"x-blush2":[156.0,133.0],"x-tear":[161.0,238.0],"x-sweat":[110.0,166.0],"x-anger":[270.0,244.0],"x-hearts":[227.0,246.0],"x-heart-s":[149.0,140.0],"x-heart":[268.0,225.0],"x-sparkles":[241.0,255.0],"x-zzz":[280.0,224.0],"x-question":[178.0,252.0],"x-excl":[97.0,246.0],"x-note":[193.0,231.0],"x-bubble":[172.0,210.0],"x-star":[129.0,128.0],"a-beanie":[387.0,363.0],"a-scarf":[316.0,347.0],"a-earmuffs":[384.0,290.0],"a-sunglasses":[412.0,162.0],"a-sunhat":[441.0,254.0],"a-raincoat":[363.0,377.0],"a-umbrella":[410.0,369.0],"a-nightcap":[387.0,313.0],"a-headphones":[383.0,329.0],"a-partyhat":[317.0,404.0],"a-chef":[404.0,331.0],"a-bib":[323.0,386.0],"a-cocoa":[381.0,429.0],"a-icecream":[220.0,372.0],"a-book":[346.0,345.0],"a-dumbbell":[440.0,244.0],"a-cake":[338.0,299.0]};

  // ---------- Almacenamiento ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const settings = Object.assign({ voice: 'bunny', lang: 'es-ES' }, store.get('sb_settings', {}));
  if (settings.voice !== 'off') settings.voice = 'bunny'; // idioma bunny o silencio
  let history = store.get('sb_history', []);

  // ---------- Hora del día: cambia el agua del acuario ----------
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
    if (meta) meta.content = getComputedStyle(document.body).getPropertyValue('--paper').trim() || '#FFF6EA';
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

  // ---------- Emociones: cada una es una cara (ojos + boca), postura y efectos ----------
  // ojos: open side happy sleep look big star heart dizzy half worry squeeze tear
  const MOODS = {
    idle:         { label: 'tranquilo',   eyes: 'open',    mouth: 'smile',  ears: [-6, 7],   len: 1,    blush: .45, hop: 0,  fx: null,       breath: [1, 3.2],   plume: [4, 1.6] },
    listening:    { label: 'te escucha',  eyes: 'big',     mouth: 'o',      ears: [0, 1],    len: 1.12, blush: .5,  hop: 0,  fx: null,       breath: [1, 2.4],   plume: [6, 2.2], squash: .03 },
    thinking:     { label: 'pensando',    eyes: 'look',    mouth: 'wobble', ears: [-12, 14], len: 1,    blush: .35, hop: 0,  fx: 'dots',     breath: [.8, 3.4],  plume: [3, 1.2], tilt: -3 },
    talking:      { label: 'hablando',    eyes: 'open',    mouth: 'talk',   ears: [-5, 6],   len: 1.03, blush: .55, hop: 0,  fx: null,       breath: [.6, 2.4],  plume: [6, 2.6] },
    happy:        { label: 'contento',    eyes: 'happy',   mouth: 'laugh',  ears: [-3, 4],   len: 1.06, blush: .8,  hop: 1,  fx: 'sparkles', breath: [1, 2.4],   plume: [10, 4] },
    loved:        { label: 'en las nubes',eyes: 'sleep',   mouth: 'cat',    ears: [-18, 20], len: .97,  blush: 1,   hop: 0,  fx: null,       breath: [1.2, 2.6], plume: [8, 2.4], squash: .05 },
    excited:      { label: 'emocionado',  eyes: 'star',    mouth: 'laugh',  ears: [0, 0],    len: 1.12, blush: .8,  hop: 1.2,fx: 'sparkles', breath: [1, 2],     plume: [12, 5] },
    notification: { label: 'sorprendido', eyes: 'big',     mouth: 'shout',  ears: [2, -2],   len: 1.16, blush: .5,  hop: .6, fx: 'excl',     breath: [1, 2],     plume: [9, 3.6] },
    reminder:     { label: 'te avisa',    eyes: 'star',    mouth: 'grin',   ears: [-2, 3],   len: 1.08, blush: .6,  hop: .5, fx: 'bell',     breath: [1, 2.2],   plume: [9, 3.4] },
    sleeping:     { label: 'durmiendo',   eyes: 'sleep',   mouth: 'dash',   ears: [-26, 28], len: .94,  blush: .35, hop: 0,  fx: 'zzz',      breath: [1.8, 4.8], plume: [2, .7], squash: .04 },
    low_battery:  { label: 'sin pilas',   eyes: 'worry',   mouth: 'wobble',  ears: [-34, 36], len: .92,  blush: .2,  hop: 0,  fx: 'sweat',    breath: [1.4, 4.4], plume: [2, .8], squash: .03 },
    confused:     { label: 'mareado',     eyes: 'dizzy',   mouth: 'wavy',   ears: [-22, 4],  len: 1,    blush: .35, hop: 0,  fx: 'question', breath: [1, 3],     plume: [5, 2], tilt: 6 },
    sad:          { label: 'triste',      eyes: 'tear',    mouth: 'frown',  ears: [-30, 32], len: .94,  blush: .3,  hop: 0,  fx: null,       breath: [1.2, 4],   plume: [2, .8], squash: .02 },
    grumpy:       { label: 'enfurruñado', eyes: 'angry',   mouth: 'wobble', ears: [6, -6],   len: 1.1,  blush: .7,  hop: 0,  fx: 'anger',    breath: [1, 1.6],   plume: [10, 6] },
    hungry:       { label: 'con hambre',  eyes: 'big',     mouth: 'blep',   ears: [-8, 10],  len: 1.04, blush: .55, hop: .3, fx: null,       breath: [1, 2.6],   plume: [6, 2.4] },
    cold:         { label: 'con frío',    eyes: 'worry',    mouth: 'wobble', ears: [-16, 18], len: .97,  blush: .7,  hop: 0,  fx: null,       breath: [1, 2],     plume: [3, 1], shiver: 1.4 },
    bored:        { label: 'aburrido',    eyes: 'side',    mouth: 'dash',   ears: [-20, 22], len: .97,  blush: .35, hop: 0,  fx: null,       breath: [1.3, 4.2], plume: [2, .8] },
  };
  const EMOTION = { happy: 'happy', love: 'loved', loved: 'loved', excited: 'excited', surprised: 'notification', confused: 'confused', sleepy: 'sleeping', sad: 'sad', angry: 'grumpy', tired: 'low_battery', thinking: 'thinking', hungry: 'hungry', neutral: 'idle' };

  let mood = 'idle', busy = false, listening = false;
  let restTimer = null, tempTimer = null;

  const S = {
    earL: new Spring(-6, .12, .78), earR: new Spring(7, .12, .78), len: new Spring(1, .12, .7),
    tilt: new Spring(0, .06, .8), squash: new Spring(0, .2, .62), lean: new Spring(0, .1, .74),
    x: new Spring(0, .05, .8), plume: new Spring(0, .08, .72), sink: new Spring(0, .08, .75),
    lookX: new Spring(0, .1, .7), lookY: new Spring(0, .1, .7), size: new Spring(1, .15, .7),
    blush: new Spring(.45, .08, .7), talk: new Spring(0, .35, .55),
  };
  let pointer = { x: 0, y: 0, at: -99 };
  let glance = { x: 0, y: 0, until: -1 };
  let tiltIn = { x: 0, y: 0, at: -99 };
  let nextBlink = 1.5, blinkStart = -1, doubleBlink = false;
  let hopStart = -9, plumeBoostUntil = -1, nextIdle = 4;
  let prevY = 0, lastT = 0, fxEls = [];
  let speakingUntil = 0, syllables = [];
  let faceOverride = null;   // { eyes, mouth, until } para gestos rápidos (bostezo, blep…)
  let act = null;            // { name, t0, dur } comportamiento en curso
  let leanTarget = 0, petting = false;

  // ---------- Cara: ojos y boca son imágenes que se cambian ----------
  const EYE_SCALE = 40 / DIMS['e-open-l'][0], MOUTH_SCALE = 22 / DIMS['m-smile'][0];
  const EYES = {
    open: ['e-open-l', 'e-open-r'], side: ['e-side-l', 'e-side-r'], happy: ['e-happy-l', 'e-happy-r'],
    sleep: ['e-sleep-l', 'e-sleep-r'], look: ['e-look-l', 'e-look-r'], big: ['e-big-l', 'e-big-r'],
    star: ['e-star-l', 'e-star-r'], heart: ['e-heart-l', 'e-heart-r'], dizzy: ['e-dizzy-l', 'e-dizzy-r'],
    half: ['e-half-l', 'e-half-r'], worry: ['e-worry-l', 'e-worry-r'],
    squeeze: ['e-squeeze-l', 'e-squeeze-r'], tear: ['e-tear-l', 'e-tear-r'], angry: ['e-angry-l', 'e-angry-r'], sly: ['e-sly-l', 'e-sly-r'],
  };
  const NO_BLINK = new Set(['happy', 'sleep', 'squeeze', 'dizzy', 'heart', 'star']);
  function mkImage(parent, cls) { const i = document.createElementNS(NS, 'image'); if (cls) i.setAttribute('class', cls); parent.appendChild(i); return i; }
  const eyeImgL = mkImage(eyeL), eyeImgR = mkImage(eyeR), mouthImg = mkImage(mouth);
  function setPart(img, name, scale, mirror) {
    if (img.dataset.name === name + (mirror ? '|m' : '')) return;
    img.dataset.name = name + (mirror ? '|m' : '');
    const d = DIMS[name] || [40, 40];
    const w = d[0] * scale, h = d[1] * scale;
    img.setAttribute('href', '/parts/' + name + '.webp');
    img.setAttribute('width', w.toFixed(1)); img.setAttribute('height', h.toFixed(1));
    img.setAttribute('x', (-w / 2).toFixed(1)); img.setAttribute('y', (-h / 2).toFixed(1));
    img.setAttribute('transform', mirror ? 'scale(-1 1)' : '');
  }
  let curEyes = '', curMouth = '';
  function setFace(eyes, mouthName) {
    if (eyes !== curEyes) {
      curEyes = eyes;
      const pair = EYES[eyes] || EYES.open;
      setPart(eyeImgL, pair[0], EYE_SCALE, false);
      setPart(eyeImgR, pair[1], EYE_SCALE, false);
    }
    if (mouthName !== curMouth) { curMouth = mouthName; setPart(mouthImg, 'm-' + mouthName, MOUTH_SCALE, false); }
  }

  function setMood(m) {
    if (!MOODS[m]) m = 'idle';
    mood = m;
    const c = MOODS[m];
    statusEl.textContent = 'Sea Bunny está ' + c.label;
    paintMoodLine();
    buildFx(c.fx);
  }

  // ---------- Efectos alrededor de la cabeza ----------
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    (parent || fx).appendChild(e);
    return e;
  }
  function img(name, w, parent) {
    const d = DIMS[name] || [40, 40], h = w * d[1] / d[0];
    const g = el('g', {}, parent);
    el('image', { href: '/parts/' + name + '.webp', width: w, height: h.toFixed(1), x: -w / 2, y: (-h / 2).toFixed(1) }, g);
    return g;
  }
  function buildFx(kind) {
    fx.textContent = '';
    fxEls = [];
    if (kind === 'zzz') fxEls.push(img('x-zzz', 58));
    else if (kind === 'question') fxEls.push(img('x-question', 30));
    else if (kind === 'excl') fxEls.push(img('x-excl', 18));
    else if (kind === 'sparkles') fxEls.push(img('x-sparkles', 56));
    else if (kind === 'anger') fxEls.push(img('x-anger', 34));
    else if (kind === 'sweat') fxEls.push(img('x-sweat', 18));
    else if (kind === 'tear') fxEls.push(img('x-tear', 14));
    else if (kind === 'note') fxEls.push(img('x-note', 28));
    else if (kind === 'dots') {
      [5, 8, 12].forEach(r => fxEls.push(el('circle', { r, fill: '#FFFFFF', stroke: 'rgba(42,30,28,.12)', 'stroke-width': 1.5 })));
    } else if (kind === 'bell') {
      const g = el('g', {});
      el('circle', { cx: 0, cy: -18, r: 3.5, fill: 'none', stroke: '#E0A21F', 'stroke-width': 2.5 }, g);
      el('path', { d: 'M-14 8 C-14 -6 -9 -16 0 -16 C9 -16 14 -6 14 8 L19 13 L-19 13 Z', fill: 'url(#gBell)' }, g);
      el('circle', { cx: 0, cy: 16, r: 4.5, fill: '#C98A12' }, g);
      fxEls.push(g);
    }
  }
  function animateFx(kind, t) {
    if (!kind || !fxEls.length) return;
    const e = fxEls[0];
    if (kind === 'zzz') e.setAttribute('transform', `translate(${318 + Math.sin(t * 1.2) * 5} ${70 - (t * 8 % 14)}) scale(${.9 + Math.sin(t * 1.6) * .08})`), e.setAttribute('opacity', (.75 + Math.sin(t * 1.6) * .25).toFixed(2));
    else if (kind === 'question') e.setAttribute('transform', `translate(318 ${92 + Math.sin(t * 2.4) * 5}) rotate(${Math.sin(t * 1.7) * 10})`);
    else if (kind === 'excl') e.setAttribute('transform', `translate(316 ${88 + Math.abs(Math.sin(t * 7)) * -8}) rotate(${Math.sin(t * 9) * 8})`);
    else if (kind === 'sparkles') e.setAttribute('transform', `translate(318 96) rotate(${Math.sin(t * 2) * 8}) scale(${1 + Math.sin(t * 6) * .12})`), e.setAttribute('opacity', (.7 + Math.sin(t * 6) * .3).toFixed(2));
    else if (kind === 'anger') e.setAttribute('transform', `translate(312 106) scale(${1 + Math.abs(Math.sin(t * 8)) * .18})`);
    else if (kind === 'sweat') e.setAttribute('transform', `translate(312 ${128 + (t * 14 % 22)})`), e.setAttribute('opacity', (1 - (t * 14 % 22) / 22).toFixed(2));
    else if (kind === 'tear') e.setAttribute('transform', `translate(176 ${238 + (t * 18 % 30)})`), e.setAttribute('opacity', (1 - (t * 18 % 30) / 30).toFixed(2));
    else if (kind === 'note') e.setAttribute('transform', `translate(${316 + Math.sin(t * 2) * 6} ${96 - (t * 10 % 20)}) rotate(${Math.sin(t * 3) * 12})`);
    else if (kind === 'dots') {
      const pos = [[300, 118], [318, 96], [340, 70]];
      fxEls.forEach((d, i) => {
        const p = ((t * .9 - i * .22) % 1 + 1) % 1;
        const on = p < .7 ? Math.min(1, p * 5) : Math.max(0, 1 - (p - .7) * 4);
        d.setAttribute('cx', pos[i][0]); d.setAttribute('cy', pos[i][1] + Math.sin(t * 2 + i) * 2);
        d.setAttribute('opacity', on.toFixed(2));
      });
    } else if (kind === 'bell') e.setAttribute('transform', `translate(318 100) rotate(${Math.sin(t * 9) * 22})`);
  }

  // Corazones que salen al acariciarlo
  const hearts = [];
  function spawnHeart(x, y, big) {
    if (reduced && hearts.length > 2) return;
    const g = img(big ? 'x-heart' : 'x-heart-s', big ? 46 : 30, heartsG);
    hearts.push({ g, x, y, vx: (Math.random() - .5) * 1.2, vy: -1.4 - Math.random(), life: 1, rot: (Math.random() - .5) * 30 });
  }
  function animateHearts(f) {
    for (let i = hearts.length - 1; i >= 0; i--) {
      const h = hearts[i];
      h.x += h.vx * f; h.y += h.vy * f; h.vy *= .985; h.life -= .016 * f;
      if (h.life <= 0) { h.g.remove(); hearts.splice(i, 1); continue; }
      const s = .6 + Math.min(1, (1 - h.life) * 5) * .4;
      h.g.setAttribute('transform', `translate(${h.x.toFixed(1)} ${h.y.toFixed(1)}) rotate(${h.rot.toFixed(1)}) scale(${s.toFixed(2)})`);
      h.g.setAttribute('opacity', Math.min(1, h.life * 2).toFixed(2));
    }
  }

  // Ondas en el agua mientras le hablas
  const ripplesG = $('ripples');
  const rippleEls = [0, 1, 2].map(() => el('ellipse', { cx: 200, cy: 336, rx: 0, ry: 0, opacity: 0 }, ripplesG));
  function animateRipples(t) {
    rippleEls.forEach((e, i) => {
      if (!listening) { e.setAttribute('opacity', 0); return; }
      const p = ((t * .7 + i / 3) % 1);
      e.setAttribute('rx', (130 + p * 110).toFixed(1));
      e.setAttribute('ry', (10 + p * 12).toFixed(1));
      e.setAttribute('opacity', ((1 - p) * .6).toFixed(2));
    });
  }

  // ---------- Bucle del personaje ----------
  const BASE = { earL: [203, 136], earR: [265, 139], plume: [112, 150], eyeL: [184, 223], eyeR: [284, 222], mouth: [233, 247] };

  function frame(ms) {
    const t = ms / 1000;
    const dt = Math.min(.05, Math.max(.001, t - lastT || .016));
    lastT = t;
    const f = dt * 60;
    const c = MOODS[mood];
    const m = reduced ? .25 : 1;

    // respiración + aplastar/estirar
    const br = Math.sin(t * Math.PI * 2 / c.breath[1]) * c.breath[0] * m;
    let sx = 1 - br * .012, sy = 1 + br * .022 - (c.squash || 0);
    const sq = S.squash.step(0, f);
    sx *= 1 + sq; sy *= 1 - sq;

    let y = 0, xOff = 0;
    if (c.hop) {
      const p = (t * 1.5) % 1;
      y -= Math.sin(p * Math.PI) * 16 * c.hop * m;
      if (p < .06 || p > .94) sy -= .035 * c.hop;
    }
    const hp = (t - hopStart) / .45;
    if (hp >= 0 && hp <= 1) y -= Math.sin(hp * Math.PI) * 22 * m;
    if (c.shiver) xOff += Math.sin(t * 46) * c.shiver * m;

    // comportamientos en curso
    let actLean = 0, actX = 0;
    if (act) {
      const p = (t - act.t0) / act.dur;
      if (p >= 1) act = null;
      else if (act.name === 'wiggle') actLean = Math.sin(p * Math.PI * 6) * 9 * (1 - p);
      else if (act.name === 'shuffle') actX = Math.sin(p * Math.PI) * act.dir * 26;
      else if (act.name === 'stretch') { sy += Math.sin(p * Math.PI) * .08; sx -= Math.sin(p * Math.PI) * .04; }
      else if (act.name === 'sneeze' && p > .55 && p < .62) S.squash.v -= .04;
    }

    // hablar
    let talkTarget = 0;
    if (t * 1000 < speakingUntil || mood === 'talking') {
      if (syllables.length) {
        const now = performance.now();
        for (const s of syllables) {
          const d = (now - s) / 1000;
          if (d >= 0 && d < .11) talkTarget = Math.max(talkTarget, Math.sin((d / .11) * Math.PI));
        }
      } else if (mood === 'talking') talkTarget = .25 + .75 * Math.abs(Math.sin(t * 12.5) * Math.sin(t * 4.3 + 1));
    }
    const talk = S.talk.step(talkTarget, f);
    if (mood === 'talking') y -= talk * 3;

    const vy = (y - prevY) / Math.max(f, .5);
    prevY = y;

    // inclinación del móvil
    const tiltOn = t - tiltIn.at < 3;
    const tiltX = tiltOn ? tiltIn.x : 0;
    const lean = S.lean.step(leanTarget + actLean, f);
    const x = S.x.step(actX, f) + xOff;
    const sway = Math.sin(t * .7) * 1.2 * m;
    const tilt = S.tilt.step((c.tilt || 0) + sway, f);
    rig.setAttribute('transform', `translate(${(200 + x).toFixed(2)} ${(335 + y).toFixed(2)}) rotate(${(tilt + lean * .35).toFixed(2)}) scale(${(sx * GROW.size).toFixed(4)} ${(sy * GROW.size).toFixed(4)}) translate(-200 -335)`);
    shadow.setAttribute('cx', (200 + x * .7).toFixed(1));
    shadow.setAttribute('rx', (124 * (1 + y / 160)).toFixed(1));
    shadow.setAttribute('opacity', (.22 * (1 + y / 90)).toFixed(3));

    // orejas con inercia
    const wigL = Math.sin(t * 1.3) * 1.6 * m, wigR = Math.sin(t * 1.1 + 1.7) * 1.6 * m;
    // Las orejas nunca giran tanto como para que se vea su raíz: cuando está
    // cansado o dormido se "hunden" en la cabeza y se encogen en vez de caerse de lado.
    const EAR_MAX = 13;
    const clampA = v => Math.max(-EAR_MAX, Math.min(EAR_MAX, v));
    const droop = Math.max(0, (Math.abs(c.ears[0]) + Math.abs(c.ears[1])) / 2 - 10);
    const sink = S.sink.step(droop * .55, f);
    const aL = S.earL.step(clampA(c.ears[0] * .55 + vy * 3 - lean * .8 + wigL), f);
    const aR = S.earR.step(clampA(c.ears[1] * .55 - vy * 3 - lean * .8 + wigR), f);
    const len = S.len.step(c.len - droop * .004 + talk * .03, f);
    earL.setAttribute('transform', `translate(${BASE.earL[0]} ${(BASE.earL[1] + sink).toFixed(2)}) rotate(${aL.toFixed(2)}) scale(1 ${len.toFixed(3)})`);
    earR.setAttribute('transform', `translate(${BASE.earR[0]} ${(BASE.earR[1] + sink).toFixed(2)}) rotate(${aR.toFixed(2)}) scale(1 ${len.toFixed(3)})`);

    // penacho
    const boost = t < plumeBoostUntil ? 2.2 : 1;
    const pa = Math.sin(t * c.plume[1] * boost) * c.plume[0] * boost * m;
    const ps = S.plume.step(0, f);
    plume.setAttribute('transform', `translate(${BASE.plume[0]} ${BASE.plume[1]}) rotate(${(-24 + pa + ps - lean * .6).toFixed(2)}) scale(${(GROW.plume * (1 + Math.sin(t * c.plume[1] * 1.3) * .03 * boost)).toFixed(3)})`);

    // mirada
    let lx = 0, ly = 0;
    if (t - pointer.at < 2.5) { lx = pointer.x; ly = pointer.y; }
    else if (tiltOn) { lx = tiltIn.x; ly = tiltIn.y; }
    else if (t < glance.until) { lx = glance.x; ly = glance.y; }
    const gx = S.lookX.step(lx, f), gy = S.lookY.step(ly, f);

    // cara
    const fo = faceOverride && t < faceOverride.until ? faceOverride : null;
    if (faceOverride && !fo) faceOverride = null;
    const eyes = fo && fo.eyes ? fo.eyes : c.eyes;
    let mouthName = fo && fo.mouth ? fo.mouth : c.mouth;
    if (mouthName === 'talk') mouthName = talk > .45 ? 'talk' : talk > .15 ? 'o' : 'smile';
    setFace(eyes, mouthName);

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
    if (NO_BLINK.has(eyes)) open = 1;
    const size = S.size.step(mood === 'listening' ? 1.1 : 1, f);
    const ex = gx * 8, ey = gy * 6;
    eyeL.setAttribute('transform', `translate(${BASE.eyeL[0] + ex} ${BASE.eyeL[1] + ey}) scale(${size.toFixed(3)} ${(size * open).toFixed(3)})`);
    eyeR.setAttribute('transform', `translate(${BASE.eyeR[0] + ex} ${BASE.eyeR[1] + ey}) scale(${size.toFixed(3)} ${(size * open).toFixed(3)})`);
    mouth.setAttribute('transform', `translate(${BASE.mouth[0] + gx * 5} ${BASE.mouth[1] + gy * 4}) scale(${(1 + talk * .12).toFixed(3)})`);

    const bl = S.blush.step(petting ? 1 : c.blush, f);
    blushL.setAttribute('opacity', bl.toFixed(2)); blushR.setAttribute('opacity', bl.toFixed(2));
    blushL.setAttribute('transform', `translate(${gx * 5} ${gy * 4})`); blushR.setAttribute('transform', `translate(${gx * 5} ${gy * 4})`);

    animateFx(c.fx, t);
    animateHearts(f);
    animateRipples(t);
    petTick(t, dt);
    idleBehaviour(t);
    requestAnimationFrame(frame);
  }

  // Cosas que hace solo, para que parezca vivo
  function idleBehaviour(t) {
    if (mood !== 'idle' || busy || listening || petting || t < nextIdle) return;
    nextIdle = t + 2.5 + Math.random() * 4.5;
    const r = Math.random();
    if (r < .2) glance = { x: Math.random() * 1.6 - .8, y: Math.random() * 1 - .5, until: t + 1.2 + Math.random() };
    else if (r < .32) (Math.random() < .5 ? S.earL : S.earR).v += (Math.random() < .5 ? -1 : 1) * 2.5;
    else if (r < .42) plumeBoostUntil = t + 1.3;
    else if (r < .5) { hopStart = t; sea.burst(3); }
    else if (r < .58) { faceOverride = { eyes: 'sleep', mouth: 'shout', until: t + 1.3 }; act = { name: 'stretch', t0: t, dur: 1.3 }; }
    else if (r < .66) act = { name: 'wiggle', t0: t, dur: 1.2 };
    else if (r < .74) act = { name: 'shuffle', t0: t, dur: 2.2, dir: Math.random() < .5 ? -1 : 1 };
    else if (r < .8) faceOverride = { mouth: 'blep', until: t + 1.1 };
    else if (r < .85) { faceOverride = { eyes: 'squeeze', mouth: 'shout', until: t + .5 }; act = { name: 'sneeze', t0: t, dur: .9 }; setTimeout(() => sea.burst(6), 500); }
    else if (r < .9) faceOverride = Math.random() < .5 ? { eyes: 'side', until: t + 1.6 } : { eyes: 'sly', mouth: 'sly', until: t + 1.6 };
    else if (r < .95) faceOverride = { mouth: 'cat', until: t + 2 };
    else glance = { x: 0, y: -1, until: t + 1.4 };
  }

  // ---------- El acuario (canvas) ----------
  const sea = (() => {
    const cv = $('sea'), ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, colors = null;
    const motes = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), r: .8 + Math.random() * 1.8, s: .002 + Math.random() * .006, ph: Math.random() * 6.28 }));
    const blobs = Array.from({ length: 5 }, (_, i) => ({ x: Math.random(), y: Math.random() * .6, r: .25 + Math.random() * .2, ph: i * 1.3 }));
    const bubbles = [];
    function readColors() {
      const cs = getComputedStyle(document.body);
      colors = { top: cs.getPropertyValue('--tank-top').trim(), bot: cs.getPropertyValue('--tank-bot').trim(), glow: cs.getPropertyValue('--glow').trim() };
    }
    function resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function origin() {
      const r = svg.getBoundingClientRect(), c = cv.getBoundingClientRect();
      return { x: r.left - c.left + r.width / 2, y: r.top - c.top + r.height * .8, w: r.width };
    }
    function burst(n) {
      if (reduced || !cv.offsetParent) return;
      const o = origin();
      for (let i = 0; i < n; i++) bubbles.push({ x: o.x + (Math.random() - .5) * o.w * .5, y: o.y - Math.random() * 30, r: 2 + Math.random() * 5, v: .5 + Math.random() * .8, ph: Math.random() * 6.28, life: 1 });
    }
    function draw(ms) {
      const t = ms / 1000;
      if (!colors) readColors();
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, colors.top); g.addColorStop(1, colors.bot);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // manchas de luz que se mueven (cáusticas suaves)
      for (const b of blobs) {
        const bx = (b.x + Math.sin(t * .13 + b.ph) * .08) * W, by = (b.y + Math.cos(t * .11 + b.ph) * .05) * H;
        const rad = b.r * Math.max(W, H);
        const rg = ctx.createRadialGradient(bx, by, 0, bx, by, rad);
        rg.addColorStop(0, `rgba(${colors.glow},.20)`); rg.addColorStop(1, `rgba(${colors.glow},0)`);
        ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
      }
      // partículas
      for (const p of motes) {
        if (!reduced) { p.y -= p.s * .25; p.x += Math.sin(t * .4 + p.ph) * .0004; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); } }
        const a = .25 + .4 * (0.5 + 0.5 * Math.sin(t * 1.3 + p.ph));
        ctx.fillStyle = `rgba(${colors.glow},${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x * W, p.y * H, p.r, 0, 6.283); ctx.fill();
      }
      // burbujas
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.y -= b.v * 1.6; b.x += Math.sin(t * 3 + b.ph) * .5; b.life -= .004;
        if (b.y < -20 || b.life <= 0) { bubbles.splice(i, 1); continue; }
        ctx.strokeStyle = `rgba(255,255,255,${(.8 * b.life).toFixed(3)})`; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${(.5 * b.life).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(b.x - b.r * .35, b.y - b.r * .35, b.r * .3, 0, 6.283); ctx.fill();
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
  let typeTimer = null, bubbleHideTimer = null, lastSaid = { t: '', at: 0 };
  // Si no cabe, se difumina y aparece «Leer todo»: lo abres y lo lees entero.
  function checkOverflow() {
    const more = bubble.scrollHeight > bubble.clientHeight + 2;
    bubble.classList.toggle('more', more);
    $('readAll').hidden = !more;
  }
  function showBubble(text, durationMs = 0) {
    clearInterval(typeTimer); clearTimeout(bubbleHideTimer);
    bubble.classList.remove('think', 'hide', 'more');
    $('readAll').hidden = true;
    const n = String(text).length;
    bubble.classList.toggle('m', n > 80 && n <= 150);
    bubble.classList.toggle('s', n > 150);
    lastSaid = { t: String(text), at: Date.now() };
    if (!durationMs || reduced) { bubble.textContent = text; checkOverflow(); return; }
    const chars = [...text];
    let i = 0;
    const step = Math.max(14, Math.min(70, durationMs / Math.max(1, chars.length)));
    bubble.textContent = '';
    typeTimer = setInterval(() => {
      i = Math.min(chars.length, i + 1);
      bubble.textContent = chars.slice(0, i).join('');
      if (i % 8 === 0 || i >= chars.length) checkOverflow();
      if (i >= chars.length) clearInterval(typeTimer);
    }, step);
  }
  function thinkingBubble() {
    clearInterval(typeTimer); clearTimeout(bubbleHideTimer);
    bubble.classList.remove('hide', 'more', 'm', 's'); bubble.classList.add('think');
    $('readAll').hidden = true;
    bubble.textContent = '···';
  }
  function hideBubbleLater(ms = 9000) {
    clearTimeout(bubbleHideTimer);
    // si es largo, no lo apaga: le das tiempo a leerlo o a tocar «Leer todo»
    bubbleHideTimer = setTimeout(() => { if (!busy && !listening && !bubble.classList.contains('more')) bubble.classList.add('hide'); }, ms);
  }
  function setCaption(text, you = false) {
    caption.textContent = text;
    caption.classList.toggle('you', you);
  }
  const HINT = () => '';

  // ---------- Reposo según hora y batería ----------
  let battery = null;
  function resting() {
    const h = new Date().getHours();
    if (battery && !battery.charging && battery.level <= .08) return 'low_battery';
    if (h >= 23 || h < 7) return 'sleeping';
    return contextMood() || 'idle';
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
    if (!busy && !listening && !petting && ['idle', 'sleeping', 'low_battery', 'hungry', 'cold', 'bored'].includes(mood)) setMood(resting());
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
          memory: memory.slice(-50).map(m => m.t),
          life: lifeForAI(),
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error('api'), { code: data.error || r.status });
      const reply = String(data.reply || '…');
      addHistory('user', text);
      if (!data.error) addHistory('model', reply);
      const acted = doAction(data.action);
      if (Array.isArray(data.forget) && data.forget.length) forget(data.forget);
      const learned = remember(data.remember);
      grow('chat', typeof data.topic === 'string' ? data.topic.slice(0, 40) : '');
      if (learned.length) setTimeout(() => setCaption('Lo recordaré: ' + learned[0].charAt(0).toLowerCase() + learned[0].slice(1)), 400);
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
  items = items.filter(t => t.at > Date.now() - 3 * 864e5);
  const X_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const pending = () => items.filter(t => !t.done).sort((a, b) => a.at - b.at);
  function saveItems() { store.set('sb_items', items); renderTimers(); renderAgenda(); try { renderCards(); } catch {} }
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
  let monthView = null;
  function renderAgenda() {
    const box = $('agenda');
    if (!box) return;
    box.textContent = '';
    const base = monthView || new Date(selDay);
    const y = base.getFullYear(), mo = base.getMonth();
    const head = document.createElement('div'); head.className = 'mhead';
    const prev = document.createElement('button'); prev.type = 'button'; prev.className = 'ibtn small'; prev.setAttribute('aria-label', 'Mes anterior');
    prev.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>';
    const next = prev.cloneNode(true); next.setAttribute('aria-label', 'Mes siguiente'); next.querySelector('path').setAttribute('d', 'M9 6l6 6-6 6');
    const title = document.createElement('b');
    const t = new Date(y, mo, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    title.textContent = t.charAt(0).toUpperCase() + t.slice(1);
    prev.onclick = () => { monthView = new Date(y, mo - 1, 1); renderAgenda(); };
    next.onclick = () => { monthView = new Date(y, mo + 1, 1); renderAgenda(); };
    head.append(prev, title, next); box.append(head);
    const grid = document.createElement('div'); grid.className = 'mgrid';
    for (const w of ['L', 'M', 'X', 'J', 'V', 'S', 'D']) { const s = document.createElement('span'); s.className = 'wd'; s.textContent = w; grid.append(s); }
    const first = new Date(y, mo, 1), lead = (first.getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate();
    for (let i = 0; i < lead; i++) grid.append(document.createElement('span'));
    const today = dayStart(Date.now());
    for (let d = 1; d <= days; d++) {
      const day = new Date(y, mo, d).getTime();
      const b = document.createElement('button'); b.type = 'button';
      b.textContent = d;
      if (day === today) b.classList.add('today');
      if (day === selDay) b.setAttribute('aria-current', 'date');
      const n = items.filter(t => !t.done && dayStart(t.at) === day).length;
      if (n) { b.classList.add('has'); b.setAttribute('aria-label', d + ', ' + n + (n === 1 ? ' cosa' : ' cosas')); }
      b.onclick = () => { monthView = null; closeSheet(); selectDay(day); setTimeout(() => $('agendaSec').scrollIntoView({ behavior: 'smooth', block: 'start' }), 300); };
      grid.append(b);
    }
    box.append(grid);
    // lo próximo, para tener una vista rápida
    const up = pending().slice(0, 6);
    const h = document.createElement('p'); h.className = 'day plain'; h.textContent = up.length ? 'Lo próximo' : 'No tienes nada pendiente';
    box.append(h);
    for (const it of up) {
      const row = document.createElement('button'); row.type = 'button'; row.className = 'item';
      const tm = document.createElement('time'); tm.textContent = whenText(it.at).replace(/^hoy /, '');
      const name = document.createElement('span'); name.textContent = it.label;
      row.append(name, tm);
      row.onclick = () => { closeSheet(); selectDay(it.at); setTimeout(() => openItem(it.id), 380); };
      box.append(row);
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
      const opts = { body, icon: '/icons/sb2-192.png', badge: '/icons/sb2-192.png', vibrate: [200, 100, 200], tag: 'sb-' + Date.now(), requireInteraction: true };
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
    if (a.type === 'place' && a.what) { findPlaces(a); return true; }
    if (a.type === 'message' && a.text) { openMessage(a); return true; }
    if (a.type === 'calendar' && a.title && a.start) { openCalendar(a); return true; }
    if (a.type === 'routine' && (a.query || a.title)) { addRoutine(String(a.title || a.query), String(a.query || a.title), String(a.ask || '')); return true; }
    if (a.type === 'save' && (a.text || a.title)) { addNote(String(a.title || 'Guardado'), String(a.text || a.title)); return true; }
    if (!at) return false;
    if (a.kind === 'event') kind = 'event';
    else if (a.type === 'alarm' || /despert|sveglia/i.test(a.label || '')) kind = kind === 'timer' ? kind : 'alarm';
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
      // no se borran: se quedan en su día marcados como "ya sonó"
      for (const t of due) { t.done = true; t.fired = true; }
      items = items.filter(t => t.kind !== 'timer' || !t.done);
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
    talkLabel.textContent = on ? 'Enviar' : 'Hablar';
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

  // ---------- Vibración (háptica) ----------
  // Pulsos de 20–40 ms: más cortos no se notan en muchos Android.
  function haptic(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch {} }

  // ---------- Mimos: acariciar, tocar, abrazar y sacudir ----------
  // Arrastra el dedo sobre él para acariciarlo; un toque rápido es un "toc"; muchos toques le enfadan.
  const pet = { down: false, id: null, sx: 0, sy: 0, lx: 0, ly: 0, lt: 0, dist: 0, stroke: 0, lastHeart: 0, lastBuzz: 0, moving: 0, downAt: 0 };
  let taps = [], love = store.get('sb_love', 0), lastTouch = performance.now();
  function toSvg(e) {
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 200, y: 200 };
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
  }
  function pokePointer(p) {
    pointer = { x: Math.max(-1, Math.min(1, (p.x - 234) / 140)), y: Math.max(-1, Math.min(1, (p.y - 222) / 140)), at: performance.now() / 1000 };
  }
  svg.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button !== 0) return;
    unlockAudio();
    svg.setPointerCapture && svg.setPointerCapture(e.pointerId);
    const p = toSvg(e);
    Object.assign(pet, { down: true, id: e.pointerId, sx: p.x, sy: p.y, lx: p.x, ly: p.y, lt: performance.now(), dist: 0, stroke: 0, moving: 0, downAt: performance.now(), hug: false });
    S.squash.v += .05;
    haptic(18);
    pokePointer(p);
    lastTouch = performance.now();
  });
  svg.addEventListener('pointermove', e => {
    if (!pet.down || e.pointerId !== pet.id) { if (e.pointerType === 'mouse') pokePointer(toSvg(e)); return; }
    const p = toSvg(e), now = performance.now();
    const dx = p.x - pet.lx, dy = p.y - pet.ly, d = Math.hypot(dx, dy), dtm = Math.max(1, now - pet.lt);
    pet.dist += d; pet.lx = p.x; pet.ly = p.y; pet.lt = now;
    pokePointer(p);
    if (pet.dist > 16 && !petting && !busy) startPetting();
    if (petting) {
      // se inclina hacia donde va tu dedo y "se deja hacer"
      leanTarget = Math.max(-12, Math.min(12, (dx / dtm) * 22));
      S.squash.v += Math.min(.012, d * .0006);
      if (d > 1.5) pet.moving = now;
      if (now - pet.lastHeart > 260 && d > 1) { pet.lastHeart = now; spawnHeart(p.x, p.y - 10, Math.random() < .2); }
    }
    lastTouch = now;
  });
  function startHug() {
    pet.hug = true;
    clearTimeout(tempTimer); clearTimeout(restTimer);
    bubble.classList.add('hide');
    setMood('loved');
    faceOverride = { eyes: 'happy', mouth: 'cat', until: 1e9 };
    haptic([30, 50, 30]);
  }
  function endPointer(e) {
    if (!pet.down || (e && e.pointerId !== pet.id)) return;
    pet.down = false;
    leanTarget = 0;
    if (pet.hug) {
      pet.hug = false; faceOverride = null; purr(false);
      const secs = (performance.now() - pet.downAt) / 1000;
      love += secs; store.set('sb_love', Math.round(love));
      if (secs > .8) grow('hug');
      hopStart = performance.now() / 1000; sea.burst(5); haptic([20, 40, 40]);
      if (secs > 2 && Math.random() < .5) { showBubble(pick(LINES.hugged)); hideBubbleLater(3500); }
      tempMood('happy', 1600);
      return;
    }
    if (petting) return stopPetting();
    const held = performance.now() - pet.downAt;
    if (held < 450) tapAt(pet.sx, pet.sy);
  }
  svg.addEventListener('pointerup', endPointer);
  svg.addEventListener('pointercancel', endPointer);
  svg.addEventListener('contextmenu', e => e.preventDefault());

  function startPetting() {
    petting = true;
    clearTimeout(tempTimer); clearTimeout(restTimer);
    bubble.classList.add('hide');
    setMood('loved');
  }
  function petTick(t, dt) {
    // mantener el dedo quieto encima = abrazo
    if (pet.down && !petting && !pet.hug && !busy && pet.dist < 16 && performance.now() - pet.downAt > 420) startHug();
    if (pet.hug) {
      S.squash.x += (.06 - S.squash.x) * .08;
      const now = performance.now();
      if (now - pet.lastBuzz > 520) { pet.lastBuzz = now; haptic([28, 60, 28]); }
      if (now - pet.lastHeart > 700) { pet.lastHeart = now; spawnHeart(200 + Math.random() * 70, 150, Math.random() < .3); }
      purr(true);
      return;
    }
    if (!petting) return;
    const now = performance.now();
    const active = now - pet.moving < 220;
    if (active) pet.stroke += dt;
    // ronroneo y vibración suave mientras le acaricias
    purr(active && pet.stroke > .5);
    if (active && now - pet.lastBuzz > 300) { pet.lastBuzz = now; haptic(pet.stroke > .5 ? 26 : 16); }
  }
  function stopPetting() {
    petting = false;
    purr(false);
    const secs = pet.stroke;
    love += secs; store.set('sb_love', Math.round(love));
    if (secs > 1.2) {
      grow('pet');
      hopStart = performance.now() / 1000;
      sea.burst(6);
      for (let i = 0; i < 4; i++) setTimeout(() => spawnHeart(200 + Math.random() * 80, 150, i === 0), i * 120);
      if (hunger() && !busy) feed();
      else if (Math.random() < .45) { showBubble(pick(LINES.petted)); hideBubbleLater(3500); }
      tempMood('happy', 1800);
    } else tempMood(resting(), 300);
  }

  // Toques según la zona: orejas, penacho o la tripita
  function tapAt(x, y) {
    hopStart = performance.now() / 1000;
    if (busy) return;
    const now = performance.now();
    taps = taps.filter(v => now - v < 2200);
    taps.push(now);
    if (taps.length >= 7) {
      taps = [];
      tempMood('grumpy', 2600);
      showBubble(pick(LINES.grumpy)); hideBubbleLater(2800);
      chirp(4, .8);
      haptic([60, 40, 60, 40, 60]);
      return;
    }
    if (taps.length === 1) grow('tap');
    if (taps.length === 5) { tempMood('confused', 1600); chirp(3, 1.3); haptic([40, 30, 40]); return; }
    if (hunger()) return feed();
    if (y < 150 && x > 150 && x < 310) {
      (x < 234 ? S.earL : S.earR).v += (x < 234 ? -6 : 6);
      faceOverride = { eyes: 'squeeze', mouth: 'laugh', until: now / 1000 + .6 };
      chirp(2, 1.6); haptic([15, 35, 15]);
    } else if (x < 150 && y < 200) {
      S.plume.v += 14; plumeBoostUntil = now / 1000 + 1.2;
      faceOverride = { eyes: 'star', mouth: 'grin', until: now / 1000 + .9 };
      sea.burst(3); chirp(3, 1.5); haptic([12, 30, 12, 30, 12]);
    } else {
      S.squash.v += .09;
      faceOverride = { eyes: Math.random() < .5 ? 'squeeze' : 'happy', mouth: Math.random() < .5 ? 'laugh' : 'cat', until: now / 1000 + .8 };
      sea.burst(2); chirp(2, 1.4); haptic(30);
    }
  }

  // Ronroneo con WebAudio
  let purrNode = null;
  function purr(on) {
    if (settings.voice === 'off' || !actx) on = false;
    if (on && !purrNode) {
      const o = actx.createOscillator(), lfo = actx.createOscillator(), lg = actx.createGain(), g = actx.createGain(), lp = actx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = 92;
      lp.type = 'lowpass'; lp.frequency.value = 380;
      lfo.frequency.value = 23; lg.gain.value = .5;
      g.gain.value = 0;
      lfo.connect(lg); lg.connect(g.gain);
      o.connect(lp); lp.connect(g); g.connect(actx.destination);
      o.start(); lfo.start();
      g.gain.setTargetAtTime(.05, actx.currentTime, .15);
      purrNode = { o, lfo, g };
    } else if (!on && purrNode) {
      const n = purrNode; purrNode = null;
      n.g.gain.setTargetAtTime(0, actx.currentTime, .1);
      setTimeout(() => { try { n.o.stop(); n.lfo.stop(); } catch {} }, 400);
    }
  }

  // ---------- Su día: tiempo, hora, accesorios y frases ----------
  const WX_KEY = 'sb_wx';
  let wx = store.get(WX_KEY, null);
  async function fetchWeather() {
    if (wx && Date.now() - wx.at < 30 * 60e3) return;
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=45.4642&longitude=9.19&current=temperature_2m,weather_code,is_day&timezone=auto');
      const j = await r.json();
      if (j.current) { wx = { t: Math.round(j.current.temperature_2m), code: j.current.weather_code, day: !!j.current.is_day, at: Date.now() }; store.set(WX_KEY, wx); }
    } catch {}
    dressUp(); paintMoodLine();
  }
  const isRain = c => (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;
  const isSnow = c => (c >= 71 && c <= 77) || c === 85 || c === 86;
  const isSunny = c => c <= 1;
  function mealWindow(d = new Date()) {
    const m = d.getHours() * 60 + d.getMinutes();
    if (m >= 13 * 60 && m < 14 * 60 + 30) return 'comida';
    if (m >= 20 * 60 && m < 21 * 60 + 30) return 'cena';
    return null;
  }
  function hunger() {
    const w = mealWindow();
    return w && store.get('sb_fed', '') !== new Date().toDateString() + w ? w : null;
  }
  function feed() {
    const w = mealWindow();
    store.set('sb_fed', new Date().toDateString() + w);
    grow('feed');
    faceOverride = { eyes: 'happy', mouth: 'kiss', until: performance.now() / 1000 + 1.4 };
    showBubble(pick(LINES.fed)); hideBubbleLater(3500);
    tempMood('happy', 2200);
    chirp(4, 1.5);
    dressUp();
  }

  // Dónde va cada accesorio (en unidades del dibujo) y en qué capa
  // [capa, x, y, ancho, giro, tapa las orejas]
  const ACC = {
    beanie: ['accHead', 231, 112, 196, -2, true], nightcap: ['accHead', 246, 104, 214, 6, true], sunhat: ['accHead', 229, 118, 236, -3, true],
    partyhat: ['accHead', 229, 70, 78, -4, false], chef: ['accHead', 231, 92, 170, 0, true], headphones: ['accNeck', 236, 318, 196, 0, false],
    earmuffs: ['accHead', 232, 104, 230, 0, true], sunglasses: ['accFace', 234, 226, 156, 0, false], scarf: ['accNeck', 236, 344, 190, 0, false],
    bib: ['accNeck', 233, 300, 104, 0, false], umbrella: ['accBack', 336, 150, 190, 14, false], cocoa: ['accHand', 326, 300, 84, 0, false],
    icecream: ['accHand', 326, 278, 56, 8, false], book: ['accHand', 324, 300, 92, -6, false], dumbbell: ['accHand', 320, 316, 110, 0, false], cake: ['accHand', 324, 304, 92, 0, false],
  };
  let outfit = {};
  function computeOutfit(d = new Date()) {
    const h = d.getHours(), o = {};
    const md = (d.getMonth() + 1) * 100 + d.getDate();
    if (h >= 23 || h < 7) o.head = 'nightcap';
    else {
      if (wx) {
        if (wx.t <= 2 || isSnow(wx.code)) { o.head = 'earmuffs'; o.neck = 'scarf'; }
        else if (wx.t <= 9) { o.head = 'beanie'; o.neck = 'scarf'; }
        if (isRain(wx.code)) o.back = 'umbrella';
        else if (isSunny(wx.code) && wx.day && wx.t >= 14) { o.face = 'sunglasses'; if (wx.t >= 24) o.head = 'sunhat'; }
      }
      if (md === 1231 || md === 101) o.head = 'partyhat';
      else if (d.getDay() === 5 && h >= 18 && !o.head) o.head = 'headphones';
      if (hunger()) o.neck = 'bib';
      else if (h >= 7 && h < 10) o.hand = 'cocoa';
      else if (h >= 16 && h < 17 && wx && wx.t >= 22) o.hand = 'icecream';
      else if (h >= 21) o.hand = 'book';
    }
    return o;
  }
  function wear(list) {
    for (const slot of ['accHead', 'accFace', 'accNeck', 'accBack', 'accHand']) $(slot).textContent = '';
    let hide = false;
    for (const k of list) {
      const a = ACC[k]; if (!a) continue;
      const g = img('a-' + k, a[3], $(a[0]));
      g.setAttribute('transform', `translate(${a[1]} ${a[2]}) rotate(${a[4]})`);
      if (a[5]) hide = true;
    }
    // el gorro trae sus propias orejitas: las de verdad se esconden debajo
    earL.style.display = earR.style.display = hide ? 'none' : '';
  }
  // Accesorios desactivados: no quedaban bien encima del personaje.
  // Para volver a probarlos, cambia esto a true.
  const ACCESSORIES = false;
  function dressUp() {
    const o = ACCESSORIES ? computeOutfit() : {};
    wear(Object.values(o));
    outfit = o;
  }
  const WX_ICONS = {
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/></svg>',
    rain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 15h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 6.5 4.3 4.3 0 0 0 7 15z"/><path d="M9 18l-1 3M13 18l-1 3M17 18l-1 3"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z"/></svg>',
  };
  function paintMoodLine() {
    const dl = $('dateLine');
    if (dl) { const t = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }); dl.textContent = t.charAt(0).toUpperCase() + t.slice(1); }
    if (!moodLine) return;
    if (!wx) { moodLine.textContent = 'Milán'; return; }
    const ic = isRain(wx.code) || isSnow(wx.code) ? 'rain' : !wx.day ? 'moon' : isSunny(wx.code) ? 'sun' : 'cloud';
    moodLine.innerHTML = WX_ICONS[ic];
    moodLine.append(document.createTextNode(wx.t + '° · Milán'));
  }

  const pick = a => a[Math.floor(Math.random() * a.length)];
  const LINES = {
    hugged: ['¡Qué abrazo más rico!', 'No me sueltes todavía…', 'Calentito, calentito.'],
    petted: ['Mmm… justo ahí.', '¡Más mimos, más!', 'Me derrito…', 'Prrrr…', 'Eres mi humano favorito.'],
    grumpy: ['¡Eh! Que no soy un botón.', '¡Ay, para, que me mareo!', 'Hmpf. Ahora no te hablo.'],
    fed: ['¡Ñam! Gracias, ya tengo la tripita llena.', '¡Qué rico! Ahora una siestecita.', 'Ñam ñam. ¡Te debo una!'],
    hungry: { comida: ['¡Tengo hambre! ¿Qué comes hoy?', 'Mi tripita hace ruidos de ballena… ¿comemos?'], cena: ['¿Qué hay de cena? Yo me apunto.', 'Hora de cenar… tócame y me das un bocadito.'] },
    cold: t => [`Brrr, ${t} grados. Abrígate bien.`, `Hace un frío de pingüino: ${t} grados.`],
    rain: ['Hoy llueve: no te olvides el paraguas.', 'Día de lluvia. Perfecto para quedarse en el agua, como yo.'],
    sun: t => [`¡Hace sol y ${t} grados! Sal a que te dé un poco.`, 'Hoy brilla el sol, sal a darte un paseo.'],
    night: ['Shh… es tardísimo. ¿No puedes dormir?', 'Estaba soñando con algas… ¿qué pasa?'],
    missed: ['¡Por fin! Te echaba de menos.', '¡Has vuelto! Me aburría muchísimo.'],
    bored: ['¿Me haces un mimo?', 'Psst… estoy aquí.', 'Me aburro… acaríciame un poquito.'],
    jokes: [
      '¿Qué le dice un pez a otro? Nada.',
      '¿Sabes que soy un caracol de mar y no un conejo? Pero shhh.',
      'Dato curioso: los pulpos tienen tres corazones. Yo solo uno, pero es tuyo.',
      '¿Por qué el mar es salado? Porque los peces no saben cocinar.',
      'Dato curioso: las nutrias se dan la mano para dormir y no separarse.',
      '¿Cuál es el pez más divertido? El pez payaso, obvio.',
      'Si me acaricias, ronroneo. Es un superpoder de conejito de mar.',
    ],
  };
  function lineForNow() {
    const h = new Date().getHours();
    const away = Date.now() - store.get('sb_seen', Date.now());
    const hu = hunger();
    if (h >= 0 && h < 6) return pick(LINES.night);
    if (hu) return pick(LINES.hungry[hu]);
    if (away > 8 * 3600e3) return pick(LINES.missed);
    if (wx && isRain(wx.code) && Math.random() < .6) return pick(LINES.rain);
    if (wx && wx.t <= 9 && Math.random() < .5) return pick(LINES.cold(wx.t));
    if (wx && isSunny(wx.code) && wx.day && wx.t >= 14 && Math.random() < .5) return pick(LINES.sun(wx.t));
    return Math.random() < .6 ? pick(LINES.jokes) : null;
  }
  function contextMood() {
    const h = new Date().getHours();
    if (h >= 23 || h < 7) return 'sleeping';
    if (hunger()) return 'hungry';
    if (wx && wx.t <= 3) return 'cold';
    return null;
  }
  // Si llevas un rato sin hacerle caso, te pide mimos
  let lastBored = 0;
  setInterval(() => {
    if (document.hidden || busy || listening || petting || mood !== 'idle') return;
    const now = performance.now();
    if (now - lastTouch > 90e3 && now - lastBored > 10 * 60e3) {
      lastBored = now;
      setMood('bored');
      faceOverride = { eyes: 'big', until: now / 1000 + 2 };
      showBubble(pick(LINES.bored)); hideBubbleLater(5000);
      rest(6000);
    }
  }, 5000);

  // ---------- Escribir ----------
  function openTyper(msg, prefill) {
    $('dock').hidden = true; $('form').hidden = false;
    if (msg) setCaption(msg);
    if (prefill) input.value = prefill;
    setTimeout(() => { input.focus(); try { input.setSelectionRange(input.value.length, input.value.length); } catch {} }, 50);
  }
  function closeTyper() {
    $('form').hidden = true; $('dock').hidden = false;
    setCaption(HINT());
  }
  $('kbBtn').addEventListener('click', () => openTyper());
  $('micBack').addEventListener('click', closeTyper);
  $('form').addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
  $('chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) ask(b.textContent); });

  // ---------- Tarjetas del agente: rutinas diarias y cosas guardadas ----------
  // news: noticias del día · topic: novedades de algo que le pediste · note: algo que te guardó
  const ICONS = {
    news: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h13v14H6a2 2 0 0 1-2-2V5z"/><path d="M17 9h3v8a2 2 0 0 1-2 2"/><path d="M7.5 9h6M7.5 12.5h6M7.5 16h4"/></svg>',
    topic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v4h-4"/><path d="M12 8v4l2.5 1.5"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h10a1 1 0 0 1 1 1v15l-6-3.5L6 20V5a1 1 0 0 1 1-1z"/></svg>',
  };
  let cards = store.get('sb_cards', null) || [{ id: 'news', kind: 'news', title: 'Noticias del día', query: '', data: null, at: 0, seen: true }];
  let openCardId = null;
  const cardLang = () => (settings.lang || 'es').startsWith('it') ? 'it' : 'es';
  function saveCards() { store.set('sb_cards', cards.map(c => Object.assign({}, c, { loading: false }))); }
  function cardPreview(c) {
    if (c.loading && !c.data) return 'Preparándola…';
    if (c.kind === 'note') return c.text || '';
    if (!c.data) return 'Tócala para prepararla';
    if (!c.data.items || !c.data.items.length) return 'Hoy no he encontrado nada nuevo';
    return c.data.headline || c.data.items[0].title;
  }
  // ---------- Hoy: agenda por días + "Para ti" ----------
  // Dos cosas distintas, dos formas distintas: lo que tienes que hacer (filas con hora)
  // y lo que Sea Bunny te prepara (tarjetas que se deslizan).
  const KIND_META = { news: 'Noticias', topic: 'Cada mañana', note: 'Guardado', places: 'Sitios' };
  ICONS.places = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  const ITEM_ICONS = {
    reminder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',
    alarm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="7"/><path d="M12 10v3l2 1.5M5 4 2.5 6.5M19 4l2.5 2.5"/></svg>',
    timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/></svg>',
    event: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  };
  const ITEM_NAME = { reminder: 'Recordatorio', alarm: 'Despertador', timer: 'Temporizador', event: 'Evento' };
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12.5l4 4 8-9"/></svg>';
  const dayStart = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  let selDay = dayStart(Date.now());
  const itemsOn = day => items.filter(t => dayStart(t.at) === day).sort((a, b) => a.at - b.at);
  const hasItems = day => items.some(t => !t.done && dayStart(t.at) === day);
  function dayTitle(day) {
    const diff = Math.round((day - dayStart(Date.now())) / 864e5);
    if (diff === 0) return 'Hoy';
    if (diff === 1) return 'Mañana';
    if (diff === -1) return 'Ayer';
    const s = new Date(day).toLocaleDateString('es-ES', diff > 6 || diff < 0 ? { weekday: 'long', day: 'numeric', month: 'short' } : { weekday: 'long', day: 'numeric' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function selectDay(day) {
    selDay = dayStart(day);
    renderCards();
    const b = document.querySelector('.week [aria-selected=true]');
    if (b) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }
  function renderWeek() {
    const box = $('week'); if (!box) return;
    box.textContent = '';
    const today = dayStart(Date.now());
    // 3 semanas desde hoy; si eliges un día más lejos en el calendario, la tira empieza ahí
    const from = selDay > today + 20 * 864e5 ? selDay - 3 * 864e5 : today;
    for (let i = 0; i < 21; i++) {
      const d = new Date(from); d.setDate(d.getDate() + i);
      const day = d.getTime();
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', day === selDay);
      b.setAttribute('aria-label', d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }) + (hasItems(day) ? ', tiene cosas' : ''));
      if (day === today) b.classList.add('today');
      const w = document.createElement('small'); w.textContent = d.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '').slice(0, 3);
      const n = document.createElement('b'); n.textContent = d.getDate();
      const dot = document.createElement('i'); dot.hidden = !hasItems(day);
      b.append(w, n, dot);
      b.onclick = () => { haptic(10); selectDay(day); };
      box.append(b);
    }
  }
  function renderTasks() {
    const box = $('tasks'); if (!box) return;
    box.textContent = '';
    $('agH').textContent = dayTitle(selDay);
    const list = itemsOn(selDay);
    if (!list.length) {
      const li = document.createElement('li'); li.className = 'none';
      const p = document.createElement('p');
      p.textContent = selDay === dayStart(Date.now()) ? 'Nada apuntado para hoy.' : 'Nada apuntado este día.';
      const add = document.createElement('button'); add.type = 'button'; add.className = 'act';
      add.textContent = 'Añadir recordatorio';
      add.onclick = () => openTyper(null, 'Recuérdame ' + (selDay === dayStart(Date.now()) ? 'hoy' : selDay === dayStart(Date.now() + 864e5) ? 'mañana' : 'el ' + new Date(selDay).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' })) + ' a las ');
      li.append(p, add); box.append(li);
      return;
    }
    for (const t of list) {
      const li = document.createElement('li'); li.className = 'task' + (t.done ? ' done' : '');
      const kind = ITEM_ICONS[t.kind] ? t.kind : 'reminder';
      const main = document.createElement('button'); main.type = 'button'; main.className = 'task-main';
      const tm = document.createElement('time'); tm.textContent = new Date(t.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
      const txt = document.createElement('span'); txt.className = 'task-txt';
      const b = document.createElement('b'); b.textContent = t.label;
      const s = document.createElement('small'); s.innerHTML = ITEM_ICONS[kind]; s.append(document.createTextNode(t.done ? (t.fired ? 'Ya sonó' : 'Hecho') : ITEM_NAME[kind]));
      txt.append(b, s); main.append(tm, txt);
      main.onclick = () => openItem(t.id);
      const chk = document.createElement('button'); chk.type = 'button'; chk.className = 'chk';
      chk.setAttribute('aria-pressed', !!t.done);
      chk.setAttribute('aria-label', (t.done ? 'Desmarcar ' : 'Marcar como hecho: ') + t.label);
      chk.innerHTML = CHECK;
      chk.onclick = () => toggleDone(t.id);
      li.append(main, chk); box.append(li);
    }
  }
  function toggleDone(id) {
    const t = items.find(o => o.id === id); if (!t) return;
    t.done = !t.done;
    if (t.done) {
      haptic([18, 40, 18]);
      if (t.msg) { fetch('/api/remind', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messageId: t.msg }) }).catch(() => {}); t.msg = null; }
      try { grow('done'); } catch {}
      if (!busy) { faceOverride = { eyes: 'happy', mouth: 'grin', until: performance.now() / 1000 + 1 }; sea.burst(4); }
    } else { t.fired = false; if (t.at > Date.now()) schedulePush(t); }
    saveItems();
  }
  function openItem(id) {
    const t = items.find(o => o.id === id); if (!t) return;
    const kind = ITEM_ICONS[t.kind] ? t.kind : 'reminder';
    openActionSheet(t.label, body => {
      const p = document.createElement('p'); p.className = 'brief-head';
      p.textContent = ITEM_NAME[kind] + ' · ' + whenText(t.at) + (t.done ? ' · hecho' : '');
      body.append(p);
      const row = document.createElement('div'); row.className = 'acts';
      const done = document.createElement('button'); done.type = 'button'; done.className = 'act primary';
      done.textContent = t.done ? 'Desmarcar' : 'Marcar como hecho';
      done.onclick = () => { toggleDone(t.id); closeSheet(); };
      row.append(done);
      const d = new Date(t.at), iso = new Date(d - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
      const g = gcalLink(t.label, iso, 60); if (g) row.append(btn('Añadir a Google Calendar', g));
      const del = document.createElement('button'); del.type = 'button'; del.className = 'act'; del.textContent = 'Borrar';
      del.onclick = () => { removeItem(t.id); closeSheet(); };
      row.append(del);
      body.append(row);
    });
  }
  function cardMeta(c) {
    if (c.loading) return 'Preparando…';
    if (c.kind === 'news') return c.data ? 'Actualizadas ' + whenAgo(c.at) : 'Toca para prepararlas';
    if (c.kind === 'topic') return c.data && c.data.answer ? c.data.answer : c.data && c.data.items && c.data.items[0] ? c.data.items[0].title : 'Se actualiza cada mañana';
    if (c.kind === 'places') { const n = c.data && c.data.places ? c.data.places.length : 0; return n ? n + (n === 1 ? ' sitio para reservar' : ' sitios para reservar') : 'Sin resultados'; }
    return c.text || '';
  }
  function renderForYou() {
    const box = $('cards'); if (!box) return;
    box.textContent = '';
    const order = [...cards.filter(c => c.kind === 'news'), ...cards.filter(c => c.kind !== 'news')];
    for (const c of order) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'card' + (c.loading ? ' loading' : '') + (c.seen ? '' : ' new');
      const top = document.createElement('span'); top.className = 'card-k';
      top.innerHTML = ICONS[c.kind] || ICONS.note;
      top.append(document.createTextNode(KIND_META[c.kind] || 'Guardado'));
      if (!c.seen && !c.loading) { const n = document.createElement('em'); n.textContent = 'Nuevo'; top.append(n); }
      const h = document.createElement('b');
      h.textContent = c.kind === 'news' ? (c.data && c.data.items && c.data.items[0] ? c.data.items[0].title : 'Noticias del día') : c.title;
      const m = document.createElement('small'); m.textContent = cardMeta(c);
      b.append(top, h, m);
      b.onclick = () => openCard(c.id);
      box.append(b);
    }
    const add = document.createElement('button'); add.type = 'button'; add.className = 'card add';
    add.innerHTML = '<span class="card-k">' + ICONS.topic + 'Nueva rutina</span><b>¿Qué quieres que te cuente cada mañana?</b><small>Por ejemplo: el Real Madrid, IA, Milán</small>';
    add.onclick = () => openTyper(null, 'Cada mañana cuéntame las novedades de ');
    box.append(add);
  }
  function renderCards() { renderWeek(); renderTasks(); renderForYou(); try { paintJump(); } catch {} }
  async function refreshCard(c, force) {
    if (c.kind === 'note' || c.kind === 'places' || c.loading) return;
    c.loading = true; renderCards(); if (openCardId === c.id) renderCardDetail();
    try {
      const r = await fetch('/api/brief', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: c.kind === 'news' ? 'news' : 'topic', query: c.query, ask: c.ask || (c.kind === 'topic' ? 'Las novedades más importantes de hoy sobre ' + c.title : ''), lang: cardLang() }) });
      const j = await r.json();
      if (j && Array.isArray(j.items)) { c.data = j; c.at = Date.now(); c.seen = openCardId === c.id; }
    } catch {}
    c.loading = false; saveCards(); renderCards();
    if (openCardId === c.id) renderCardDetail();
  }
  // Cada mañana (a partir de las 6) las rutinas se actualizan solas al abrir la app
  async function refreshDue() {
    const d = new Date(); const six = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 6).getTime();
    if (Date.now() < six) return;
    for (const c of cards) if ((c.kind === 'news' || c.kind === 'topic') && (c.at || 0) < six) await refreshCard(c);
  }
  function addRoutine(title, query, ask = '') {
    const c = { id: 'r' + Date.now().toString(36), kind: 'topic', title: title.slice(0, 40), query: query.slice(0, 120), ask: ask.slice(0, 240), data: null, at: 0, seen: false };
    cards.splice(1, 0, c); saveCards(); renderCards();
    refreshCard(c);
  }
  function addNote(title, text) {
    cards.push({ id: 'n' + Date.now().toString(36), kind: 'note', title: title.slice(0, 40), text: text.slice(0, 2000), at: Date.now(), seen: false });
    saveCards(); renderCards();
  }
  function whenAgo(t) {
    if (!t) return '';
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 60) return 'hace ' + Math.max(1, m) + ' min';
    const h = Math.round(m / 60);
    return h < 24 ? 'hace ' + h + ' h' : new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  }
  function renderCardDetail() {
    const c = cards.find(x => x.id === openCardId);
    const body = $('cardBody');
    body.textContent = '';
    if (!c) return;
    $('cardTitle').textContent = c.title;
    $('cardDelete').hidden = false;
    if (c.kind === 'places') { $('cardRefresh').hidden = true; renderPlaces(c, body); return; }
    $('cardRefresh').hidden = c.kind === 'note';
    $('cardRefresh').disabled = !!c.loading;
    $('cardRefresh').textContent = c.loading ? 'Preparando…' : 'Actualizar ahora';
    if (c.kind === 'note') {
      const p = document.createElement('p'); p.className = 'note-text'; p.textContent = c.text; body.append(p);
      const s = document.createElement('p'); s.className = 'hint'; s.textContent = 'Guardado ' + whenAgo(c.at); body.append(s);
      return;
    }
    if (!c.data) {
      const p = document.createElement('p'); p.className = 'empty';
      p.textContent = c.loading ? 'Sea Bunny está buscando y resumiendo las noticias…' : 'Todavía no está preparada. Toca «Actualizar ahora».';
      body.append(p); return;
    }
    if (c.data.answer) {
      const ans = document.createElement('p'); ans.className = 'said'; ans.textContent = c.data.answer; body.append(ans);
    }
    const head = document.createElement('p'); head.className = 'brief-head';
    head.textContent = (c.data.answer ? 'Fuentes · ' : (c.data.headline ? c.data.headline + ' · ' : '')) + 'Actualizada ' + whenAgo(c.at);
    body.append(head);
    if (!c.data.items.length) { const p = document.createElement('p'); p.className = 'empty'; p.textContent = 'Hoy no he encontrado nada nuevo sobre esto.'; body.append(p); }
    for (const it of c.data.items) {
      const a = document.createElement('a'); a.className = 'news'; a.href = it.url; a.target = '_blank'; a.rel = 'noopener';
      const b = document.createElement('b'); b.textContent = it.title; a.append(b);
      if (it.summary) { const p = document.createElement('p'); p.textContent = it.summary; a.append(p); }
      const sm = document.createElement('small'); sm.textContent = (it.source ? it.source + ' · ' : '') + 'Leer'; a.append(sm);
      body.append(a);
    }
    if (c.kind === 'topic') askEditor(c, body);
  }
  // Qué quieres que te cuente exactamente esta tarjeta
  function askEditor(c, body) {
    const f = document.createElement('div'); f.className = 'field askbox';
    const l = document.createElement('span'); l.textContent = '¿Qué quieres saber cada mañana?';
    const ta = document.createElement('textarea'); ta.className = 'msgbox'; ta.rows = 2;
    ta.value = c.ask || ''; ta.placeholder = 'Por ejemplo: el resultado del último partido y cuándo juega el siguiente';
    const save = document.createElement('button'); save.type = 'button'; save.className = 'act primary'; save.textContent = 'Guardar y actualizar';
    save.onclick = () => { c.ask = ta.value.trim().slice(0, 240); saveCards(); refreshCard(c, true); };
    f.append(l, ta, save); body.append(f);
  }
  function openCard(id) {
    const c = cards.find(x => x.id === id);
    if (!c) return;
    openCardId = id; c.seen = true; saveCards(); renderCards();
    renderCardDetail();
    openSheet('cardSheet');
    if (c.kind !== 'note' && c.kind !== 'places' && !c.data && !c.loading) refreshCard(c, true);
  }
  $('cardRefresh').addEventListener('click', () => { const c = cards.find(x => x.id === openCardId); if (c) refreshCard(c, true); });
  $('cardDelete').addEventListener('click', () => {
    cards = cards.filter(x => x.id !== openCardId); openCardId = null; saveCards(); renderCards(); closeSheet();
  });

  // ---------- Agente: busca, prepara y tú confirmas con un toque ----------
  const enc = encodeURIComponent;
  const mapsSearch = p => 'https://www.google.com/maps/search/?api=1&query=' + enc(p.name + (p.address ? ', ' + p.address : '') + ', Milano');
  const mapsDir = p => 'https://www.google.com/maps/dir/?api=1&destination=' + p.lat + ',' + p.lon;
  const digits = t => String(t || '').replace(/[^\d+]/g, '').replace(/^\+/, '');
  function dayWords(date) {
    if (!date) return { es: '', it: '' };
    const d = new Date(date + 'T12:00'), t = new Date(); t.setHours(12, 0, 0, 0);
    const diff = Math.round((d - t) / 864e5);
    if (diff === 0) return { es: 'hoy', it: 'stasera' };
    if (diff === 1) return { es: 'mañana', it: 'domani' };
    return { es: 'el ' + d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' }), it: d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric' }) };
  }
  function bookingText(a) {
    const d = dayWords(a.date);
    const n = Number(a.people) || 2;
    return 'Buongiorno! Vorrei prenotare un tavolo per ' + n + (n === 1 ? ' persona' : ' persone') + (d.it ? ' ' + d.it : '') + (a.time ? ' alle ' + a.time : '') + '. Avete posto? Grazie!';
  }
  function gcalLink(title, startIso, minutes, place) {
    const m = String(startIso).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) return null;
    const s = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    const e = new Date(s.getTime() + (Number(minutes) || 90) * 60e3);
    const f = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + 'T' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') + '00';
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + enc(title) + '&dates=' + f(s) + '/' + f(e) + '&ctz=Europe/Rome' + (place ? '&location=' + enc(place) : '');
  }
  function btn(label, href, primary) {
    const a = document.createElement('a');
    a.className = primary ? 'act primary' : 'act'; a.textContent = label; a.href = href;
    if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
    return a;
  }
  async function findPlaces(a) {
    const c = { id: 'p' + Date.now().toString(36), kind: 'places', title: (a.what.charAt(0).toUpperCase() + a.what.slice(1)) + (a.area ? ' · ' + a.area : ''),
      req: { what: a.what, area: a.area || '', date: a.date || '', time: a.time || '', people: a.people || 0 }, data: null, at: Date.now(), seen: false, loading: true };
    cards.splice(cards[0] && cards[0].kind === 'news' ? 1 : 0, 0, c); renderCards();
    try {
      const r = await fetch('/api/places', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ what: a.what, area: a.area, city: 'Milano' }) });
      c.data = await r.json();
    } catch { c.data = { places: [] }; }
    c.loading = false; saveCards(); renderCards();
    openCard(c.id);
    // si dijo día y hora, lo apunta para avisarle
    if (a.date && a.time) doAction({ type: 'reminder', at: a.date + 'T' + a.time, label: c.title, kind: 'event' });
  }
  function renderPlaces(c, body) {
    const req = c.req || {};
    const when = [dayWords(req.date).es, req.time ? 'a las ' + req.time : '', req.people ? 'para ' + req.people : ''].filter(Boolean).join(' ');
    const head = document.createElement('p'); head.className = 'brief-head';
    head.textContent = c.loading ? 'Buscando sitios reales en el mapa…' : (c.data && c.data.places && c.data.places.length
      ? 'Opciones reales cerca de ' + (c.data.area || 'Milán') + (when ? ' · ' + when : '') + '. Elige y reserva con un toque.'
      : 'No he encontrado sitios de ese tipo por esa zona. Prueba con otra zona o tipo.');
    body.append(head);
    for (const p of (c.data && c.data.places) || []) {
      const box = document.createElement('div'); box.className = 'place';
      const b = document.createElement('b'); b.textContent = p.name; box.append(b);
      const m = document.createElement('p'); m.textContent = [p.address, p.dist < 1000 ? p.dist + ' m' : (p.dist / 1000).toFixed(1) + ' km'].filter(Boolean).join(' · '); box.append(m);
      const row = document.createElement('div'); row.className = 'acts';
      row.append(btn('Reservar', p.website || mapsSearch(p), true));
      if (p.phone) row.append(btn('Llamar', 'tel:' + p.phone.replace(/\s/g, '')));
      if (p.phone) row.append(btn('WhatsApp', 'https://wa.me/' + digits(p.phone) + '?text=' + enc(bookingText(req))));
      row.append(btn('Cómo llegar', mapsDir(p)));
      if (req.date && req.time) { const g = gcalLink(c.title.split(' · ')[0] + ' en ' + p.name, req.date + 'T' + req.time, 120, p.name); if (g) row.append(btn('Al calendario', g)); }
      box.append(row); body.append(box);
    }
  }
  // Hojas de acción que no se guardan como tarjeta (mensajes y eventos)
  function openActionSheet(title, fill) {
    openCardId = '__action';
    $('cardTitle').textContent = title;
    $('cardRefresh').hidden = true; $('cardDelete').hidden = true;
    const body = $('cardBody'); body.textContent = '';
    fill(body);
    openSheet('cardSheet');
  }
  function openMessage(a) {
    openActionSheet('Mensaje' + (a.to ? ' para ' + a.to : ''), body => {
      const ta = document.createElement('textarea'); ta.className = 'msgbox'; ta.value = a.text; ta.rows = 4; ta.setAttribute('aria-label', 'Mensaje');
      body.append(ta);
      const row = document.createElement('div'); row.className = 'acts';
      const wa = btn('Enviar por WhatsApp', '#', true), sms = btn('SMS', '#'), cp = document.createElement('button');
      const sync = () => { wa.href = 'https://wa.me/?text=' + enc(ta.value); sms.href = 'sms:?&body=' + enc(ta.value); };
      sync(); ta.addEventListener('input', sync);
      cp.type = 'button'; cp.className = 'act'; cp.textContent = 'Copiar';
      cp.onclick = () => { try { navigator.clipboard.writeText(ta.value); cp.textContent = 'Copiado'; } catch {} };
      row.append(wa, sms, cp); body.append(row);
      const h = document.createElement('p'); h.className = 'hint'; h.textContent = 'WhatsApp te deja elegir el contacto y no envía nada hasta que tú lo confirmes.'; body.append(h);
    });
  }
  function openCalendar(a) {
    doAction({ type: 'reminder', at: a.start, label: a.title, kind: 'event' });
    openActionSheet(a.title, body => {
      const p = document.createElement('p'); p.className = 'brief-head';
      p.textContent = whenText(new Date(a.start).getTime()) + (a.place ? ' · ' + a.place : '') + '. Ya está en tu agenda, en su día.';
      body.append(p);
      const row = document.createElement('div'); row.className = 'acts';
      const g = gcalLink(a.title, a.start, a.minutes, a.place); if (g) row.append(btn('Añadir a Google Calendar', g, true));
      body.append(row);
    });
  }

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

  // ---------- Memoria: lo que Sea Bunny sabe de ti ----------
  // Se guarda solo en este móvil. Se envía al modelo en cada charla para que te conozca.
  let memory = store.get('sb_memory', []);
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w ]/g, '').trim();
  function remember(list) {
    const added = [];
    for (const raw of (Array.isArray(list) ? list : []).slice(0, 3)) {
      const t = String(raw || '').trim().slice(0, 160);
      if (t.length < 4) continue;
      if (/\b(\d{4}[ -]?){3}\d{4}\b|contrase|password|iban|pin\b/i.test(t)) continue; // nada de datos bancarios ni claves
      const n = norm(t);
      const same = memory.findIndex(m => norm(m.t) === n || norm(m.t).includes(n) || n.includes(norm(m.t)));
      if (same >= 0) memory[same] = { t, at: Date.now() };
      else { memory.push({ t, at: Date.now() }); added.push(t); }
    }
    if (memory.length > 80) memory = memory.slice(-80);
    store.set('sb_memory', memory);
    return added;
  }
  function forget(list) {
    for (const raw of (Array.isArray(list) ? list : [])) {
      const n = norm(raw);
      if (!n) continue;
      memory = memory.filter(m => !(norm(m.t).includes(n) || n.includes(norm(m.t))));
    }
    store.set('sb_memory', memory);
  }
  function paintMemory() {
    const box = $('memList'); if (!box) return;
    box.textContent = '';
    $('memEmpty').hidden = memory.length > 0;
    $('memClear').hidden = !memory.length;
    for (const m of memory.slice().reverse()) {
      const li = document.createElement('li');
      const s = document.createElement('span'); s.textContent = m.t;
      const x = document.createElement('button'); x.type = 'button'; x.className = 'ibtn small'; x.innerHTML = X_ICON; x.setAttribute('aria-label', 'Olvidar: ' + m.t);
      x.onclick = () => { memory = memory.filter(o => o !== m); store.set('sb_memory', memory); paintMemory(); };
      li.append(s, x); box.append(li);
    }
  }
  $('memClear').addEventListener('click', () => { memory = []; store.set('sb_memory', memory); paintMemory(); });

  // ---------- Vida propia: crece, cambia de carácter y escribe su diario ----------
  const STAGES = [
    { xp: 0, name: 'Recién nacido', size: .9, plume: .74, gift: 'Acaba de salir del huevo: duerme mucho y se asusta un poco.' },
    { xp: 60, name: 'Pequeñín', size: .94, plume: .86, gift: 'Ya te reconoce y te pide mimos cuando te echa de menos.' },
    { xp: 220, name: 'Joven', size: .97, plume: .96, gift: 'Le ha crecido el penacho y se ríe más cuando juegas con él.' },
    { xp: 600, name: 'Adulto', size: 1, plume: 1.04, gift: 'Te conoce bien: se adelanta y te recuerda tus cosas.' },
    { xp: 1400, name: 'Sabio del mar', size: 1, plume: 1.12, gift: 'Penacho de gala. Cuenta historias del fondo del mar.' },
  ];
  const TRAITS = { mimos: 'Mimoso', curioso: 'Curioso', juego: 'Juguetón' };
  const TRAIT_TONE = { mimos: 'muy cariñoso y mimoso', curioso: 'curioso y preguntón, le encanta aprender cosas nuevas contigo', juego: 'juguetón y bromista' };
  const todayKey = () => new Date().toDateString();
  let life = store.get('sb_life', null);
  if (!life) {
    // quien ya lo usaba no empieza de cero: cuenta lo que habéis hecho juntos
    const past = Math.min(400, Math.round((store.get('sb_love', 0) || 0) / 3 + history.length * 1.5));
    const firstTs = history.reduce((m, h) => (h.ts && h.ts > 1e12 && h.ts < m ? h.ts : m), Date.now());
    life = { born: firstTs, xp: past, traits: { mimos: 1, curioso: 1, juego: 1 }, streak: 1, last: todayKey(), day: { k: todayKey(), pets: 0, chats: 0, taps: 0, fed: 0, done: 0, about: [] }, diary: [] };
  }
  const stageOf = xp => { let s = 0; STAGES.forEach((st, i) => { if (xp >= st.xp) s = i; }); return s; };
  function applyGrowth() { const st = STAGES[stageOf(life.xp)]; GROW.size = st.size; GROW.plume = st.plume; }
  const saveLife = () => store.set('sb_life', life);
  const ADVENTURES = [
    'Mientras no estabas, una medusa pasó a saludarme. Era muy transparente.',
    'He contado las burbujas de la pecera: 214. Luego me he perdido.',
    'He soñado que nadaba hasta el Duomo. Había palomas submarinas.',
    'Hoy he practicado poner caras graciosas para cuando vuelvas.',
    'Un pez payaso me ha contado un chiste malísimo. Me he reído igual.',
    'He ordenado mis algas por colores. Ha quedado precioso.',
    'He intentado silbar. Los conejitos de mar no sabemos.',
    'He echado una siesta larguísima encima de una piedra calentita.',
  ];
  function writeDiary(d) {
    const bits = [];
    if (!d.pets && !d.chats && !d.taps) bits.push('No viniste a verme. Te esperé un buen rato.');
    else {
      if (d.chats) bits.push(d.chats === 1 ? 'Hablamos un ratito.' : 'Hablamos ' + d.chats + ' veces.');
      if (d.about && d.about.length) bits.push('Me preguntaste por ' + d.about.slice(-2).join(' y ') + '.');
      if (d.pets >= 3) bits.push('Me diste muchos mimos.'); else if (d.pets) bits.push('Me hiciste un mimo.');
      if (d.done) bits.push('Tachaste ' + d.done + (d.done === 1 ? ' cosa' : ' cosas') + ' de tu lista. ¡Bien!');
      if (d.fed) bits.push('Me diste de comer.');
    }
    bits.push(ADVENTURES[Math.floor(Math.random() * ADVENTURES.length)]);
    life.diary.unshift({ k: d.k, t: bits.join(' ') });
    life.diary = life.diary.slice(0, 40);
  }
  function rollDay() {
    const k = todayKey();
    if (life.day && life.day.k === k) return false;
    if (life.day) writeDiary(life.day);
    const y = new Date(); y.setDate(y.getDate() - 1);
    life.streak = life.last === y.toDateString() ? (life.streak || 0) + 1 : 1;
    life.last = k;
    life.day = { k, pets: 0, chats: 0, taps: 0, fed: 0, done: 0, about: [] };
    life.xp += 5 + Math.min(10, life.streak);
    saveLife();
    return true;
  }
  const XP = { chat: 4, pet: 2, hug: 3, tap: .5, feed: 3, done: 2 };
  function grow(what, about) {
    rollDay();
    const before = stageOf(life.xp);
    life.xp = Math.round((life.xp + (XP[what] || 1)) * 10) / 10;
    const d = life.day;
    if (what === 'chat') { d.chats++; life.traits.curioso += 1; if (about) { d.about.push(about); d.about = d.about.slice(-4); } }
    if (what === 'pet' || what === 'hug') { d.pets++; life.traits.mimos += what === 'hug' ? 1.5 : 1; }
    if (what === 'tap') { d.taps++; life.traits.juego += .4; }
    if (what === 'feed') { d.fed++; life.traits.mimos += .5; }
    if (what === 'done') d.done++;
    saveLife();
    const after = stageOf(life.xp);
    if (after > before) levelUp(after);
  }
  function levelUp(i) {
    applyGrowth();
    const st = STAGES[i];
    hopStart = performance.now() / 1000;
    sea.burst(14);
    for (let k = 0; k < 6; k++) setTimeout(() => spawnHeart(180 + Math.random() * 110, 150, k % 2 === 0), k * 140);
    faceOverride = { eyes: 'star', mouth: 'grin', until: performance.now() / 1000 + 2.2 };
    haptic([30, 60, 30, 60, 60]);
    chirp(7, 1.6);
    setTimeout(() => { showBubble('¡He crecido! Ahora soy ' + st.name.toLowerCase() + '.', 1200); hideBubbleLater(7000); }, 600);
    life.diary.unshift({ k: todayKey(), t: '¡Hoy he crecido! Ya soy ' + st.name.toLowerCase() + '. ' + st.gift });
    saveLife();
  }
  const topTrait = () => Object.entries(life.traits).sort((a, b) => b[1] - a[1])[0][0];
  const ageDays = () => Math.max(1, Math.floor((Date.now() - life.born) / 864e5) + 1);
  // Lo que el modelo sabe de su propia vida, para hablar con su carácter
  const lifeForAI = () => ({ days: ageDays(), stage: STAGES[stageOf(life.xp)].name, persona: TRAIT_TONE[topTrait()], yesterday: life.diary[0] ? life.diary[0].t : '' });
  function paintLife() {
    const i = stageOf(life.xp), st = STAGES[i], nx = STAGES[i + 1];
    $('lifeStage').textContent = st.name;
    const days = ageDays();
    $('lifeAge').textContent = days + (days === 1 ? ' día contigo' : ' días contigo') + (life.streak > 1 ? ' · ' + life.streak + ' días seguidos' : '');
    $('lifeGift').textContent = st.gift;
    const bar = $('lifeBar');
    if (nx) {
      const p = (life.xp - st.xp) / (nx.xp - st.xp);
      bar.style.setProperty('--p', Math.max(.03, Math.min(1, p)).toFixed(3));
      $('lifeNext').textContent = 'Le faltan ' + Math.ceil(nx.xp - life.xp) + ' puntos para ser ' + nx.name.toLowerCase() + '.';
      bar.parentElement.hidden = false;
    } else { $('lifeNext').textContent = 'Ha llegado a lo más alto. Ahora solo le queda quererte.'; bar.parentElement.hidden = true; }
    const tr = $('lifeTraits'); tr.textContent = '';
    const total = Object.values(life.traits).reduce((a, b) => a + b, 0);
    for (const [k, v] of Object.entries(life.traits).sort((a, b) => b[1] - a[1])) {
      const li = document.createElement('li');
      const n = document.createElement('span'); n.textContent = TRAITS[k];
      const m = document.createElement('i'); m.style.setProperty('--p', (v / total).toFixed(3));
      li.append(n, m); tr.append(li);
    }
    const dl = $('lifeDiary'); dl.textContent = '';
    if (!life.diary.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = 'Mañana escribirá su primera página sobre lo que habéis hecho hoy.'; dl.append(p); }
    for (const e of life.diary.slice(0, 14)) {
      const d = new Date(e.k);
      const item = document.createElement('div'); item.className = 'entry';
      const h = document.createElement('p'); h.className = 'day'; h.textContent = isNaN(d) ? e.k : d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
      const p = document.createElement('p'); p.textContent = e.t;
      item.append(h, p); dl.append(item);
    }
  }
  const newDay = rollDay();
  applyGrowth();

  // ---------- Hojas inferiores ----------
  const scrim = $('scrim');
  let openSheetEl = null, lastFocus = null;
  function openSheet(id) {
    const sh = $(id);
    lastFocus = document.activeElement;
    if (id === 'historySheet') renderHistory();
    if (id === 'settingsSheet') { paintSettings(); paintMemory(); }
    if (id === 'lifeSheet') paintLife();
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
    if (openSheetEl.id === 'cardSheet') openCardId = null;
    const sh = openSheetEl;
    sh.classList.remove('open'); scrim.classList.remove('on');
    sh.setAttribute('aria-hidden', 'true');
    openSheetEl = null;
    document.body.classList.remove('sheeted');
    setTimeout(() => { scrim.hidden = true; }, 320);
    lastFocus && lastFocus.focus && lastFocus.focus();
  }
  $('chatBtn').addEventListener('click', () => openSheet('historySheet'));
  $('dayBtn').addEventListener('click', () => { monthView = null; openSheet('daySheet'); });
  $('lifeBtn').addEventListener('click', () => openSheet('lifeSheet'));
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

  // ---------- Al bajar: el bunny se queda arriba en pequeño ----------
  const scroller = $('scroll'), mini = $('mini');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      const on = e.intersectionRatio < .2;
      if (on) $('miniSay').textContent = (bubble.textContent || '').trim() || 'Sea Bunny';
      mini.classList.toggle('on', on);
      mini.setAttribute('aria-hidden', !on);
      $('miniBtn').tabIndex = on ? 0 : -1;
    }, { root: scroller, threshold: [0, .2, .5] }).observe($('stage'));
  }
  $('miniBtn').addEventListener('click', () => scroller.scrollTo({ top: 0, behavior: 'smooth' }));
  // si te habla mientras estás abajo, lo ves en la barrita
  new MutationObserver(() => { if (mini.classList.contains('on')) $('miniSay').textContent = (bubble.textContent || '').trim() || 'Sea Bunny'; })
    .observe(bubble, { childList: true, characterData: true, subtree: true });

  // ---------- Leer entero lo que ha dicho ----------
  function openSaid() {
    if (!lastSaid.t) return;
    openActionSheet('Sea Bunny te ha dicho', body => {
      const p = document.createElement('p'); p.className = 'said'; p.textContent = lastSaid.t; body.append(p);
      const tm = document.createElement('p'); tm.className = 'hint';
      tm.textContent = new Date(lastSaid.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
      body.append(tm);
      const row = document.createElement('div'); row.className = 'acts';
      const cp = document.createElement('button'); cp.type = 'button'; cp.className = 'act'; cp.textContent = 'Copiar';
      cp.onclick = () => { try { navigator.clipboard.writeText(lastSaid.t); cp.textContent = 'Copiado'; } catch {} };
      const conv = document.createElement('button'); conv.type = 'button'; conv.className = 'act primary'; conv.textContent = 'Ver toda la conversación';
      conv.onclick = () => { closeSheet(); setTimeout(() => openSheet('historySheet'), 340); };
      row.append(conv, cp); body.append(row);
    });
  }
  $('readAll').addEventListener('click', openSaid);
  bubble.addEventListener('click', () => { if (bubble.classList.contains('more')) openSaid(); });

  // ---------- Atajos: tu agenda y «Para ti» siempre a mano ----------
  const jump = $('jump');
  const goTo = id => { const el = $(id); scroller.scrollTo({ top: el.offsetTop - 8, behavior: 'smooth' }); };
  $('jumpAgenda').addEventListener('click', () => { haptic(10); goTo('agendaSec'); });
  $('jumpForYou').addEventListener('click', () => { haptic(10); goTo('forYouSec'); });
  scroller.addEventListener('scroll', () => jump.classList.toggle('off', scroller.scrollTop > 60), { passive: true });
  function paintJump() {
    const end = new Date(); end.setHours(23, 59, 59, 999);
    const n = pending().filter(t => t.at <= end.getTime()).length;
    $('jumpAgendaT').textContent = n ? 'Hoy · ' + n + (n === 1 ? ' pendiente' : ' pendientes') : 'Tu agenda';
    const fresh = cards.filter(c => !c.seen && !c.loading).length;
    $('jumpForYouT').textContent = fresh ? 'Para ti · ' + fresh + (fresh === 1 ? ' nueva' : ' nuevas') : 'Para ti';
  }

  // ---------- Arranque ----------
  applyTod();
  if (history.length) $('chips').hidden = true;
  setCaption(HINT());
  renderTimers();
  renderAgenda();
  renderCards();
  dressUp();
  setMood(resting());
  requestAnimationFrame(frame);
  fetchWeather();
  setInterval(() => { fetchWeather(); dressUp(); }, 10 * 60e3);
  // Al abrir la app te dice algo según el momento (el resumen del día, una vez por la mañana)
  function greet() {
    const today = new Date().toDateString();
    let line = null;
    if (store.get('sb_greeted', '') !== today && new Date().getHours() >= 6) {
      store.set('sb_greeted', today);
      const endOfDay = new Date(); endOfDay.setHours(23, 59, 59, 999);
      const todays = pending().filter(t => t.at <= endOfDay.getTime());
      if (todays.length === 1) line = '¡Buenos días! Hoy tienes: ' + todays[0].label + ', ' + whenText(todays[0].at).replace('hoy ', 'a las ') + '.';
      else if (todays.length > 1) line = '¡Buenos días! Hoy tienes ' + todays.length + ' cosas apuntadas; la primera, ' + todays[0].label + '.';
    }
    if (!line && newDay && life.diary[0] && Math.random() < .6) {
      const adv = life.diary[0].t.split('. ').pop();
      line = adv.endsWith('.') ? adv : adv + '.';
    }
    line = line || lineForNow() || (() => {
      const h = new Date().getHours();
      return h < 6 ? 'Shh… estaba durmiendo.' : h < 13 ? 'Buenos días.' : h < 20 ? 'Aquí estoy, cuando quieras.' : 'Buenas noches.';
    })();
    store.set('sb_seen', Date.now());
    if (line) setTimeout(() => { if (!busy && !petting) { showBubble(line, 1400); hideBubbleLater(12000); } }, 500);
  }
  greet();
  setTimeout(refreshDue, 1500);
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); store.set('sb_seen', Date.now()); return; }
    applyTod(); sea.recolor(); dressUp();
    if (!busy && !listening) setMood(resting());
    if (rollDay()) applyGrowth();
    if (Date.now() - hiddenAt > 10 * 60e3) greet();
    refreshDue();
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});

  // Para pruebas
  window.seaBunny = { mood: setMood, say: t => { showBubble(t); }, caption: setCaption, tod: v => { document.body.dataset.tod = v; sea.recolor(); }, sheet: openSheet, typer: openTyper,
    wear,
    cards: () => cards, addRoutine, addNote, life: () => life, grow, memory: () => memory, remember,
    face: (e, m) => { faceOverride = { eyes: e, mouth: m, until: 1e9 }; }, heart: () => spawnHeart(240, 160, true) };
})();
