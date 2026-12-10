// ============================================================
//  X-RAY (press X): pauses the game and shows what the engine is doing, one idea to a page.
//    WEEK    Nico's week as the solver packed it, and the clash it found, as two bars that collide
//    SECRET  who hears what he told the barkada, played back one telling at a time
//    LOG     the choices this run is made of, as a chain of blocks, and what the engine took to answer
//  Left and right change the page. The pages are drawn, not written: faces stand in for names wherever they can.
// ============================================================
const XR_OWNER = { nico: C('#3f6fb5'), school: C('#56607a'), josh: C('#e39b3a'), bea: C('#e07a98'), barkada: C('#c4473e'), ria: C('#5ba35a') };
const XR_TABS = ['WEEK', 'SECRET', 'LOG'];
const XR_BG = C('#06050c'), XR_CARD = C('#100d1e'), XR_INK = C('#cfc8e6'), XR_DIM = C('#8c86a3'), XR_FAINT = C('#6a6488'), XR_RULE = C('#1d1830'), XR_TIE = C('#2a2342');
const XR_CYAN = C('#5fd8ff'), XR_GOLD = C('#ffc46b'), XR_HEAT = C('#e39b3a'), XR_RED = C('#ff6a6a'), XR_GREEN = C('#9be39a');
// where each person stands on the SECRET page: Nico on the left and Josh on the right, so the secret travels across
const XR_AT = { nico: [24, 80], marco: [88, 44], paolo: [110, 80], kat: [88, 116], bea: [164, 120], ria: [192, 42], org: [248, 44], josh: [296, 80] };
const xr01 = v => clamp(v, 0, 1), xrOut = k => 1 - (1 - k) ** 3, xrIO = k => k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
const xrInk = (c, a, bg) => mix(bg || XR_BG, c, xr01(a));
const XR_GLYPH = {
  sun: ['...#...', '.#...#.', '..###..', '#.###.#', '..###..', '.#...#.', '...#...'],
  moon: ['..###.', '.##...', '##....', '##....', '##....', '.##...', '..###.'],
  check: ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'],
  cross: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
};
function xrGlyph(name, x, y, c) { XR_GLYPH[name].forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') pset(x + i, y + j, c); }); }
const xrHead = (id, x, y, rows) => drawScaled(id, x, y, 1, 0, 'down', rows || 16);   // a face, 16 wide
const xrDots = (x, y, w, h, c) => { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) if ((i === 0 || i === w - 1 || j === 0 || j === h - 1) && (i + j) % 2 === 0) pset(x + i, y + j, c); };
const xrClock = m => { const h = Math.floor(m % 1440 / 60), mm = Math.floor(m % 60); return (h % 12 || 12) + (mm ? ':' + String(mm).padStart(2, '0') : '') + (h < 12 ? 'am' : 'pm'); };

function openXray() { G.xray = true; G.xt = 0; G.xpt = 0; G.xtab = G.xtab || 0; }
function updXray(dt) {
  G.xt = (G.xt || 0) + dt; G.xpt = (G.xpt || 0) + dt;
  const d = hit('right') ? 1 : hit('left') ? -1 : 0;
  if (d && API.online && G.srv) { G.xtab = ((G.xtab || 0) + d + XR_TABS.length) % XR_TABS.length; G.xpt = 0; SFX.move(); }
}
function drawXray() {
  rect(0, 0, W, H, XR_BG);
  rect(0, 0, W, 13, C('#141024')); text('X-RAY', 5, 3, XR_CYAN);
  const d = G.srv;
  if (!API.online || !d) {
    hints([['X', 'back']], W - 5, 2, 2, true);
    const why = API.pyState === 'loading' ? ['The engine is still loading in your browser.', 'Start a new run from the title once it says ready.']
      : API.pyState === 'ready' ? ['The engine finished loading after this run began.', 'The next run will use it.']
      : ['Run  python -m sige serve  and open', 'http://127.0.0.1:8000 to see the engine.'];
    textC(API.online ? 'The engine is online, but this run has not used it yet.' : 'This run uses the built-in rules.', W / 2, 64, XR_GOLD);
    textC(why[0], W / 2, 84, XR_INK); textC(why[1], W / 2, 95, XR_INK);
    return;
  }
  let x = 42;
  XR_TABS.forEach((t, i) => { const w = textW(t) + 10, on = i === (G.xtab || 0); if (on) { rect(x + 1, 2, w - 2, 9, XR_CYAN); rect(x, 3, w, 7, XR_CYAN); } text(t, x + 5, 3, on ? C('#0b0914') : XR_DIM); x += w + 3; });
  hints([['←→', 'page'], ['X', 'back']], W - 5, 2, 2, true);
  [xrWeek, xrSecret, xrLog][G.xtab || 0](d, G.calm ? 99 : G.xpt || 0);
}

