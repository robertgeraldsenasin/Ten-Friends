// ============================================================
//  ART: people built from rectangles, the effect library, backdrops, lighting
// ============================================================
const PEOPLE = {
  nico: { name: 'Nico', skin: C('#d9a06f'), hair: C('#2a1d1a'), hs: 'short', shirt: C('#3f6fb5'), pants: C('#2f3448'), voice: 1, tag: C('#9cc0ff'),
    detail: (P, R, X, T) => { P(X + 3, T + 1, C('#e8e8f0')); P(X + 4, T + 2, C('#e8e8f0')); } },
  josh: { name: 'Josh', skin: C('#c88a5a'), hair: C('#1d1716'), hs: 'spiky', shirt: C('#e39b3a'), pants: C('#3a3f52'), voice: 0.8, tag: C('#ffc46b'),
    detail: (P, R, X, T) => R(X, T + 3, 8, 1, C('#f6d38a')) },
  bea: { name: 'Bea', skin: C('#f0c39a'), hair: C('#3a2420'), hs: 'long', shirt: C('#e07a98'), pants: C('#4a4a6a'), voice: 1.45, blush: 1, tag: C('#ffa3c0') },
  marco: { name: 'Marco', skin: C('#b97a4e'), hair: C('#151012'), hs: 'buzz', shirt: C('#c4473e'), pants: C('#2c2c3a'), voice: 0.7, tag: C('#ff8f80') },
  paolo: { name: 'Paolo', skin: C('#d6a274'), hair: C('#2b1e18'), hs: 'curly', shirt: C('#3aa39b'), pants: C('#38364a'), voice: 0.9, tag: C('#7fe0d6') },
  kat: { name: 'Kat', skin: C('#e8b68c'), hair: C('#5a2e2a'), hs: 'long', shirt: C('#8d63b8'), pants: C('#2f2f42'), voice: 1.3, blush: 1, tag: C('#cfa8ff') },
  ria: { name: 'Ria', skin: C('#d8a47a'), hair: C('#241818'), hs: 'bun', shirt: C('#5ba35a'), pants: C('#3a3a4a'), voice: 1.2, tag: C('#a2e6a1'),
    detail: (P, R, X, T) => { P(X + 2, T, C('#2f5fa8')); P(X + 5, T, C('#2f5fa8')); P(X + 3, T + 1, C('#2f5fa8')); P(X + 4, T + 1, C('#2f5fa8')); R(X + 3, T + 2, 2, 2, C('#f4f4f4')); } },
  ben: { name: 'Kuya Ben', skin: C('#a8724a'), hair: C('#2a2a2a'), hs: 'cap', cap: C('#24756c'), shirt: C('#2c857a'), pants: C('#3a3a48'), voice: 0.6, tag: C('#d2dcff'),
    detail: (P, R, X, T) => { P(X + 3, T, C('#f4f4f0')); P(X + 4, T, C('#f4f4f0')); R(X + 5, T + 1, 2, 1, C('#f2c94b')); } },
  manang: { name: 'Manang Lyn', skin: C('#b98258'), hair: C('#8e8a86'), hs: 'bun', shirt: C('#c96a4a'), pants: C('#6a4a3a'), voice: 1.1, tag: C('#ffd9a0'),
    detail: (P, R, X, T) => R(X + 1, T + 1, 6, 5, C('#efe6d2')) },
  // festival committee members, only seen at Festival Eve; they never come into focus
  cm: { name: 'Committee', skin: C('#e0b48c'), hair: C('#231a1a'), hs: 'short', shirt: C('#2f3f7a'), pants: C('#2a2a36'), voice: 1, tag: C('#9aa6d6'),
    detail: (P, R, X, T) => { P(X + 1, T, C('#f4f0e6')); P(X + 2, T + 1, C('#f4f0e6')); P(X + 6, T, C('#f4f0e6')); P(X + 5, T + 1, C('#f4f0e6')); } },
};

// how blurry someone looks to Nico right now
function blurOf(pid) {
  if (!pid || pid === 'ben' || pid === 'manang') return 0;
  const glob = (G.fade || 0) / 100;
  if (G.clear) return 0;
  if (pid === 'josh') return Math.min(0.35, glob * 0.2);
  if (pid === 'nico') return Math.min(0.6, glob * 0.5);
  return Math.min(1, ((G.blur && G.blur[pid]) || 0) + glob * 0.3);
}
function nameOf(pid) { return blurOf(pid) >= 0.85 ? '???' : PEOPLE[pid].name; }
function scrOf(pid) { return Math.max(0, (blurOf(pid) - 0.3) * 1.4); }

// ---------- people: composed from rectangles, then auto-outlined ----------
const SW = 14, SH = 24, HY = 4, TY = 12, LY = 18;
const EYE = C('#2a1c26'), BLUSH = C('#f2a0a0');
const SPR = {};
function sprite(pid, dir, fr) { const k = pid + dir + fr; return SPR[k] || (SPR[k] = buildSprite(PEOPLE[pid], dir, fr)); }
function buildSprite(o, dir, fr) {
  const g = new Uint32Array(SW * SH), tg = new Uint8Array(SW * SH);
  const P = (x, y, c, t) => { if (x < 0 || y < 0 || x >= SW || y >= SH) return; g[y * SW + x] = c; tg[y * SW + x] = t || 0; };
  const R = (x, y, w, h, c, t) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, c, t); };
  const X = 3, sk = o.skin, sk2 = shade(sk, 0.86), h = o.hair, h2 = shade(h, 0.7), s = o.shirt, s2 = shade(s, 0.78), p = o.pants, p2 = shade(p, 0.78), sb = C('#2b2530');
  const st = fr === 1 ? 1 : fr === 3 ? -1 : 0, side = dir === 'right';
  if (!side) {
    const ll = st === 1 ? 2 : 3, rl = st === -1 ? 2 : 3;
    R(X + 1, LY, 2, ll, p); R(X + 5, LY, 2, rl, p); R(X + 1, LY + ll, 2, 1, sb); R(X + 5, LY + rl, 2, 1, sb);
  } else {
    R(X + 2 + st, LY, 2, 3, p2); R(X + 4 - st, LY, 2, 3, p); R(X + 2 + st, LY + 3, 3, 1, sb); R(X + 4 - st, LY + 3, 3, 1, sb);
  }
  R(X, TY, 8, 6, s); R(X, TY + 5, 8, 1, s2);
  if (dir === 'down') { R(X + 7, TY, 1, 5, s2); if (o.detail) o.detail(P, R, X, TY); }
  else if (dir === 'up') R(X, TY, 1, 5, s2);
  else R(X, TY, 2, 5, s2);
  if (!side) {
    R(X - 1, TY + 1 + (st > 0 ? 1 : 0), 1, 4, s2); P(X - 1, TY + 5 + (st > 0 ? 1 : 0), sk);
    R(X + 8, TY + 1 + (st < 0 ? 1 : 0), 1, 4, s2); P(X + 8, TY + 5 + (st < 0 ? 1 : 0), sk);
  } else { const ax = X + 3 + st; R(ax, TY + 1, 2, 4, s2); R(ax, TY + 5, 2, 1, sk); }
  R(X, HY, 8, 8, sk); P(X, HY, 0); P(X + 7, HY, 0); P(X, HY + 7, 0); P(X + 7, HY + 7, 0); R(X + 1, HY + 7, 6, 1, sk2);
  if (dir === 'down') {
    P(X + 2, HY + 4, EYE, 1); P(X + 5, HY + 4, EYE, 1); P(X + 2, HY + 3, shade(sk, 0.8), 1); P(X + 5, HY + 3, shade(sk, 0.8), 1);
    if (o.blush) { P(X + 1, HY + 5, BLUSH, 1); P(X + 6, HY + 5, BLUSH, 1); }
    P(X + 3, HY + 6, sk2, 1); P(X + 4, HY + 6, sk2, 1);
  } else if (side) { P(X + 6, HY + 4, EYE, 1); P(X + 3, HY + 4, sk2); P(X + 3, HY + 5, sk2); }
  hairOn(o, P, R, X, dir, h, h2);
  const out = new Uint32Array(g);
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    if (g[y * SW + x]) continue;
    if ((x > 0 && g[y * SW + x - 1]) || (x < SW - 1 && g[y * SW + x + 1]) || (y > 0 && g[(y - 1) * SW + x]) || (y < SH - 1 && g[(y + 1) * SW + x])) { out[y * SW + x] = INK; tg[y * SW + x] = 2; }
  }
  return { g: out, t: tg };
}
function hairOn(o, P, R, X, dir, h, h2) {
  const st = o.hs, side = dir === 'right';
  if (st === 'cap') {
    const c = o.cap, c2 = shade(c, 0.7), gold = C('#e8c547');
    R(X - 1, HY - 1, 10, 3, c); R(X, HY - 2, 8, 1, c);
    if (dir === 'down') { R(X - 1, HY + 2, 10, 1, c2); P(X + 3, HY - 1, gold); P(X + 4, HY - 1, gold); R(X, HY + 3, 1, 2, h); R(X + 7, HY + 3, 1, 2, h); }
    else if (dir === 'up') R(X, HY + 2, 8, 3, h);
    else { R(X + 3, HY + 2, 7, 1, c2); R(X, HY + 2, 3, 3, h); }
    return;
  }
  if (st === 'buzz') { R(X, HY - 1, 8, 2, h); R(X + 1, HY - 2, 6, 1, h2); if (dir === 'up') R(X, HY + 1, 8, 4, h2); else if (side) R(X, HY + 1, 2, 3, h2); return; }
  R(X, HY - 1, 8, 3, h); R(X + 1, HY - 2, 6, 1, h);
  if (dir === 'up') { R(X, HY + 2, 8, 5, h); R(X, HY + 6, 8, 1, h2); }
  else if (dir === 'down') { R(X, HY + 2, 1, 2, h); R(X + 7, HY + 2, 1, 2, h); P(X + 1, HY + 2, h); P(X + 2, HY + 2, h); P(X + 6, HY + 2, h2); }
  else { R(X, HY + 2, 3, 3, h); P(X + 3, HY + 2, h); P(X + 4, HY + 2, h); }
  if (st === 'spiky') { P(X, HY - 2, h); P(X + 2, HY - 3, h); P(X + 5, HY - 3, h); P(X + 7, HY - 2, h); P(X + 4, HY - 3, h2); }
  if (st === 'long') {
    if (dir === 'down') { R(X - 1, HY, 1, 9, h); R(X + 8, HY, 1, 9, h); R(X, HY + 4, 1, 5, h); R(X + 7, HY + 4, 1, 5, h); }
    else if (dir === 'up') { R(X - 1, HY, 10, 10, h); R(X - 1, HY + 9, 10, 1, h2); }
    else { R(X - 1, HY, 3, 10, h); R(X + 2, HY + 5, 1, 4, h); }
  }
  if (st === 'bun') { R(X + 2, HY - 4, 4, 2, h); P(X + 3, HY - 4, h2); }
  if (st === 'curly') { P(X - 1, HY, h); P(X + 8, HY, h); P(X - 1, HY + 1, h); P(X + 8, HY + 1, h); P(X + 1, HY - 3, h); P(X + 4, HY - 3, h); P(X + 6, HY - 3, h); }
}
function drawShadow(x, y, r) { ellF(x, y + 1, r || 5, 2, (px, py) => pmul(px, py, 0.72)); }

