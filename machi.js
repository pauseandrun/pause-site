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
  const paint = (ctx, g) => {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    g.forEach((row, y) => row.forEach((c, x) => { if (c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); } }));
  };
  const toCanvas = (w, h, g) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), g); return c; };

  /* Run a draw loop only while the canvas is on screen and the tab is visible. */
  const loop = (canvas, draw) => {
    let raf = 0, onScreen = false;
    const tick = (t) => { draw(t); raf = requestAnimationFrame(tick); };
    const sync = () => {
      const run = onScreen && !document.hidden && !reduce;
      if (run && !raf) raf = requestAnimationFrame(tick);
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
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
    let last = -1;
    const view = loop(street, (t) => {
      const frame = Math.floor(t / 66);
      if (frame === last) return;
      last = frame;
      ctx.drawImage(base, 0, 0);
      if (reduce) return;
      ctx.fillStyle = PHASES[phase].stars ? '#c99aab' : '#f6c3cf';
      for (const [px, py, period, offset] of petals) {
        const k = ((t / 1000 + offset) % period) / period;
        const x = Math.round(px * 1.6 - k * 30 + Math.sin(k * 12) * 2);
        const y = Math.round(py * 0.64 + k * 44);
        if (y < 57) ctx.fillRect(x, y, 1, 1);
      }
    });
    const cycle = () => {
      phase = ORDER[(ORDER.indexOf(phase) + 1) % ORDER.length];
      base = toCanvas(160, 64, streetGrid(phase));
      last = -1;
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

  /* ---------- the problem: four requests go through, then the missing check is put back ---------- */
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
  const track = document.querySelector('.gate-track');
  if (track) {
    const stage = track.querySelector('.stage'), gate = track.querySelector('.gate');
    const rows = [...gate.querySelectorAll('li')].map((li) => ({ li, canvas: li.querySelector('canvas'), code: li.querySelector('.out code'), ask: 0, fix: 0, askTo: 0, fixTo: 0 }));
    const draw = (row) => {
      const { li, canvas, code, ask, fix } = row;
      slot(canvas, ask, fix);
      li.style.setProperty('--in', between(ask, 0, 0.35));
      li.style.setProperty('--yes', between(ask, 0.65, 1));
      li.style.setProperty('--no', between(fix, 0.65, 1));
      const state = ask < 0.95 ? 'idle' : fix < 0.9 ? 'open' : 'shut';
      if (li.className !== state) { li.className = state; code.textContent = code.dataset[state] || ''; }
    };
    if (reduce) rows.forEach((row) => slot(row.canvas, 1, 1)); // both answers stay on the page
    else {
      gate.classList.add('live');
      rows.forEach(draw);
      /* the drawing glides after the scroll position, so a flick of the wheel never makes it jump */
      let moving = false, before = 0;
      const step = (now) => {
        const pace = Math.min(3, (now - before) / 16.7), glide = (v, to) => {
          const next = v + Math.max(-0.03, Math.min(0.03, (to - v) * 0.16)) * pace;
          return Math.abs(to - next) < 0.004 ? to : next;
        };
        before = now;
        moving = false;
        rows.forEach((row) => {
          if (row.ask === row.askTo && row.fix === row.fixTo) return;
          row.ask = glide(row.ask, row.askTo);
          row.fix = glide(row.fix, row.fixTo);
          draw(row);
          moving = true;
        });
        if (moving) requestAnimationFrame(step);
      };
      scenes.push(() => {
        const k = pin(track, stage);
        const near = 1 - (stage.getBoundingClientRect().top - parseFloat(stage.style.getPropertyValue('--top'))) / innerHeight; // 1 when it stops
        rows.forEach((row, i) => {
          const y = row.li.getBoundingClientRect().top / innerHeight;
          row.askTo = k === null ? between(-y, -0.92, -0.68) : between(near, 0.55 + i * 0.08, 0.76 + i * 0.08);
          row.fixTo = k === null ? between(-y, -0.6, -0.3) : between(k, 0.06 + i * 0.16, 0.44 + i * 0.16);
        });
        if (!moving) { moving = true; requestAnimationFrame((now) => { before = now - 16.7; step(now); }); }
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
        people.forEach((person, i) => update(person, y < 0.95 - [0, 3.5, 1, 2][i] * 0.06)); // the leak comes last
      });
    }
  }

  /* ---------- the end: a drive along the coast, from sunset into night as the page scrolls ---------- */
  const drive = document.querySelector('.drive');
  if (drive) {
    const canvas = drive.querySelector('canvas'), ctx = canvas.getContext('2d');
    const H = 108, SEA = 62, ROAD = 82;
    let W = 288;
    /* three moments of the evening; everything in between is mixed */
    const EVENING = {
      sky: [['#7d7398', '#ae8299', '#dc9689', '#f1ad7c', '#f8c686', '#fbdea6'], ['#3a3e68', '#5f5480', '#91688a', '#c48083', '#e39f7e', '#f1be8c'], ['#171b36', '#1c2140', '#232949', '#2b3052', '#35395b', '#404264']],
      sun: ['#fff0c4', '#ffd193', '#ffb27a'], halo: ['#fbd79c', '#eeab7f', '#404264'],
      far: ['#a9808f', '#6d5a7d', '#23284a'], sea: ['#c58d8a', '#6f6287', '#1f2646'], glint: ['#ffe3ad', '#f0b285', '#5a628a'],
      hill: ['#7d6474', '#4a4263', '#1a1e38'], wall: ['#e6c9ac', '#8c7488', '#2c3050'], roof: ['#a8553f', '#6d4458', '#23243f'], pane: ['#8a7078', '#f6cd84', '#ffe08a'],
      verge: ['#93805f', '#5b5262', '#23263f'], rail: ['#efe0c4', '#a898a4', '#5a5f80'], road: ['#6c6164', '#48435a', '#22243a'], line: ['#eccb78', '#c9a877', '#a39263'],
      bark: ['#5a3e36', '#3f3145', '#181a30'], leaf: ['#eba9b8', '#a87592', '#4f4467'], light: ['#fbd3da', '#c78ea6', '#675a7e'], grass: ['#6d6a48', '#413f4e', '#15182c']
    };
    const hex = (c) => [1, 3, 5].map((n) => parseInt(c.slice(n, n + 2), 16));
    const blend = (a, b, k) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
    const moment = ([a, b, c], k) => (k < 0.5 ? blend(a, b, k * 2) : blend(b, c, k * 2 - 1));
    const noise = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
    const box = (c) => (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };

    /* what only changes with the light is drawn once per step of the evening */
    let C = null, back = null, tree = null, dark = -1;
    const light = (k) => {
      dark = k;
      C = Object.fromEntries(Object.entries(EVENING).filter(([name]) => name !== 'sky').map(([name, set]) => [name, moment(set, k)]));
      const sky = EVENING.sky[0].map((_, i) => moment(EVENING.sky.map((s) => s[i]), k));
      back = document.createElement('canvas'); back.width = W; back.height = SEA;
      const b = box(back.getContext('2d'));
      const band = SEA / 6;
      for (let y = 0; y < SEA; y++) {
        const at = y / band, n = Math.min(5, Math.floor(at)), near = at - n;
        b(0, y, W, 1, sky[n]);
        if (n < 5 && near > 0.55) for (let x = y % 2; x < W; x += near > 0.8 ? 2 : 4) b(x, y, 1, 1, sky[n + 1]);
      }
      for (let i = 0; i < W / 3; i++) { // stars, one after the other
        const born = 0.45 + noise(i + 3) * 0.5, y = Math.floor(noise(i + 60) * 48);
        if (k > born) b(noise(i) * W, y, 1, 1, blend(sky[Math.min(5, Math.floor(y / band))], i % 6 ? '#9da2c8' : '#fff6dd', Math.min(1, (k - born) * 5)));
      }
      if (k > 0.6) { // a thin moon
        const glow = Math.min(1, (k - 0.6) * 4), mx = Math.round(W * 0.16), my = 17;
        for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (Math.hypot(x, y) < 6.6 && Math.hypot(x - 3.5, y + 2) > 5.6) b(mx + x, my + y, 1, 1, blend(sky[1], '#fff0cf', glow));
      }
      const sx = Math.round(W * 0.7), sy = Math.round(38 + k * 62);
      for (let y = -20; y <= 20; y++) for (let x = -20; x <= 20; x++) {
        const d = Math.hypot(x, y);
        if (d < 14.5) b(sx + x, sy + y, 1, 1, C.sun);
        else if (d < 19 && (x + y) % 2 === 0 && k < 0.6) b(sx + x, sy + y, 1, 1, C.halo);
      }
      tree = document.createElement('canvas'); tree.width = 44; tree.height = 46;
      const t = box(tree.getContext('2d'));
      t(20, 24, 4, 22, C.bark); t(15, 27, 6, 2, C.bark); t(24, 25, 6, 2, C.bark);
      const puffs = [[22, 14, 12], [11, 19, 9], [33, 18, 9], [17, 9, 8], [29, 9, 8]];
      for (let y = 0; y < 32; y++) for (let x = 0; x < 44; x++) {
        const puff = puffs.find(([px, py, r]) => Math.hypot(x - px, (y - py) * 1.15) < r);
        if (puff) t(x, y, 1, 1, (x * 7 + y * 13) % 11 < 3 && y < puff[1] + 4 ? C.light : C.leaf);
      }
    };

    const car = (b, x, y, f, k) => {
      const c = (color) => blend(color, '#1b2040', k * 0.42);
      const body = c('#c8553d'), deep = c('#9c3f2f'), shine = c('#e58a6d'), cream = c('#f4ead8'), ink = c('#2c2224'), skin = c('#f0c9a8');
      b(x + 2, y + 27, 64, 2, blend(C.road, '#000000', 0.35)); // shadow
      // two people, wind in the hair and the scarf
      const wind = Math.floor(f / 3) % 3;
      [[20, '#4f6d7a', '#2f2622'], [31, '#7d8a6a', '#6b3f2e']].forEach(([px, shirt, hair], i) => {
        b(x + px - 1, y + 4, 10, 8, c(shirt));
        b(x + px + 1, y - 4, 7, 8, skin); b(x + px, y - 6, 8, 3, c(hair)); b(x + px, y - 4, 2, 5, c(hair));
        b(x + px + 6, y - 1, 1, 2, ink);
        if (i) { b(x + px - 3 - wind, y - 5, 3 + wind, 2, c(hair)); b(x + px - 2 - ((wind + 1) % 3), y - 3, 2 + ((wind + 1) % 3), 2, c(hair)); }
        else { b(x + px - 1, y + 3, 9, 2, c('#d9a441')); b(x + px - 5 - wind, y + 3 - (wind % 2), 5 + wind, 2, c('#d9a441')); }
      });
      b(x + 38, y + 7, 5, 2, skin); b(x + 42, y + 4, 2, 7, ink); // hands on the wheel
      b(x + 46, y + 0, 2, 3, cream); b(x + 47, y + 3, 2, 3, cream); b(x + 48, y + 6, 2, 4, cream); // windscreen
      b(x + 15, y + 7, 4, 5, deep); // seat
      b(x + 3, y + 10, 62, 13, body); b(x + 1, y + 12, 66, 9, body); b(x + 48, y + 9, 15, 1, body); b(x + 5, y + 9, 11, 1, body);
      b(x + 3, y + 10, 13, 1, shine); b(x + 48, y + 10, 16, 1, shine); b(x + 16, y + 11, 32, 1, deep);
      b(x + 2, y + 17, 64, 1, cream); b(x + 1, y + 21, 66, 2, deep);
      b(x + 19, y + 12, 1, 9, deep); b(x + 42, y + 12, 1, 9, deep); b(x + 37, y + 14, 4, 1, cream); // door
      b(x + 0, y + 13, 2, 3, k > 0.35 ? '#ff7a5c' : c('#a83a2c')); b(x + 65, y + 13, 3, 3, k > 0.35 ? '#fff0b8' : cream);
      [14, 53].forEach((wx) => {
        for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) {
          const d = Math.hypot(i, j);
          if (d < 7.3) b(x + wx + i, y + 21 + j, 1, 1, d > 3.6 ? ink : cream);
        }
        const [i, j] = [[0, -2], [2, 0], [0, 2], [-2, 0]][Math.floor(f / 2) % 4];
        b(x + wx + i, y + 21 + j, 1, 1, ink); b(x + wx - i, y + 21 - j, 1, 1, ink);
      });
      if (k > 0.35) { // headlights
        const glow = blend(C.road, '#ffe9a8', Math.min(0.55, (k - 0.35) * 1.6));
        for (let i = 0; i < 70; i++) for (let j = 0; j < 3 + i / 7; j++) if (i < 34 ? (i + j) % 2 === 0 : i % 2 === 0 && j % 2 === 0) b(x + 69 + i, y + 16 + j + i / 12, 1, 1, y + 16 + j + i / 12 < ROAD ? blend(C.verge, '#ffe9a8', 0.25) : glow);
      }
    };

    const scene = (f, k) => {
      const b = box(ctx), far = f * 0.05, near = f * 0.2, side = f * 1.4;
      ctx.drawImage(back, 0, 0);
      b(0, SEA, W, 18, C.sea);
      const sx = W * 0.7;
      for (let i = 0; i < 26; i++) { // the sun on the water
        const y = SEA + 1 + (i % 9) * 2, w = 3 + Math.floor(noise(i) * (14 - (i % 9))), drift = Math.sin(f / 14 + i * 2) * 3;
        b(sx - w / 2 + (noise(i + 9) - 0.5) * 22 + drift, y, w, 1, C.glint);
      }
      for (let x = 0; x < W; x++) {
        const u = x + far, top = 57 - 9 * Math.max(0, Math.sin(u / 47)) - 4 * Math.max(0, Math.sin(u / 19 + 1));
        b(x, top, 1, SEA - Math.round(top), C.far);
      }
      for (let x = 0; x < W; x++) { // a headland with a small town
        const u = (x + near) % 520, top = 78 - 22 * Math.max(0, Math.sin((u / 520) * Math.PI * 2)) - Math.sin(u / 9);
        if (top < 77) b(x, top, 1, 82 - Math.round(top), C.hill);
      }
      [[60, 8, 7], [78, 10, 9], [98, 8, 6], [118, 11, 10], [141, 9, 7], [160, 8, 8], [184, 10, 7]].forEach(([at, w, tall], i) => {
        const x = Math.round(((at - near) % 520 + 520) % 520), u = at, ground = Math.round(79 - 22 * Math.sin((u / 520) * Math.PI * 2));
        [x, x - 520].forEach((hx) => {
          if (hx > W || hx < -20) return;
          b(hx, ground - tall, w, tall + 2, C.wall); b(hx - 1, ground - tall - 2, w + 2, 2, C.roof); b(hx + 1, ground - tall - 3, w - 2, 1, C.roof);
          const on = k > 0.3 + noise(i + 5) * 0.45, pane = on ? '#ffdb85' : EVENING.pane[0];
          b(hx + 2, ground - tall + 2, 2, 2, pane); b(hx + w - 4, ground - tall + 2, 2, 2, pane);
        });
      });
      b(0, 77, W, ROAD - 77, C.verge);
      for (let i = 0; i < Math.ceil(W / 132) + 2; i++) ctx.drawImage(tree, Math.round(i * 132 - side % 132 - 44), 34);
      b(0, 73, W, 2, C.rail);
      for (let x = -(side % 22); x < W; x += 22) b(x, 73, 2, 6, C.rail);
      b(0, ROAD, W, H - ROAD, C.road); b(0, ROAD, W, 1, blend(C.road, '#fff0cf', 0.18));
      for (let x = -((f * 2) % 34); x < W; x += 34) b(x, 91, 16, 1, C.line);
      car(b, Math.round(W * (W < 200 ? 0.2 : 0.3)), 72 + (f % 22 < 3 ? 1 : 0), f, k);
      b(0, 104, W, 4, C.grass);
      for (let x = -((f * 3) % 7), i = Math.floor((f * 3) / 7); x < W; x += 7, i++) { const t = 1 + Math.floor(noise(i) * 4); b(x, 104 - t, 1, t, C.grass); b(x + 2, 105 - t, 2, t, C.grass); }
    };

    let goal = reduce ? 0.45 : 0, now = goal, last = -1;
    const size = () => {
      const w = canvas.clientWidth < 620 ? 150 : 288;
      if (canvas.width !== w || canvas.height !== H) { W = canvas.width = w; canvas.height = H; dark = -1; last = -1; }
    };
    const draw = (f) => {
      size();
      const step = Math.round(now * 80) / 80;
      if (step !== dark) light(step);
      scene(f, step);
    };
    if (!reduce) {
      drive.classList.add('live');
      scenes.push(() => {
        const k = pin(drive.parentNode, drive), y = canvas.getBoundingClientRect().top / innerHeight;
        goal = Math.max(0, Math.min(1, k === null ? (0.6 - y) / 0.6 : (k - 0.04) / 0.8));
      });
    }
    const view = loop(canvas, (t) => {
      const f = Math.floor(t / 45);
      if (f === last) return;
      last = f;
      now += Math.max(-0.02, Math.min(0.02, goal - now)); // the light never jumps
      draw(f);
    });
    addEventListener('resize', () => { last = -1; view.redraw(); });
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
      let last = -1;
      scenes.push(() => {
        /* the heading stays with the figure if both fit, otherwise the figure is held alone */
        const both = head.offsetHeight + parseFloat(getComputedStyle(head).marginBottom) + scan.offsetHeight < innerHeight - 80;
        (both ? stage : track).classList.remove('pinned');
        const k = both ? pin(track, stage) : pin(stage, scan);
        const at = k === null ? (innerHeight * 0.55 - scan.getBoundingClientRect().top) / (innerHeight * 0.75) : k;
        const done = Math.max(0, Math.min(pages.length, Math.ceil((at - 0.04) / 0.72 * pages.length)));
        scan.classList.toggle('fixed', at > 0.84);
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
  const mix = (hex, k) => { // towards night, for a room with the light off
    const n = parseInt(hex.slice(1), 16), night = [47, 38, 40];
    return 'rgb(' + [n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v * (1 - k) + night[i] * k)).join(',') + ')';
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
      if (!lit) g.forEach((row) => row.forEach((v, x) => { if (v) row[x] = mix(v, 0.74); }));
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
    let last = -1;
    loop(document.querySelector('.switches'), (t) => { const f = Math.floor(t / 125); if (f !== last) { last = f; draw(f); } });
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