// ---- WEEK: six rows of 24 hours, 6am to 6am, so a night's sleep stays on its own day ----
function xrBlock(b, r, x0, y, hw) {
  const lo = r * 1440 + 360, a = Math.max(b.start, lo), e = Math.min(b.end, lo + 1440);
  if (a >= e) return;
  const x = x0 + Math.round((a - lo) / 60 * hw), w = Math.max(2, Math.round((e - a) / 60 * hw)), col = XR_OWNER[b.owner] || XR_DIM;
  if (b.status === 'kept') { rect(x, y + 2, w, 8, b.want ? mix(col, C('#9cc0ff'), 0.35) : col); rect(x, y + 2, w, 1, mix(col, WHITE, 0.3)); }
  else xrDots(x, y + 2, w, 8, b.status === 'given_up' ? XR_RED : XR_DIM);
  if (b.clash && (G.calm || Math.floor(G.xt * 3) % 2 === 0)) frameR(x - 1, y + 1, w + 2, 10, C('#ff4a4a'));
}
function xrWeek(d, t) {
  const x0 = 34, hw = 11, y0 = 27, rh = 13, wd = 24 * hw;
  // the sky over the day stands in for hour labels: sun at noon, moon at midnight
  for (let i = 0; i < wd; i++) { const h = 6 + i / hw, k = xr01(Math.sin(((h - 6) % 12) / 12 * Math.PI) * 1.8); rect(x0 + i, 22, 1, 2, mix(C('#e8823a'), h < 18 ? C('#7cc4f0') : C('#232a5c'), k)); }
  xrGlyph('sun', x0 + 6 * hw - 3, 14, C('#ffd36b')); xrGlyph('moon', x0 + 18 * hw - 3, 14, C('#b9c6ff'));
  for (let i = 0; i <= 4; i++) rect(x0 + i * 6 * hw, 25, 1, y0 - 25 + 6 * rh, XR_RULE);
  ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].forEach((dn, r) => { text(dn, 6, y0 + r * rh + 3, XR_DIM); rect(x0, y0 + (r + 1) * rh - 1, wd + 1, 1, XR_RULE); });
  // kept blocks go under the ones he gave up; each row wipes in from the left, one after another
  const blocks = d.schedule.blocks.slice().sort((a, b) => (b.status === 'kept') - (a.status === 'kept'));
  for (let r = 0; r < 6; r++) {
    const k = xrOut(xr01((t - r * 0.07) / 0.6)); if (k <= 0) continue;
    clip(x0, y0 + r * rh, wd * k + 1, rh); for (const b of blocks) xrBlock(b, r, x0, y0 + r * rh, hw); clip();
    if (k < 1) rect(x0 + Math.round(wd * k), y0 + r * rh + 1, 1, rh - 3, XR_CYAN);
  }
  // whose time each color is, as faces; then how many of his own things he gave up
  const ly = y0 + 6 * rh + 3; let lx = 6;
  for (const [k, who] of [['nico', ['nico']], ['bea', ['bea']], ['barkada', ['paolo', 'kat', 'marco']], ['ria', ['ria']], ['josh', ['josh']]]) {
    rect(lx, ly + 6, 5, 5, XR_OWNER[k]); lx += 7; who.forEach((id, i) => xrHead(id, lx + i * 9, ly)); lx += 16 + (who.length - 1) * 9 + 8;
  }
  const lost = d.schedule.blocks.filter(b => b.status !== 'kept' && b.mine).length, n = 'x' + lost;
  xrDots(W - 20 - textW(n), ly + 5, 9, 7, lost ? XR_RED : XR_FAINT); text(n, W - 7 - textW(n), ly + 5, lost ? C('#ff9a8a') : XR_FAINT);
  // the clash: the things that cannot both happen, on one zoomed clock. They overlap in red; then the one he drops goes hollow.
  const cy = ly + 20, c = d.schedule.clashes[0], a = t - 0.75; if (a <= 0) return;
  if (!c) { xrGlyph('check', 10, cy + 6, XR_GREEN); text('no clash', 22, cy + 5, XR_GREEN); return; }
  const bs = c.ids.map(id => d.schedule.blocks.find(b => b.id === id)).filter(Boolean).slice(0, 3), lh = bs.length > 2 ? 13 : 17;
  const lo = Math.min(...bs.map(b => b.start)) - 25, hi = Math.max(...bs.map(b => b.end)) + 25, X = m => 30 + Math.round((m - lo) / (hi - lo) * (W - 42));
  const face = { nico: 'nico', josh: 'josh', bea: 'bea', ria: 'ria', barkada: 'marco' }, drop = a > 1.4;
  const o0 = Math.max(...bs.map(b => b.start)), o1 = Math.min(...bs.map(b => b.end)), top = cy + 1, bot = cy + bs.length * lh - 3;
  const lane = (b, i) => { const k = xrOut(xr01((a - i * 0.18) / 0.3)), x = X(b.start); return { y: cy + i * lh, k, x, w: Math.round((X(b.end) - x) * k), gone: drop && b.id === c.drop }; };
  bs.forEach((b, i) => {
    const { y, x, w, gone } = lane(b, i), col = XR_OWNER[b.owner] || XR_DIM;
    if (face[b.owner]) xrHead(face[b.owner], 8, y - 1, Math.min(16, lh - 1));
    if (gone) xrDots(x, y + 1, w, lh - 4, XR_RED); else { rect(x, y + 1, w, lh - 4, col); rect(x, y + 1, w, 1, mix(col, WHITE, 0.3)); }
  });
  if (o1 > o0 && a > 0.55 && !drop) { const sh = G.calm ? 0 : Math.floor(G.xt * 10); for (let x = X(o0); x < X(o1); x++) for (let y = top; y < bot; y++) if ((x + y + sh) % 4 === 0) pset(x, y, C('#ff4a4a')); }
  if (o1 > o0 && a > 0.55) frameR(X(o0), top - 1, X(o1) - X(o0), bot - top + 2, drop ? C('#7a2a2a') : C('#ff4a4a'));
  bs.forEach((b, i) => {
    const { y, k, x, w, gone } = lane(b, i), my = y + 1 + (lh - 4 >> 1); if (k < 1) return;
    const tw = text(b.label, x + 4, my - 3, gone ? XR_DIM : WHITE, { sh: gone ? undefined : C('#0b0914') });
    if (gone) { rect(x + 3, my, tw + 2, 1, XR_RED); xrGlyph('cross', x + w + 4, my - 2, XR_RED); }
  });
  [...new Set(bs.flatMap(b => [b.start, b.end]))].forEach(m => { rect(X(m), bot + 2, 1, 3, XR_FAINT); textC(xrClock(m), X(m), bot + 7, XR_DIM); });
}

