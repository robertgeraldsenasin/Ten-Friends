'use strict';
// ============================================================
//  CORE: framebuffer, colour, primitives, bitmap font, input, synth audio
//  Every pixel on screen is written into FB by code. No images, no fonts.
// ============================================================
const W = 320, H = 180;
const cv = document.getElementById('screen');
const ctx = cv.getContext('2d', { alpha: false });
const IMG = ctx.createImageData(W, H);
const FB = new Uint32Array(IMG.data.buffer);
const G = { time: 0 };

// ---------- colour (packed ABGR, little-endian) ----------
function rgb(r, g, b) {
  r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; b = b < 0 ? 0 : b > 255 ? 255 : b;
  return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
}
function C(h) { const n = parseInt(h.slice(1), 16); return rgb(n >> 16, (n >> 8) & 255, n & 255); }
const cR = c => c & 255, cG = c => (c >>> 8) & 255, cB = c => (c >>> 16) & 255;
function mix(a, b, t) { if (t <= 0) return a; if (t >= 1) return b; return rgb(cR(a) + (cR(b) - cR(a)) * t, cG(a) + (cG(b) - cG(a)) * t, cB(a) + (cB(b) - cB(a)) * t); }
function shade(c, f) { return rgb(cR(c) * f, cG(c) * f, cB(c) * f); }
function lum(c) { return (cR(c) * 77 + cG(c) * 150 + cB(c) * 29) >> 8; }
function desat(c, s) { if (s >= 1) return c; const l = lum(c); return rgb(l + (cR(c) - l) * s, l + (cG(c) - l) * s, l + (cB(c) - l) * s); }
const BLACK = C('#000000'), WHITE = C('#ffffff'), INK = C('#1d1424');