// the blur effect: dissolve + jitter + desaturate + a ghost copy, faces erased past a point
function drawPerson(pid, x, y, dir, fr, o) {
  o = o || {};
  const flip = dir === 'left', s = sprite(pid, flip ? 'right' : dir, fr || 0);
  const ox = Math.round(x) - 7, oy = Math.round(y) - 21, b = o.blur || 0, tq = Math.floor(G.time * (G.calm ? 2 : 9)), seed = o.seed || 0, skin = PEOPLE[pid].skin;
  if (b > 0.15) {
    const gx = Math.round(Math.sin(G.time * 2 + seed) * b * 3) + (b > 0.5 ? 2 : 1);
    for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {
      const c = s.g[j * SW + i]; if (!c) continue; const px = flip ? SW - 1 - i : i;
      if (dith(ox + px + gx, oy + j) < b * 0.45) pblend(ox + px + gx, oy + j, desat(c, 0.25), 0.45);
    }
  }
  for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {
    let c = s.g[j * SW + i]; if (!c) continue;
    const px = flip ? SW - 1 - i : i; let dx = 0, dy = 0;
    if (b > 0) {
      if (s.t[j * SW + i] === 1 && b > 0.3) c = skin;
      if (hash(i, j, tq + seed) < b * 0.42) continue;
      if (b > 0.1) { dx = Math.round((hash(i, j, tq * 3 + seed + 1) - 0.5) * b * 5); dy = Math.round((hash(i, j, tq * 7 + seed + 2) - 0.5) * b * 2.5); }
      c = desat(c, 1 - b * 0.8);
    }
    if (o.flash) c = mix(c, WHITE, o.flash);
    if (o.sat !== undefined) c = desat(c, o.sat);
    if (o.alpha !== undefined) { pblend(ox + px + dx, oy + j + dy, c, o.alpha); continue; }
    pset(ox + px + dx, oy + j + dy, c);
    if (o.keep) { const X = ox + px + dx, Y = oy + j + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) KEEP[Y * W + X] = 1; }
  }
}
function drawScaled(pid, x, y, sc, b, dir, rows) {
  const s = sprite(pid, dir || 'down', 0), tq = Math.floor(G.time * (G.calm ? 2 : 9)), skin = PEOPLE[pid].skin, R = rows || SH, m = Math.ceil(sc / 2);
  for (let j = 0; j < R; j++) for (let i = 0; i < SW; i++) {
    let c = s.g[j * SW + i]; if (!c) continue; let dx = 0, dy = 0;
    if (b > 0) {
      if (s.t[j * SW + i] === 1 && b > 0.3) c = skin;
      if (hash(i, j, tq) < b * 0.42) continue;
      dx = Math.round((hash(i, j, tq * 3 + 1) - 0.5) * b * 5) * m; dy = Math.round((hash(i, j, tq * 5 + 2) - 0.5) * b * 2.5) * m;
      c = desat(c, 1 - b * 0.85);
    }
    rect(x + i * sc + dx, y + j * sc + dy, sc, sc, c);
  }
}

