// ============================================================
//  MINI GAMES: Slides (rhythm), Libre (catch), Remember (catch what's yours)
// ============================================================
const ARC = { left: C('#e05a8a'), down: C('#4f8fe0'), up: C('#5fc46a'), right: C('#f0a040') };
const ARROW = (() => {
  const rows = ['....#....', '....##...', '....###..', '########.', '#########', '########.', '....###..', '....##...', '....#....'], N = 18;
  const hi = epx((x, y) => y >= 0 && y < 9 && x >= 0 && x < 9 && rows[y][x] === '#', 9, 9);
  const map = { right: (x, y) => [x, y], left: (x, y) => [N - 1 - x, y], down: (x, y) => [y, x], up: (x, y) => [y, N - 1 - x] };
  const out = {};
  for (const d in map) {
    const pts = [], set = new Set(), ol = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (hi[y * N + x]) { const q = map[d](x, y); pts.push(q); set.add(q[0] + ',' + q[1]); }
    let ring = pts;
    for (let pass = 0; pass < 2; pass++) { const next = []; for (const [x, y] of ring) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + a) + ',' + (y + b); if (!set.has(k)) { set.add(k); next.push([x + a, y + b]); } } ol.push(...next); ring = next; }
    out[d] = { pts, ol };
  }
  return out;
})();
function drawArrow(d, x, y, col, ghost) {
  const A = ARROW[d], X = Math.round(x * S) - 9, Y = Math.round(y * S) - 9;
  for (const [i, j] of A.ol) hset(X + i, Y + j, ghost ? shade(col, 0.5) : INK);
  if (ghost) return;
  for (const [i, j] of A.pts) hset(X + i, Y + j, j < 7 && d !== 'up' ? mix(col, WHITE, 0.28) : j > 13 ? shade(col, 0.86) : col);
}