// ---------- primitives ----------
let CX0 = 0, CY0 = 0, CX1 = W, CY1 = H;
function clip(x, y, w, h) {
  if (x === undefined) { CX0 = 0; CY0 = 0; CX1 = W; CY1 = H; return; }
  CX0 = Math.max(0, Math.floor(x)); CY0 = Math.max(0, Math.floor(y)); CX1 = Math.min(W, Math.floor(x + w)); CY1 = Math.min(H, Math.floor(y + h));
}
function pset(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x < CX0 || y < CY0 || x >= CX1 || y >= CY1) return; FB[y * W + x] = c; }
function pget(x, y) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= W || y >= H) return BLACK; return FB[y * W + x]; }
function pblend(x, y, c, a) { x = Math.floor(x); y = Math.floor(y); if (x < CX0 || y < CY0 || x >= CX1 || y >= CY1) return; const i = y * W + x; FB[i] = mix(FB[i], c, a); }
function pmul(x, y, f) { x = Math.floor(x); y = Math.floor(y); if (x < CX0 || y < CY0 || x >= CX1 || y >= CY1) return; const i = y * W + x; FB[i] = shade(FB[i], f); }
function rect(x, y, w, h, c) {
  x = Math.floor(x); y = Math.floor(y); w = Math.floor(w); h = Math.floor(h);
  const x0 = Math.max(CX0, x), y0 = Math.max(CY0, y), x1 = Math.min(CX1, x + w), y1 = Math.min(CY1, y + h);
  if (x1 <= x0) return;
  for (let j = y0; j < y1; j++) FB.fill(c, j * W + x0, j * W + x1);
}
function rectFn(x, y, w, h, fn) {
  x = Math.floor(x); y = Math.floor(y);
  const x0 = Math.max(CX0, x), y0 = Math.max(CY0, y), x1 = Math.min(CX1, x + w), y1 = Math.min(CY1, y + h);
  for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const k = j * W + i; FB[k] = fn(FB[k], i, j); }
}
function rectA(x, y, w, h, c, a) { rectFn(x, y, w, h, v => mix(v, c, a)); }
function rectMul(x, y, w, h, f) { rectFn(x, y, w, h, v => shade(v, f)); }
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function dith(x, y) { return (BAY[((y & 3) << 2) | (x & 3)] + 0.5) / 16; }
function rectD(x, y, w, h, c, d) { rectFn(x, y, w, h, (v, i, j) => dith(i, j) < d ? c : v); }
function frameR(x, y, w, h, c) { rect(x, y, w, 1, c); rect(x, y + h - 1, w, 1, c); rect(x, y, 1, h, c); rect(x + w - 1, y, 1, h, c); }
function ellF(cx, cy, rx, ry, fn) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy;
    if (d <= 1) fn(x, y, d);
  }
}
function disc(cx, cy, r, c) { ellF(cx, cy, r, r, (x, y) => pset(x, y, c)); }
function line(x0, y0, x1, y1, c) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (let n = 0; n < 500; n++) { pset(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
function hash(x, y, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 7, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const rr = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------- bitmap font (hand-drawn 5x7, lowercase with descenders) ----------
const GL = {
  A: '.###./#...#/#...#/#####/#...#/#...#/#...#', B: '####./#...#/#...#/####./#...#/#...#/####.',
  C: '.###./#...#/#..../#..../#..../#...#/.###.', D: '####./#...#/#...#/#...#/#...#/#...#/####.',
  E: '#####/#..../#..../####./#..../#..../#####', F: '#####/#..../#..../####./#..../#..../#....',
  G: '.###./#...#/#..../#.###/#...#/#...#/.####', H: '#...#/#...#/#...#/#####/#...#/#...#/#...#',
  I: '###/.#./.#./.#./.#./.#./###', J: '..###/...#./...#./...#./...#./#..#./.##..',
  K: '#...#/#..#./#.#../##.../#.#../#..#./#...#', L: '#..../#..../#..../#..../#..../#..../#####',
  M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', N: '#...#/#...#/##..#/#.#.#/#..##/#...#/#...#',
  O: '.###./#...#/#...#/#...#/#...#/#...#/.###.', P: '####./#...#/#...#/####./#..../#..../#....',
  Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#', R: '####./#...#/#...#/####./#.#../#..#./#...#',
  S: '.####/#..../#..../.###./....#/....#/####.', T: '#####/..#../..#../..#../..#../..#../..#..',
  U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.', V: '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
  W: '#...#/#...#/#...#/#.#.#/#.#.#/#.#.#/.#.#.', X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  Y: '#...#/#...#/.#.#./..#../..#../..#../..#..', Z: '#####/....#/...#./..#../.#.../#..../#####',
  a: '...../...../.###./....#/.####/#...#/.####', b: '#..../#..../####./#...#/#...#/#...#/####.',
  c: '..../..../.###/#.../#.../#.../.###', d: '....#/....#/.####/#...#/#...#/#...#/.####',
  e: '...../...../.###./#...#/#####/#..../.###.', f: '..##/.#../####/.#../.#../.#../.#..',
  g: '...../...../.####/#...#/#...#/#...#/.####/....#/.###.', h: '#..../#..../####./#...#/#...#/#...#/#...#',
  i: '#/./#/#/#/#/#', j: '..#/.../..#/..#/..#/..#/..#/#.#/.#.',
  k: '#.../#.../#..#/#.#./##../#.#./#..#', l: '#./#./#./#./#./#./.#',
  m: '...../...../##.#./#.#.#/#.#.#/#.#.#/#.#.#', n: '...../...../####./#...#/#...#/#...#/#...#',
  o: '...../...../.###./#...#/#...#/#...#/.###.', p: '...../...../####./#...#/#...#/#...#/####./#..../#....',
  q: '...../...../.####/#...#/#...#/#...#/.####/....#/....#', r: '..../..../#.##/##../#.../#.../#...',
  s: '..../..../.###/#.../.##./...#/###.', t: '.#./.#./###/.#./.#./.#./..#',
  u: '...../...../#...#/#...#/#...#/#...#/.####', v: '...../...../#...#/#...#/#...#/.#.#./..#..',
  w: '...../...../#...#/#...#/#.#.#/#.#.#/.#.#.', x: '...../...../#...#/.#.#./..#../.#.#./#...#',
  y: '...../...../#...#/#...#/#...#/#...#/.####/....#/.###.', z: '...../...../#####/...#./..#../.#.../#####',
  '0': '.###./#...#/#..##/#.#.#/##..#/#...#/.###.', '1': '.#./##./.#./.#./.#./.#./###',
  '2': '.###./#...#/....#/...#./..#../.#.../#####', '3': '####./....#/....#/.###./....#/....#/####.',
  '4': '...#./..##./.#.#./#..#./#####/...#./...#.', '5': '#####/#..../####./....#/....#/#...#/.###.',
  '6': '.###./#..../#..../####./#...#/#...#/.###.', '7': '#####/....#/...#./..#../.#.../.#.../.#...',
  '8': '.###./#...#/#...#/.###./#...#/#...#/.###.', '9': '.###./#...#/#...#/.####/....#/....#/.###.',
  '.': '././././././#', ',': '../../../../../.#/.#/#.', '!': '#/#/#/#/#/./#',
  '?': '.###./#...#/....#/...#./..#../...../..#..', "'": '#/#', '"': '#.#/#.#',
  ':': '././#/./././#', ';': '../../.#/../../.#/.#/#.', '-': '.../.../.../###', '+': '.../.../.#./###/.#.',
  '/': '..#/..#/.#./.#./.#./#../#..', '(': '.#/#./#./#./#./#./.#', ')': '#./.#/.#/.#/.#/.#/#.',
  '@': '.###./#...#/#.###/#.#.#/#.###/#..../.###.', '#': '.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.',
  '%': '##..#/##.#./...#./..#../.#.../.#.##/#..##', '&': '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#',
  '*': '.../#.#/.#./#.#', '_': '...../...../...../...../...../...../#####', '=': '.../.../###/.../###',
  '<': '.../..#/.#./#../.#./..#', '>': '.../#../.#./..#/.#./#..',
  '¥': '#...#/.#.#./..#../#####/..#../#####/..#..', 'Ō': '#####/...../.###./#...#/#...#/#...#/.###.', '♥': '...../.#.#./#####/#####/.###./..#..',
  '[': '##/#./#./#./#./#./##', ']': '##/.#/.#/.#/.#/.#/##', '·': './././#', '~': '...../...../.#..#/#.##.',
};
const FONT = {};
for (const k in GL) {
  const rows = GL[k].split('/'); const w = Math.max(...rows.map(r => r.length)); const px = [];
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === '#') px.push(x, y); });
  FONT[k] = { w, px };
}
FONT[' '] = { w: 2, px: [] };
const SCR = 'ABCDEFGHJKLMNOPRSTUVWXYZ#%&@?';
function gl(ch) { return FONT[ch] || FONT['?']; }
function textW(s, sc = 1) { let w = 0; for (const ch of s) w += (gl(ch).w + 1) * sc; return Math.max(0, w - sc); }
function text(s, x, y, c, o) {
  o = o || {}; const sc = o.scale || 1; let cx = Math.floor(x), i = 0; const tq = Math.floor(G.time * (G.calm ? 3 : 12));
  for (const ch of s) {
    if (o.max !== undefined && i >= o.max) break;
    let g = gl(ch), ox = 0, oy = 0;
    if (o.wave) oy = Math.round(Math.sin(G.time * 6 + i * 0.6) * o.wave);
    if (o.shake) { ox = Math.round((hash(i, tq, 5) - 0.5) * 2 * o.shake); oy += Math.round((hash(i, tq, 9) - 0.5) * 2 * o.shake); }
    if (o.scramble && ch !== ' ' && hash(i, tq, o.seed || 3) < o.scramble) g = gl(SCR[Math.floor(hash(i, tq, 11) * SCR.length)]);
    const col = o.colors ? o.colors[i % o.colors.length] : c;
    for (let k = 0; k < g.px.length; k += 2) {
      const px = cx + ox + g.px[k] * sc, py = Math.floor(y) + oy + g.px[k + 1] * sc;
      if (o.dis && hash(px, py, tq) < o.dis) continue;
      if (o.sh !== undefined) rect(px + sc, py + sc, sc, sc, o.sh);
      rect(px, py, sc, sc, col);
    }
    cx += (g.w + 1) * sc; i++;
  }
  return cx - x;
}
function textC(s, cx, y, c, o) { const sc = (o && o.scale) || 1; return text(s, Math.round(cx - textW(s, sc) / 2), y, c, o); }
function wrap(s, maxW) {
  const out = [];
  for (const para of s.split('\n')) {
    let cur = '';
    for (const w of para.split(' ')) { const t = cur ? cur + ' ' + w : w; if (cur && textW(t) > maxW) { out.push(cur); cur = w; } else cur = t; }
    out.push(cur);
  }
  return out;
}