// ---- SECRET: the class as a small crowd. Every tie is drawn faint; the tellings that happened play back in order. ----
function xrSecret(d, t) {
  const g = d.gossip, by = {}; for (const n of g.nodes) by[n.id] = n;
  const chest = id => [XR_AT[id][0], XR_AT[id][1] - 9];
  for (const [a, b] of g.edges) { const p = chest(a), q = chest(b); line(p[0], p[1], q[0], q[1], XR_TIE); }
  // the steps: Nico to the barkada first, then one person at a time, in the order they heard
  const steps = [];
  if (g.told) {
    steps.push({ m: g.at, from: 'nico', to: g.nodes.filter(n => n.via === 'nico').map(n => n.id) });
    g.nodes.filter(n => n.via && n.via !== 'nico').sort((a, b) => a.t - b.t).forEach(n => steps.push({ m: n.t, from: n.via, to: [n.id] }));
  }
  const SLOT = 0.95, RUN = 0.6, HOLD = 3.4, total = steps.length * SLOT + HOLD;   // a telling takes RUN of its slot to cross; the last picture holds
  const tt = G.calm ? total - 0.01 : t % total, k = Math.min(steps.length - 1, Math.floor(tt / SLOT)), done = tt >= steps.length * SLOT, heard = {};
  steps.forEach((s, i) => {
    for (const id of s.to) heard[id] = (i + RUN) * SLOT;
    const p = xr01((tt - i * SLOT) / (SLOT * RUN)); if (p <= 0) return;
    for (const id of s.to) {
      const a = chest(s.from), b = chest(id), e = xrIO(p), x = Math.round(a[0] + (b[0] - a[0]) * e), y = Math.round(a[1] + (b[1] - a[1]) * e);
      line(a[0], a[1], x, y, XR_HEAT); if (p < 1) { rect(x - 2, y - 2, 4, 4, XR_HEAT); rect(x - 1, y - 1, 2, 2, C('#fff2c0')); }
    }
  });
  // once it has all played, the way it reached Josh keeps moving
  const reached = done && g.josh;
  if (reached) for (let i = 1; i < g.josh.path.length; i++) {
    const a = chest(g.josh.path[i - 1]), b = chest(g.josh.path[i]), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let u = (G.calm ? 0 : G.xt * 16) % 7; u < len; u += 7) rect(Math.round(a[0] + (b[0] - a[0]) * u / len), Math.round(a[1] + (b[1] - a[1]) * u / len), 2, 2, C('#ffe9a0'));
  }
  // people are grey and nameless until they hear; then they hop, light up and get their name
  for (const id of Object.keys(XR_AT).sort((a, b) => XR_AT[a][1] - XR_AT[b][1])) {
    const [x, y] = XR_AT[id], on = id === 'nico' || (heard[id] !== undefined && tt >= heard[id]), age = on && id !== 'nico' ? tt - heard[id] : 9;
    const hop = age < 0.3 ? Math.round(Math.sin(age / 0.3 * Math.PI) * 3) : 0;
    if (id === 'org') { disc(x, y - 9 - hop, 8, on ? C('#23402f') : C('#17132a')); icon('talk', x - 4, y - 12 - hop, on ? XR_GREEN : XR_FAINT); }
    else drawPerson(id, x, y - hop, id === 'nico' ? 'right' : id === 'josh' ? 'left' : 'down', 0, on ? { flash: age < 0.22 ? 0.75 * (1 - age / 0.22) : 0 } : { sat: 0, alpha: 0.42 });
    if (age < 0.75 || (id === 'josh' && on && reached)) text('!', x - 1, y - 31 - hop, XR_GOLD);
    if (on && id !== 'org') { const nm = PEOPLE[id].name, w = textW(nm); rect(Math.round(x - w / 2) - 2, y + 4, w + 4, 9, XR_BG); textC(nm, x, y + 5, id === 'josh' ? XR_GOLD : XR_INK); }
  }
  const by0 = 146;
  if (!g.told) { text('...', XR_AT.nico[0] + 9, XR_AT.nico[1] - 26, XR_DIM); textC('nothing told yet', W / 2, by0 + 4, XR_FAINT); return; }
  const pw = steps.length * 7 - 3; steps.forEach((s, i) => rect(Math.round(W / 2 - pw / 2) + i * 7, by0 - 9, 4, 2, i <= k ? XR_HEAT : XR_RULE));
  // a clock that runs forward with the playback
  const p = xrIO(xr01((tt - k * SLOT) / (SLOT * RUN))), m = done || k === 0 ? steps[k].m : steps[k - 1].m + (steps[k].m - steps[k - 1].m) * p;
  const cx = 28, cyc = by0 + 8, hr = (m % 720) / 720 * Math.PI * 2, mn = (m % 60) / 60 * Math.PI * 2, cc = reached ? XR_GOLD : XR_INK;
  disc(cx, cyc, 8, cc); disc(cx, cyc, 7, XR_CARD);
  line(cx, cyc, Math.round(cx + Math.sin(mn) * 5), Math.round(cyc - Math.cos(mn) * 5), cc); line(cx, cyc, Math.round(cx + Math.sin(hr) * 3), Math.round(cyc - Math.cos(hr) * 3), XR_HEAT);
  text(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'][Math.floor(m / 1440) % 7], cx + 13, by0, XR_DIM); text(xrClock(m), cx + 13, by0 + 9, cc);
  // the odds, as twenty sampled weeks: the lit ones are the weeks Josh hears by 2am
  const lit = Math.round(g.odds.by_lugaw * 20), shown = Math.floor(xr01(t / 0.9) * 20), wx = W - 112, pct = Math.round(g.odds.by_lugaw * 100) + '%';
  xrHead('josh', wx - 20, by0 + 1);
  for (let i = 0; i < 20; i++) rect(wx + (i % 10) * 6, by0 + 2 + Math.floor(i / 10) * 6, 4, 4, i < Math.min(lit, shown) ? XR_GOLD : i < shown ? C('#3a3456') : XR_RULE);
  text(pct, wx + 64, by0, XR_GOLD); xrGlyph('moon', wx + 64, by0 + 9, XR_FAINT); text('2am', wx + 73, by0 + 9, XR_FAINT);
}

