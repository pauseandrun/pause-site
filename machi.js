(() => {
  'use strict';

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- pixel helpers ---------- */
  const makeGrid = (w, h) => Array.from({ length: h }, () => new Array(w).fill(null));
  const painter = (g) => {
    const H = g.length, W = g[0].length;
    const set = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = c; };
    const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c); };
    const sprite = (ox, oy, rows, pal) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (pal[ch]) set(ox + i, oy + j, pal[ch]); }));
    return { set, rect, sprite, W, H };
  };
  /* A whole picture goes to the canvas in one step, and only if it differs from the one that is there: every change costs a slow phone about 10 ms. */
  const inks = new Map(), shown = new WeakMap();
  const ink = (hex) => { // '#rrggbb' as the four bytes of one opaque pixel
    if (!inks.has(hex)) { const n = parseInt(hex.slice(1), 16); inks.set(hex, new Uint32Array(new Uint8ClampedArray([n >> 16, (n >> 8) & 255, n & 255, 255]).buffer)[0]); }
    return inks.get(hex);
  };
  const paint = (ctx, g) => {
    const h = g.length, w = g[0].length, was = shown.get(ctx), now = was || { image: ctx.createImageData(w, h) };
    if (!was) {
      now.dots = new Uint32Array(now.image.data.buffer);
      shown.set(ctx, now);
      ctx.canvas.addEventListener('contextrestored', () => ctx.putImageData(now.image, 0, 0)); // a phone may drop pictures while the tab is away
    }
    let same = !!was;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const c = g[y][x], dot = c ? ink(c) : 0;
      if (now.dots[i] !== dot) { now.dots[i] = dot; same = false; }
    }
    if (!same) ctx.putImageData(now.image, 0, 0);
  };
  const toCanvas = (w, h, g) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), g); return c; };

  /* Run a draw loop only while the canvas is on screen and the tab is visible.
     draw returns for how many milliseconds its picture stays the same, and the page rests until then. For 0 it draws on every frame of the screen. */
  const loop = (canvas, draw) => {
    let raf = 0, timer = 0, running = false, onScreen = false;
    const tick = (t) => {
      const rest = draw(t);
      if (rest) timer = setTimeout(() => tick(performance.now()), Math.ceil(rest));
      else raf = requestAnimationFrame(tick);
    };
    const sync = () => {
      const run = onScreen && !document.hidden && !reduce;
      if (run === running) return;
      running = run;
      if (run) raf = requestAnimationFrame(tick);
      else { cancelAnimationFrame(raf); clearTimeout(timer); }
    };
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }).observe(canvas);
    document.addEventListener('visibilitychange', sync);
    draw(performance.now());
    return { redraw: () => draw(performance.now()) };
  };

  /* ---------- the street, with the visitor's time of day ---------- */
  const PHASES = {
    dawn: { sky: ['#e9d3d6', '#efd6cc', '#f3dbc4', '#f5d8b6', '#f2caa2'], sun: '#f6b27a', halo: '#f3c49a', sunY: 34, far: '#c9a9ae', near: '#a98f94', walk: '#d6c3a6', seam: '#cbb796', curb: '#a69882', road: '#6c6462', line: '#dcc06a', stars: false },
    day: { sky: ['#e8eef0', '#e3ebec', '#dfe7e6', '#dbe3dd', '#d8dfd4'], sun: '#fbe3a6', halo: '#f6e9c8', sunY: 12, far: '#b9c1b7', near: '#9fab9c', walk: '#dccbaa', seam: '#d0bd99', curb: '#ab9d87', road: '#716966', line: '#e3c46b', stars: false },
    dusk: { sky: ['#f6e3c4', '#f5dbba', '#f3d0ad', '#f1c4a0', '#eeb894'], sun: '#f7a66b', halo: '#f4b582', sunY: 24, far: '#cfa9a2', near: '#b08f8a', walk: '#d8c6a5', seam: '#cdb995', curb: '#a99b86', road: '#6f6763', line: '#e3c46b', stars: false },
    night: { sky: ['#232843', '#272c49', '#2c304d', '#323451', '#383855'], sun: '#efe6cf', halo: '#3d3d5a', sunY: 14, far: '#3f4058', near: '#36364c', walk: '#5d5560', seam: '#565059', curb: '#4b4550', road: '#2c2a30', line: '#9a8a55', stars: true }
  };
  const ORDER = ['dawn', 'day', 'dusk', 'night'];
  const phaseFor = (h) => (h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night');

  const streetGrid = (phase) => {
    const P = PHASES[phase];
    const g = makeGrid(160, 64);
    const { set, rect, sprite, W } = painter(g);
    for (let y = 0; y < 44; y++) {
      const b = Math.min(4, Math.floor(y / 9));
      for (let x = 0; x < W; x++) set(x, y, y % 9 === 8 && (x + y) % 2 === 0 && b < 4 ? P.sky[b + 1] : P.sky[b]);
    }
    if (P.stars) for (let i = 0; i < 40; i++) set((i * 37 + 11) % W, (i * 17 + 3) % 30, i % 5 ? '#8d8fb0' : '#e9e4d2');
    for (let y = 0; y < 44; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x - 122, y - P.sunY);
      if (d < (P.stars ? 5 : 7)) set(x, y, P.sun);
      else if (d < (P.stars ? 6 : 8) && (x + y) % 2) set(x, y, P.halo);
    }
    if (P.stars) for (let y = 0; y < 44; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - 124, y - P.sunY + 1) < 4.2) set(x, y, P.sky[1]);
    for (let x = 0; x < W; x++) {
      const far = Math.round(34 + 3 * Math.sin(x / 11) + 2 * Math.sin(x / 5 + 1));
      for (let y = far; y < 46; y++) set(x, y, P.far);
      const near = Math.round(40 + 2 * Math.sin(x / 7 + 2));
      for (let y = near; y < 48; y++) set(x, y, P.near);
    }
    rect(0, 48, W, 9, P.walk);
    for (let x = 0; x < W; x += 6) rect(x, 48, 1, 9, P.seam);
    rect(0, 57, W, 1, P.curb);
    rect(0, 58, W, 6, P.road);
    for (let x = 0; x < W; x += 10) rect(x, 61, 5, 1, P.line);

    // blossom tree
    const bark = '#5a3e36';
    rect(31, 30, 3, 20, bark); rect(28, 33, 3, 1, bark); rect(34, 31, 4, 1, bark);
    const night = P.stars;
    const pink = night ? ['#b98a9b', '#a87a8c', '#c99aab', '#8f6577'] : ['#f2b8c6', '#e8a8ba', '#fbdce3', '#e099ad'];
    const blobs = [[32, 24, 10], [22, 28, 7], [42, 27, 8], [28, 18, 7], [38, 19, 6], [17, 33, 4], [47, 33, 4]];
    for (let y = 8; y < 42; y++) for (let x = 8; x < 58; x++) {
      for (const [cx, cy, r] of blobs) {
        const d = Math.hypot(x - cx, (y - cy) * 1.15);
        if (d < r) {
          const n = (x * 7 + y * 13) % 11;
          set(x, y, d > r - 1.5 && y > cy ? pink[3] : n === 0 ? pink[2] : n < 3 ? pink[1] : pink[0]);
          break;
        }
      }
    }
    for (const [x, y] of [[20, 50], [44, 52], [55, 49], [12, 53], [38, 55]]) set(x, y, pink[0]);

    // bench and two people resting
    rect(38, 50, 16, 1, '#7a5440'); rect(38, 47, 16, 1, '#8a6450'); rect(39, 51, 1, 3, bark); rect(52, 51, 1, 3, bark);
    const sitter = ['.hh.', '.ff.', 'bbbb', 'bbbb', '.ll.', '.l.l'];
    sprite(41, 44, sitter, { h: '#2f2622', f: '#f0c9a8', b: '#4f6d7a', l: '#3b2f2f' });
    sprite(47, 44, sitter, { h: '#6b3f2e', f: '#e9bb98', b: '#c8473d', l: '#3b2f2f' });
    set(46, 46, '#f6e3c4'); set(45, 47, '#e3c46b');

    // cafe table, someone working
    rect(100, 47, 10, 1, '#7a5440'); rect(104, 48, 1, 6, bark);
    rect(101, 45, 4, 2, '#9aa3ad'); rect(101, 46, 5, 1, night ? '#cfe3f0' : '#c9ced4'); set(108, 46, '#f3efe4');
    rect(111, 49, 4, 1, '#7a5440'); rect(114, 44, 1, 10, '#7a5440'); rect(111, 50, 1, 4, '#7a5440');
    sprite(110, 43, ['.hh.', '.ff.', 'bbbb', 'bbbb', 'bbl.', '.l..', '.l..'], { h: '#2f2622', f: '#e9bb98', b: '#6b8f9a', l: '#3b2f2f' });

    // someone walking a dog
    sprite(72, 46, ['.hh.', '.ff.', 'cccc', 'cccc', '.cc.', '.l.l', '.l.l'], { h: '#6b3f2e', f: '#f0c9a8', c: '#a86f4c', l: '#3b2f2f' });
    sprite(78, 50, ['....d', 'dddd.', 'd..d.'], { d: '#8a6450' });
    set(76, 49, bark); set(77, 50, bark);

    // street lamp, lit at night
    rect(130, 30, 1, 26, '#5c5a58'); rect(128, 28, 5, 2, '#5c5a58'); rect(129, 30, 3, 1, night ? '#ffe7a3' : '#f7d58a');
    if (night) for (let y = 31; y < 57; y++) {
      const half = Math.floor((y - 30) / 3);
      for (let x = 130 - half; x <= 130 + half; x++) if ((x + y) % 2 === 0 && y % 2 === 0 && x !== 130) set(x, y, y > 47 ? '#6e6468' : '#424058');
    }
    return g;
  };

  const street = document.getElementById('street');
  if (street) {
    const ctx = street.getContext('2d');
    let phase = phaseFor(new Date().getHours());
    let base = toCanvas(160, 64, streetGrid(phase));
    const petals = [[30, 22, 9, 0], [40, 18, 11, 2], [24, 30, 10, 4.5], [46, 26, 12, 1.2], [34, 14, 13, 6], [52, 20, 10, 3.3], [28, 26, 14, 7.5], [60, 24, 12, 5]];
    const view = loop(street, (t) => {
      ctx.drawImage(base, 0, 0);
      if (reduce) return 0;
      ctx.fillStyle = PHASES[phase].stars ? '#c99aab' : '#f6c3cf';
      for (const [px, py, period, offset] of petals) {
        const k = ((t / 1000 + offset) % period) / period;
        const x = Math.round(px * 1.6 - k * 30 + Math.sin(k * 12) * 2);
        const y = Math.round(py * 0.64 + k * 44);
        if (y < 57) ctx.fillRect(x, y, 1, 1);
      }
      return 66 - t % 66; // 15 pictures a second
    });
    const cycle = () => {
      phase = ORDER[(ORDER.indexOf(phase) + 1) % ORDER.length];
      base = toCanvas(160, 64, streetGrid(phase));
      view.redraw();
    };
    street.addEventListener('click', cycle);
    street.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cycle(); } });
  }

  /* ---------- small figures ---------- */
  const A = '#4f6d7a', B = '#c8743f', OK = '#557d45', INK = '#3b2f2f';
  const human = (hair, shirt) => ({ rect, set }) => {
    rect(5, 1, 6, 2, hair); rect(4, 2, 8, 2, hair);
    rect(5, 4, 6, 4, '#f0c9a8'); set(6, 5, INK); set(9, 5, INK);
    rect(6, 8, 4, 1, '#e2b592');
    rect(3, 9, 10, 6, shirt); rect(2, 10, 1, 5, shirt); rect(13, 10, 1, 5, shirt);
    rect(7, 9, 2, 2, '#f4ead8');
  };
  const NODES = {
    lock: ({ rect }) => {
      const c = '#c3b39b';
      rect(5, 2, 6, 1, c); rect(4, 3, 2, 5, c); rect(10, 3, 2, 5, c);
      rect(2, 7, 12, 8, c); rect(7, 10, 2, 3, INK);
    },
    'lock-open': ({ rect }) => {
      const c = '#e0956f';
      rect(5, 1, 6, 1, c); rect(4, 2, 2, 6, c); rect(10, 2, 2, 2, c);
      rect(2, 7, 12, 8, c); rect(7, 10, 2, 3, INK);
    },
    bot: ({ rect, set }) => {
      const c = '#e0956f', d = '#b5523a';
      rect(7, 0, 2, 1, c); rect(7, 1, 2, 2, d);
      rect(3, 3, 10, 7, c); rect(4, 5, 2, 2, INK); rect(10, 5, 2, 2, INK); rect(6, 8, 4, 1, d);
      rect(5, 10, 6, 1, d); rect(3, 11, 10, 4, c); rect(1, 11, 2, 3, d); rect(13, 11, 2, 3, d); set(7, 12, '#f4ead8'); set(8, 12, '#f4ead8');
    },
    person: ({ rect, set }) => {
      rect(5, 1, 6, 2, '#6b3f2e'); rect(4, 2, 8, 2, '#6b3f2e');
      rect(5, 4, 6, 4, '#f0c9a8'); set(6, 5, INK); set(9, 5, INK);
      rect(3, 9, 10, 6, '#8fb3c2'); rect(2, 10, 1, 5, '#8fb3c2'); rect(13, 10, 1, 5, '#8fb3c2');
    },
    file: ({ rect }) => {
      rect(3, 1, 8, 14, '#e9dcc4'); rect(11, 4, 2, 11, '#e9dcc4'); rect(11, 1, 1, 3, '#cdbd9f'); rect(12, 3, 1, 1, '#cdbd9f');
      [4, 6, 8, 10, 12].forEach((y, i) => rect(5, y, i % 2 ? 4 : 6, 1, '#a8987e'));
    }
  };
  /* Stat pictograms: data-count figures, some marked bad or swapped for another sprite. */
  document.querySelectorAll('.pix[data-count]').forEach((box) => {
    const bad = new Set((box.dataset.bad || '').split(',').filter(Boolean).map(Number));
    const odd = new Set((box.dataset.odd || '').split(',').filter(Boolean).map(Number));
    for (let i = 0; i < Number(box.dataset.count); i++) {
      const cell = document.createElement('i');
      cell.style.setProperty('--i', i);
      if (bad.has(i)) cell.className = 'bad';
      const c = document.createElement('canvas');
      c.width = c.height = 16;
      c.dataset.sprite = odd.has(i) ? box.dataset.oddSprite : box.dataset.sprite;
      cell.append(c);
      box.append(cell);
    }
  });
  document.querySelectorAll('canvas[data-sprite]').forEach((c) => {
    const g = makeGrid(16, 16);
    NODES[c.dataset.sprite](painter(g));
    paint(c.getContext('2d'), g);
  });

  /* ---------- the people ---------- */
  /* One 16 x 24 figure each, feet on row 23. f counts frames, 8 a second, for the coffee steam. */
  const legs = ({ rect }, trousers) => {
    rect(4, 15, 8, 2, trousers); rect(4, 17, 3, 5, trousers); rect(9, 17, 3, 5, trousers);
    rect(3, 22, 4, 2, INK); rect(9, 22, 4, 2, INK);
  };
  const SKIN = '#f0c9a8';
  const PEOPLE = {
    // reads a phone
    customer: (p) => {
      legs(p, '#8a7768'); human('#2f2622', A)(p);
      p.rect(12, 10, 3, 4, INK); p.rect(13, 11, 1, 2, '#8fb3c2'); p.set(12, 13, SKIN);
      p.rect(-3, 17, 5, 5, '#7a5440'); p.rect(-2, 16, 3, 1, '#5a3e36'); p.rect(-1, 19, 1, 1, '#e3c46b');
    },
    // wears a staff card and holds a coffee
    member: (p, f) => {
      legs(p, A); human('#6b3f2e', B)(p);
      p.set(6, 9, INK); p.set(9, 9, INK); p.set(7, 10, INK); p.set(8, 10, INK); p.rect(7, 11, 2, 3, '#f4ead8'); p.set(7, 12, A);
      p.rect(13, 10, 3, 4, A); p.set(16, 11, A); p.set(16, 12, A); p.set(13, 13, SKIN); p.set(13, 12, SKIN);
      const s = f % 16 < 8; p.set(s ? 14 : 15, 8, '#cdbd9f'); p.set(s ? 15 : 14, 7, '#cdbd9f');
    },
    // a hand on a rolling suitcase
    visitor: (p) => {
      legs(p, '#5e4f4a'); human('#8a7768', '#a8987e')(p);
      p.rect(3, 9, 10, 1, '#a8553f'); p.rect(4, 10, 2, 3, '#a8553f');
      p.rect(15, 12, 1, 5, '#6f6158'); p.rect(14, 12, 3, 1, '#6f6158'); p.rect(13, 16, 6, 6, '#c8743f'); p.rect(15, 16, 1, 6, '#a8553f'); p.set(14, 22, INK); p.set(17, 22, INK);
      p.set(13, 13, SKIN);
    },
    // a badge and a striped tie
    admin: (p) => {
      legs(p, INK); human('#2f2622', B)(p);
      p.rect(10, 11, 2, 3, '#f4ead8'); p.set(10, 12, INK);
      p.rect(7, 9, 2, 6, INK); p.rect(7, 11, 2, 1, '#a8553f'); p.rect(7, 13, 2, 1, '#a8553f');
    }
  };
  const at = ({ set, rect }, x, y) => ({ set: (i, j, c) => set(x + i, y + j, c), rect: (i, j, w, h, c) => rect(x + i, y + j, w, h, c) });
  const blink = (me, i, f) => {
    if ((f + i * 9) % 34 === 0) { me.set(6, 5, '#d9ae8b'); me.set(9, 5, '#d9ae8b'); me.set(5, 5, SKIN); me.set(7, 5, SKIN); me.set(8, 5, SKIN); me.set(10, 5, SKIN); }
  };

  const bot = ({ rect, set }, x, y, c, d, f) => {
    rect(x + 7, y - 2, 2, 1, f % 12 < 6 ? '#e3c46b' : d); rect(x + 7, y - 1, 2, 2, d);
    rect(x + 3, y + 1, 10, 7, c); rect(x + 5, y + 3, 2, 2, INK); rect(x + 9, y + 3, 2, 2, INK); rect(x + 6, y + 6, 4, 1, d);
    rect(x + 6, y + 8, 4, 1, d); rect(x + 3, y + 9, 10, 6, c); rect(x + 1, y + 9, 2, 4, d); rect(x + 13, y + 9, 2, 4, d);
    set(x + 7, y + 11, '#f4ead8'); set(x + 8, y + 11, '#f4ead8');
  };

  /* ---------- sections that change as the page scrolls ---------- */
  const scenes = [];
  let queued = false;
  const follow = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; scenes.forEach((s) => s()); });
  };
  addEventListener('scroll', follow, { passive: true });
  addEventListener('resize', follow);
  /* Hold a figure in the middle of the screen while its track scrolls by. Returns how far along it is, from 0 to 1, or null when the figure is too tall to hold. */
  const pin = (track, figure) => {
    const room = innerHeight - 72, height = figure.offsetHeight, fits = height < room - 8;
    const top = 72 + Math.round((room - height) / 2);
    track.classList.toggle('pinned', fits);
    figure.style.setProperty('--top', top + 'px');
    if (!fits) return null;
    const box = track.getBoundingClientRect();
    return Math.max(0, Math.min(1, (top - box.top) / Math.max(1, box.height - height)));
  };

  /* ---------- the problem: four requests go through, then the missing checks are put back ---------- */
  const between = (v, from, to) => Math.max(0, Math.min(1, (v - from) / (to - from)));
  /* One slot of the app per request. ask: how far the request got through, 0 to 1. fix: the check slides in, then the refusal goes out. */
  const slot = (canvas, ask, fix) => {
    const g = makeGrid(40, 22), p = painter(g);
    p.rect(0, 0, 40, 22, INK);
    p.rect(2, 1, 36, 20, '#5e4f4a');
    [4, 7, 15, 18].forEach((y) => { p.rect(5, y, 6, 1, INK); p.rect(29, y, 6, 1, INK); });
    p.rect(13, 1, 14, 20, '#2a2121');
    p.rect(0, 10, Math.round(between(ask, 0.35, 0.65) * 40), 2, '#e0785e');
    if (fix > 0) {
      const y = Math.round(3 - 18 * (1 - between(fix, 0, 0.5)));
      p.rect(14, y, 12, 16, OK); p.rect(14, y, 12, 1, '#7ba566'); p.rect(14, y + 15, 12, 1, '#3f5f31');
      [[16, 8], [17, 9], [18, 10], [19, 9], [20, 8], [21, 7], [22, 6]].forEach(([x, dy]) => p.rect(x, y + dy - 1, 2, 2, '#f4ead8'));
      p.rect(0, 0, 40, 1, INK);
      if (y === 3) { p.rect(0, 10, 13, 2, '#f4ead8'); p.rect(27, 10, Math.round(between(fix, 0.5, 0.65) * 13), 2, '#8fd0a6'); }
    }
    paint(canvas.getContext('2d'), g);
  };
  const gate = document.querySelector('.gate');
  if (gate) {
    const rows = [...gate.querySelectorAll('li')].map((li) => ({ li, canvas: li.querySelector('canvas'), wires: li.querySelectorAll('.wire'), code: li.querySelector('.out code'), began: 0 }));
    const draw = ({ li, canvas, wires: [to, back], code }, ask, fix) => {
      slot(canvas, ask, fix);
      to.style.setProperty('--in', between(ask, 0, 0.35));
      back.style.setProperty('--yes', between(ask, 0.65, 1));
      back.style.setProperty('--no', between(fix, 0.65, 1));
      const state = ask < 0.95 ? 'idle' : fix < 0.9 ? 'open' : 'shut';
      if (li.className !== state) { li.className = state; code.textContent = code.dataset[state] || ''; }
    };
    if (reduce) rows.forEach((row) => slot(row.canvas, 1, 1)); // both answers stay on the page
    else {
      gate.classList.add('live');
      rows.forEach((row) => draw(row, 0, 0));
      /* It plays once, by itself, and never holds the page: each request sets off when its row comes into view, shortly after the one above. */
      const glide = (k) => k * k * (3 - 2 * k);
      let running = false;
      const step = (now) => {
        running = false;
        rows.forEach((row) => {
          if (!row.began || row.done) return;
          const s = (now - row.began) / 1000;
          draw(row, glide(between(s, 0, 1)), glide(between(s, 2, 3.1)));
          if (s > 3.1) row.done = true; else running = true;
        });
        if (running) requestAnimationFrame(step);
      };
      scenes.push(() => {
        const now = performance.now();
        rows.forEach((row, i) => {
          if (row.began || row.li.getBoundingClientRect().top > innerHeight * 0.86) return;
          row.began = Math.max(now, i && rows[i - 1].began ? rows[i - 1].began + 220 : 0);
        });
        if (!running && rows.some((row) => row.began && !row.done)) { running = true; requestAnimationFrame(step); }
      });
    }
  }

  /* ---------- step icons ---------- */
  const ICONS = {
    connect: ['................', '..kkkk..........', '.k....k.........', '.k....k.........', '..kkkk..........', '....k.....gggg..', '....k....g....g.', '....k....g....g.', '....k.....gggg..', '....k.......g...', '....kggggggg....', '....k...........', '..kkkk..........', '.k....k.........', '.k....k.........', '..kkkk..........'],
    rules: ['................', '..kkkkkkkkkkkk..', '..k..........k..', '..k.g..kkkkk.k..', '..kgg........k..', '..k..........k..', '..k.g..kkkk..k..', '..kgg........k..', '..k..........k..', '..k.r..kkkkk.k..', '..krr........k..', '..k..........k..', '..k....kkk...k..', '..k..........k..', '..kkkkkkkkkkkk..', '................'],
    people: ['................', '..hhh......hhh..', '..fff......fff..', '..fff......fff..', '.aaaaa....rrrrr.', '.aaaaa....rrrrr.', '.aaaaa....rrrrr.', '................', '......kkkk......', '.....k....k.....', '.....k....k.....', '....kkkkkkkk....', '....kkkggkkk....', '....kkkggkkk....', '....kkkkkkkk....', '................'],
    fix: ['................', '...kkkkkkkk.....', '...k......kk....', '...k.gggg..kk...', '...k.........k..', '...k.gggggg..k..', '...k.........k..', '...k.gggg....k..', '...k.........k..', '...k....ggg..k..', '...k...g.....k..', '...k..g......k..', '...kkkkkkkkkkk..', '................', '................', '................'],
    approve: ['................', '......hhhh......', '.....hffffh.....', '.....ffffff.....', '......ffff......', '.....bbbbbb.....', '....bbbbbbbb....', '....bbbbbbbb....', '....bb.bb.bb....', '..kkkkkkkkkkkk..', '..k..........k..', '..k.ccccccc..k..', '..k..........k..', '..kkkkkkkkkkkk..', '................', '................']
  };
  const PAL = { k: '#3b2f2f', w: '#f6e3c4', a: A, b: A, r: B, g: OK, h: '#2f2622', f: '#f0c9a8', c: '#a8553f' };
  document.querySelectorAll('canvas.icon').forEach((cv) => {
    const g = makeGrid(16, 16);
    painter(g).sprite(0, 0, ICONS[cv.dataset.icon] || [], PAL);
    paint(cv.getContext('2d'), g);
  });

  /* ---------- the attempts: two people have a key, everyone tries, one gets in without it ---------- */
  const GOLD = '#c98f2c';
  const SLEEVE = { visitor: '#a8987e', customer: A, member: B, admin: B };
  const FLOOR = { visitor: ['#d6c39e', '#c9b48c'], customer: ['#93a9b2', '#839ba5'], member: ['#dba67f', '#cf956c'], admin: ['#dba67f', '#cf956c'] };
  const floor = (p, w, [tile, seam]) => {
    p.rect(0, 29, w, 7, tile);
    for (let x = 1; x < w; x += 6) p.rect(x, 29, 1, 7, seam);
  };
  const tries = document.querySelector('.tries');
  if (tries) {
    const people = [...tries.querySelectorAll('[data-who]')].map((canvas) => ({ canvas, who: canvas.dataset.who, li: canvas.parentNode, tried: null }));
    const draw = ({ canvas, who, tried }) => {
      const g = makeGrid(32, 36), p = painter(g), me = at(p, 8, 9);
      const ground = tried && who === 'customer' ? ['#dd8a74', '#cd7460'] : FLOOR[who]; // the leak colours the floor
      floor(p, 32, ground);
      p.rect(9, 32, 15, 2, ground[1]);
      PEOPLE[who](me, 1);
      if (who === 'member' || who === 'admin') { // a key, held up
        me.rect(1, 6, 1, 5, SLEEVE[who]); me.rect(0, 2, 2, 2, SKIN); me.rect(1, 4, 1, 2, SLEEVE[who]);
        me.rect(-1, -4, 3, 3, GOLD); me.set(0, -3, null); me.rect(0, -1, 1, 4, GOLD); me.set(1, 1, GOLD);
      }
      if (tried && who !== 'visitor') { // the invoice, in the other hand
        me.rect(14, 6, 1, 5, SLEEVE[who]); me.rect(13, -4, 7, 8, '#fffaf0'); me.rect(13, -4, 7, 2, B);
        me.rect(14, -1, 5, 1, '#a8987e'); me.rect(14, 1, 3, 1, '#a8987e'); me.rect(14, 4, 2, 2, SKIN);
      }
      paint(canvas.getContext('2d'), g);
    };
    const still = makeGrid(68, 36), sp = painter(still);
    floor(sp, 68, FLOOR.member);
    sp.rect(23, 32, 24, 2, FLOOR.member[1]);
    sp.rect(24, 6, 20, 26, '#fffaf0'); sp.rect(24, 6, 20, 4, B); sp.rect(43, 10, 1, 22, '#e0d2b6');
    ['#.#.###', '#.#...#', '###.###', '..#.#..', '..#.###'].forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '#') sp.rect(27 + x * 2, 12 + y * 2, 2, 2, INK); }));
    [24, 26, 28].forEach((y, i) => sp.rect(27, y, [14, 11, 8][i], 1, '#c3b39b'));
    paint(tries.querySelector('[data-thing]').getContext('2d'), still);

    const update = (person, tried) => {
      if (person.tried === tried) return;
      person.tried = tried;
      person.li.classList.toggle('tried', tried);
      draw(person);
    };
    if (reduce) people.forEach((person) => update(person, true));
    else {
      tries.classList.add('live');
      scenes.push(() => {
        const y = people[0].li.getBoundingClientRect().bottom / innerHeight;
        people.forEach((person, i) => update(person, person.tried || y < 0.95 - [0, 3.5, 1, 2][i] * 0.06)); // the leak comes last, and an answer stays
      });
    }
  }

  /* ---------- the end: code is written very fast, stops at a leak, and the cursor becomes a pause sign.
     The code is already being written when the picture comes into view. It slows down and stops once enough of it can be seen, and the rest plays once. ---------- */
  const ending = document.querySelector('.ending');
  if (ending) {
    const ctx = ending.getContext('2d');
    const CODE = `@app.get("/customers")
def customers(user=Depends(current_user)):
    return db.customers.of(user).all()

@app.post("/invoices")
def create(data: NewInvoice, user=Depends(current_user)):
    invoice = Invoice(**data.dict(), owner=user.company)
    db.add(invoice)
    return invoice

@app.get("/team")
def team(user=Depends(current_user)):
    return db.people.of(user).all()

@app.patch("/profile")
def profile(data: Profile, user=Depends(current_user)):
    user.name = data.name
    return db.save(user)

@app.get("/reports/{quarter}")
def report(quarter: str, user=Depends(current_user)):
    require(user, "reports")
    return build_report(user.company, quarter)

@app.delete("/customers/{id}")
def remove(id: int, user=Depends(current_user)):
    require(user, "admin")
    db.customers.of(user).delete(id)
`.split('\n');
    const LAST = ['', '@app.get("/invoices/{id}")', 'def invoice(id: int, user=Depends(current_user)):'];
    const HEAD = '    return db.invoices.', LEAK = 'all()', FIX = 'of(user)', TAIL = '.one(id)', FULL = HEAD + LEAK + TAIL;
    const RUN = CODE.length * 3 + 2, RACE = 3.4, SPEED = RUN * 2.4 / RACE; // lines written before it stops, seconds, lines a second
    const CURSOR = '#eba98a', FONT = 'px "JetBrains Mono", monospace';
    const part = (v, from, to) => Math.max(0, Math.min(1, (v - from) / (to - from)));
    const soft = (k) => k * k * (3 - 2 * k);
    const tone = (word) => (/^(def|return|str|int)$/.test(word) ? '#eba98a' : /^"/.test(word) ? '#a9c48d' : /^@/.test(word) ? '#e3c07a' : '#e2d6c1');
    const known = new Map();
    const words = (text) => { // each word with its colour; a string or a decorator stays in one piece
      if (!known.has(text)) known.set(text, text.split(/(\W)/).reduce((all, bit) => {
        const end = all[all.length - 1];
        if (end && ((end[0] === '"' && !(end.length > 1 && end.endsWith('"'))) || end === '@')) all[all.length - 1] += bit;
        else if (bit) all.push(bit);
        return all;
      }, []).map((word) => [word, tone(word)]));
      return known.get(text);
    };
    let near = null, first = 0, began = 0, from = 0; // from: the line it was at when it began to slow down
    const breath = (s) => 0.95 + 0.05 * Math.cos((s - 7.6) * 1.7);
    let stands = false, glow = -1; // the sign stands, and only its light still changes: glow is the step of colour it shows

    const draw = (s, racing) => {
      const w = ending.clientWidth, h = ending.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (ending.width !== Math.round(w * dpr) || ending.height !== Math.round(h * dpr)) { ending.width = Math.round(w * dpr); ending.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const small = w < 620, size = small ? 13 : 19, row = size * 1.65, left = small ? 16 : Math.max(32, w * 0.09), mid = h * (small ? 0.5 : 0.56);
      ctx.fillStyle = '#2f2525'; ctx.fillRect(0, 0, w, h);
      ctx.font = '500 ' + size + FONT; ctx.textBaseline = 'middle';
      const one = ctx.measureText('m').width;
      const short = (text) => (small ? text.replace('user=Depends(current_user)', 'user: Me') : text);
      const lineAt = (n) => short(n >= RUN ? '' : n >= RUN - 3 ? LAST[n - RUN + 3] : CODE[((n % CODE.length) + CODE.length) % CODE.length]);
      const say = (text, x, y, alpha, color) => {
        let at = 0;
        ctx.globalAlpha = alpha;
        words(text).forEach(([word, own]) => { ctx.fillStyle = color || own; ctx.fillText(word, x + at * one, y); at += word.length; });
        ctx.globalAlpha = 1;
      };

      // the code above; once the sign stands, the lines beside the pointer become a little brighter
      const p = part(s, 0, RACE), written = racing ? from : from + (RUN - from) * (1 - (1 - p) ** 2.4), tip = Math.min(RUN, Math.floor(written));
      const quiet = soft(part(s, 6.1, 7.3)), dim = 1 - quiet * 0.86;
      for (let n = tip - Math.ceil(h / row); n <= tip && n < RUN; n++) {
        const y = mid - ((p < 1 ? written : RUN) - n) * row;
        if (y < -row || y > h + row) continue;
        const lit = near ? 1 + 2.5 * quiet * Math.max(0, 1 - Math.abs(y - near.y) / 60) : 1, text = lineAt(n);
        say(n === tip && p < 1 ? text.slice(0, Math.ceil(text.length * (written - tip))) : text, left, y, Math.min(1, dim * (n > RUN - 3 ? 1 : 0.62) * lit));
      }

      // the last line: written, stopped, corrected
      const typed = Math.floor(part(s, 3.4, 4) * FULL.length), gone = Math.floor(part(s, 4.8, 5.05) * LEAK.length), fixed = gone === LEAK.length;
      const word = fixed ? FIX.slice(0, Math.floor(part(s, 5.15, 5.65) * FIX.length)) : LEAK.slice(0, LEAK.length - gone);
      let x = left + one * (p < 1 ? Math.ceil(lineAt(tip).length * (written - tip)) : typed);
      const y = p < 1 ? mid - (written - tip) * row : mid;
      if (p === 1 && typed < FULL.length) say(FULL.slice(0, typed), left, mid, 1);
      else if (p === 1) {
        if (s > 4.15) { ctx.globalAlpha = (fixed ? 0.55 : 0.75) * dim; ctx.fillStyle = fixed ? '#4c6b3c' : '#9c4330'; ctx.fillRect(0, mid - row / 2, w, row); ctx.globalAlpha = 1; }
        say(HEAD, left, mid, dim); say(word, left + HEAD.length * one, mid, dim, s > 4.15 ? '#fff6e6' : ''); say(TAIL, left + (HEAD.length + word.length) * one, mid, dim);
        if (s > 4.7) x = left + (HEAD.length + word.length) * one;
      }

      // the cursor, then two of them
      const grow = soft(part(s, 6.3, 7.6)), tall = row * 0.86 + (h * 0.6 - row * 0.86) * grow, wide = one * 0.3 + (h * 0.17 - one * 0.3) * grow, gap = h * 0.17 * grow;
      const cx = x + (w / 2 - x) * grow, cy = y + (h / 2 - y) * grow;
      ctx.globalAlpha = s < 3.4 || (s > 4.7 && s < 7.6) ? 1 : s < 7.6 ? (s * 2.2 % 1 < 0.6 ? 1 : 0.1) : breath(s);
      ctx.fillStyle = CURSOR;
      if (grow > 0) { ctx.fillRect(cx - gap / 2 - wide, cy - tall / 2, wide, tall); ctx.fillRect(cx + gap / 2, cy - tall / 2, wide, tall); }
      else ctx.fillRect(cx - wide / 2, cy - tall / 2, wide, tall);
      ctx.globalAlpha = 1;
    };
    const point = (y) => { near = y; if (stands) redraw(); };
    ending.addEventListener('pointermove', (e) => point({ y: e.clientY - ending.getBoundingClientRect().top }));
    ending.addEventListener('pointerleave', () => point(null));
    const view2 = loop(ending, (t) => {
      if (reduce) { draw(12); return 0; }
      if (!began) {
        first = first || t;
        from = ((t - first) / 1000 * SPEED) % CODE.length; // the same lines come round again, so it can go on for as long as needed
        const box = ending.getBoundingClientRect();
        if (box.top + box.height * 0.35 < innerHeight) began = t;
      }
      const s = (t - (began || t)) / 1000, step = Math.round(breath(s) * 188); // 188: how far the sign's colour is from the background, in steps a screen can show
      stands = s > 7.6;
      if (!stands || step !== glow) draw(s, !began);
      glow = step;
      return stands ? 40 : 0;
    });
    const redraw = () => { glow = -1; view2.redraw(); };
    addEventListener('resize', redraw);
    document.fonts.load('500 19' + FONT).then(redraw, () => {});
  }

  /* ---------- p.ause at work: it goes through an example app page by page, as the page scrolls ---------- */
  /* The map follows the report of the service: one square per page, grouped by area. */
  const scan = document.querySelector('.scan');
  if (scan) {
    const AREAS = [['Invoices', 8], ['Customers', 8], ['Team', 8], ['Payments', 7], ['Reports', 7]];
    const FOUND = { 3: 'hot', 11: 'warm', 17: 'hot', 28: 'none', 34: 'warm', 36: 'none' }; // every other page: tried, no leak seen
    const TRIES = [ // first page, what p.ause tries there, the answer
      [0, 'Open the invoices without signing in', 'Refused'],
      [3, 'Open company B\u2019s invoice as company A', 'It opened. That is a leak.'],
      [11, 'See the names of all customers', 'It worked. Is that allowed?'],
      [13, 'Delete a customer as a colleague', 'Refused'],
      [17, 'Make yourself an admin', 'It worked. That is a leak.'],
      [28, 'Send a payment notice as the bank', 'Not checked. It needs the bank\u2019s signature.'],
      [31, 'Open a report after leaving the company', 'Refused']
    ];
    const COLOR = { hot: '#b5523a', warm: '#dba33a', cool: '#9db582', none: '#ede1cb', '': '#dccbac' };
    const LINES = [[[4, 6], [6, 4], [8, 6], [10, 3]], [[4, 2], [4, 2, 7], [7, 6], [9, 6]], [[4, 6], [5, 6], [8, 2], [8, 2, 7]], [[4, 4], [7, 6], [8, 6], [9, 6]]];
    const tile = (canvas, i, state) => {
      const g = makeGrid(14, 14), p = painter(g), shade = state === '' ? '#c9b48c' : state === 'none' ? '#c3b39b' : INK;
      p.rect(0, 0, 14, 14, COLOR[state]);
      if (state === 'none') { p.rect(0, 0, 14, 1, '#a8987e'); p.rect(0, 13, 14, 1, '#a8987e'); p.rect(0, 0, 1, 14, '#a8987e'); p.rect(13, 0, 1, 14, '#a8987e'); }
      p.rect(2, 2, 10, 10, state === '' ? '#ede1cb' : '#fffaf0');
      LINES[(i * 5 + (i >> 2)) % 4].forEach(([y, w, x = 4]) => p.rect(x, y, w, 1, shade));
      paint(canvas.getContext('2d'), g);
    };
    const pages = [];
    AREAS.forEach(([name, size]) => {
      const row = document.createElement('div'), label = document.createElement('span');
      label.textContent = name;
      row.append(label);
      for (let n = 0; n < size; n++) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 14;
        row.append(canvas);
        pages.push({ canvas, state: null });
      }
      scan.querySelector('.map').append(row);
    });
    const kinds = ['hot', 'warm', 'cool', 'none'];
    const totals = kinds.map((kind) => scan.querySelector('.counts .' + kind + ' b'));
    const show = (done) => {
      const sum = { hot: 0, warm: 0, cool: 0, none: 0 };
      pages.forEach((page, i) => {
        const state = i < done ? FOUND[i] || 'cool' : '';
        if (state) sum[state] += 1;
        if (page.state !== state) { page.state = state; tile(page.canvas, i, state); }
      });
      totals.forEach((b, i) => { b.textContent = sum[kinds[i]]; });
    };
    if (reduce) show(pages.length);
    else {
      const attempt = document.createElement('div'), view = document.createElement('canvas'), what = document.createElement('h3'), answer = document.createElement('p');
      attempt.className = 'attempt';
      view.width = view.height = 14;
      view.setAttribute('aria-hidden', 'true');
      attempt.append(view, what, answer);
      scan.querySelector('.screen').prepend(attempt);
      scan.classList.add('live');
      const stage = scan.parentNode, track = stage.parentNode, head = scan.previousElementSibling;
      let last = -1, far = 0, over = false, idle = 0, touching = false, turned = 0, rest = 0, busy = 0;
      /* Once the visitor has seen it all, the extra scroll distance goes away without moving the picture, so the way back is short. */
      const release = () => {
        if (over || far < 1 || touching) return;
        if (performance.now() < busy) { settle(); return; }
        over = true;
        const was = scan.getBoundingClientRect().top;
        [stage, track].forEach((el) => el.classList.remove('pinned'));
        scrollBy({ top: scan.getBoundingClientRect().top - was, behavior: 'instant' });
      };
      const settle = () => { // wait until the page really stands still
        clearTimeout(idle);
        rest = scrollY;
        idle = setTimeout(() => { if (scrollY === rest) release(); else settle(); }, 150);
      };
      ['click', 'keydown'].forEach((name) => addEventListener(name, () => { busy = performance.now() + 600; })); // a link or a key may be about to scroll the page
      addEventListener('touchstart', () => { touching = true; }, { passive: true });
      ['touchend', 'touchcancel'].forEach((name) => addEventListener(name, (e) => { touching = e.touches.length > 0; follow(); }, { passive: true }));
      addEventListener('wheel', (e) => { if (e.deltaY < 0) turned = performance.now(); }, { passive: true });
      scenes.push(() => {
        if (over) return;
        const back = performance.now() - turned < 100; // turned round with the wheel; a menu link that scrolls up is left alone
        /* the heading stays with the figure if both fit, otherwise the figure is held alone */
        const both = head.offsetHeight + parseFloat(getComputedStyle(head).marginBottom) + scan.offsetHeight < innerHeight - 80;
        (both ? stage : track).classList.remove('pinned');
        const k = both ? pin(track, stage) : pin(stage, scan);
        const at = k === null ? (innerHeight * 0.55 - scan.getBoundingClientRect().top) / (innerHeight * 0.75) : k;
        far = Math.max(far, at); // what is found stays found
        if (far >= 1) { if (back) release(); else settle(); }
        const done = Math.max(0, Math.min(pages.length, Math.ceil((far - 0.04) / 0.72 * pages.length)));
        scan.classList.toggle('fixed', far > 0.84);
        if (done === last) return;
        last = done;
        show(done);
        const [page, text, result] = TRIES.filter(([first]) => first < Math.max(1, done)).pop();
        what.textContent = text;
        tile(view, page, done ? FOUND[page] || 'cool' : ''); // the same page, up close
        pages.forEach(({ canvas }, i) => canvas.classList.toggle('now', i === page && done < pages.length));
        answer.textContent = done ? result : '';
        answer.className = done ? FOUND[page] || 'cool' : '';
      });
    }
  }

  /* ---------- the switches: each lights a room, and its own line says what you get ---------- */
  const MINI = ['.hh.', '.ff.', 'bbbb', 'bbbb', '.ll.', '.l.l'];
  const ROOMS = {
    // p.ause reads the code, line by line
    read: (p, f, on) => {
      bot(p, 3, 12, '#e0956f', '#b5523a', on ? f : 9);
      p.rect(2, 25, 18, 1, '#7a5440'); p.rect(3, 26, 1, 4, '#5a3e36'); p.rect(18, 26, 1, 4, '#5a3e36');
      p.rect(24, 6, 19, 20, '#fffaf0'); p.rect(24, 6, 19, 2, A);
      const line = on ? Math.floor(f / 4) % 7 : -1;
      [12, 9, 13, 7, 11, 13, 8].forEach((w, i) => {
        if (i === line) p.rect(25, 9 + i * 2, 17, 2, '#f2d48a');
        p.rect(26 + (i % 3), 10 + i * 2, w, 1, i === 3 ? '#b5523a' : '#8a7768');
      });
    },
    // made-up people try the app inside a sealed glass box
    run: (p, f, on) => {
      p.rect(6, 9, 36, 20, '#dfe9e6'); p.rect(6, 8, 36, 1, INK); p.rect(6, 29, 36, 1, INK); p.rect(5, 9, 1, 20, INK); p.rect(42, 9, 1, 20, INK);
      p.rect(9, 11, 1, 6, '#fffaf0'); p.rect(11, 11, 1, 3, '#fffaf0');
      p.rect(21, 5, 6, 1, INK); p.rect(21, 6, 1, 2, INK); p.rect(26, 6, 1, 2, INK);
      p.rect(31, 14, 9, 15, INK); [16, 20, 24].forEach((y, i) => { p.rect(33, y, 5, 2, '#5e4f4a'); p.set(37, y, on && f % 9 === i * 3 ? '#e3c46b' : '#8fd0a6'); });
      [[9, '#8a7768', '#a8987e'], [16, '#2f2622', A], [23, '#6b3f2e', B]].forEach(([x, h, b], i) => {
        const up = on && Math.floor(f / 5) % 4 === i ? 2 : 0;
        p.sprite(x, 23 - up, MINI, { h, f: SKIN, b, l: INK });
      });
    },
    // an outside model gets a page with the secrets blacked out
    ai: (p, f, on) => {
      p.rect(24, 4, 20, 22, '#5a3e36'); p.rect(25, 5, 18, 20, '#b9d0d6'); p.rect(25, 19, 18, 6, '#9fb9a0');
      bot(p, 26, 11, '#8fa5ae', '#4f6d7a', on ? f : 9);
      p.rect(23, 26, 22, 2, '#7a5440');
      const x = on ? 4 + [0, 1, 2, 2, 2, 1][Math.floor(f / 4) % 6] : 4;
      p.rect(x, 10, 15, 17, '#fffaf0'); p.rect(x + 2, 12, 9, 1, '#8a7768'); p.rect(x + 2, 15, 3, 1, '#8a7768'); p.rect(x + 6, 14, 7, 3, INK);
      p.rect(x + 2, 18, 11, 1, '#8a7768'); p.rect(x + 2, 20, 6, 3, INK); p.rect(x + 9, 21, 3, 1, '#8a7768'); p.rect(x + 2, 24, 8, 1, '#8a7768');
    },
    // the change waits on the board, and a person decides
    fix: (p, f, on) => {
      p.rect(4, 6, 24, 19, '#7a5440'); p.rect(5, 7, 22, 17, '#fffaf0');
      p.rect(7, 9, 2, 2, INK); p.rect(7, 11, 1, 8, INK); p.rect(7, 19, 2, 2, INK); p.rect(8, 14, 3, 1, OK); p.rect(11, 12, 2, 2, OK);
      p.rect(15, 11, 10, 2, '#e5b7a8'); p.rect(15, 14, 10, 2, '#b7cfa8'); p.rect(15, 18, 7, 1, '#c3b39b'); p.rect(15, 20, 9, 1, '#c3b39b');
      p.rect(6, 25, 1, 5, '#5a3e36'); p.rect(25, 25, 1, 5, '#5a3e36');
      const me = at(p, 28, 7);
      PEOPLE.member(me, f);
      if (on) blink(me, 2, f);
    }
  };
  const dark = new Map();
  const unlit = (hex) => { // three quarters of the way to night, for a room with the light off
    if (!dark.has(hex)) {
      const n = parseInt(hex.slice(1), 16), night = [47, 38, 40];
      dark.set(hex, '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v * 0.26 + night[i] * 0.74).toString(16).padStart(2, '0')).join(''));
    }
    return dark.get(hex);
  };
  const switches = [...document.querySelectorAll('.switches li')];
  if (switches.length === 4) {
    const on = { read: true, run: false, ai: false, fix: false };
    const canvases = switches.map((li) => li.querySelector('canvas'));
    const draw = (f) => canvases.forEach((c, i) => {
      const name = c.dataset.room, lit = on[name];
      const g = makeGrid(48, 34), p = painter(g);
      p.rect(0, 0, 48, 34, '#ead9b8');
      if (lit) for (let y = 5; y < 30; y++) { // light from the lamp
        const half = 5 + Math.floor((y - 5) * 0.8);
        p.rect(24 - half, y, half * 2, 1, '#f3e6c9');
      }
      p.rect(0, 29, 48, 4, '#cdb48a');
      for (let x = 0; x < 48; x += 6) p.rect(x, 29, 1, 4, '#bfa57a');
      ROOMS[name](p, f + i * 7, lit);
      p.rect(23, 0, 2, 2, INK); p.rect(21, 2, 6, 1, INK); p.rect(22, 3, 4, 1, lit ? '#ffe08a' : '#8a7768');
      if (!lit) g.forEach((row) => row.forEach((v, x) => { if (v) row[x] = unlit(v); }));
      p.rect(0, 0, 48, 1, INK); p.rect(0, 33, 48, 1, INK); p.rect(0, 0, 1, 34, INK); p.rect(47, 0, 1, 34, INK);
      paint(c.getContext('2d'), g);
    });
    const lines = switches.map((li, i) => { const p = li.querySelector('p'); p.id = 'switch-' + canvases[i].dataset.room; return p; });
    const says = {
      read: () => (on.read ? 'You get a list of places worth checking, from the repositories you pick.' : 'p.ause can\u2019t see your code, so nothing happens.'),
      run: () => (on.run ? 'You get proven leaks, each with a tested fix. The copy has no internet and is thrown away.' : 'Nothing is confirmed, because nobody has tried it.'),
      ai: () => (on.ai ? 'One company you know by name helps to look. Passwords and keys are removed first.' : 'No outside model sees your code.'),
      fix: () => (!on.fix ? 'Nothing changes on GitHub. Fixes come as a file.' : on.run ? 'Each fix waits as a draft pull request until your team approves it.' : 'Nothing to propose yet. Fixes are tested in the sealed copy first.')
    };
    const buttons = switches.map((li, i) => {
      const name = canvases[i].dataset.room, h = li.querySelector('h3');
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'switch');
      b.setAttribute('aria-describedby', lines[i].id);
      const label = document.createElement('span');
      label.className = 'name';
      label.append(...h.childNodes);
      b.append(canvases[i], label);
      h.replaceWith(b);
      b.addEventListener('click', () => {
        on[name] = !on[name];
        if (name !== 'read' && on[name]) on.read = true; // everything else needs reading
        if (!on.read) on.run = on.ai = on.fix = false;
        update();
      });
      return b;
    });
    const update = () => {
      switches.forEach((li, i) => { const v = on[canvases[i].dataset.room]; li.classList.toggle('on', v); buttons[i].setAttribute('aria-checked', String(v)); });
      lines.forEach((p, i) => { p.textContent = says[canvases[i].dataset.room](); });
      draw(1);
    };
    update();
    loop(document.querySelector('.switches'), (t) => { draw(Math.floor(t / 125)); return 125 - t % 125; });
  }

  follow();
  document.fonts.ready.then(follow);

  /* ---------- reveal on scroll ---------- */
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('.reveal').forEach((el) => reveal.observe(el));

  /* ---------- header, menu, active section ---------- */
  const top = document.getElementById('top');
  const btn = document.querySelector('.menu-btn');
  const nav = document.getElementById('nav');
  if (!top || !btn || !nav) return;
  addEventListener('scroll', () => top.classList.toggle('stuck', scrollY > 8), { passive: true });

  const setMenu = (open) => { btn.setAttribute('aria-expanded', String(open)); nav.classList.toggle('open', open); };
  btn.addEventListener('click', () => setMenu(btn.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); btn.focus(); } });

  const links = [...nav.querySelectorAll('a[href^="#"]')];
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.setAttribute('aria-current', String(a.hash === '#' + e.target.id)));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('main > section[id]').forEach((s) => spy.observe(s));

})();