// ---------- input ----------
const KEYS = {}, PRESS = {};
const KMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'a', KeyE: 'a', KeyZ: 'a', Enter: 'a', KeyM: 'mute', KeyF: 'f', Escape: 'esc', KeyX: 'xray', KeyR: 'calm',
};
function kdown(k) {
  if (!KEYS[k]) PRESS[k] = true; KEYS[k] = true; audioInit();
  if (k === 'mute') { AU.muted = !AU.muted; if (AU.master) AU.master.gain.value = AU.muted ? 0 : AU.vol; }
}
function kup(k) { KEYS[k] = false; }
addEventListener('keydown', e => { const k = KMAP[e.code]; if (!k) return; e.preventDefault(); if (e.repeat) return; kdown(k); });
addEventListener('keyup', e => { const k = KMAP[e.code]; if (!k) return; e.preventDefault(); kup(k); });
addEventListener('blur', () => { for (const k in KEYS) KEYS[k] = false; });
function hit(k) { if (PRESS[k]) { PRESS[k] = false; return true; } return false; }

// ---------- synth audio ----------
const AU = { ctx: null, master: null, muted: false, vol: 0.5, rainGain: null, noise: null };
function audioInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    AU.ctx = new A(); AU.master = AU.ctx.createGain(); AU.master.gain.value = AU.muted ? 0 : AU.vol; AU.master.connect(AU.ctx.destination);
    const len = AU.ctx.sampleRate * 2, nb = AU.ctx.createBuffer(1, len, AU.ctx.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    AU.noise = nb;
    const src = AU.ctx.createBufferSource(); src.buffer = nb; src.loop = true;
    const f = AU.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1300;
    const g = AU.ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(AU.master); src.start(); AU.rainGain = g;
  } catch (e) { AU.ctx = null; }
}
function tone(f, d, type = 'square', v = 0.05, slide = 0, delay = 0) {
  const A = AU.ctx; if (!A || AU.muted) return;
  const t = A.currentTime + Math.max(0, delay), o = A.createOscillator(), g = A.createGain();
  o.type = type; o.frequency.setValueAtTime(Math.max(20, f), t);
  if (slide) o.frequency.linearRampToValueAtTime(Math.max(20, f + slide), t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + d + 0.03);
}
function noiseHit(d, v = 0.05, freq = 2000, delay = 0) {
  const A = AU.ctx; if (!A || !AU.noise || AU.muted) return;
  const t = A.currentTime + delay, s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
  s.buffer = AU.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(f); f.connect(g); g.connect(AU.master); s.start(t, Math.random()); s.stop(t + d + 0.02);
}
const SFX = {
  blip: (p = 1) => tone(210 * p * (0.94 + Math.random() * 0.12), 0.04, 'square', 0.022),
  select: () => tone(660, 0.05, 'square', 0.03),
  move: () => tone(440, 0.03, 'square', 0.02),
  chime: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.05, 0, i * 0.06)),
  sour: () => [523, 494, 466, 415].forEach((f, i) => tone(f * 0.5, 0.32, 'triangle', 0.045, -12, i * 0.13)),
  hit: () => tone(880, 0.07, 'square', 0.03, 220),
  miss: () => tone(140, 0.14, 'sawtooth', 0.04, -60),
  coin: () => { tone(988, 0.05, 'square', 0.03); tone(1319, 0.14, 'square', 0.03, 0, 0.05); },
  pay: () => { tone(1319, 0.05, 'square', 0.028); tone(784, 0.14, 'square', 0.028, 0, 0.05); },
  splash: () => noiseHit(0.18, 0.06, 900),
  buzz: () => { tone(118, 0.1, 'sawtooth', 0.03); tone(118, 0.1, 'sawtooth', 0.03, 0, 0.14); },
  heart: () => { tone(62, 0.12, 'sine', 0.14, -20); tone(56, 0.15, 'sine', 0.1, -20, 0.16); },
  glitch: () => noiseHit(0.09, 0.07, 2500 + Math.random() * 4000),
  pop: () => tone(520, 0.06, 'triangle', 0.05, 320),
  step: () => noiseHit(0.03, 0.01, 600),
  whisper: () => noiseHit(0.45, 0.035, 3200),
  note: (n) => tone(440 * Math.pow(2, (n - 69) / 12), 0.35, 'triangle', 0.05),
  // reworld sounds, all synthesized. The konbini chime is two notes of our own, not any store's melody.
  konbini: () => { tone(880, 0.32, 'sine', 0.045); tone(1175, 0.5, 'sine', 0.04, 0, 0.16); },
  bell: (i) => { const f = i % 2 ? 820 : 900; tone(f, 0.16, 'square', 0.014); tone(f * 2.01, 0.1, 'triangle', 0.008); },
  taiko: () => { tone(96, 0.32, 'sine', 0.2, -46); noiseHit(0.07, 0.05, 260); },
  train: (d) => { rumble(d, 0.09); for (let k = 0; k < d / 0.62; k++) { noiseHit(0.05, 0.03, 700, 0.3 + k * 0.62); noiseHit(0.05, 0.025, 640, 0.44 + k * 0.62); } },
};
// a long low noise swell: rises, holds, fades. Used for the freight train over Lyn's.
function rumble(d, v) {
  const A = AU.ctx; if (!A || !AU.noise || AU.muted) return;
  const t = A.currentTime, s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
  s.buffer = AU.noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 150;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + d * 0.25); g.gain.setValueAtTime(v, t + d * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + d);
  s.connect(f); f.connect(g); g.connect(AU.master); s.start(t); s.stop(t + d + 0.05);
}

