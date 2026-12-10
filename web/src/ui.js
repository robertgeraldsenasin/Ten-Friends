// ============================================================
//  UI + SCENES: script waiters, dialogue, choices, HUD, phone, transitions, render
// ============================================================
const WAITERS = [];
function until(cond) { return new Promise((res, rej) => WAITERS.push({ cond, res, rej })); }
// Quit to title: every pending wait in the story script is rejected, the script unwinds, and main() starts over.
const QUIT = { quit: true };
function quitToTitle() { G.gen = (G.gen || 0) + 1; G.xray = false; for (const w of WAITERS.splice(0)) w.rej(QUIT); }
addEventListener('unhandledrejection', e => { if (e.reason === QUIT) e.preventDefault(); });
function wait(s) { const t = G.time + s; return until(() => G.time >= t); }
function tween(set, a, b, d) { const t0 = G.time; set(a); return until(() => { const k = Math.min(1, (G.time - t0) / d); set(a + (b - a) * k); return k >= 1; }); }
function checkWaiters() {
  for (let i = WAITERS.length - 1; i >= 0; i--) {
    const w = WAITERS[i]; let ok = false;
    try { ok = w.cond(); } catch (e) { console.error(e); ok = true; }
    if (ok) { WAITERS.splice(i, 1); w.res(); }
  }
}
function run(fn) { return Promise.resolve().then(fn).catch(e => { if (e === QUIT) return; console.error(e); G.err = String((e && e.stack) || e); }); }
async function fadeOut(d) { await tween(v => G.wipe = v, G.wipe || 0, 1, d || 0.6); }
async function fadeIn(d) { await tween(v => G.wipe = v, G.wipe === undefined ? 1 : G.wipe, 0, d || 0.6); }
function canMove() { return !G.xray && !G.lock && !G.dialog && !G.choice && !G.narr && !G.card && !G.overlay && !G.phone && !G.cut && (G.wipe || 0) < 0.5; }

function setScene(s) {
  if (G.scene && G.scene.exit) G.scene.exit();
  FXL.length = 0; WX.rain = 0; WX.leaves = 0; WX.puddles = [];
  G.scene = s; if (s.enter) s.enter();
  return s;
}
// ---------- icons, keycaps and menus ----------
// Icons are 1-bit shapes, doubled and rounded the same way as the font.
const ICON_SRC = {
  play: ['.#.....', '.##....', '.###...', '.####..', '.###...', '.##....', '.#.....'],
  heart: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  talk: ['.######.', '########', '########', '########', '.######.', '..##....', '..#.....'],
  cal: ['.#...#.', '#######', '#######', '#.....#', '#.#.#.#', '#.....#', '#######'],
  gear: ['.##....', '#######', '.##....', '.......', '....##.', '#######', '....##.'],
  sound: ['...#..#.', '..##...#', '####.#.#', '####.#.#', '####.#.#', '..##...#', '...#..#.'],
  mute: ['...#....', '..##....', '####.#.#', '####..#.', '####.#.#', '..##....', '...#....'],
  spark: ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'],
  keys: ['..###..', '..###..', '#######', '###.###', '#######', '..###..', '..###..'],
  eye: ['..#####..', '.#..#..#.', '#..###..#', '.#..#..#.', '..#####..'],
  door: ['####...', '#..#.#.', '#..#..#', '#.#####', '#..#..#', '#..#.#.', '####...'],
  calm: ['.##...#.', '#..#.#..', '....#...', '........', '.##...#.', '#..#.#..', '....#...'],
  back: ['..#....', '.##....', '#######', '.##....', '..#....'],
};
const ICONS = {};
for (const k in ICON_SRC) {
  const rows = ICON_SRC[k], w = Math.max(...rows.map(r => r.length)), hi = epx((x, y) => y >= 0 && y < rows.length && rows[y][x] === '#', w, rows.length), pts = [];
  for (let y = 0; y < rows.length * 2; y++) for (let x = 0; x < w * 2; x++) if (hi[y * w * 2 + x]) pts.push(x, y);
  ICONS[k] = { w, h: rows.length, pts };
}
function icon(name, x, y, c, sh) {
  const I = ICONS[name], X = Math.round(x * S), Y = Math.round(y * S);
  if (sh !== undefined) for (let k = 0; k < I.pts.length; k += 2) hset(X + I.pts[k] + S, Y + I.pts[k + 1] + S, sh);
  for (let k = 0; k < I.pts.length; k += 2) hset(X + I.pts[k], Y + I.pts[k + 1], c);
  return I.w;
}
function keycap(label, x, y, dim) {
  const w = textW(label) + 6, face = dim ? C('#a8a2bc') : C('#f2e9d8');
  rect(x + 1, y, w - 2, 9, face); rect(x, y + 1, w, 7, face); rect(x + 1, y + 9, w - 2, 1, C('#4a4266')); rect(x, y + 8, w, 1, shade(face, 0.8));
  text(label, x + 3, y + 1, C('#1b1730')); return w;
}
// a row of [key, label] prompts. align: 0 from x rightwards, 1 centred on x, 2 ending at x
function hints(parts, x, y, align, dim) {
  let w = 0; for (const [k, l] of parts) w += textW(k) + 6 + 3 + textW(l) + 8; w -= 8;
  let cx = align === 1 ? Math.round(x - w / 2) : align === 2 ? x - w : x;
  for (const [k, l] of parts) { cx += keycap(k, cx, y, dim) + 3; cx += text(l, cx, y + 1, dim ? C('#b9b2d6') : C('#f2e9d8'), { sh: C('#0b0914') }) + 8; }
  return w;
}
const KEY = { a: () => G.touch ? 'A' : 'SPACE', menu: () => G.touch ? 'MENU' : 'ESC', move: () => G.touch ? 'PAD' : '↑↓' };

