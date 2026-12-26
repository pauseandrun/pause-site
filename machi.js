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

  /* ---------- the request flow ---------- */
  const A = '#4f6d7a', B = '#c8743f', OK = '#557d45', INK = '#3b2f2f';
  const human = (hair, shirt) => ({ rect, set }) => {
    rect(5, 1, 6, 2, hair); rect(4, 2, 8, 2, hair);
    rect(5, 4, 6, 4, '#f0c9a8'); set(6, 5, INK); set(9, 5, INK);
    rect(6, 8, 4, 1, '#e2b592');
    rect(3, 9, 10, 6, shirt); rect(2, 10, 1, 5, shirt); rect(13, 10, 1, 5, shirt);
    rect(7, 9, 2, 2, '#f4ead8');
  };
  const NODES = {
    user: human('#2f2622', A),
    'user-b': human('#6b3f2e', B),
    visitor: human('#8a7768', '#a8987e'),
    'admin-b': (p) => {
      human('#2f2622', B)(p);
      p.rect(9, 11, 3, 3, '#f4ead8'); p.set(10, 12, INK);
    },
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
    api: ({ rect, set }) => {
      rect(2, 1, 12, 14, INK);
      for (const y of [3, 7, 11]) { rect(4, y, 8, 2, '#5e4f4a'); set(10, y, '#8fd0a6'); }
    },
    'api-check': (p) => {
      NODES.api(p);
      const { rect } = p;
      rect(8, 6, 8, 10, '#f4ead8');
      rect(11, 7, 3, 1, OK); rect(10, 8, 1, 3, OK); rect(14, 8, 1, 3, OK);
      rect(9, 10, 7, 5, OK); rect(12, 12, 1, 2, '#f4ead8');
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
    },
    db: ({ rect }) => {
      rect(3, 1, 10, 1, INK); rect(2, 2, 12, 13, INK); rect(3, 15, 10, 1, INK);
      [[3, A], [6, A], [9, B], [12, B]].forEach(([y, c]) => rect(3, y, 10, 2, c));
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

  /* ---------- the problem: four people ask, the app answers ---------- */
  /* One 16 x 24 figure each, feet on row 23. f counts frames, 8 a second, for the small idle movements. */
  const legs = ({ rect }, trousers) => {
    rect(4, 15, 8, 2, trousers); rect(4, 17, 3, 5, trousers); rect(9, 17, 3, 5, trousers);
    rect(3, 22, 4, 2, INK); rect(9, 22, 4, 2, INK);
  };
  const SKIN = '#f0c9a8';
  const PEOPLE = {
    // reads a phone that lights up now and then
    customer: (p, f) => {
      legs(p, '#8a7768'); human('#2f2622', A)(p);
      p.rect(12, 10, 3, 4, INK); p.rect(13, 11, 1, 2, f % 40 < 12 ? '#8fd0a6' : '#8fb3c2'); p.set(12, 13, SKIN);
      p.rect(-3, 17, 5, 5, '#7a5440'); p.rect(-2, 16, 3, 1, '#5a3e36'); p.rect(-1, 19, 1, 1, '#e3c46b');
    },
    // wears a staff card and holds a coffee
    member: (p, f) => {
      legs(p, A); human('#6b3f2e', B)(p);
      p.set(6, 9, INK); p.set(9, 9, INK); p.set(7, 10, INK); p.set(8, 10, INK); p.rect(7, 11, 2, 3, '#f4ead8'); p.set(7, 12, A);
      p.rect(13, 10, 3, 4, A); p.set(16, 11, A); p.set(16, 12, A); p.set(13, 13, SKIN); p.set(13, 12, SKIN);
      const s = f % 16 < 8; p.set(s ? 14 : 15, 8, '#cdbd9f'); p.set(s ? 15 : 14, 7, '#cdbd9f');
    },
    // looks around, a hand on a rolling suitcase
    visitor: (p, f) => {
      legs(p, '#5e4f4a'); human('#8a7768', '#a8987e')(p);
      const look = f % 56;
      if (look > 30) { p.rect(6, 5, 4, 1, SKIN); const d = look < 43 ? -1 : 1; p.set(6 + d, 5, INK); p.set(9 + d, 5, INK); }
      p.rect(3, 9, 10, 1, '#a8553f'); p.rect(4, 10, 2, 3, '#a8553f');
      p.rect(15, 12, 1, 5, '#6f6158'); p.rect(14, 12, 3, 1, '#6f6158'); p.rect(13, 16, 6, 6, '#c8743f'); p.rect(15, 16, 1, 6, '#a8553f'); p.set(14, 22, INK); p.set(17, 22, INK);
      p.set(13, 13, SKIN);
    },
    // a badge and a striped tie
    admin: (p) => {
      legs(p, INK); human('#2f2622', B)(p);
      p.rect(10, 11, 2, 3, '#f4ead8'); p.set(10, 12, INK);
      p.rect(7, 9, 2, 6, INK); p.rect(7, 11, 2, 1, '#a8553f'); p.rect(7, 13, 2, 1, '#a8553f');
    },
    // carries a box with the desk plant
    leaver: (p, f) => {
      legs(p, '#4a4a52'); human('#b9a48c', '#7d8a6a')(p);
      const w = f % 24 < 12 ? 0 : 1;
      p.rect(11, 8, 1, 3, '#5f8a4e'); p.rect(10 + w, 6, 2, 2, '#5f8a4e'); p.rect(12 + w, 7, 2, 2, '#7ba566');
      p.rect(4, 8, 3, 3, '#7a5440'); p.set(5, 9, '#f4ead8');
      p.rect(2, 11, 12, 6, '#c9a06f'); p.rect(2, 11, 12, 1, '#dcb988'); p.rect(6, 13, 4, 1, '#a37d50');
      p.rect(1, 13, 2, 2, SKIN); p.rect(13, 13, 2, 2, SKIN);
    }
  };
  /* The same figure can be drawn anywhere, so the diagram below shows the person who was picked. */
  const at = ({ set, rect }, x, y) => ({ set: (i, j, c) => set(x + i, y + j, c), rect: (i, j, w, h, c) => rect(x + i, y + j, w, h, c) });
  const blink = (me, i, f) => {
    if ((f + i * 9) % 34 === 0) { me.set(6, 5, '#d9ae8b'); me.set(9, 5, '#d9ae8b'); me.set(5, 5, SKIN); me.set(7, 5, SKIN); me.set(8, 5, SKIN); me.set(10, 5, SKIN); }
  };
  const SLEEVE = { customer: A, member: B, visitor: '#a8987e', leaver: '#7d8a6a', admin: B };
  const drawPerson = (canvas, i, f, step, wave) => {
    const g = makeGrid(48, 33);
    const p = painter(g);
    p.rect(0, 23, 48, 8, '#dccbaa');
    for (let x = 0; x < 48; x += 6) p.rect(x, 23, 1, 8, '#d0bd99');
    p.rect(0, 31, 48, 2, '#ab9d87');
    const y = 2 + step;
    p.rect(17, y + 23, 15, 2, '#c4b08b');
    const me = at(p, 16, y);
    PEOPLE[canvas.dataset.person](me, f);
    blink(me, i, f);
    if (wave) { const k = f % 4 < 2 ? 0 : 1; if (canvas.dataset.person === 'leaver') { me.rect(1, 13, 1, 2, null); me.rect(2, 13, 1, 2, '#c9a06f'); } me.rect(1, 6, 1, 5, SLEEVE[canvas.dataset.person]); me.rect(0 + k, 4, 2, 2, SKIN); }
    paint(canvas.getContext('2d'), g);
  };

  /* who, request, [leak answer, query, row], [fixed answer, query, row]; same order as .people in the HTML */
  const ASKS = [
    ['Customer at company A', 'GET /invoices/42', ['200 \u00b7 Company B\u2019s invoice', 'where id = 42', 'B\u2019s row'], ['404 \u00b7 Not found', 'where id = 42 and company = A', 'no match']],
    ['Team member', 'PATCH /me role=admin', ['200 \u00b7 You are an admin', 'set role = admin', 'saved'], ['403 \u00b7 Not allowed', 'role of this user?', 'member']],
    ['Visitor, not signed in', 'GET /customers.csv', ['200 \u00b7 Every customer', 'select all customers', '1,204 rows'], ['401 \u00b7 Sign in first', 'who is asking?', 'nobody']],
    ['Former employee', 'GET /reports/q4', ['200 \u00b7 Internal report', 'where id = q4', 'the report'], ['403 \u00b7 Not allowed', 'still on the team?', 'no']]
  ];
  const people = [...document.querySelectorAll('.people li')];
  const sides = document.querySelectorAll('.flow');
  const flows = document.querySelector('.flows');
  if (people.length === ASKS.length && sides.length === 2) {
    let picked = 0, hovered = -1, onScreen = false;
    const canvases = people.map((li) => li.querySelector('canvas'));
    const steps = [3, 0, 0, 0]; // how far forward each person stands, one pixel a frame
    const draw = (f) => canvases.forEach((c, i) => {
      const goal = i === picked ? 3 : 0;
      steps[i] = reduce ? goal : steps[i] + Math.sign(goal - steps[i]);
      drawPerson(c, i, f, steps[i], i === hovered && i !== picked);
    });
    const buttons = people.map((li, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.append(...li.childNodes);
      li.append(b);
      b.addEventListener('click', () => pick(i));
      b.addEventListener('pointerenter', () => { hovered = i; });
      b.addEventListener('pointerleave', () => { hovered = -1; });
      return b;
    });
    const play = () => { flows.classList.remove('run'); void flows.offsetWidth; flows.classList.toggle('run', onScreen && !reduce); };
    const pick = (n) => {
      picked = n;
      const [who, request, ...answers] = ASKS[n];
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
      draw(1);
      sides.forEach((side, k) => {
        const [answer, query, row] = answers[k];
        const node = side.querySelector('.node');
        const g = makeGrid(16, 15);
        PEOPLE[canvases[n].dataset.person](painter(g), 1);
        paint(node.querySelector('canvas').getContext('2d'), g);
        node.querySelector('span').textContent = who;
        const text = [request, answer, query, row];
        side.querySelectorAll('.msg').forEach((m, i) => { m.textContent = text[i]; });
      });
      play(); // the request sets off again, from the new person
    };
    pick(0);
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; play(); }).observe(flows);
    let last = -1;
    loop(document.querySelector('.people'), (t) => { const f = Math.floor(t / 125); if (f !== last) { last = f; draw(f); } });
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

  /* ---------- the attempts: hand out keys, let everyone try, see the leak closed ---------- */
  const GOLD = '#c98f2c';
  const FLOOR = { street: ['#d6c39e', '#c9b48c'], a: ['#93a9b2', '#839ba5'], b: ['#dba67f', '#cf956c'] };
  const floor = (p, w, [tile, seam]) => {
    p.rect(0, 25, w, 7, tile);
    for (let x = 1; x < w; x += 6) p.rect(x, 25, 1, 7, seam);
  };
  const key = (p, x, y) => { // upright, held by the shaft
    p.rect(x - 1, y, 3, 3, GOLD); p.set(x, y + 1, null);
    p.rect(x, y + 3, 1, 4, GOLD); p.rect(x + 1, y + 5, 1, 1, GOLD);
  };
  const tries = document.querySelector('.tries');
  if (tries) {
    const NAMES = ['The visitor', 'The user at company A', 'The user at company B', 'The admin at company B'];
    const GROUND = ['street', 'a', 'b', 'b'];
    const say = tries.querySelector('figcaption p');
    const intro = say.textContent + ' Tap a person to give them a key, or to take it away.';
    const rows = [...tries.querySelectorAll('tbody tr')].map((tr) => [...tr.querySelectorAll('td')].map((td) => ({
      td, may: td.className === 'yes', opens: td.className !== 'no'
    })));
    const usual = rows[0].map((c) => c.may);
    const heads = [...tries.querySelectorAll('thead th:not(.thing)')];
    const canvases = heads.map((th) => th.querySelector('canvas'));
    const hop = [0, 0, 0, 0], holds = [false, false, false, false];
    let phase = 'ask', turn = 0, touched = false;

    /* the people, standing above their own column */
    const draw = (f) => canvases.forEach((c, i) => {
      const g = makeGrid(32, 32), p = painter(g), who = c.dataset.who;
      floor(p, 32, FLOOR[GROUND[i]]);
      const y = 5 - hop[i];
      if (hop[i]) hop[i] -= 1;
      p.rect(9, 28, 15, 2, FLOOR[GROUND[i]][1]);
      const me = at(p, 8, y);
      PEOPLE[who](me, f);
      blink(me, i, f);
      if (rows[0][i].may) { me.rect(1, 6, 1, 5, SLEEVE[who]); key(me, 0, -4); me.rect(0, 2, 2, 2, SKIN); me.rect(1, 4, 1, 2, SLEEVE[who]); }
      if (holds[i]) { me.rect(14, 6, 1, 5, SLEEVE[who]); me.rect(13, -4, 7, 8, '#fffaf0'); me.rect(13, -4, 7, 2, B); me.rect(14, -1, 5, 1, '#a8987e'); me.rect(14, 1, 3, 1, '#a8987e'); me.rect(14, 4, 2, 2, SKIN); }
      paint(c.getContext('2d'), g);
    });
    const thing = tries.querySelector('[data-thing]');
    const still = makeGrid(68, 32), sp = painter(still);
    floor(sp, 68, FLOOR.b);
    sp.rect(23, 28, 24, 2, FLOOR.b[1]);
    sp.rect(24, 2, 20, 26, '#fffaf0'); sp.rect(24, 2, 20, 4, B); sp.rect(43, 6, 1, 22, '#e0d2b6');
    ['#.#.###', '#.#...#', '###.###', '..#.#..', '..#.###'].forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '#') sp.rect(27 + x * 2, 8 + y * 2, 2, 2, INK); }));
    [20, 22, 24].forEach((y, i) => sp.rect(27, y, [14, 11, 8][i], 1, '#c3b39b'));
    paint(thing.getContext('2d'), still);

    /* one cell: a key or none before anyone tries, the app's answer after */
    const show = (cell, state) => {
      const { td, may } = cell;
      td.className = state;
      td.replaceChildren();
      const text = document.createElement('span');
      if (state === 'ask' && may) {
        const c = document.createElement('canvas');
        c.width = 9; c.height = 5;
        const g = makeGrid(9, 5), p = painter(g);
        p.rect(0, 1, 3, 3, GOLD); p.set(1, 2, null); p.rect(3, 2, 5, 1, GOLD); p.set(5, 3, GOLD); p.set(7, 3, GOLD);
        paint(c.getContext('2d'), g);
        text.className = 'sr'; text.textContent = 'Has a key';
        td.append(c, text);
        return;
      }
      if (state !== 'ask') { const i = document.createElement('i'); i.setAttribute('aria-hidden', 'true'); td.append(i); }
      text.textContent = { ask: 'No key', yes: 'Allowed', no: 'Refused', fixed: 'Refused', leak: 'Got in' }[state];
      td.append(text);
    };
    const result = ({ may, opens }, fixed) => (!opens ? 'no' : may ? 'yes' : fixed ? 'fixed' : 'leak');

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn';
    say.setAttribute('aria-live', 'polite');
    tries.querySelector('figcaption').append(button);
    const set = (next, label, text) => {
      phase = next;
      button.textContent = label;
      button.setAttribute('aria-disabled', String(next === 'running'));
      if (text) say.textContent = text;
    };
    const ask = () => {
      turn += 1;
      holds.fill(false);
      rows.flat().forEach((c) => show(c, 'ask'));
      heads.forEach((th, i) => th.firstChild.setAttribute('aria-pressed', String(rows[0][i].may)));
      set('ask', 'Let everyone try', intro);
      draw(1);
    };
    const wait = (ms) => new Promise((done) => setTimeout(done, reduce ? 0 : ms));
    const run = async (fixed) => {
      const mine = ++turn;
      set('running', fixed ? 'Trying again\u2026' : 'Trying\u2026');
      if (fixed) { holds.fill(false); rows.flat().forEach((c) => show(c, 'ask')); await wait(500); }
      for (const [r, row] of rows.entries()) for (const [i, cell] of row.entries()) {
        if (mine !== turn) return;
        const state = result(cell, fixed);
        if (r === 0) { hop[i] = reduce ? 0 : 3; await wait(420); if (mine !== turn) return; holds[i] = state === 'yes' || state === 'leak'; }
        show(cell, state);
        await wait(r === 0 ? 220 : 70);
      }
      if (mine !== turn) return;
      draw(1);
      const through = rows[0].map((c, i) => (result(c) === 'leak' ? NAMES[i] : '')).filter(Boolean);
      if (fixed) {
        set('fixed', 'Start over', 'p.ause added the missing checks, and everyone tried again. Nobody gets in without a key now. The change waits for your approval.');
        return;
      }
      const opened = through.length === 1 ? through[0] + ' opened the invoice without a key, because the app never checked. An ordinary user also made someone an admin.'
        : through.length ? ['Two', 'Three', 'Four'][through.length - 2] + ' people opened the invoice without a key, because the app never checked. An ordinary user also made someone an admin.'
          : 'Nobody opened the invoice without a key this time. But an ordinary user made someone an admin, because the app never checked.';
      set('tried', 'Fix it and try again', opened);
    };
    heads.forEach((th, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.append(...th.childNodes);
      b.addEventListener('click', () => { touched = true; rows[0][i].may = !rows[0][i].may; ask(); });
      th.append(b);
    });
    button.addEventListener('click', () => {
      touched = true;
      if (phase === 'ask') run(false);
      else if (phase === 'tried') run(true);
      else if (phase === 'fixed') { rows[0].forEach((c, i) => { c.may = usual[i]; }); ask(); }
    });
    /* Phones lay the table out as blocks, which would hide its meaning from screen readers. */
    tries.querySelector('table').setAttribute('role', 'table');
    tries.querySelectorAll('thead, tbody').forEach((e) => e.setAttribute('role', 'rowgroup'));
    tries.querySelectorAll('tr').forEach((e) => e.setAttribute('role', 'row'));
    tries.querySelectorAll('td').forEach((e) => e.setAttribute('role', 'cell'));
    tries.querySelectorAll('thead th').forEach((e) => e.setAttribute('role', 'columnheader'));
    tries.querySelectorAll('tbody th').forEach((e) => e.setAttribute('role', 'rowheader'));
    ask();
    let last = -1;
    loop(tries.querySelector('thead'), (t) => { const f = Math.floor(t / 125); if (f !== last) { last = f; draw(f); } });
    /* Someone who only looks sees it happen once, after time to read the question. */
    if (!reduce) {
      let timer = 0;
      const watch = new IntersectionObserver(([e]) => {
        clearTimeout(timer);
        if (e.isIntersecting && !touched) timer = setTimeout(() => { if (!touched && phase === 'ask') { watch.disconnect(); run(false); } }, 7000);
      }, { threshold: .5 });
      watch.observe(tries);
    }
  }

  /* ---------- the example report: four groups as tabs (all visible without JavaScript) ---------- */
  const piles = document.querySelector('.piles');
  if (piles) {
    const tabs = [...piles.querySelectorAll('a')];
    const panels = tabs.map((t) => document.querySelector(t.hash));
    const show = (n, focus) => {
      tabs.forEach((t, i) => { t.setAttribute('aria-selected', String(i === n)); t.tabIndex = i === n ? 0 : -1; panels[i].hidden = i !== n; });
      if (focus) tabs[n].focus();
    };
    piles.setAttribute('role', 'tablist');
    piles.setAttribute('aria-label', 'Groups in the report');
    tabs.forEach((t, i) => {
      t.id = 'tab-' + panels[i].id;
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-controls', panels[i].id);
      panels[i].setAttribute('role', 'tabpanel');
      panels[i].removeAttribute('aria-label');
      panels[i].setAttribute('aria-labelledby', t.id);
      t.addEventListener('click', (e) => { e.preventDefault(); show(i); });
      t.addEventListener('keydown', (e) => {
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1, ' ': i }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        show((to + tabs.length) % tabs.length, true);
      });
    });
    show(0);
  }

  /* ---------- the switches: each lights a room, and the line below says what you get ---------- */
  const MINI = ['.hh.', '.ff.', 'bbbb', 'bbbb', '.ll.', '.l.l'];
  const bot = ({ rect, set }, x, y, c, d, f) => {
    rect(x + 7, y - 2, 2, 1, f % 12 < 6 ? '#e3c46b' : d); rect(x + 7, y - 1, 2, 2, d);
    rect(x + 3, y + 1, 10, 7, c); rect(x + 5, y + 3, 2, 2, INK); rect(x + 9, y + 3, 2, 2, INK); rect(x + 6, y + 6, 4, 1, d);
    rect(x + 6, y + 8, 4, 1, d); rect(x + 3, y + 9, 10, 6, c); rect(x + 1, y + 9, 2, 4, d); rect(x + 13, y + 9, 2, 4, d);
    set(x + 7, y + 11, '#f4ead8'); set(x + 8, y + 11, '#f4ead8');
  };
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
    const outcome = document.createElement('p');
    outcome.className = 'outcome';
    outcome.setAttribute('aria-live', 'polite');
    document.querySelector('.switches').after(outcome);
    const words = () => {
      if (!on.read) return 'p.ause can\u2019t see your code, so nothing happens.';
      const ai = on.ai ? ' An outside model helps to look.' : '';
      if (!on.run) return 'You get a list of places worth checking. Nothing is confirmed, because nobody has tried them yet' + (on.fix ? ', and there is no tested fix to propose.' : '.') + ai;
      return 'You get the leaks that really happened, each with its proof and a tested fix. ' + (on.fix ? 'Each fix waits as a draft pull request until your team approves it.' : 'Each fix comes as a file.') + ai;
    };
    const buttons = switches.map((li, i) => {
      const name = canvases[i].dataset.room, h = li.querySelector('h3');
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'switch');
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
      outcome.textContent = words();
      draw(1);
    };
    update();
    let last = -1;
    loop(document.querySelector('.switches'), (t) => { const f = Math.floor(t / 125); if (f !== last) { last = f; draw(f); } });
  }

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