function Slides(mode) {
  const CF = {
    bea1: { n: 12, iv: 0.8, sp: 80, title: "BEA'S PART.PPTX", err: 0, gray: 0 },
    bea2: { n: 16, iv: 0.56, sp: 118, title: 'REPORT_FINAL_v3.DOCX', err: 0.2, gray: 1 },
    arcade: { n: 24, iv: 0.44, sp: 112, title: 'KANTO BEATS', err: 0, gray: 0 },
  }[mode];
  const DIRS = ['left', 'down', 'up', 'right'], notes = []; let tt = 1.5;
  for (let k = 0; k < CF.n; k++) { notes.push({ t: tt, d: DIRS[Math.floor(Math.random() * 4)], st: 0, id: k }); tt += CF.iv * (mode === 'arcade' && k % 6 === 5 ? 1.7 : 1); }
  const arcade = mode === 'arcade';
  const M = { full: true, mode, notes, sp: CF.sp, n: CF.n, t: 0, hits: 0, miss: 0, done: false, end: tt + 0.8, hitX: arcade ? 40 : 34, laneY: arcade ? 98 : 131, pulse: 0, typos: [], josh: 0, combo: 0, fin: false, dance: 0 };
  M.update = function (dt) {
    M.dance = Math.max(0, M.dance - dt * 3); M.pulse = Math.max(0, M.pulse - dt * 4);
    if (M.paused) return;
    M.t += dt;
    for (const n of notes) { if (n.st) continue; if (M.hitX + (n.t - M.t) * CF.sp < M.hitX - 12) { n.st = 2; M.bad(n, 'miss'); } }
    for (const d of DIRS) if (hit(d)) {
      let best = null, bd = 13;
      for (const n of notes) { if (n.st) continue; const dd = Math.abs((n.t - M.t) * CF.sp); if (dd < bd) { bd = dd; best = n; } }
      if (!best) continue;
      if (best.d !== d) { best.st = 2; M.bad(best, 'wrong key'); }
      else if (CF.err && Math.random() < CF.err) { best.st = 2; M.bad(best, 'ERROR'); }
      else { best.st = 1; M.good(best, bd); }
    }
    if (arcade && Math.random() < dt * 1.5) M.josh += 100;
    if (!M.fin && M.t > M.end) { M.fin = true; M.finT = M.t; if (arcade) M.josh = 1600; (M.hits >= M.n * 0.6 ? SFX.chime : SFX.sour)(); }
    if (M.fin && M.t - M.finT > 2.2) M.done = true;
  };
  M.good = (n, bd) => {
    M.hits++; M.combo++; M.pulse = 1; M.dance = 1; SFX.hit();
    FX.sparkle(M.hitX, M.laneY, [ARC[n.d], WHITE, C('#ffd36b')], 9);
    FX.float(M.hitX + 4, M.laneY - 18, bd < 4 ? 'PERFECT' : 'GOOD', bd < 4 ? C('#ffd36b') : WHITE, { life: 0.6 });
    if (arcade && M.combo % 5 === 0) FX.float(248, 52, pick(['NICE ONE!', 'SHEESH', 'OKAY OKAY', 'LIBRARY KID!']), C('#ffc46b'), { life: 1 });
  };
  M.bad = (n, why) => {
    M.miss++; M.combo = 0; SFX.miss(); FX.float(M.hitX + 4, M.laneY - 18, why, C('#ff6a6a'), { life: 0.7 });
    if (CF.err) { G.glitch = Math.max(G.glitch || 0, 0.35); SFX.glitch(); }
    if (!arcade) M.typos.push([rr(0, 1), rr(0, 1)]);
  };
  M.draw = function () {
    if (arcade) drawArcadeBg(M); else drawLaptop(M, CF);
    const ly = M.laneY, x0 = arcade ? 0 : 18, x1 = arcade ? W : 302;
    rect(x0, ly - 11, x1 - x0, 23, arcade ? C('#140f24') : C('#24212c')); rect(x0, ly - 11, x1 - x0, 1, arcade ? C('#ff5fa8') : C('#4a4458')); rect(x0, ly + 11, x1 - x0, 1, arcade ? C('#5fd8ff') : C('#4a4458'));
    if (CF.gray) for (let i = 0; i < 60; i++) pset(rr(x0, x1), rr(ly - 10, ly + 10), C('#3a3a3a'));
    const hb = mix(C('#d8d2e8'), WHITE, M.pulse);
    frameR(M.hitX - 7, ly - 7, 15, 15, hb); if (M.pulse > 0.3) frameR(M.hitX - 9, ly - 9, 19, 19, mix(C('#ffd36b'), C('#24212c'), 1 - M.pulse));
    clip(x0 + 1, ly - 11, x1 - x0 - 2, 23);
    for (const n of notes) {
      if (n.st) continue; const x = M.hitX + (n.t - M.t) * CF.sp; if (x > x1 + 6) continue;
      if (CF.gray && x > 90 && x < 230 && hash(n.id, Math.floor(M.t * 7), 3) < 0.3) continue;
      drawArrow(n.d, x, ly, ARC[n.d]);
    }
    clip();
    if (M.paused) textC('get ready', W / 2, ly + 15, C('#cfc8e6'));
    else if (!M.fin && M.t < 3) textC('press the matching arrow key in the box', W / 2, ly + 15, C('#cfc8e6'), { sh: INK });
    if (CF.gray) POST.sat = 0.04;
    if (M.fin) {
      const lines = arcade ? ['NICO ' + M.hits * 100 + '   JOSH ' + M.josh, M.hits * 100 > M.josh ? 'NICO WINS' : 'JOSH WINS'] : [mode === 'bea1' ? 'SLIDES DONE' : 'REPORT SENT', M.hits + ' / ' + M.n + ' parts right'];
      const bw = 150; rect(W / 2 - bw / 2, 60, bw, 30, C('#1b1730')); frameR(W / 2 - bw / 2, 60, bw, 30, C('#f2e9d8'));
      textC(lines[0], W / 2, 66, C('#ffd36b')); textC(lines[1], W / 2, 78, C('#f2e9d8'));
    }
  };
  return M;
}
function drawLaptop(M, CF) {
  rect(0, 0, W, H, C('#4a3328')); for (let y = 0; y < H; y += 7) rect(0, y, W, 1, C('#432e24'));
  rect(10, 4, 300, 154, C('#2b2833')); rect(12, 6, 296, 150, C('#36323f'));
  const sx = 16, sy = 8, sw = 288, sh = 146, word = M.mode === 'bea2', tb = word ? C('#2f5fa8') : C('#c4572f');
  rect(sx, sy, sw, sh, C('#d9d6cf')); rect(sx, sy, sw, 10, tb); text(CF.title, sx + 4, sy + 2, WHITE);
  rect(sx + sw - 24, sy + 3, 4, 4, C('#f2e9d8')); rect(sx + sw - 16, sy + 3, 4, 4, C('#f2e9d8')); rect(sx + sw - 8, sy + 3, 4, 4, C('#ff8a7a'));
  rect(sx, sy + 10, sw, 8, C('#f2efe8')); for (let i = 0; i < 12; i++) rect(sx + 4 + i * 14, sy + 12, 10, 4, C('#cfcac0'));
  const h = M.hits, ink = C('#2b3a62'), gr = C('#8a8aa0');
  if (!word) {
    for (let i = 0; i < 4; i++) { rect(sx + 4, sy + 22 + i * 24, 44, 20, WHITE); frameR(sx + 3, sy + 21 + i * 24, 46, 22, i === 1 ? tb : C('#bdb8ae')); rect(sx + 8, sy + 25 + i * 24, 20, 2, C('#c9c4ba')); }
    const X = sx + 56, Y = sy + 22; rect(X - 1, Y - 1, 226, 98, C('#bdb8ae')); rect(X, Y, 224, 96, WHITE);
    const els = [
      () => text('THE 2ND LAW', X + 8, Y + 6, ink, { scale: 2 }),
      () => rect(X + 8, Y + 23, 128, 2, tb),
      () => { rect(X + 10, Y + 32, 3, 3, tb); text('entropy goes up', X + 16, Y + 30, gr); },
      () => { rect(X + 10, Y + 44, 3, 3, tb); text('heat flows hot to cold', X + 16, Y + 42, gr); },
      () => { rect(X + 10, Y + 56, 3, 3, tb); text('no perfect engines', X + 16, Y + 54, gr); },
      () => { rect(X + 150, Y + 30, 1, 44, C('#555')); rect(X + 150, Y + 74, 64, 1, C('#555')); },
      () => rect(X + 158, Y + 56, 10, 18, C('#4f8fe0')),
      () => rect(X + 174, Y + 46, 10, 28, C('#5fc46a')),
      () => rect(X + 190, Y + 36, 10, 38, C('#f0a040')),
      () => { rect(X + 10, Y + 66, 44, 20, C('#e8eef8')); disc(X + 46, Y + 71, 3, C('#f2c46b')); for (let i = 0; i < 18; i++) rect(X + 14 + i * 2, Y + 86 - Math.min(14, (9 - Math.abs(i - 9)) * 2), 2, Math.min(14, (9 - Math.abs(i - 9)) * 2), C('#5a8a5a')); },
      () => text('GROUP 3', X + 66, Y + 84, gr),
      () => text('4', X + 214, Y + 84, gr),
    ];
    for (let i = 0; i < Math.min(h, els.length); i++) els[i]();
    for (const [a, b] of M.typos) { const tx = X + 70 + a * 140, ty = Y + 62 + b * 26; for (let i = 0; i < 16; i++) pset(tx + i, ty + (i % 4 < 2 ? 0 : 1), C('#e03030')); }
  } else {
    const X = sx + 48, Y = sy + 22; rect(X - 1, Y - 1, 194, 100, C('#a8a8a8')); rect(X, Y, 192, 98, WHITE);
    if (h > 0) text('RESULTS AND DISCUSSION', X + 10, Y + 6, ink);
    for (let i = 0; i < Math.min(15, h - 1); i++) { const w = 150 + Math.floor(hash(i, 1, 60) * 24) - (i % 5 === 4 ? 70 : 0); rect(X + 10, Y + 18 + i * 5, w, 2, gr); }
    for (const [a, b] of M.typos) { const tx = X + 20 + a * 140, ty = Y + 20 + b * 70; for (let i = 0; i < 14; i++) pset(tx + i, ty + (i % 4 < 2 ? 0 : 1), C('#e03030')); }
  }
}
function drawArcadeBg(M) {
  vgrad(0, H, C('#120a22'), C('#2a1240'));
  const fl = (Math.floor(G.time * 7) % 23) !== 0;
  const neon = fl ? C('#ff5fa8') : C('#6a2a4a');
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) textC('KANTO BEATS', W / 2 + dx, 12 + dy, shade(neon, 0.45), { scale: 2 });
  textC('KANTO BEATS', W / 2, 12, neon, { scale: 2 });
  textC('KANTŌ ARCADE · 2F', W / 2, 28, C('#8a6aa8'));
  for (let i = 0; i < 5; i++) { const x = 18 + i * 64; rect(x, 36, 26, 40, C('#1d1430')); rect(x + 3, 40, 20, 14, mix(C('#5fd8ff'), C('#ff5fa8'), (Math.sin(G.time * 3 + i) + 1) / 2)); rect(x + 3, 58, 20, 3, C('#3a2a55')); pset(x + 8, 64, C('#ff5f5f')); pset(x + 16, 64, C('#5fff8f')); }
  text('NICO ' + M.hits * 100, 8, 64, C('#9cc0ff'), { sh: INK }); const js = 'JOSH ' + M.josh; text(js, W - 8 - textW(js), 64, C('#ffc46b'), { sh: INK });
  for (let y = 124; y < H; y += 8) for (let x = 0; x < W; x += 16) { const lit = hash(x >> 4, y >> 3, Math.floor(G.time * 4)) < 0.2 + M.dance * 0.3; rect(x, y, 15, 7, lit ? mix(C('#3a1a5a'), C('#ff5fa8'), 0.5) : C('#24123a')); }
  const hop = Math.round(Math.abs(Math.sin(G.time * 18)) * 3 * M.dance);
  drawShadow(128, 166); drawPerson('nico', 128, 166 - hop, 'down', M.dance > 0.5 ? 1 : 0);
  drawShadow(192, 166); drawPerson('josh', 192, 166 - (M.josh % 300 === 0 ? 2 : 0), 'down', Math.floor(G.time * 4) % 2 ? 3 : 0);
}