// settings are a per-browser convenience; if storage isn't available they simply don't persist
function saveSettings() { try { localStorage.setItem('tfbf-settings', JSON.stringify({ muted: !!AU.muted, calm: !!G.calm })); } catch (e) { /* fine */ } }
function loadSettings() { try { const s = JSON.parse(localStorage.getItem('tfbf-settings') || 'null'); if (s) { AU.muted = !!s.muted; G.calm = !!s.calm; } } catch (e) { /* fine */ } }
function setMuted(v) { AU.muted = v; if (AU.master) AU.master.gain.value = v ? 0 : AU.vol; saveSettings(); }

const UI = { menu: null };
function openMenu(m) { if (m.sel === undefined) m.sel = 0; m.parent = UI.menu || null; UI.menu = m; SFX.pop(); return m; }
function closeMenu() { UI.menu = UI.menu ? UI.menu.parent : null; }
function closeAllMenus() { UI.menu = null; }
function menuPaused() { for (let m = UI.menu; m; m = m.parent) if (m.pause) return true; return false; }
function settingsMenu() {
  return { title: 'SETTINGS', items: () => [
    { icon: AU.muted ? 'mute' : 'sound', label: 'Sound', value: AU.muted ? 'OFF' : 'ON', act: () => setMuted(!AU.muted) },
    { icon: 'calm', label: 'Reduced motion', value: G.calm ? 'ON' : 'OFF', act: () => { G.calm = !G.calm; saveSettings(); } },
    { icon: 'back', label: 'Back', act: closeMenu },
  ] };
}
function helpPanel() { return { title: 'HOW TO PLAY', panel: true }; }
function confirmQuit() {
  return { title: 'QUIT TO TITLE?', note: 'This run will be lost.', sel: 1, items: () => [
    { icon: 'door', label: 'Yes, quit', act: () => { closeAllMenus(); quitToTitle(); } },
    { icon: 'back', label: 'No, keep playing', act: closeMenu },
  ] };
}
function pauseMenu() {
  return { title: 'PAUSED', pause: true, items: () => [
    { icon: 'play', label: 'Resume', act: closeMenu },
    { icon: 'eye', label: 'X-ray', act: () => { closeAllMenus(); openXray(); } },
    { icon: 'keys', label: 'How to play', act: () => openMenu(helpPanel()) },
    { icon: 'gear', label: 'Settings', act: () => openMenu(settingsMenu()) },
    { icon: 'door', label: 'Quit to title', act: () => openMenu(confirmQuit()) },
  ] };
}
function titleMenu(pick) {
  return { style: 'title', noEsc: true, items: () => [
    { icon: 'play', label: 'Start', act: () => pick('start') },
    { icon: 'spark', label: 'Effects gallery', act: () => pick('gallery') },
    { icon: 'keys', label: 'How to play', act: () => openMenu(helpPanel()) },
    { icon: 'gear', label: 'Settings', act: () => openMenu(settingsMenu()) },
  ] };
}
function updMenu() {
  const m = UI.menu;
  if (m.panel) { if (hit('a') || hit('esc')) { SFX.select(); closeMenu(); } return; }
  const items = m.items();
  if (hit('up')) { m.sel = (m.sel + items.length - 1) % items.length; SFX.move(); }
  if (hit('down')) { m.sel = (m.sel + 1) % items.length; SFX.move(); }
  const it = items[m.sel];
  if (hit('a')) { SFX.select(); it.act(); }
  else if (it.value && (hit('left') || hit('right'))) { SFX.move(); it.act(); }
  else if (hit('esc') && !m.noEsc) { SFX.move(); closeMenu(); }
}
function drawMenu(m) {
  const onTitle = m.style === 'title', gold = C('#ffd36b');
  if (!onTitle) rectA(0, 0, W, H, C('#06050c'), 0.66);
  if (m.panel) { drawHelp(); return; }
  const items = m.items(), rowH = 13, w = onTitle ? 150 : 184, h = items.length * rowH + (m.title ? 17 : 4) + (m.note ? 11 : 0) + 21;
  const x = onTitle ? 146 : Math.round(W / 2 - w / 2), y = onTitle ? 90 : Math.round(H / 2 - h / 2) - 6;
  box(x, y, w, h, false);
  let yy = y + 6;
  if (m.title) { textC(m.title, x + w / 2, yy, gold); yy += 11; if (m.note) { textC(m.note, x + w / 2, yy, C('#b9b2d6')); yy += 11; } rect(x + 6, yy - 1, w - 12, 1, C('#4a4266')); yy += 5; }
  items.forEach((it, i) => {
    const sel = i === m.sel, I = ICONS[it.icon];
    if (sel) { rect(x + 5, yy - 3, w - 10, rowH - 1, C('#2f2850')); rect(x + 5, yy - 3, 2, rowH - 1, gold); }
    icon(it.icon, x + 12 + Math.floor((9 - I.w) / 2), yy + Math.floor((7 - I.h) / 2), sel ? gold : C('#7f79a0'));
    text(it.label, x + 27, yy, sel ? C('#fff3d6') : C('#a8a2bc'));
    if (it.value) text(it.value, x + w - 11 - textW(it.value), yy, it.value === 'ON' ? C('#9be39a') : C('#8c86a3'));
    yy += rowH;
  });
  const parts = [[KEY.move(), 'move'], [KEY.a(), 'select']]; if (!m.noEsc) parts.push([KEY.menu(), 'back']);
  rect(x + 6, y + h - 17, w - 12, 1, C('#4a4266')); hints(parts, x + w / 2, y + h - 13, 1, true);
}
function drawHelp() {
  const w = 256, h = 146, x = (W - w) / 2, y = (H - h) / 2, gold = C('#ffd36b');
  box(x, y, w, h, false); textC('HOW TO PLAY', W / 2, y + 6, gold); rect(x + 6, y + 16, w - 12, 1, C('#4a4266'));
  const rows = G.touch
    ? [[['PAD'], 'walk'], [['A'], 'talk, confirm, next line'], [['A'], 'say what you really mean', 1], [['X'], 'X-ray: see the engine'], [['MENU'], 'pause, settings, quit']]
    : [[['↑', '↓', '←', '→'], 'walk (or WASD)'], [['SPACE'], 'talk, confirm, next line'], [['SPACE'], 'say what you really mean', 1], [['X'], 'X-ray: see the engine'], [['ESC'], 'pause, settings, quit'], [['M'], 'sound on or off'], [['R'], 'reduced motion']];
  let yy = y + 22;
  for (const [keys, desc, hold] of rows) {
    let kx = x + 12; if (hold) kx += text('hold', kx, yy + 1, C('#b9b2d6')) + 4;
    for (const k of keys) kx += keycap(k, kx, yy) + 2;
    text(desc, x + 96, yy + 1, C('#f2e9d8')); yy += 12;
  }
  textC('Saying yes is a tap. Saying no takes a hold.', W / 2, y + h - 30, C('#9cc0ff'));
  rect(x + 6, y + h - 17, w - 12, 1, C('#4a4266')); hints([[KEY.a(), 'back']], W / 2, y + h - 13, 1, true);
}