// ---------- effect library: every effect is one small function ----------
const FXL = [];
let FXCELL;
function P_(o) { if (FXCELL !== undefined && o.cell === undefined) o.cell = FXCELL; o.t = 0; o.vx = o.vx || 0; o.vy = o.vy || 0; o.g = o.g || 0; if (o.drag === undefined) o.drag = 1; o.layer = o.layer || 'w'; FXL.push(o); return o; }
function fxUpdate(dt) {
  for (let i = FXL.length - 1; i >= 0; i--) {
    const p = FXL[i]; p.t += dt;
    const d = p.delay || 0;
    if (p.dead || p.t >= d + p.life) { FXL.splice(i, 1); continue; }
    if (p.t < d) continue;
    if (p.seek) { const k = Math.min(1, dt * p.seek); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; }
    else {
      p.vy += p.g * dt; const dr = Math.pow(p.drag, dt * 60); p.vx *= dr; p.vy *= dr; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.floor !== undefined && p.y >= p.floor) { p.y = p.floor; p.vy = 0; p.vx *= 0.5; if (p.onFloor) p.onFloor(p); }
    }
    if (p.up) p.up(p, dt);
  }
}
function fxDraw(layer, filter) {
  for (const p of FXL) {
    if (p.layer !== layer || (filter && !filter(p)) || (!filter && p.cell !== undefined)) continue;
    const d = p.delay || 0;
    if (p.t < d) { if (p.kind === 'px') pset(p.x, p.y, p.c); continue; }
    DRAW[p.kind](p, (p.t - d) / p.life);
  }
}
const DRAW = {
  px(p, k) { if (p.fade === false || dith(Math.floor(p.x), Math.floor(p.y)) < 1 - k * k) pset(p.x, p.y, p.c); },
  sq(p, k) { const s = p.s || 2; if (p.fade === false || dith(Math.floor(p.x), Math.floor(p.y)) < 1 - k * k * 0.8) rect(p.x - s / 2, p.y - s / 2, s, s, p.c); },
  star(p, k) { const s = Math.round((1 - Math.abs(k * 2 - 1)) * (p.s || 3)); pset(p.x, p.y, WHITE); for (let i = 1; i <= s; i++) { pset(p.x + i, p.y, p.c); pset(p.x - i, p.y, p.c); pset(p.x, p.y + i, p.c); pset(p.x, p.y - i, p.c); } },
  text(p, k) { if (k > 0.75 && hash(Math.floor(p.x), Math.floor(G.time * 20), 1) < (k - 0.75) * 4) return; textC(p.s, p.x, p.y, p.c, { sh: p.sh === undefined ? INK : p.sh, scale: p.scale || 1 }); },
  ring(p, k) { const r = 1 + p.r * k, ry = r * (p.ry || 0.4), n = Math.max(10, Math.floor(r * 6)); for (let i = 0; i < n; i++) { const a = i / n * 6.283; if (hash(i, 3, 1) < 1 - k) pset(p.x + Math.cos(a) * r, p.y + Math.sin(a) * ry, p.c); } },
  drop(p) { line(p.x, p.y, p.x - p.vx * 0.022, p.y - p.vy * 0.022, p.c); },
  leaf(p) { pset(p.x, p.y, p.c); pset(p.x + (Math.sin(p.t * 7 + p.seed) > 0 ? 1 : -1), p.y, p.c2); },
  conf(p) { const ph = Math.floor(p.t * 12 + p.seed * 4) % 4; if (ph < 2) rect(p.x, p.y, 2, 1, p.c); else rect(p.x, p.y, 1, 2, p.c); },
  puff(p, k) { const r = p.r * (0.6 + k * 0.9), a = (1 - k) * p.a; ellF(p.x, p.y, r, r, (x, y) => { if (dith(x, y) < a) pset(x, y, p.c); }); },
  bubble(p, k) { drawBubble(p, k); },
  moth(p) { pset(p.x, p.y, (Math.floor(p.t * 20) & 1) ? C('#fff3c2') : C('#d8c79a')); },
  glow(p, k) { const a = (Math.sin(p.t * 3 + p.seed) + 1) / 2 * (1 - k); if (a > 0.2) { pset(p.x, p.y, p.c); if (a > 0.6) { pblend(p.x + 1, p.y, p.c, 0.4); pblend(p.x - 1, p.y, p.c, 0.4); pblend(p.x, p.y + 1, p.c, 0.4); pblend(p.x, p.y - 1, p.c, 0.4); } } },
  cup(p) { drawCup(p.x, p.y, p.c); },
};
function drawBubble(p, k) {
  const s = k < 0.06 ? k / 0.06 : 1;
  if (k > 0.85 && dith(Math.floor(p.x), Math.floor(p.y)) < (k - 0.85) * 7) return;
  const w = Math.max(3, Math.round(p.w * s)), h = Math.max(2, Math.round(p.h * s)), x = Math.round(p.x - w / 2), y = Math.round(p.y - h / 2);
  rect(x + 1, y, w - 2, h, C('#f4f1ea')); rect(x, y + 1, w, h - 2, C('#f4f1ea')); rect(x + 1, y + h, w - 2, 1, C('#8f8a96'));
  rect(x + 3, y + h, 2, 2, C('#f4f1ea'));
  if (s < 1) return;
  const tx = text(p.from, x + 3, y + 2, p.fc); text(p.txt, x + 3 + tx + 4, y + 2, C('#2a2433'));
}
function drawCup(x, y, c) {
  x = Math.round(x); y = Math.round(y);
  rect(x - 3, y, 7, 10, c); rect(x - 2, y + 10, 5, 1, c); rect(x - 4, y - 1, 9, 2, C('#f6f4ee'));
  rect(x + 3, y, 1, 10, shade(c, 0.8)); rect(x, y - 5, 1, 4, C('#f07a9a'));
  pset(x - 2, y + 7, INK); pset(x, y + 8, INK); pset(x + 2, y + 7, INK); pset(x - 1, y + 9, INK); pset(x + 1, y + 9, INK);
}

const FX = {
  dust(x, y) { for (let i = 0; i < 3; i++) P_({ kind: 'puff', x: x + rr(-3, 3), y, vx: rr(-8, 8), vy: rr(-8, -3), r: rr(1, 2), a: 0.75, c: C('#efe3c8'), life: 0.45, drag: 0.9 }); },
  sparkle(x, y, cols, n) { n = n || 12; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, sp = rr(25, 60); P_({ kind: i % 3 === 0 ? 'star' : 'px', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 25, g: 60, drag: 0.93, c: cols[i % cols.length], life: rr(0.5, 1), s: 2, layer: 't' }); } },
  float(x, y, s, c, o) { return P_(Object.assign({ kind: 'text', x, y, vy: -16, drag: 0.96, s, c, life: 1.3, layer: 't' }, o || {})); },
  splash(x, y, c) {
    for (let i = 0; i < 16; i++) P_({ kind: 'px', x: x + rr(-2, 2), y, vx: rr(-45, 45), vy: rr(-75, -25), g: 260, c, life: rr(0.5, 0.9), floor: y + rr(0, 3) });
    P_({ kind: 'ring', x, y: y + 1, r: 11, c, life: 0.45 });
  },
  confetti(cols, gray) { for (let i = 0; i < 100; i++) P_({ kind: 'conf', x: rr(0, W), y: rr(-90, -4), vx: rr(-15, 15), vy: rr(20, 55), g: 8, drag: 0.995, c: gray ? desat(pick(cols), 0.08) : pick(cols), life: rr(3, 5), seed: Math.random(), layer: 't' }); },
  shatter(pid, x, y, dir, o) {
    o = o || {}; const flip = dir === 'left', s = sprite(pid, flip ? 'right' : dir, 0), ox = Math.round(x) - 7, oy = Math.round(y) - 21;
    for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {
      const c = s.g[j * SW + i]; if (!c) continue; const px = flip ? SW - 1 - i : i;
      P_({ kind: 'px', x: ox + px, y: oy + j, c: o.gray ? desat(c, 0.1) : c, delay: (j / SH) * 1.4 + Math.random() * 0.35, vx: rr(-14, 14), vy: rr(-36, -8), g: -6, drag: 0.985, life: rr(1.2, 2.2), layer: o.layer || 'w', cell: o.cell });
    }
  },
  assemble(pid, x, y, dir, o) {
    o = o || {}; const s = sprite(pid, dir, 0), ox = Math.round(x) - 7, oy = Math.round(y) - 21;
    for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {
      const c = s.g[j * SW + i]; if (!c) continue;
      P_({ kind: 'px', x: ox + i + rr(-30, 30), y: oy + j + rr(-40, 10), tx: ox + i, ty: oy + j, seek: rr(2.5, 5), c, life: o.life || 1.4, fade: false, layer: o.layer || 'w', cell: o.cell });
    }
  },
  steam(x, y, cell) { P_({ kind: 'puff', x: x + rr(-4, 4), y, vx: rr(-3, 3), vy: rr(-11, -6), r: rr(1.5, 3), a: 0.45, c: C('#f2efe6'), life: rr(1.4, 2), cell }); },
  ripple(x, y, cell) { P_({ kind: 'ring', x, y, r: rr(5, 8), c: C('#a9bdd4'), life: 0.55, cell }); },
  notif(from, txt, fc, x, y) { const w = textW(from) + textW(txt) + 11; return P_({ kind: 'bubble', from, txt, fc, x: x === undefined ? rr(w / 2 + 4, W - w / 2 - 4) : x, y: y === undefined ? rr(16, H - 24) : y, w, h: 11, life: rr(1.8, 2.6), layer: 't' }); },
  ha(x, y) { P_({ kind: 'text', x: x + rr(-10, 10), y, vx: rr(-15, 15), vy: rr(-32, -18), drag: 0.95, s: pick(['HA', 'HAHA', 'HA!', 'HAHAHA']), c: C('#fff0c0'), life: 0.9, layer: 't' }); },
};

// ---------- weather ----------
const GINKGO = [C('#f6d34e'), C('#e9b93a'), C('#f2c94b'), C('#d9a32c')];
const WX = { rain: 0, leaves: 0, acc: 0, lacc: 0, floor: [56, 178], puddles: [], rainCol: C('#a7b8cf') };
function weatherTick(dt) {
  if (WX.rain > 0) {
    WX.acc += WX.rain * dt * 240;
    while (WX.acc >= 1) {
      WX.acc--; const fy = rr(WX.floor[0], WX.floor[1]);
      P_({ kind: 'drop', x: rr(0, W + 60), y: rr(-20, fy - 8), vx: -40, vy: 240, c: WX.rainCol, life: 3, floor: fy,
        onFloor: p => { p.dead = 1; if (Math.random() < 0.35) P_({ kind: 'px', x: p.x, y: p.y - 1, vx: rr(-10, 10), vy: -15, g: 120, c: C('#c4d2e2'), life: 0.2 }); } });
    }
    for (const pd of WX.puddles) if (Math.random() < WX.rain * dt * 3) FX.ripple(pd[0] + rr(-pd[2] * 0.6, pd[2] * 0.6), pd[1] + rr(-pd[3] * 0.4, pd[3] * 0.4));
  }
  if (WX.leaves > 0) {
    WX.lacc += WX.leaves * dt;
    while (WX.lacc >= 1) {
      WX.lacc--;
      P_({ kind: 'leaf', x: rr(14, 92), y: rr(42, 74), vy: rr(8, 14), c: pick(GINKGO), c2: C('#b8861e'), seed: rr(0, 6), life: rr(5, 8), floor: rr(98, 150),
        up: (p, dt) => { if (p.y < p.floor) p.x += Math.sin(p.t * 2 + p.seed) * 12 * dt; } });
    }
  }
}