// tiny sequencer: chords arpeggiated; as Nico fades, notes drop out and drift out of tune
const SONGS = {
  title: { bpm: 70, wave: 'triangle', vol: 0.03, pat: [0, 1, 2, 1, 3, 1, 2, 1], ch: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 65]] },
  day: { bpm: 100, wave: 'triangle', vol: 0.026, pat: [0, 2, 1, 2, 0, 2, 1, 3], ch: [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]] },
  sad: { bpm: 60, wave: 'sine', vol: 0.035, pat: [0, 2, 1, 3], ch: [[57, 60, 64, 67], [53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60]] },
  night: { bpm: 78, wave: 'triangle', vol: 0.03, pat: [0, 1, 2, 3, 2, 1], ch: [[53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62], [57, 60, 64, 67]] },
  arcade: { bpm: 132, wave: 'square', vol: 0.016, pat: [0, 2, 1, 3, 0, 2, 3, 1], ch: [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]] },
};
const MUS = { song: null, next: 0, step: 0, drop: 0, detune: 0 };
function playMusic(name) { MUS.song = name; MUS.step = 0; MUS.next = AU.ctx ? AU.ctx.currentTime + 0.1 : 0; }
function musicTick() {
  const A = AU.ctx; if (!A || !MUS.song) return; const S = SONGS[MUS.song]; const spb = 60 / S.bpm / 2;
  if (MUS.next < A.currentTime - 0.3) MUS.next = A.currentTime + 0.05;
  while (MUS.next < A.currentTime + 0.2) {
    const st = MUS.step, bar = Math.floor(st / (S.pat.length * 2)), ch = S.ch[bar % S.ch.length];
    const dt = MUS.next - A.currentTime, det = Math.pow(2, ((Math.random() - 0.5) * MUS.detune) / 1200);
    if (Math.random() >= MUS.drop) tone(440 * Math.pow(2, (ch[S.pat[st % S.pat.length] % ch.length] + 12 - 69) / 12) * det, spb * 1.6, S.wave, S.vol, 0, dt);
    if (st % S.pat.length === 0 && Math.random() >= MUS.drop * 0.6) tone(440 * Math.pow(2, (ch[0] - 12 - 69) / 12), spb * S.pat.length * 0.9, 'sine', S.vol * 1.3, 0, dt);
    MUS.next += spb; MUS.step++;
  }
}