const SC = { black: () => ({ kind: 'black', draw() { FB.fill(BLACK); } }) };

// ---------- walkable map scene ----------
class MapScene {
  constructor(c) {
    Object.assign(this, c);
    this.npcs = c.npcs || []; this.props = c.props || []; this.obs = c.obs || []; this.bounds = c.bounds || [4, 52, 316, 174];
    const s = c.start || { x: 160, y: 120, dir: 'down' };
    this.p = { x: s.x, y: s.y, dir: s.dir || 'down', fr: 0, at: 0, dustT: 0 }; this.speed = c.speed || 54;
  }
  enter() { FB.fill(BLACK); clip(); this.bg(); this.bgBuf = new Uint32Array(FB); if (this.light) this.L = this.light(); if (this.init) this.init(); }
  relight() { if (this.light) this.L = this.light(); }
  blocked(x, y) {
    const b = this.bounds; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) return true;
    for (const r of this.obs) if (x + 4 > r[0] && x - 4 < r[0] + r[2] && y > r[1] && y - 3 < r[1] + r[3]) return true;
    for (const n of this.npcs) if (!n.hidden && !n.thing && Math.abs(n.x - x) < 8 && Math.abs(n.y - y) < 5) return true;
    return false;
  }
  update(dt) {
    const p = this.p, free = canMove() && !p.hidden; let mx = 0, my = 0;
    if (free) { if (KEYS.left) mx--; if (KEYS.right) mx++; if (KEYS.up) my--; if (KEYS.down) my++; }
    if (p.auto) { const dx = p.auto.x - p.x, dy = p.auto.y - p.y, d = Math.hypot(dx, dy); if (d < 1.5) { p.x = p.auto.x; p.y = p.auto.y; p.auto = null; } else { mx = dx / d; my = dy / d; } }
    // velocity eases toward the input so starts and stops aren't abrupt
    const l = Math.hypot(mx, my) || 1, ease = p.auto ? 1 : Math.min(1, dt * 18);
    p.vx = (p.vx || 0) + (mx / l * this.speed - (p.vx || 0)) * ease; p.vy = (p.vy || 0) + (my / l * this.speed - (p.vy || 0)) * ease;
    if (Math.abs(p.vx) + Math.abs(p.vy) > 0.5) {
      const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
      if (p.auto) { p.x = nx; p.y = ny; } else { if (!this.blocked(nx, p.y)) p.x = nx; else p.vx = 0; if (!this.blocked(p.x, ny)) p.y = ny; else p.vy = 0; }
    } else { p.vx = 0; p.vy = 0; }
    if (mx || my) {
      p.dir = Math.abs(mx) > Math.abs(my) ? (mx < 0 ? 'left' : 'right') : (my < 0 ? 'up' : 'down');
      p.at += dt; p.fr = (p.at * 8) % 4; p.dustT -= dt;
      if (p.dustT <= 0) { p.dustT = 0.3; if (this.dust !== false) FX.dust(p.x, p.y); SFX.step(); }
    } else { p.at = 0; p.fr = 0; }
    this.near = null;
    if (free) { let best = 22; for (const n of this.npcs) { if (n.hidden || !n.talk) continue; const d = Math.hypot(n.x - p.x, (n.y - p.y) * 1.25); if (d < best) { best = d; this.near = n; } } }
    if (free && this.near && hit('a')) {
      const n = this.near;
      run(async () => {
        G.lock = true; if (!n.thing) faceTo(n, p); faceTo(p, n);
        await n.talk(n); n.done = true; if (n.grp) for (const m of this.npcs) if (m.grp === n.grp) m.done = true;
        G.lock = false;
      });
    }
    if (this.tick) this.tick(dt);
  }
  draw() {
    FB.set(this.bgBuf); if (this.under) this.under();
    const L = [];
    for (const pr of this.props) L.push([pr.y, pr.draw]);
    for (const n of this.npcs) if (!n.hidden && !n.thing) L.push([n.y, () => {
      drawShadow(n.x, n.y); drawPerson(n.pid, n.x, n.y - (n.hop || 0), n.dir, n.fr || 0, { blur: blurOf(n.pid), seed: n.seed || 0, keep: n.pid === 'ben' || n.pid === 'manang' });
      if (this.umbrella && this.umbrella(n)) drawUmbrella(n.x, n.y - (n.hop || 0), n.seed || 0);
    }]);
    if (!this.p.hidden) L.push([this.p.y, () => { drawShadow(this.p.x, this.p.y); drawPerson('nico', this.p.x, this.p.y, this.p.dir, this.p.fr, { blur: blurOf('nico'), seed: 3 }); }]);
    L.sort((a, b) => a[0] - b[0]); for (const e of L) e[1]();
    if (this.over) this.over();
    POST.light = this.L || null; if (this.post) this.post();
  }
  drawUI() {
    const seen = {};
    for (const n of this.npcs) {
      if (n.hidden || !n.talk || n.done || !(n.req || n.mark)) continue;
      if (n.grp) { if (seen[n.grp]) continue; seen[n.grp] = 1; }
      const bob = Math.round(Math.sin(G.time * 5 + n.x) * 1.5), x = Math.round(n.x), y = Math.round(n.y - (n.thing ? (n.ly || 14) + 10 : 34) + bob);
      rect(x - 3, y, 7, 9, C('#fff6dc')); rect(x - 2, y - 1, 5, 11, C('#fff6dc')); pset(x, y + 10, C('#fff6dc'));
      rect(x, y + 1, 1, 5, C('#c8463f')); pset(x, y + 7, C('#c8463f'));
    }
    const n = this.near;
    if (n && canMove()) {
      const label = n.thing ? n.label : nameOf(n.pid), x = n.x, y = n.y - (n.thing ? (n.ly || 14) : 34), w = textW(label) + 6;
      rectA(x - w / 2, y - 1, w, 10, C('#120f1c'), 0.8);
      text(label, Math.round(x - w / 2 + 3), y, n.thing ? C('#f2e9d8') : PEOPLE[n.pid].tag, { scramble: n.thing ? 0 : scrOf(n.pid) });
    }
    // key prompts along the bottom while the player is free to move
    if (canMove() && !UI.menu) {
      rectA(0, H - 15, W, 15, C('#120f1c'), 0.6);
      if (n) hints([[KEY.a(), n.thing ? 'Look at the ' + n.label : 'Talk to ' + nameOf(n.pid)]], 5, H - 12, 0);
      hints([['X', 'x-ray'], [KEY.menu(), 'menu']], W - 5, H - 12, 2, true);
    }
  }
}
function faceTo(a, b) { const dx = b.x - a.x, dy = b.y - a.y; a.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'); }

// ---------- dialogue ----------
async function say(pid, txt, o) {
  o = o || {};
  while (G.dialog) await until(() => !G.dialog);
  const d = { pid, txt: txt.replace(/’/g, "'"), o, shown: 0, done: false, closed: false, thought: pid === null, pause: 0, t: 0, blipN: 0 };
  d.lines = wrap(d.txt, d.thought ? 292 : 246);
  if (d.lines.length > 4) console.warn('TOO LONG:', txt);
  G.dialog = d;
  await until(() => d.closed);
  if (G.dialog === d) G.dialog = null;
}
const think = (t, o) => say(null, t, o);
function updDialog(dt) {
  const d = G.dialog; d.t += dt;
  if (!d.done) {
    if (d.pause > 0) d.pause -= dt;
    else {
      const before = Math.floor(d.shown); d.shown += dt * (d.o.speed || 48); const now = Math.floor(d.shown);
      for (let i = before; i < now && i < d.txt.length; i++) {
        const ch = d.txt[i];
        if ('.!?,'.includes(ch) && i < d.txt.length - 1 && d.txt[i + 1] === ' ') { d.pause = ch === ',' ? 0.07 : 0.16; d.shown = i + 1; break; }
        if (ch !== ' ' && d.blipN++ % 2 === 0) SFX.blip(d.thought ? 1.7 : PEOPLE[d.pid].voice);
      }
    }
    if (d.t > 0.08 && hit('a')) d.shown = d.txt.length;
    if (d.shown >= d.txt.length) { d.shown = d.txt.length; d.done = true; d.doneT = G.time; }
  } else if (d.o.auto !== undefined) { if (G.time - d.doneT >= d.o.auto) d.closed = true; }
  else if (hit('a')) d.closed = true;
}
function box(x, y, w, h, th) {
  if (th) {
    rectA(x, y, w, h, C('#0f0d1a'), 0.88);
    for (let i = 0; i < w; i += 2) { pset(x + i, y, C('#7f9ad6')); pset(x + i, y + h - 1, C('#7f9ad6')); }
    for (let j = 0; j < h; j += 2) { pset(x, y + j, C('#7f9ad6')); pset(x + w - 1, y + j, C('#7f9ad6')); }
  } else { rect(x, y, w, h, C('#1b1730')); frameR(x, y, w, h, C('#f2e9d8')); frameR(x + 2, y + 2, w - 4, h - 4, C('#4a4266')); }
}
function namePlate(name, x, y, col, scr) { const w = textW(name) + 8; rect(x, y, w, 10, C('#1b1730')); frameR(x, y, w, 10, C('#f2e9d8')); text(name, x + 4, y + 2, col, { scramble: scr }); }
function portrait(pid, x, y) { rect(x, y, 42, 42, C('#2a2442')); clip(x, y, 42, 42); drawScaled(pid, x + 5, y + 4, 2, blurOf(pid), 'down', 19); clip(); }
function drawDialog(d) {
  const bx = 4, by = H - 56, bw = W - 8, bh = 52; box(bx, by, bw, bh, d.thought); let tx = bx + 8;
  if (!d.thought) { portrait(d.pid, bx + 5, by + 5); namePlate(nameOf(d.pid), bx + 6, by - 9, PEOPLE[d.pid].tag, scrOf(d.pid)); tx = bx + 54; }
  let n = Math.floor(d.shown), y = by + 7;
  for (const ln of d.lines) { if (n <= 0) break; text(ln.slice(0, Math.min(ln.length, n)), tx, y, d.thought ? C('#b9cdf5') : C('#f6efe0'), { sh: C('#0b0914') }); n -= ln.length + 1; y += 11; }
  if (d.done && d.o.auto === undefined && Math.floor(G.time * 3) % 2 === 0) { const ax = bx + bw - 11, ay = by + bh - 8; rect(ax, ay, 5, 1, C('#ffd36b')); rect(ax + 1, ay + 1, 3, 1, C('#ffd36b')); pset(ax + 2, ay + 2, C('#ffd36b')); }
}

// ---------- choices: saying yes is a tap, saying what you mean is a hold ----------
function choose(opts) {
  const c = { opts: opts.map(x => typeof x === 'string' ? { t: x } : x), sel: 0, hold: 0, need: 0.35 + (G.fade || 0) / 100 * 1.7, armed: !KEYS.a, done: false, idx: -1, beat: 0 };
  c.lines = c.opts.map(o => wrap(o.t, 236));
  G.choice = c;
  return until(() => c.done).then(() => {
    G.choice = null; const op = c.opts[c.idx];
    if (op.sige) G.sige = (G.sige || 0) + 1; if (op.hard) G.honest = (G.honest || 0) + 1;
    return c.idx;
  });
}
function updChoice(dt) {
  const c = G.choice; if (!KEYS.a) c.armed = true;
  if (hit('up')) { c.sel = (c.sel + c.opts.length - 1) % c.opts.length; c.hold = 0; SFX.move(); }
  if (hit('down')) { c.sel = (c.sel + 1) % c.opts.length; c.hold = 0; SFX.move(); }
  const op = c.opts[c.sel];
  if (op.hard) {
    if (KEYS.a && c.armed) {
      c.hold += dt; c.beat -= dt; if (c.beat <= 0) { c.beat = 0.42; SFX.heart(); }
      G.shake = Math.max(G.shake || 0, 0.25 + 0.6 * (G.fade || 0) / 100);
      if (c.hold >= c.need) { c.idx = c.sel; c.done = true; SFX.select(); }
    } else c.hold = Math.max(0, c.hold - dt * 2.5);
    PRESS.a = false;
  } else if (c.armed && hit('a')) { c.idx = c.sel; c.done = true; SFX.select(); }
}
function drawChoice(c) {
  const rows = c.lines.reduce((s, l) => s + l.length, 0), bh = Math.max(52, 12 + rows * 10 + (c.opts.length - 1) * 5 + 6), bx = 4, by = H - bh - 4, bw = W - 8;
  box(bx, by, bw, bh, false); portrait('nico', bx + 5, by + 5); namePlate(nameOf('nico'), bx + 6, by - 9, PEOPLE.nico.tag, 0);
  const fade = (G.fade || 0) / 100; let y = by + 7 + (rows <= 2 ? 6 : 0);
  c.opts.forEach((op, i) => {
    const sel = i === c.sel, x = bx + 62;
    if (sel) text('>', x - 8 + Math.round(Math.sin(G.time * 8)), y, C('#ffd36b'));
    const o2 = { sh: C('#0b0914') };
    if (op.hard) { o2.shake = sel && KEYS.a ? 1 + fade * 1.5 : fade * 0.7; o2.scramble = fade * 0.1; o2.seed = i + 4; }
    let wmax = 0;
    c.lines[i].forEach((ln, k) => { text(ln, x, y + k * 10, sel ? C('#fff3d6') : C('#8c86a3'), o2); wmax = Math.max(wmax, textW(ln)); });
    y += c.lines[i].length * 10;
    if (op.hard && sel) { rect(x, y, wmax, 1, C('#3a3456')); rect(x, y, Math.round(wmax * Math.min(1, c.hold / c.need)), 1, C('#ffd36b')); }
    y += 5;
  });
  const op = c.opts[c.sel];
  if (op.hard) { const kw = textW(KEY.a()) + 6; keycap(KEY.a(), bx + bw - kw - 6, by + bh - 13); text('hold', bx + bw - kw - 10 - textW('hold'), by + bh - 12, C('#ffd36b')); }
}

// ---------- black-screen narration + title cards ----------
function narrate(txt, o) {
  o = o || {};
  const n = { txt, o, shown: 0, done: false, closed: false, t: 0, bl: 0 }; n.lines = wrap(txt, 250);
  G.narr = n; return until(() => n.closed).then(() => { if (G.narr === n) G.narr = null; });
}
function updNarr(dt) {
  const n = G.narr; n.t += dt;
  if (!n.done) {
    const b = Math.floor(n.shown); n.shown += dt * 40; const a = Math.floor(n.shown);
    for (let i = b; i < a && i < n.txt.length; i++) if (n.txt[i] !== ' ' && n.bl++ % 2 === 0) SFX.blip(1.3);
    if (n.t > 0.08 && hit('a')) n.shown = n.txt.length;
    if (n.shown >= n.txt.length) { n.shown = n.txt.length; n.done = true; n.doneT = G.time; }
  } else if (n.o.auto !== undefined) { if (G.time - n.doneT > n.o.auto) n.closed = true; }
  else if (hit('a')) n.closed = true;
}
function drawNarr(n) {
  const lh = 12, y0 = Math.round(H / 2 - n.lines.length * lh / 2); let k = Math.floor(n.shown);
  n.lines.forEach((ln, i) => { if (k <= 0) return; const x = Math.round(W / 2 - textW(ln) / 2); text(ln.slice(0, Math.min(ln.length, k)), x, y0 + i * lh, n.o.c || C('#e9e2d0')); k -= ln.length + 1; });
  if (n.done && n.o.auto === undefined && Math.floor(G.time * 3) % 2 === 0) textC('v', W / 2, y0 + n.lines.length * lh + 6, C('#8c86a3'));
}
async function dayCard(title, sub, o) {
  o = o || {}; G.wipe = 0;
  G.card = { title, sub, a: 0, sc: o.scale || 3, c: o.c };
  await tween(v => G.card.a = v, 0, 1, 0.45); SFX.pop();
  await wait(o.hold === undefined ? 1.3 : o.hold);
  await tween(v => G.card.a = v, 1, 0, 0.35); G.card = null; G.wipe = 1;
}
function drawCard(c) { FB.fill(BLACK); textC(c.title, W / 2, H / 2 - 16, c.c || C('#f2e9d8'), { scale: c.sc, dis: 1 - c.a }); if (c.sub) textC(c.sub, W / 2, H / 2 + 12, C('#8c86a3'), { dis: 1 - c.a }); }

// ---------- HUD ----------
function drawHUD() {
  if (!G.hud) return;
  rectA(0, 0, W, 12, C('#120f1c'), 0.86); rect(0, 12, W, 1, C('#2f2850'));
  icon('cal', 4, 2, C('#ffd36b')); const dx = 14 + text(G.dayLabel || '', 14, 2, C('#f2e9d8'));
  const n = G.friends.length, slots = G.counterText ? n : 10, sx = W - 4 - slots * 4, pulse = mix(C('#f2e9d8'), C('#ffd36b'), G.hudPulse || 0);
  let left;
  if (G.counterText) { const tw = textW(G.counterText); left = sx - 6 - tw; text(G.counterText, left, 2, pulse, { shake: G.counterGlitch || 0 }); }
  else { const s = n + '/10', tw = textW(s); text(s, sx - 5 - tw, 2, pulse, { shake: G.counterGlitch || 0 }); left = sx - 5 - tw - 11; icon('heart', left, 3, mix(C('#ff7a9a'), C('#ffd36b'), G.hudPulse || 0)); }
  for (let i = 0; i < slots; i++) {
    let c = C('#3a3456');
    if (i < n) {
      const id = G.friends[i], pp = PEOPLE[id]; c = pp ? pp.shirt : C('#7aa07a');
      const b = pp ? blurOf(id) : Math.min(1, 0.3 + (G.fade || 0) / 100 * 0.6);
      c = desat(c, 1 - b * 0.9); if (hash(i, Math.floor(G.time * 8), 3) < b * 0.4) c = C('#55506a');
    }
    rect(sx + i * 4, 3, 3, 6, c);
  }
  if (G.obj) { const o = G.obj(); if (o) { const ox = dx + 8; icon('talk', ox, 2, C('#9cc0ff')); clip(ox + 11, 0, left - 6 - (ox + 11), 12); text(o, ox + 12, 2, C('#cfc8e6')); clip(); } }
}

// ---------- phone ----------
const NAMECOL = { Josh: C('#d9822b'), Kat: C('#8d63b8'), Paolo: C('#2e8f88'), Marco: C('#c4473e'), Bea: C('#d0607f'), Ria: C('#4f9a52') };
function phoneOpen(title, o) { o = o || {}; G.phone = Object.assign({ title, msgs: [], y: H, typing: null, clock: '9:47', group: false }, o); SFX.pop(); return tween(v => G.phone.y = v, H, 5, 0.35); }
async function phoneMsg(from, txt, o) {
  o = o || {}; const P = G.phone;
  if (!o.me && o.typing !== 0) { P.typing = from; await wait(o.typing || 0.7); }
  P.typing = null; P.msgs.push({ from, txt, me: !!o.me });
  if (o.me) SFX.pop(); else { SFX.buzz(); G.shake = Math.max(G.shake || 0, 0.35); }
  await wait(o.after === undefined ? 0.55 : o.after);
}
async function phoneClose() { await tween(v => G.phone.y = v, G.phone.y, H, 0.3); G.phone = null; }
function drawPhone() {
  const P = G.phone; if (!P) return;
  rectA(0, 0, W, H, BLACK, 0.5 * (1 - (P.y - 5) / (H - 5)));
  const pw = 128, ph = 170, px = Math.round(W / 2 - pw / 2), py = Math.round(P.y);
  rect(px + 2, py, pw - 4, ph, C('#15131c')); rect(px, py + 2, pw, ph - 4, C('#15131c')); frameR(px + 1, py + 1, pw - 2, ph - 2, C('#3a3546'));
  const sx = px + 5, sy = py + 14, sw = pw - 10, sh = ph - 26;
  text(P.clock, px + 8, py + 4, C('#cfcadb')); rect(px + pw - 20, py + 5, 10, 5, C('#cfcadb')); rect(px + pw - 10, py + 6, 1, 3, C('#cfcadb'));
  rect(sx, sy, sw, sh, C('#ece9e3')); rect(sx, sy, sw, 13, C('#3f6fb5')); text(P.title, sx + 4, sy + 3, WHITE);
  clip(sx, sy + 13, sw, sh - 13);
  let y = sy + sh - 4;
  if (P.typing) { y -= 12; rect(sx + 4, y, 22, 10, WHITE); for (let i = 0; i < 3; i++) rect(sx + 8 + i * 5, y + 4 - (Math.floor(G.time * 6 + i) % 3 === 0 ? 1 : 0), 2, 2, C('#8c86a3')); y -= 4; }
  for (let i = P.msgs.length - 1; i >= 0 && y > sy; i--) {
    const m = P.msgs[i], showName = !m.me && P.group, lines = wrap(m.txt, sw - 24), nh = showName ? 9 : 0, h = lines.length * 10 + 3 + nh;
    const w = Math.max(...lines.map(l => textW(l)), showName ? textW(m.from) : 0) + 7, x = m.me ? sx + sw - 4 - w : sx + 4; y -= h;
    const bc = m.me ? C('#3f6fb5') : WHITE;
    rect(x + 1, y, w - 2, h, bc); rect(x, y + 1, w, h - 2, bc);
    if (showName) text(m.from, x + 3, y + 2, NAMECOL[m.from] || C('#555'));
    lines.forEach((l, k) => text(l, x + 3, y + 2 + nh + k * 10, m.me ? WHITE : C('#2a2433')));
    y -= 4;
  }
  clip();
  rect(px + pw / 2 - 12, py + ph - 7, 24, 2, C('#4a4558'));
}

// ---------- render pipeline ----------
const POST = { sat: 1, satFn: null, light: null, tint: null };
const KEEP = new Uint8Array(FW * FH);
let VIG = null;
const SATROW = new Float32Array(W);
function postWorld() {
  const s = POST.sat, sf = POST.satFn, L = POST.light, T = POST.tint, v = G.vig || 0;
  if (s >= 1 && !sf && !L && !T && v <= 0) return;
  if (!VIG) { VIG = new Float32Array(FW * FH); for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const dx = (x - FW / 2) / (FW / 2), dy = (y - FH / 2) / (FH / 2); VIG[y * FW + x] = clamp((dx * dx + dy * dy - 0.3) * 0.9, 0, 1); } }
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    const i = y * FW + x, c = FB[i]; let r = c & 255, g = (c >>> 8) & 255, b = (c >>> 16) & 255;
    if (sf && !(y & 1) && !(x & 1)) SATROW[x >> 1] = sf(x / S, y / S);   // the per-pixel saturation function runs once per game unit
    const ss = KEEP[i] ? 1 : sf ? SATROW[x >> 1] : s;
    if (ss < 1) { const l = (r * 77 + g * 150 + b * 29) >> 8; r = l + (r - l) * ss; g = l + (g - l) * ss; b = l + (b - l) * ss; }
    if (L) { const k = i * 3; r *= L[k]; g *= L[k + 1]; b *= L[k + 2]; }
    if (T) { r *= T[0]; g *= T[1]; b *= T[2]; }
    if (v > 0) { const f = 1 - v * VIG[i]; r *= f; g *= f; b *= f; }
    FB[i] = rgb(r, g, b);
  }
}
const ROW = new Uint32Array(FW);