// ---------- lighting: coloured light pools, banded with ordered dither ----------
function makeLight(amb, lights) {
  const L = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = amb[0], g = amb[1], b = amb[2];
    for (const l of lights) {
      const dx = (x - l.x) / (l.sx || 1), dy = (y - l.y) / (l.sy || 1), d = Math.sqrt(dx * dx + dy * dy) / l.r;
      if (d < 1) { const f = (1 - d) * (1 - d); r += l.c[0] * f; g += l.c[1] * f; b += l.c[2] * f; }
    }
    const q = 5, dd = dith(x, y) - 0.5, i = (y * W + x) * 3;
    L[i] = Math.max(0, Math.round(r * q + dd) / q); L[i + 1] = Math.max(0, Math.round(g * q + dd) / q); L[i + 2] = Math.max(0, Math.round(b * q + dd) / q);
  }
  return L;
}

// ---------- backdrops ----------
const PAL = {
  pav: [C('#cdb894'), C('#c4ad88'), C('#d4c09e')], grout: C('#a28d6b'), wall: C('#ecdcb8'), wall2: C('#dccaa2'),
  trim: C('#2f5d3a'), trim2: C('#4b8a57'), gold: C('#e2b84a'), glass1: C('#a9cbe6'), glass2: C('#5d8db6'), frame: C('#3c4a3f'),
  grass: [C('#6f9c4c'), C('#5f8d40'), C('#80ad59')], grassD: C('#4c7a36'),
};
function win(x, y, wet) {
  rect(x - 1, y - 1, 26, 18, PAL.frame);
  for (let j = 0; j < 16; j++) { let c = mix(PAL.glass1, PAL.glass2, j / 15); if (wet) c = shade(desat(c, 0.5), 0.7); rect(x, y + j, 24, 1, c); }
  rect(x + 11, y, 2, 16, PAL.frame);
  for (let k = 0; k < 5; k++) { pset(x + 2 + k, y + 6 - k, C('#eaf5ff')); pset(x + 14 + k, y + 6 - k, C('#eaf5ff')); }
  rect(x - 2, y + 16, 28, 2, C('#c9b690')); rect(x - 2, y + 17, 28, 1, C('#a99670'));
}
function bgCampus(day) {
  const wet = day === 2;
  for (let y = 44; y < H; y++) for (let x = 0; x < W; x++) {
    const yy = y - 44, row = (yy / 7) | 0, off = (row & 1) * 7, gx = (x + off) % 14, gy = yy % 7; let c;
    if (gx === 0 || gy === 0) c = PAL.grout;
    else { c = PAL.pav[(hash(((x + off) / 14) | 0, row, 1) * 3) | 0]; if (gy === 1) c = shade(c, 1.06); if (hash(x, y, 2) < 0.05) c = shade(c, 0.92); }
    if (wet) c = shade(desat(c, 0.8), 0.84);
    FB[y * W + x] = c;
  }
  ellF(46, 118, 54, 36, (x, y, d) => {
    if (d > 0.82 && hash(x, y, 4) < (d - 0.82) * 6) return;
    let c = PAL.grass[(hash(x >> 1, y, 5) * 3) | 0]; if (hash(x, y, 6) < 0.07) c = PAL.grassD; if (wet) c = shade(c, 0.85);
    pset(x, y, c);
  });
  rect(0, 0, W, 44, PAL.wall);
  for (let x = 0; x < W; x++) for (let y = 6; y < 38; y++) if (hash(x, y, 8) < 0.04) pset(x, y, PAL.wall2);
  for (const px of [46, 92, 128, 192, 236, 282]) rect(px, 6, 1, 32, PAL.wall2);
  rect(0, 0, W, 5, PAL.trim); rect(0, 4, W, 1, shade(PAL.trim, 0.8)); rect(0, 5, W, 1, PAL.trim2);
  rect(0, 38, W, 6, C('#c7b28c')); rect(0, 38, W, 1, C('#b29c76'));
  for (const wx of [8, 52, 96, 200, 244, 288]) win(wx, 12, wet);
  const dx = 145, dy = 18;
  rect(dx - 3, dy - 4, 36, 4, PAL.trim); rect(dx, dy, 30, 26, PAL.frame); rect(dx + 2, dy + 2, 12, 24, C('#2d5560')); rect(dx + 16, dy + 2, 12, 24, C('#2d5560'));
  for (let k = 0; k < 6; k++) { pset(dx + 4 + k, dy + 12 - k, C('#5f8f9a')); pset(dx + 18 + k, dy + 12 - k, C('#5f8f9a')); }
  rect(dx + 12, dy + 12, 1, 5, PAL.gold); rect(dx + 17, dy + 12, 1, 5, PAL.gold);
  // banner
  const msg = ['FESTIVAL IN 5 DAYS', 'FESTIVAL HELPERS WANTED', 'FESTIVAL EVE: RAIN OR SHINE'][day], col = [C('#c8463f'), C('#3f6fb5'), C('#6b6b78')][day];
  const bw = textW(msg) + 14, bx = Math.round(160 - bw / 2), by = 13;
  line(bx, by, bx - 8, 6, C('#5a4a3a')); line(bx + bw - 1, by, bx + bw + 7, 6, C('#5a4a3a'));
  rect(bx, by, bw, 10, col); rect(bx, by + 10, bw, 1, shade(col, 0.7)); for (let i = 2; i < bw; i += 4) pset(bx + i, by + 11, shade(col, 0.7));
  text(msg, bx + 7, by + 2, C('#fff6e6'), { sh: shade(col, 0.6) });
  for (let x = 0; x < W; x++) for (let y = 44; y < 49; y++) if (dith(x, y) < (49 - y) / 6) pmul(x, y, 0.82);
  for (let i = 0; i < 150; i++) {
    const a = hash(i, 1, 95) * 6.283, r = Math.sqrt(hash(i, 2, 95)), lx = 54 + Math.cos(a) * r * 70, ly = 112 + Math.sin(a) * r * 38;
    if (ly < 54) continue;
    const c = GINKGO[(hash(i, 3, 95) * 4) | 0]; pset(lx, ly, wet ? shade(c, 0.72) : c); if (hash(i, 4, 95) < 0.5) pset(lx + 1, ly, wet ? shade(c, 0.6) : shade(c, 0.85));
  }
  drawVending(186, 21, false);
  rect(138, 44, 44, 2, C('#bba985')); rect(134, 46, 52, 3, C('#b19e7a')); rect(134, 48, 52, 1, C('#9d8a66'));
  ellF(54, 104, 30, 8, (x, y) => pmul(x, y, 0.78));
  // bench
  const bx2 = 62, by2 = 92;
  rect(bx2, by2, 24, 2, C('#7a4c30')); rect(bx2, by2 + 4, 24, 3, C('#8f5d3c')); rect(bx2, by2 + 4, 24, 1, C('#a8734d'));
  rect(bx2 + 1, by2 + 2, 1, 2, C('#5a3a26')); rect(bx2 + 22, by2 + 2, 1, 2, C('#5a3a26')); rect(bx2 + 1, by2 + 7, 2, 4, C('#4a3020')); rect(bx2 + 21, by2 + 7, 2, 4, C('#4a3020'));
  // planters
  for (const [x, y] of [[112, 62], [180, 62]]) {
    rect(x, y + 6, 28, 9, C('#b5a892')); rect(x, y + 6, 28, 1, C('#cfc3ad')); rect(x, y + 14, 28, 1, C('#8e826d'));
    ellF(x + 14, y + 5, 15, 6, (px, py) => { const n = hash(px, py, 12); pset(px, py, n < 0.3 ? C('#3f7a3a') : n < 0.8 ? C('#4f8f45') : C('#6aa857')); });
  }
  // canteen stall
  const sx = 236, sy = 48;
  rect(sx + 2, sy + 6, 80, 34, C('#e9e2d1'));
  rect(sx + 3, sy + 11, 78, 18, C('#26402f')); frameR(sx + 3, sy + 11, 78, 18, C('#8a6a45'));
  text('MILK TEA ¥480', sx + 7, sy + 13, C('#f4efe0')); text('KARAAGE ¥450', sx + 7, sy + 21, C('#f2c46b'));
  for (let i = 0; i < 84; i++) { const c = ((i / 6) | 0) % 2 ? C('#f2ebe0') : C('#c94a3f'); rect(sx + i, sy, 1, 8, c); if (i % 6 === 3) pset(sx + i, sy + 8, c); }
  rect(sx, sy + 34, 84, 12, C('#9b6a45')); rect(sx, sy + 34, 84, 2, C('#b8865c')); rect(sx, sy + 45, 84, 1, C('#6e4a30'));
  const cc = [C('#c9a47a'), C('#9a7bbf'), C('#7a5238')];
  for (let i = 0; i < 5; i++) { const cx = sx + 10 + i * 7; rect(cx, sy + 30, 4, 4, cc[i % 3]); rect(cx, sy + 30, 4, 1, WHITE); pset(cx + 2, sy + 28, C('#f07a9a')); pset(cx + 2, sy + 29, C('#f07a9a')); }
  for (let i = 0; i < 84; i++) for (let j = 0; j < 3; j++) if (dith(sx + i, sy + 46 + j) < (3 - j) / 4) pmul(sx + i, sy + 46 + j, 0.8);
  // Kuya Ben's konbini at the gate: flat white light, a coloured stripe over the door
  const gx = KONBINI.x, gy = KONBINI.y;
  rect(gx, gy + 2, 36, 42, C('#eceeea')); rect(gx, gy + 2, 36, 8, C('#f8faf6'));
  text('24H', gx + 10, gy + 3, C('#24756c'));
  rect(gx, gy + 10, 36, 2, C('#2a8f86')); rect(gx, gy + 12, 36, 1, C('#f2c94b')); rect(gx, gy + 13, 36, 1, C('#2a8f86'));
  rect(gx + 2, gy + 16, 20, 20, C('#b9c2c8')); rect(gx + 3, gy + 17, 18, 18, C('#f6fbff'));
  const goods = [C('#c8463f'), C('#3f6fb5'), C('#f2c94b'), C('#5fc46a'), C('#e07a98'), C('#f0a040')];
  for (let r = 0; r < 3; r++) { rect(gx + 3, gy + 22 + r * 6, 18, 1, C('#aab4ba')); for (let i = 0; i < 8; i++) if (hash(i, r, 90) < 0.8) rect(gx + 4 + i * 2, gy + 19 + r * 6, 1, 3, goods[(hash(i, r, 91) * goods.length) | 0]); }
  rect(gx + 23, gy + 16, 12, 26, C('#8e9aa2'));
  rect(gx, gy + 42, 36, 2, C('#b8bcc0'));
  ellF(46, 164, 22, 9, (x, y, d) => { if (dith(x, y) < (1 - d) * (wet ? 0.7 : 0.4)) pblend(x, y, C('#fbfdf6'), 0.35); });
  // fence + open gate
  rect(0, 174, W, 6, C('#2f5d3a')); rect(0, 174, W, 1, C('#4b8a57'));
  for (let x = 0; x < W; x += 12) rect(x, 171, 2, 9, C('#244a2e'));
  rect(44, 172, 48, 8, C('#6e6a66')); rect(44, 172, 48, 1, C('#8e8a86'));
  WX.puddles = [];
  if (wet) for (const pd of [[110, 142, 14, 4], [214, 154, 18, 5], [158, 100, 10, 3], [286, 134, 12, 4], [76, 162, 10, 3]]) {
    WX.puddles.push(pd);
    ellF(pd[0], pd[1], pd[2], pd[3], (x, y, d) => pset(x, y, mix(pget(x, y), d < 0.3 && dith(x, y) < 0.5 ? C('#c9d6e6') : C('#5d6f88'), 0.65)));
  }
}
const TRUNK = { y: 100, draw() { const x = 48, y = 72; rect(x, y, 9, 28, C('#6b4630')); rect(x + 6, y, 3, 28, C('#553522')); rect(x + 1, y, 1, 28, C('#83583c')); rect(x - 2, y + 25, 13, 3, C('#5a3a26')); rect(x + 2, y + 10, 2, 2, C('#4a2e1e')); } };
let CANOPY = null;
function drawCanopy() {
  if (!CANOPY) {
    const w = 100, h = 60, ox = 2, oy = 24, g = new Uint32Array(w * h);
    const blobs = [[52, 58, 24, 20], [28, 64, 17, 14], [76, 62, 18, 15], [40, 44, 16, 13], [64, 44, 15, 12], [52, 35, 12, 9]];
    for (const [bx, by, rx, ry] of blobs) for (let y = by - ry; y <= by + ry; y++) for (let x = bx - rx; x <= bx + rx; x++) {
      const dx = (x - bx) / rx, dy = (y - by) / ry, d = dx * dx + dy * dy;
      if (d > 1 || (d > 0.75 && hash(x, y, 13) < (d - 0.75) * 3)) continue;
      const n = hash(x >> 1, y >> 1, 14), top = dy;
      const c = top < -0.35 ? (n < 0.6 ? C('#f6d652') : C('#ecc342')) : top < 0.3 ? (n < 0.5 ? C('#e0b23a') : C('#d4a12e')) : (n < 0.5 ? C('#b98a26') : C('#9e7420'));
      const ix = x - ox, iy = y - oy; if (ix >= 0 && iy >= 0 && ix < w && iy < h) g[iy * w + ix] = c;
    }
    CANOPY = { g, w, h, ox, oy };
  }
  const K = CANOPY;
  for (let j = 0; j < K.h; j++) { const sw = Math.round(Math.sin(G.time * 1.3 + j * 0.18) * 0.7); for (let i = 0; i < K.w; i++) { const c = K.g[j * K.w + i]; if (c) pset(K.ox + i + sw, K.oy + j, c); } }
}
const LAMP = { y: 152, draw() { const x = 128, y = 152; rect(x - 1, y - 36, 3, 36, C('#2b2d36')); rect(x, y - 36, 1, 36, C('#4a4d5a')); rect(x - 5, y - 40, 11, 4, C('#2b2d36')); rect(x - 4, y - 37, 9, 2, G.lampOn ? C('#ffe7a8') : C('#9aa0aa')); rect(x - 3, y - 1, 7, 2, C('#22242c')); } };
const ORGTABLE = { y: 124, draw() {
  const x = 150, y = 112; rect(x, y, 48, 12, C('#4f9a52')); rect(x, y, 48, 2, C('#6fbf6f')); rect(x, y + 11, 48, 1, C('#2f6a33'));
  textC('JOIN US', x + 24, y + 3, C('#f4f7ee'), { sh: C('#2f6a33') }); rect(x + 4, y - 2, 7, 2, WHITE); rect(x + 36, y - 2, 8, 2, C('#f2d36b'));
  for (let i = 0; i < 48; i++) pmul(x + i, y + 12, 0.75);
  rect(x + 1, y - 30, 1, 30, C('#6a5a48')); rect(x + 46, y - 30, 1, 30, C('#6a5a48'));
  for (let i = 0; i <= 45; i++) pset(x + 1 + i, y - 29 + Math.round(Math.sin(i / 45 * Math.PI) * 3), C('#3a3430'));
  for (let k = 0; k < 5; k++) { const lx = x + 6 + k * 9; drawLantern(lx, y - 27 + Math.round(Math.sin((lx - x - 1) / 45 * Math.PI) * 3), k % 2 ? C('#f4efe4') : C('#d8453a'), 0); }
} };