function Libre() {
  const FL = [C('#c9a47a'), C('#9a7bbf'), C('#7a5238'), C('#8fbf6a'), C('#e2c28a')];
  const M = { full: true, t: 0, wallet: 4410, cups: [], tx: 120, caught: 0, spilled: 0, spawn: 0.8, done: false, cheer: 0, onTable: [], fin: false, fr: 0, at: 0,
    orders: ['WINTERMELON!', 'TARO!', 'OKINAWA!', 'LESS ICE!', 'ADD PEARLS!', 'DARK CHOCO!', 'MATCHA!', 'HOKKAIDO!', 'CHEESE FOAM!'] };
  const TRAY = 150, FLOOR = 168;
  M.update = function (dt) {
    M.t += dt; M.cheer = Math.max(0, M.cheer - dt);
    let mv = 0; if (KEYS.left) mv--; if (KEYS.right) mv++;
    M.tx = clamp(M.tx + mv * 150 * dt, 20, 232); if (mv) { M.at += dt; M.fr = (M.at * 10) % 4; } else M.fr = 0;
    M.spawn -= dt;
    if (M.spawn <= 0 && M.wallet >= 480) {
      M.wallet -= 480; M.spawn = rr(1.0, 1.35); SFX.pay();
      FX.float(46, 38, '-¥480', C('#ff7a7a'), { life: 0.9 });
      for (let i = 0; i < 4; i++) P_({ kind: 'sq', x: 20, y: 16, vx: rr(20, 60), vy: rr(-30, 0), g: 120, c: C('#f2c94b'), s: 2, life: 0.6, layer: 't' });
      M.cups.push({ x: rr(28, 224), y: -14, vy: 24, c: pick(FL) });
      FX.float(rr(262, 300), 112, pick(M.orders), C('#fff0c0'), { life: 1, vy: -10 });
    }
    for (const c of M.cups) {
      c.vy += 55 * dt; c.y += c.vy * dt;
      if (!c.dead && c.y + 10 >= TRAY && c.y + 10 <= TRAY + 7 && Math.abs(c.x - M.tx) < 13) {
        c.dead = 1; M.caught++; M.cheer = 0.7; SFX.coin(); FX.sparkle(c.x, TRAY - 4, [c.c, WHITE, C('#ffd36b')], 8);
        const slot = M.onTable.length; M.onTable.push(c.c);
        P_({ kind: 'cup', x: c.x, y: c.y, tx: 256 + (slot % 8) * 7, ty: 127 - Math.floor(slot / 8) * 12, seek: 6, c: c.c, life: 0.5, layer: 't' });
        FX.float(282, 120, '♥', C('#ff7a9a'), { life: 0.8 });
      } else if (!c.dead && c.y + 10 >= FLOOR) { c.dead = 1; M.spilled++; FX.splash(c.x, FLOOR, c.c); SFX.splash(); FX.float(c.x, FLOOR - 16, 'sayang!', C('#ffd0d0'), { life: 0.8 }); }
    }
    M.cups = M.cups.filter(c => !c.dead);
    if (!M.fin && M.wallet < 480 && !M.cups.length) { M.fin = true; M.finT = M.t; }
    if (M.fin && M.t - M.finT > 1.6) M.done = true;
  };
  M.draw = function () {
    rect(0, 0, W, 160, C('#efe4cc'));
    for (let y = 0; y < 160; y += 10) rect(0, y, W, 1, C('#e2d6bc')); for (let x = 0; x < W; x += 10) rect(x, 0, 1, 160, C('#e6dac2'));
    rect(88, 6, 144, 44, C('#8a6a45')); rect(90, 8, 140, 40, C('#26402f'));
    text('MILK TEA     ¥480', 98, 12, C('#f4efe0')); text('FRUIT TEA    ¥480', 98, 23, C('#f4efe0')); text('ADD PEARLS   +¥80', 98, 34, C('#f2c46b'));
    rect(0, 160, W, 20, C('#c9b48e')); for (let x = 0; x < W; x += 16) rect(x, 160, 1, 20, C('#b29c76')); rect(0, 160, W, 1, C('#a8936f'));
    rect(250, 134, 66, 4, C('#8a5a38')); rect(254, 138, 2, 22, C('#6e4a30')); rect(310, 138, 2, 22, C('#6e4a30'));
    M.onTable.forEach((c, i) => drawCup(256 + (i % 8) * 7, 123 - Math.floor(i / 8) * 12, c));
    const hop = k => M.cheer > 0 ? Math.round(Math.abs(Math.sin(M.t * 16 + k)) * 3) : 0;
    for (const [pid, x, k] of [['marco', 262, 0], ['paolo', 282, 1], ['kat', 302, 2]]) { drawShadow(x, 176); drawPerson(pid, x, 176 - hop(k), 'down', 0, { blur: blurOf(pid) }); }
    for (const c of M.cups) drawCup(c.x, c.y, c.c);
    drawShadow(M.tx, 176); drawPerson('nico', M.tx, 176, 'up', M.fr);
    rect(M.tx - 11, TRAY, 22, 3, C('#b8865c')); rect(M.tx - 11, TRAY, 22, 1, C('#d8a678')); pset(M.tx - 6, TRAY + 3, PEOPLE.nico.skin); pset(M.tx + 5, TRAY + 3, PEOPLE.nico.skin);
    disc(12, 19, 5, C('#f2c94b')); disc(12, 19, 3, C('#d9a83a')); text('¥' + M.wallet, 22, 13, M.wallet < 1000 ? C('#c8463f') : C('#2a2433'), { scale: 2 });
    text('LIBRE TIME', 248, 4, C('#8a6a45')); text('catch the orders', 222, 14, C('#a8936f'));
    if (M.fin) { rect(85, 64, 150, 30, C('#1b1730')); frameR(85, 64, 150, 30, C('#f2e9d8')); textC('WALLET: ¥' + M.wallet, W / 2, 70, C('#ffd36b')); textC(M.caught + ' caught, ' + M.spilled + ' spilled', W / 2, 82, C('#f2e9d8')); }
  };
  return M;
}