// ---- LOG: the run is a chain of events, each one carrying the hash of the one before ----
function xrLog(d, t) {
  const L = API.last, ev = L.log.slice(-6), p = d.perf, bw = 40, gap = 10, bh = 50, x0 = Math.round((W - ev.length * bw - (ev.length - 1) * gap) / 2), y0 = 24;
  const DAY = { mon: C('#5b8fd6'), tue: C('#5bb6c4'), wed: C('#5ba35a'), thu: C('#c9a13a'), fri: C('#e07a98'), sat: C('#9a7bd0') };
  ev.forEach((e, i) => {
    const a = xr01((t - i * 0.09) / 0.25); if (a <= 0) return;
    const last = i === ev.length - 1, x = x0 + i * (bw + gap), y = y0 - Math.round((1 - xrOut(a)) * 10) + (last && !G.calm && Math.floor(G.xt * 2) % 2 ? 1 : 0);
    const choice = e.type === 'choice', [day, who] = choice ? e.data.id.split('.') : [String(e.data.day || '').toLowerCase().slice(0, 3), ''], dc = DAY[day] || XR_DIM;
    if (i && a >= 1) { rect(x - gap, y0 + 22, gap, 2, XR_FAINT); rect(x - gap + 3, y0 + 20, 4, 6, XR_BG); frameR(x - gap + 3, y0 + 20, 4, 6, XR_DIM); }   // the link
    rect(x, y, bw, bh, XR_CARD); rect(x, y, bw, 10, dc); text(day.toUpperCase(), x + 3, y + 2, C('#0b0914')); text('' + e.seq, x + bw - 3 - textW('' + e.seq), y + 2, C('#0b0914'));
    if (last) frameR(x - 1, y - 1, bw + 2, bh + 2, XR_CYAN);
    if (who === 'barkada') { drawPerson('paolo', x + 12, y + 38, 'down', 0); drawPerson('kat', x + 28, y + 38, 'down', 0); drawPerson('marco', x + 20, y + 41, 'down', 0); }
    else if (PEOPLE[who]) drawPerson(who, x + 20, y + 40, 'down', 0);
    else icon('cal', x + 16, y + 24, XR_DIM);
    if (choice) { const yes = e.data.option === 0; disc(x + bw - 7, y + bh - 7, 6, yes ? XR_GOLD : C('#3a3456')); xrGlyph(yes ? 'check' : 'cross', x + bw - (yes ? 11 : 9), y + bh - (yes ? 10 : 9), yes ? C('#0b0914') : XR_INK); }
    // its hash, as four colors
    for (let j = 0; j < 4; j++) { const v = parseInt(e.hash.slice(j * 2, j * 2 + 2), 16) || 0; rect(x + 6 + j * 7, y + bh + 4, 6, 4, rgb(70 + (v * 7) % 160, 70 + (v * 13) % 160, 90 + (v * 29) % 150)); }
  });
  // what the engine took, on one log scale so 0.1 ms and 40 ms both show
  const ty = 100, ta = t - 0.5;
  [['solver', p.solve_ms], ['gossip', p.gossip_ms], ['reply', API.ms]].forEach(([k, v], i) => {
    const y = ty + i * 14, w = Math.max(2, Math.round(Math.log10(1 + v * 10) / 3 * 96 * xrOut(xr01((ta - i * 0.1) / 0.4))));
    text(k, 10, y, XR_DIM); rect(54, y + 1, 96, 5, XR_RULE); rect(54, y + 1, w, 5, XR_CYAN); text(v + ' ms', 156, y, XR_INK);
  });
  text(API.mode === 'browser' ? 'runs in your browser' : 'runs on a server', 10, ty + 46, XR_FAINT);
  // the fade the engine worked out, shown on him
  const fx = 214, f = d.fade / 100, fk = xrOut(xr01(ta / 0.6));
  drawScaled('nico', fx, ty - 6, 2, f * 0.9 * fk, 'down');
  rect(fx + 40, ty + 20, 52, 5, XR_RULE); rect(fx + 40, ty + 20, Math.round(52 * f * fk), 5, C('#9cc0ff')); text('fade', fx + 40, ty + 8, XR_DIM); text('' + Math.round(d.fade * fk), fx + 40, ty + 28, XR_INK);
}