function bgRoom() {
  // a six-tatami room in his mom's apartment
  for (let y = 0; y < 72; y++) for (let x = 0; x < W; x++) { let c = (x % 16 < 8) ? C('#55617f') : C('#4f5a77'); if (hash(x, y, 20) < 0.03) c = shade(c, 0.92); FB[y * W + x] = c; }
  rect(0, 68, W, 4, C('#d8d0c0')); rect(0, 71, W, 1, C('#9e9584'));
  const MATS = [[0, 72, 80, 40, 1], [80, 72, 40, 80, 0], [120, 72, 80, 40, 1], [200, 72, 120, 40, 1], [0, 112, 80, 40, 1], [120, 112, 80, 40, 1], [200, 112, 120, 40, 1], [0, 152, 120, 28, 1], [120, 152, 200, 28, 1]];
  for (const [mx, my, mw, mh, horiz] of MATS) {
    for (let y = my; y < my + mh; y++) for (let x = mx; x < mx + mw; x++) {
      const k = horiz ? y - my : x - mx; let c = (k & 1) ? C('#b9ae78') : C('#c4ba84'); if (hash(x >> 1, y >> 1, 22) < 0.06) c = shade(c, 0.95);
      FB[y * W + x] = c;
    }
    if (horiz) { rect(mx, my, mw, 2, C('#344236')); rect(mx, my + mh - 2, mw, 2, C('#344236')); } else { rect(mx, my, 2, mh, C('#344236')); rect(mx + mw - 2, my, 2, mh, C('#344236')); }
  }
  // sliding window, rain on the glass
  rect(24, 10, 56, 44, C('#e8e2d4')); rect(27, 13, 50, 38, C('#18203a'));
  for (let i = 0; i < 26; i++) { const x = 28 + Math.floor(hash(i, 1, 30) * 48), y = 34 + Math.floor(hash(i, 2, 30) * 16); pset(x, y, hash(i, 3, 30) < 0.6 ? C('#f2c46b') : C('#9cc0ff')); }
  rect(27, 44, 50, 7, C('#10152a'));
  rect(51, 13, 2, 38, C('#e8e2d4')); rect(49, 13, 1, 38, C('#bdb5a4')); rect(20, 54, 64, 3, C('#cfc6b4'));
  rect(16, 8, 8, 52, C('#7a8fb0')); rect(80, 8, 8, 52, C('#7a8fb0')); for (let y = 8; y < 60; y += 3) { pset(18, y, C('#62789a')); pset(84, y, C('#62789a')); }
  // poster: a game idea, drawn in pixels
  rect(96, 12, 26, 34, C('#f0e6cf')); rect(98, 14, 22, 30, C('#28264a'));
  disc(113, 22, 4, C('#f2c46b')); for (let x = 98; x < 120; x++) { const h = 6 + Math.round(Math.sin(x * 0.5) * 2 + hash(x, 0, 31) * 3); rect(x, 44 - h, 1, h, C('#3d6a4a')); }
  text('LKID', 99, 15, C('#f4efe0'));
  // the Santo Niño on his shelf: gold crown, red cape, a little globe
  rect(177, 33, 17, 2, C('#7a5236')); rect(178, 35, 1, 2, C('#5a3a26')); rect(192, 35, 1, 2, C('#5a3a26'));
  rect(184, 18, 3, 1, C('#f2c94b')); pset(184, 17, C('#f2c94b')); pset(186, 17, C('#f2c94b')); pset(185, 16, C('#f2c94b'));
  rect(184, 19, 3, 3, C('#e8b98c')); rect(183, 22, 5, 1, C('#f4f0e6'));
  for (let j = 0; j < 9; j++) { const hw = 2 + Math.floor(j / 2); rect(185 - hw, 23 + j, hw * 2 + 1, 1, C('#c43a30')); rect(185 - hw, 23 + j, 1, 1, C('#8e2622')); rect(185 + hw, 23 + j, 1, 1, C('#8e2622')); }
  rect(184, 24, 3, 8, C('#f4f0e6')); pset(185, 25, C('#e2b84a')); pset(185, 28, C('#e2b84a'));
  pset(189, 24, C('#e8b98c')); pset(190, 23, C('#f2c94b')); pset(191, 23, C('#5a8ad0')); rect(180, 32, 11, 1, C('#e2b84a'));
  // mirror
  rect(196, 8, 30, 54, C('#7a5236')); rect(198, 10, 26, 50, C('#8fa3b8')); for (let k = 0; k < 8; k++) { pset(201 + k, 22 - k, C('#c9d8e6')); pset(204 + k, 30 - k, C('#c9d8e6')); }
  // desk
  rect(104, 48, 74, 6, C('#8a6040')); rect(104, 48, 74, 1, C('#a87a55')); rect(106, 54, 70, 30, C('#6f4b32')); rect(108, 58, 30, 10, C('#5e3f2a')); pset(122, 62, C('#d8b07a'));
  rect(112, 45, 22, 3, C('#3a3a44')); rect(140, 45, 16, 3, C('#c9a46a')); rect(141, 44, 14, 1, C('#e8d6a8')); line(158, 47, 163, 44, C('#e2b84a'));
  rect(167, 34, 2, 14, C('#2a2a30')); rect(162, 30, 11, 5, C('#3a5a8a')); rect(164, 47, 7, 1, C('#2a2a30'));
  // futon on the floor, folded back a little
  rect(242, 82, 72, 66, C('#efe9dc')); rect(242, 147, 72, 1, C('#c9c0ac')); rect(242, 82, 72, 1, C('#f8f4ea'));
  rect(250, 86, 26, 11, C('#f8f4ec')); rect(250, 96, 26, 1, C('#d0c8b6'));
  rect(242, 104, 72, 44, C('#3f5f9a')); for (let x = 246; x < 312; x += 9) rect(x, 106, 1, 40, C('#36528a')); rect(242, 104, 72, 3, C('#5577b5')); rect(242, 147, 72, 1, C('#2b4170'));
  // zabuton cushion where the phone lies
  rect(134, 130, 36, 22, C('#8a3f3f')); rect(134, 130, 36, 1, C('#a85454')); rect(134, 151, 36, 1, C('#6a2e2e')); pset(151, 140, C('#c9a06a')); pset(152, 141, C('#c9a06a'));
}