function Remember() {
  const MINE = ['lugaw at 2am', 'rhythm games', 'drawing in the margins', '212 ceiling tiles', "Josh's dumb laugh", 'window seat on the train', 'game ideas at 3am', 'saying what I mean'];
  const THEIRS = ["Bea's slides", '9 milk teas', "say 'Hai!' twice", 'happi: medium', 'spill it', 'sige lang', '+1 friend', 'bestie!!', 'treat us!'];
  const M = { full: true, t: 0, got: 0, need: 6, frags: [], px: 160, spawn: 0.4, waves: [], done: false, mi: 0, ti: 0, fr: 0, at: 0, fin: false, bg: null, chime: 0, lastWarm: 0 };
  M.update = function (dt) {
    M.t += dt; let mv = 0; if (KEYS.left) mv--; if (KEYS.right) mv++;
    M.px = clamp(M.px + mv * 110 * dt, 12, 308); if (mv) { M.at += dt; M.fr = (M.at * 9) % 4; } else M.fr = 0;
    M.spawn -= dt;
    if (!M.fin && M.spawn <= 0) {
      M.spawn = rr(0.75, 1.05);
      const warm = M.lastWarm > 1 ? true : Math.random() < 0.5; M.lastWarm = warm ? 0 : M.lastWarm + 1;
      const txt = warm ? MINE[M.mi++ % MINE.length] : THEIRS[M.ti++ % THEIRS.length], w = textW(txt) + 8;
      M.frags.push({ txt, warm, w, x: rr(w / 2 + 4, W - w / 2 - 4), y: -12, vy: rr(24, 34) });
    }
    for (const f of M.frags) {
      f.y += f.vy * dt;
      if (!f.dead && f.y + 11 >= 150 && f.y <= 172 && Math.abs(f.x - M.px) < f.w / 2 + 5) {
        f.dead = 1;
        if (f.warm) {
          M.got++; M.waves.push({ x: f.x, y: f.y, t: 0 }); SFX.note(60 + [0, 2, 4, 7, 9, 12][Math.min(5, M.got - 1)]);
          FX.sparkle(f.x, f.y, [C('#ffd36b'), C('#ffe7b0'), WHITE], 14); FX.float(f.x, f.y - 6, 'mine', C('#ffe7b0'), { life: 0.9 });
          if (M.got >= M.need) { M.fin = true; M.finT = M.t; G.hoodDown = true; FX.sparkle(M.x, M.y - 14, [C('#f6f1e6'), C('#ffd36b')], 14); M.waves.push({ x: 160, y: 50, t: 0, big: 1 }); SFX.chime(); }
        } else { G.glitch = 0.45; SFX.whisper(); FX.float(f.x, f.y - 6, 'not mine', C('#9a9aa4'), { life: 0.9 }); }
      }
      if (f.y > H + 4) f.dead = 1;
    }
    M.frags = M.frags.filter(f => !f.dead);
    for (const w of M.waves) w.t += dt;
    if (M.fin && M.t - M.finT > 2.6) M.done = true;
  };
  M.draw = function () {
    if (!M.bg) { FB.fill(BLACK); bgRoom(); M.bg = new Uint32Array(FB); }
    FB.set(M.bg);
    const k = M.got / M.need, mb = M.fin ? 0 : Math.max(0.06, 1 - k);
    rect(124, 4, 72, 104, C('#7a5236')); rect(126, 6, 68, 100, C('#6f4a30')); rect(128, 8, 64, 96, mix(C('#5d6c82'), C('#8fa3b8'), k));
    clip(128, 8, 64, 96); drawScaled('nico', 136, 20, 3, mb, 'down', SH); line(132, 40, 143, 29, C('#c9d8e6')); clip();
    drawShadow(M.px, 174); drawPerson('nico', M.px, 174, 'up', M.fr);
    const base = 0.06 + k * 0.5;
    POST.tint = [0.55 + k * 0.45, 0.58 + k * 0.42, 0.72 + k * 0.28];
    POST.satFn = (x, y) => {
      let s = base;
      for (const w of M.waves) { const r = w.t * (w.big ? 220 : 140), d = Math.hypot(x - w.x, y - w.y); if (d < r) s = Math.max(s, w.big ? 1 : base + 0.4 * Math.max(0, 1 - w.t / 1.5)); if (Math.abs(d - r) < 3 && w.t < 1.2) s = 1.3; }
      return s;
    };
  };
  M.drawUI = function () {
    for (const f of M.frags) {
      const x = Math.round(f.x - f.w / 2), y = Math.round(f.y);
      if (f.warm) {
        rect(x, y, f.w, 11, C('#3a2a14')); frameR(x, y, f.w, 11, C('#f2b84b')); text(f.txt, x + 4, y + 2, C('#ffe7b0'));
        if (Math.random() < 0.3) pset(x + rr(0, f.w), y + rr(-3, 14), C('#ffd36b'));
      } else {
        rect(x, y, f.w, 11, C('#2a2a30')); frameR(x, y, f.w, 11, C('#77777f')); text(f.txt, x + 4, y + 2, C('#9a9aa4'), { scramble: 0.12, seed: f.w });
        for (let i = 0; i < 6; i++) pset(x + rr(0, f.w), y + rr(0, 11), C('#55555c'));
      }
    }
    text('me:', 6, 4, C('#ffe7b0'), { sh: INK }); for (let i = 0; i < M.need; i++) text('♥', 26 + i * 8, 4, i < M.got ? C('#ffb84b') : C('#4a4458'));
    if (M.t < 6) textC('catch what is yours', W / 2, 112, C('#cfc8e6'), { sh: INK });
  };
  return M;
}