function finalPass() {
  const gl2 = G.calm ? Math.min(G.glitch || 0, 0.12) : G.glitch || 0;
  if (gl2 > 0.01) {
    const tq = Math.floor(G.time * 30);
    for (let Y = 0; Y < FH; Y++) {
      const y = Y >> 1; if (hash(y >> 2, tq, 77) >= gl2 * 0.5) continue;
      const sh = Math.round((hash(y >> 2, tq, 78) - 0.5) * gl2 * 40) * S, split = hash(y, tq, 79) < gl2 * 0.6;
      ROW.set(FB.subarray(Y * FW, Y * FW + FW));
      for (let x = 0; x < FW; x++) { const sx = (x - sh + FW * 2) % FW; let c = ROW[sx]; if (split) { const c2 = ROW[(sx + 6) % FW]; c = rgb(cR(c2), cG(c), cB(c)); } FB[Y * FW + x] = c; }
    }
  }
  if ((G.flash || 0) > 0.01) rectA(0, 0, W, H, WHITE, G.calm ? Math.min(G.flash, 0.15) : G.flash);
  const w = G.xray ? 0 : G.wipe || 0;   // the X-ray can open mid-wipe; it stays readable
  if (w > 0.001) for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) if ((BAY[(((y >> 2) & 3) << 2) | ((x >> 2) & 3)] + 0.5) / 16 < w) FB[y * FW + x] = BLACK;
}
function update(dt) {
  if (G.xray && hit('esc')) { G.xray = false; SFX.pop(); }
  if (UI.menu) { updMenu(); if (menuPaused()) { musicTick(); return; } }
  else if (!G.xray && G.scene && G.scene.kind !== 'title' && G.scene.kind !== 'gallery' && (G.wipe || 0) < 0.9 && hit('esc')) { openMenu(pauseMenu()); musicTick(); return; }
  if (hit('calm')) { G.calm = !G.calm; saveSettings(); FX.float(W / 2, 22, G.calm ? 'reduced motion: on' : 'reduced motion: off', C('#9be39a'), { life: 1.8, vy: -4 }); }
  if (hit('xray') && G.scene && G.scene.kind !== 'title') { if (G.xray) G.xray = false; else openXray(); SFX.pop(); }
  if (G.xray) { updXray(dt); musicTick(); return; }
  G.time += dt;
  if (G.scene && G.scene.update) G.scene.update(dt);
  if (G.overlay) G.overlay.update(dt);
  if (G.dialog) updDialog(dt); else if (G.choice) updChoice(dt); else if (G.narr) updNarr(dt);
  weatherTick(dt); fxUpdate(dt); checkWaiters();
  G.shake = Math.max(0, (G.shake || 0) - dt * 2); G.glitch = Math.max(G.glitchMin || 0, (G.glitch || 0) - dt * 1.5);
  G.flash = Math.max(0, (G.flash || 0) - dt * 2); G.hudPulse = Math.max(0, (G.hudPulse || 0) - dt * 2); G.counterGlitch = Math.max(0, (G.counterGlitch || 0) - dt * 3);
  if (AU.rainGain) AU.rainGain.gain.value = AU.muted ? 0 : Math.min(0.12, WX.rain * 0.12);
  MUS.drop = G.musDrop !== undefined ? G.musDrop : clamp((G.fade || 0) / 100 * 0.65, 0, 0.7); MUS.detune = (G.fade || 0) * 0.5;
  musicTick();
}
function draw() {
  POST.sat = 1; POST.satFn = null; POST.light = null; POST.tint = null; KEEP.fill(0); clip();
  const full = G.overlay && G.overlay.full;
  if (full) G.overlay.draw(); else if (G.scene) G.scene.draw(); else FB.fill(BLACK);
  fxDraw('w'); postWorld();
  if (!full && G.scene && G.scene.drawUI) G.scene.drawUI();
  if (G.overlay && G.overlay.drawUI) G.overlay.drawUI();
  fxDraw('t'); drawHUD(); drawPhone();
  if (G.dialog) drawDialog(G.dialog); else if (G.choice) drawChoice(G.choice);
  if (G.narr) drawNarr(G.narr);
  if (G.card) drawCard(G.card);
  if (G.xray) drawXray();
  if (UI.menu) drawMenu(UI.menu);
  finalPass();
  if (G.err) { rect(0, H - 10, W, 10, C('#400')); text(G.err.slice(0, 60), 2, H - 9, C('#f88')); }
  ctx.putImageData(IMG, 0, 0);
  const s = G.calm ? 0 : G.shake || 0; cv.style.transform = s > 0.02 ? `translate(${((Math.random() - 0.5) * s * 6).toFixed(1)}px,${((Math.random() - 0.5) * s * 6).toFixed(1)}px)` : '';
}
async function runMinigame(m, before) {
  const saved = FXL.splice(0), wr = WX.rain, wl = WX.leaves, hud = G.hud, cut = G.cut;
  G.cut = true; await fadeOut(0.35); WX.rain = 0; WX.leaves = 0; G.hud = false;
  G.overlay = m; m.paused = !!before; await fadeIn(0.35);
  if (before) { await before(m); m.paused = false; }
  await until(() => m.done);
  if (m.after) await m.after(m);
  await fadeOut(0.35); G.overlay = null; FXL.length = 0; FXL.push(...saved); WX.rain = wr; WX.leaves = wl; G.hud = hud;
  POST.satFn = null; await fadeIn(0.35); G.cut = cut;
  return m;
}