// ---------- reworld props: konbini, vending machines, lanterns, umbrellas, Lyn's, the crossing, the train ----------
const KONBINI = { x: 2, y: 132 };
function drawKonbiniDoor(k) {
  const x = KONBINI.x + 24, y = KONBINI.y + 17, o = Math.round(k * 5);
  rect(x, y, 10, 24, C('#fffbea'));
  for (const [px, dir] of [[x, -1], [x + 5, 1]]) { const dx = px + dir * o; clip(x, y, 10, 24); rect(dx, y, 5, 24, C('#cfe4ef')); rect(dx, y, 1, 24, C('#8e9aa2')); pset(dx + 2, y + 6, WHITE); pset(dx + 3, y + 5, WHITE); clip(); }
  rect(x - 1, y + 24, 12, 1, C('#8e9aa2'));
}
function drawVending(x, y, lit) {
  rect(x, y, 12, 24, C('#e4e8ee')); frameR(x, y, 12, 24, C('#7f8896'));
  rect(x + 1, y + 1, 10, 3, C('#c8463f'));
  rect(x + 1, y + 5, 10, 10, lit ? C('#fbfbf0') : C('#dfe6ee'));
  const cans = [C('#c8463f'), C('#3f6fb5'), C('#5fc46a'), C('#f0a040'), C('#8d63b8'), C('#d9a83a'), C('#2a2433')];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) { rect(x + 2 + i * 2, y + 6 + r * 5, 1, 3, cans[(i * 3 + r * 5 + (x >> 2)) % cans.length]); pset(x + 2 + i * 2, y + 9 + r * 5, C('#4f8fe0')); }
  rect(x + 2, y + 16, 8, 1, C('#55606e')); rect(x + 8, y + 15, 2, 2, C('#2b2d36'));
  rect(x + 2, y + 19, 8, 3, C('#1d1f27'));
}
function drawLantern(x, y, c, glow) {
  x = Math.round(x); y = Math.round(y);
  pset(x + 1, y - 1, C('#2a2226')); rect(x, y, 4, 1, C('#2a2226')); rect(x - 1, y + 1, 6, 4, c); rect(x, y + 5, 4, 1, C('#2a2226'));
  rect(x - 1, y + 2, 6, 1, shade(c, 0.85)); rect(x - 1, y + 4, 6, 1, shade(c, 0.85));
  if (glow > 0) ellF(x + 1.5, y + 3, 7, 6, (px, py, d) => { if (d > 0.3 && dith(px, py) < (1 - d) * glow) pblend(px, py, C('#ffd9a0'), 0.35); });
}
// clear konbini umbrella: a see-through dome above the head, a few drops beading on it
function drawUmbrella(x, y, seed) {
  x = Math.round(x); y = Math.round(y); const cy = y - 25, t = G.time;
  ellF(x + 1, cy, 12, 6, (px, py, d) => { if (py > cy) return; pblend(px, py, C('#d4e4f2'), d > 0.7 ? 0.6 : 0.32); });
  for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI; pblend(x + 1 + Math.cos(a) * 12, cy - Math.sin(a) * 6, C('#f6fbff'), 0.9); }
  for (let i = -11; i <= 13; i++) { pblend(x + i, cy, C('#ffffff'), 0.85); pblend(x + i, cy + 1, C('#2a3440'), 0.22); }
  for (const k of [-6, 1, 8]) line(x + 1, cy - 5, x + k, cy, C('#e6eef6'));
  rect(x + 5, cy + 1, 1, 21, C('#b8c0cc'));
  for (let i = 0; i < 3; i++) { const ph = (t * 0.7 + i * 0.37 + (seed || 0) * 0.13) % 1, ang = Math.PI * (0.15 + ph * 0.7) * (i % 2 ? 1 : -1); pset(x + 1 + Math.sin(ang) * 11, cy - Math.cos(ang) * 5.5, C('#ffffff')); }
}
// a five-point parol: slow colour cycle, a soft glow, two short tails
const STAR = (() => { const pts = []; for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) { const a = Math.atan2(y, x) + Math.PI / 2, r = Math.hypot(x, y), k = Math.abs(((a / (2 * Math.PI / 5)) % 1 + 1) % 1 - 0.5) * 2, edge = 2.6 + (6.6 - 2.6) * Math.pow(k, 1.6); if (r <= edge) pts.push(x, y, r / edge); } return pts; })();
function drawParol(cx, cy) {
  const cols = [C('#ff5a5a'), C('#ffd36b'), C('#7ae07a'), C('#6ab8ff'), C('#ff8ad0')], t = G.time * 0.35, i = Math.floor(t) % cols.length, c = mix(cols[i], cols[(i + 1) % cols.length], t % 1);
  ellF(cx, cy, 13, 13, (x, y, d) => { if (dith(x, y) < (1 - d) * 0.55) pblend(x, y, c, 0.3); });
  for (let k = 0; k < STAR.length; k += 3) pset(cx + STAR[k], cy + STAR[k + 1], STAR[k + 2] < 0.55 ? mix(c, WHITE, 0.55) : c);
  for (const dx of [-2, 2]) for (let j = 0; j < 6; j++) pset(cx + dx + Math.round(Math.sin(G.time * 2 + j * 0.6 + dx) * 0.6), cy + 7 + j, j % 2 ? C('#ffd36b') : c);
}
// noren over Lyn's door: two cloth panels that sway, more when someone walks by or a train goes over
function drawNoren(x, y, amp) {
  for (let p = 0; p < 2; p++) for (let r = 0; r < 15; r++) {
    const off = Math.round(Math.sin(G.time * 2.1 + p * 0.8) * amp * Math.pow(r / 14, 1.4)), px = x + p * 10 + off;
    rect(px, y + r, 9, 1, r === 0 ? C('#1e2a52') : C('#2c3d73'));
    if (r >= 5 && r <= 8) rect(px + 3, y + r, 3, 1, (r === 5 || r === 8) ? C('#2c3d73') : C('#f2ead8'));
    if (r === 14) for (let i = 0; i < 9; i += 2) pset(px + i, y + 15, C('#1e2a52'));
  }
  rect(x - 1, y - 1, 21, 1, C('#6a4a30'));
}
// level crossing on the other line: two red lamps blinking in turn, a striped barrier
function drawCrossing(on, down) {
  const lit = on ? Math.floor(G.time / 0.42) % 2 : -1;
  for (const [i, lx] of [[0, 58], [1, 68]]) {
    disc(lx, 49, 3, C('#15131c')); disc(lx, 49, 2, i === lit ? C('#ff3a2a') : C('#4a1a1a'));
    if (i === lit) ellF(lx, 49, 9, 9, (x, y, d) => { if (d > 0.15 && dith(x, y) < (1 - d) * 0.8) pblend(x, y, C('#ff4a3a'), 0.4); });
  }
  const ax = 66, len = 72;
  for (let k = 0; k < len; k++) { const c = (k >> 2) & 1 ? C('#1d1a20') : C('#f2c94b'); if (down) rect(ax, 76 + k, 2, 1, c); else if (k < 44) rect(ax, 70 - k, 2, 1, c); }
}
// freight train on the overpass, moving right to left: a locomotive and a run of containers
function drawTrain(x0, cars) {
  const r = (G.time * 30) | 0; let x = Math.round(x0);
  rect(x + 2, 13, 26, 12, C('#5a2a2e')); rect(x, 15, 4, 10, C('#5a2a2e')); rect(x + 2, 13, 26, 1, C('#8a4448')); rect(x + 3, 16, 6, 4, C('#f2e2a8')); rect(x + 12, 19, 14, 1, C('#d8c06a'));
  ellF(x - 6, 21, 10, 4, (px, py, d) => { if (dith(px, py) < (1 - d) * 0.7) pblend(px, py, C('#fff2c2'), 0.5); }); pset(x, 21, WHITE);
  x += 30;
  const pal = [C('#3a5a8a'), C('#8a6a3a'), C('#4a6a4a'), C('#7a3a3a'), C('#55585f')];
  for (let i = 0; i < cars; i++) {
    const c = pal[(i * 2 + 1) % pal.length]; rect(x, 14, 30, 11, c); rect(x, 14, 30, 1, mix(c, WHITE, 0.25));
    for (let k = 3; k < 30; k += 5) rect(x + k, 15, 1, 9, shade(c, 0.78));
    rect(x - 2, 22, 2, 1, C('#16171d')); x += 32;
  }
  if (r % 2) pset(x0 + 14, 25, C('#ff9a3a'));
}
function bgStreet(open) {
  for (let y = 0; y < 62; y++) rect(0, y, W, 1, mix(C('#0c1126'), C('#2a2448'), y / 62));
  for (let i = 0; i < 46; i++) pset(hash(i, 1, 40) * W, hash(i, 2, 40) * 34, hash(i, 3, 40) < 0.3 ? C('#fff3c2') : C('#8f9ac0'));
  let x = -6, k = 0;
  while (x < W) {
    const w = 18 + Math.floor(hash(k, 1, 41) * 34), h = 16 + Math.floor(hash(k, 2, 41) * 34);
    rect(x, 62 - h, w, h, C('#151829')); rect(x, 62 - h, w, 1, C('#22263c'));
    for (let wy = 62 - h + 4; wy < 58; wy += 6) for (let wx = x + 3; wx < x + w - 3; wx += 5) if (hash(wx, wy, 42) < 0.28) rect(wx, wy, 2, 2, hash(wx, wy, 43) < 0.7 ? C('#f2c46b') : C('#9cc0ff'));
    if (hash(k, 3, 41) < 0.35) { rect(x + 4, 62 - h - 6, 8, 6, C('#1d2136')); rect(x + 6, 62 - h - 2, 1, 2, C('#151829')); }
    x += w + 1; k++;
  }
  // the elevated line: overhead wire and poles, parapet, deck, two pillars. Lyn's sits underneath.
  for (const px of [30, 110, 190, 270]) { rect(px, 9, 1, 16, C('#4a4e5c')); rect(px - 5, 11, 11, 1, C('#4a4e5c')); }
  for (let xx = 0; xx < W; xx++) pset(xx, Math.round(12 + 2 * Math.sin(Math.PI * (((xx - 30) % 80 + 80) % 80) / 80)), C('#07080f'));
  rect(0, 25, W, 3, C('#4a4e5c')); rect(0, 25, W, 1, C('#6a7080'));
  rect(0, 28, W, 11, C('#383c48')); rect(0, 28, W, 1, C('#555a6a')); rect(0, 38, W, 1, C('#1d1f27'));
  for (let xx = 8; xx < W; xx += 22) rect(xx, 29, 1, 9, C('#24262f'));
  for (let xx = 0; xx < W; xx++) for (let y = 39; y < 44; y++) if (dith(xx, y) < (44 - y) / 6) pmul(xx, y, 0.7);
  rect(0, 62, W, 18, C('#3b3f4f')); for (let xx = 0; xx < W; xx += 24) rect(xx, 62, 1, 18, C('#33374a')); rect(0, 78, W, 3, C('#565b6c')); rect(0, 80, W, 1, C('#2a2d3a'));
  for (let y = 81; y < H; y++) for (let xx = 0; xx < W; xx++) FB[y * W + xx] = hash(xx, y, 44) < 0.08 ? C('#30323e') : C('#24262f');
  for (let xx = 8; xx < W; xx += 26) if (xx < 34 || xx > 60) rect(xx, 158, 13, 2, C('#a8903a'));
  // the other line crosses at street level on the left: concrete panel, two rails, the signal post
  rect(36, 62, 24, H - 62, C('#4a4852')); for (let y = 62; y < H; y += 6) rect(36, y, 24, 1, C('#403e48'));
  for (const rx of [41, 53]) { rect(rx, 62, 2, H - 62, C('#8e8a92')); rect(rx + 2, 62, 1, H - 62, C('#2a2830')); }
  rect(62, 36, 2, 44, C('#d8d8dc')); rect(63, 36, 1, 44, C('#9a9aa2'));
  for (let i = 0; i < 9; i++) { const c = (i >> 1) & 1 ? C('#1d1a20') : C('#f2c94b'); pset(59 + i, 33 + i, c); pset(60 + i, 33 + i, c); pset(67 - i, 33 + i, c); pset(66 - i, 33 + i, c); }
  rect(55, 45, 17, 2, C('#15131c')); rect(64, 70, 4, 7, C('#d8d8dc')); rect(64, 72, 4, 2, C('#1d1a20'));
  drawVending(98, 56, true);
  // Lyn's: built into the arch under the tracks
  const sx = 196;
  rect(186, 39, 10, 65, C('#40444f')); rect(186, 39, 2, 65, C('#575c6b')); rect(296, 39, 10, 65, C('#40444f')); rect(296, 39, 2, 65, C('#575c6b'));
  rect(sx, 39, 100, 65, C('#3a2f2a'));
  rect(sx + 2, 42, 68, 19, open ? C('#f2ead8') : C('#9a9488')); frameR(sx + 2, 42, 68, 19, C('#8a5a38'));
  textC('LUGAW · GOTO', sx + 36, 45, open ? C('#b8322c') : C('#6a3a34')); textC("Lyn's", sx + 36, 52, open ? C('#6a4a3a') : C('#4a3a32'));
  if (open) {
    rect(sx + 4, 74, 18, 10, C('#9aa3ad')); rect(sx + 2, 73, 22, 2, C('#c9d0d8')); rect(sx + 18, 75, 2, 9, C('#7d8690'));
    rect(sx + 26, 77, 14, 7, C('#9aa3ad')); rect(sx + 25, 76, 16, 2, C('#c9d0d8'));
    rect(sx, 84, 58, 20, C('#8a5a38')); rect(sx, 84, 58, 2, C('#a8744c')); rect(sx, 103, 58, 1, C('#5a3a24'));
    line(sx + 30, 61, sx + 30, 65, C('#111')); rect(sx + 29, 65, 3, 3, C('#fff0b8'));
    rect(sx + 58, 63, 17, 19, C('#6a4a30')); rect(sx + 59, 64, 15, 17, C('#4a2a22'));
    rect(sx + 78, 62, 20, 42, C('#d89a5a')); for (let y = 62; y < 104; y++) rect(sx + 78, y, 20, 1, mix(C('#c07a42'), C('#f2c27a'), (y - 62) / 42));
    rect(sx + 77, 61, 1, 43, C('#6a4a30')); rect(sx + 98, 61, 1, 43, C('#6a4a30'));
  } else {
    rect(sx, 62, 100, 42, C('#2f4f7a')); for (let y = 63; y < 104; y += 3) rect(sx, y, 100, 1, C('#284468')); rect(sx, 62, 100, 2, C('#3d6194'));
    rect(sx + 44, 98, 12, 2, C('#1d2a40'));
  }
  for (const [x2, y2] of [[214, 118], [244, 120]]) { rect(x2, y2, 9, 2, C('#c43a3a')); rect(x2 + 1, y2 + 2, 1, 5, C('#9a2a2a')); rect(x2 + 7, y2 + 2, 1, 5, C('#9a2a2a')); rect(x2, y2, 9, 1, C('#e05a5a')); }
  // the stall cat
  const cx = 174, cy = 100; rect(cx, cy, 5, 4, C('#2a2226')); rect(cx + 4, cy - 2, 3, 3, C('#2a2226')); pset(cx + 4, cy - 3, C('#2a2226')); pset(cx + 6, cy - 3, C('#2a2226')); pset(cx + 6, cy - 1, C('#e8c547'));
  WX.puddles = [];
  for (const pd of [[120, 136, 22, 5], [92, 162, 14, 3], [262, 150, 16, 4]]) {
    WX.puddles.push(pd);
    ellF(pd[0], pd[1], pd[2], pd[3], (x2, y2) => pset(x2, y2, mix(pget(x2, y2), C('#3b4766'), 0.7)));
    if (Math.abs(pd[0] - 142) < 40) for (let k2 = -6; k2 < 6; k2++) if (Math.abs(k2) < pd[2] - 4) rect(140 + k2 + (pd[0] - 142) * 0.3, pd[1] - 1, 1, 2, C('#c9a060'));
  }
}
// the festival committee's circle room on Festival Eve
function bgCircle() {
  for (let y = 0; y < 76; y++) rect(0, y, W, 1, mix(C('#66746e'), C('#58655f'), y / 76));
  rect(0, 72, W, 4, C('#3e4844')); rect(0, 75, W, 1, C('#2c3430'));
  for (let y = 76; y < H; y++) { const row = ((y - 76) / 9) | 0; for (let x = 0; x < W; x++) { const gx = (x + row * 37) % 52; let c = row & 1 ? C('#8a6a48') : C('#83633f'); if (gx === 0 || (y - 76) % 9 === 0) c = C('#5e452c'); FB[y * W + x] = c; } }
  // schedule board
  rect(18, 14, 96, 46, C('#e8ecee')); frameR(17, 13, 98, 48, C('#9aa3ad'));
  text('GAKUSAI', 24, 17, C('#c8463f'));
  for (let i = 0; i < 3; i++) { rect(24, 29 + i * 7, 18, 1, C('#5a6270')); rect(46, 29 + i * 7, 40 + ((i * 13) % 24), 1, C('#8a93a0')); }
  text('FRI 7PM', 30, 48, C('#2f3f7a')); ellF(49, 51, 25, 7, (x, y, d) => { if (d > 0.8) pset(x, y, C('#c8463f')); });
  // happi coats on hooks
  for (let i = 0; i < 4; i++) {
    const hx = 132 + i * 20; rect(hx + 6, 14, 2, 2, C('#2a2a30'));
    rect(hx, 16, 14, 24, C('#2f3f7a')); rect(hx - 3, 16, 3, 12, C('#2f3f7a')); rect(hx + 14, 16, 3, 12, C('#2f3f7a'));
    for (let j = 0; j < 7; j++) { pset(hx + 3 + Math.floor(j / 2), 16 + j, C('#f4f0e6')); pset(hx + 10 - Math.floor(j / 2), 16 + j, C('#f4f0e6')); }
    rect(hx + 6, 22, 2, 18, C('#f4f0e6')); rect(hx, 38, 14, 2, C('#f4f0e6'));
  }
  // window: rain at night
  rect(230, 12, 70, 42, C('#d8d2c4')); rect(233, 15, 64, 36, C('#141a30')); rect(264, 15, 2, 36, C('#d8d2c4'));
  // folding chairs, stacked against the wall
  for (let i = 0; i < 6; i++) { const cx = 238 + i * 3, cy = 80 + i; rect(cx, cy, 14, 2, C('#7a8290')); rect(cx, cy, 2, 30, C('#5a6270')); rect(cx + 12, cy, 2, 30, C('#5a6270')); }
  // taiko on its stand
  rect(32, 118, 3, 18, C('#4a3020')); rect(58, 118, 3, 18, C('#4a3020'));
  ellF(46, 112, 16, 13, (x, y, d) => pset(x, y, d > 0.8 ? C('#4a2418') : C('#7a3a24')));
  ellF(46, 112, 11, 12, (x, y) => { if (x < 40) pset(x, y, C('#e8dcc0')); });
  for (let j = -10; j <= 10; j += 4) pset(36, 112 + j, C('#2a1a14'));
  // folding table
  rect(120, 108, 80, 8, C('#c9ced6')); rect(120, 108, 80, 1, C('#e4e8ee')); rect(124, 116, 2, 16, C('#7a8290')); rect(194, 116, 2, 16, C('#7a8290'));
  for (let i = 0; i < 5; i++) rect(126 + i * 14, 104, 8, 4, i % 2 ? C('#f4efe4') : C('#d8453a'));
}
const STREETLAMP = { y: 120, draw() { const x = 150; rect(x, 24, 3, 96, C('#2b2d36')); rect(x + 1, 24, 1, 96, C('#40434f')); rect(x - 10, 22, 13, 3, C('#2b2d36')); rect(x - 13, 24, 8, 3, C('#3a3d48')); rect(x - 12, 27, 6, 1, C('#ffd58a')); rect(x - 2, 118, 7, 2, C('#1d1f27')); } };
