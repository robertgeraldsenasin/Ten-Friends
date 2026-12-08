// ============================================================
//  X-RAY (press X): pauses the game and shows what the engine is doing.
//  Left: Nico's week as the solver scheduled it. Right: the secret moving through the class.
//  Bottom: the clash and its minimal explanation, the event log, and the timings.
// ============================================================
const XR_OWNER = { nico: C('#3f6fb5'), school: C('#56607a'), josh: C('#e39b3a'), bea: C('#e07a98'), barkada: C('#c4473e'), ria: C('#5ba35a') };
const XR_NODES = ['nico', 'marco', 'paolo', 'kat', 'bea', 'ria', 'org', 'josh'];
function xrX(m) { return 26 + (((m - 360) % 1440) + 1440) % 1440 / 60 * 7; }
function xrRow(m) { return Math.floor((m - 360) / 1440); }
function xrBlock(b, y0) {
  // split at the 6am day boundary so a night's sleep wraps onto the next row
  let a = b.start, e = b.end;
  while (a < e) {
    const row = xrRow(a), cut = Math.min(e, (row + 1) * 1440 + 360);
    if (row >= 0 && row < 6) {
      const x = Math.round(xrX(a)), w = Math.max(1, Math.round((cut - a) / 60 * 7)), y = y0 + row * 11 + 2, col = XR_OWNER[b.owner] || C('#8c86a3');
      if (b.status === 'kept') { rect(x, y, w, 7, b.want ? mix(col, C('#9cc0ff'), 0.35) : col); rect(x, y, w, 1, mix(col, WHITE, 0.3)); }
      else for (let i = 0; i < w; i++) for (let j = 0; j < 7; j++) if ((i === 0 || i === w - 1 || j === 0 || j === 6) && (i + j) % 2 === 0) pset(x + i, y + j, b.status === 'given_up' ? C('#ff6a6a') : C('#8c86a3'));
      if (b.clash && Math.floor(G.xt * 4) % 2 === 0) frameR(x - 1, y - 1, w + 2, 9, C('#ff4a4a'));
    }
    a = cut;
  }
}
function drawXray() {
  rectA(0, 0, W, H, C('#06050c'), 0.93);
  rect(0, 0, W, 11, C('#141024')); text('X-RAY', 4, 2, C('#5fd8ff'));
  const d = G.srv;
  if (!API.online || !d) {
    text(API.online ? 'engine online, no run yet' : 'this run uses the built-in rules', 38, 2, C('#ff8a7a'));
    const why = API.pyState === 'loading' ? ['The engine is still loading in your browser.', 'Start a new run from the title once it says ready.']
      : API.pyState === 'ready' ? ['The engine finished loading after this run began.', 'The next run will use it.']
      : ['Run  python -m sige serve  and open', 'http://127.0.0.1:8000 to see the engine.'];
    textC(why[0], W / 2, 74, C('#cfc8e6')); textC(why[1], W / 2, 86, C('#cfc8e6'));
    textC('X to go back', W / 2, 160, C('#6a6488')); return;
  }
  const L = API.last; text((API.mode === 'browser' ? 'Python in your browser' : 'server') + ' · seq ' + L.seq + ' · ' + L.hash.slice(0, 6) + ' · ' + API.ms + 'ms', 38, 2, C('#8c86a3'));
  // ---- week timeline ----
  const y0 = 22;
  ['6a', '12p', '6p', '12a'].forEach((h, i) => text(h, 26 + i * 42, 13, C('#6a6488')));
  ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].forEach((dn, i) => { text(dn, 3, y0 + i * 11 + 2, C('#8c86a3')); rect(26, y0 + i * 11 + 10, 168, 1, C('#1d1830')); });
  for (let i = 0; i <= 4; i++) rect(26 + i * 42, y0, 1, 66, C('#1d1830'));
  const blocks = d.schedule.blocks.slice().sort((a, b) => (b.status === 'kept') - (a.status === 'kept'));
  for (const b of blocks) xrBlock(b, y0);
  let lx = 4; for (const [k, lab] of [['nico', 'mine'], ['bea', 'Bea'], ['barkada', 'barkada'], ['ria', 'Ria'], ['josh', 'Josh']]) { rect(lx, 92, 5, 5, XR_OWNER[k]); lx += 7 + text(lab, lx + 7, 91, C('#8c86a3')) + 6; }
  const lost = d.schedule.blocks.filter(b => b.status !== 'kept' && b.mine).map(b => b.label.replace('arcade with Josh', 'arcade') + ' ' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][Math.floor(b.est / 1440)]);
  let y = 101;
  for (const ln of wrap(lost.length ? 'his own time lost: ' + lost.join(', ') : 'nothing of his own lost', 190).slice(0, 2)) { text(ln, 4, y, lost.length ? C('#ff9a8a') : C('#9be39a')); y += 9; }
  // ---- clash ----
  y = 121;
  if (d.schedule.clashes.length) {
    const c = d.schedule.clashes[0];
    text('CLASH (minimal set of ' + c.ids.length + ')', 4, y, C('#ff6a6a')); y += 10;
    for (const ln of wrap(c.text, 190).slice(0, 4)) { text(ln, 4, y, C('#cfc8e6')); y += 9; }
    y += 1;
    const lab = id => (d.schedule.blocks.find(b => b.id === id) || { label: id }).label;
    text('pleaser drops: ' + lab(c.drop), 4, y, C('#ffb84b'));
  } else text('no clash in his week', 4, y, C('#9be39a'));
  // ---- gossip graph ----
  const g = d.gossip, cx = 258, cy = 50, R = 30, pos = {};
  XR_NODES.forEach((n, i) => { const a = -Math.PI / 2 + i / XR_NODES.length * Math.PI * 2; pos[n] = [Math.round(cx + Math.cos(a) * R * 1.25), Math.round(cy + Math.sin(a) * R)]; });
  text('THE SECRET', 200, 13, C('#5fd8ff'));
  for (const [a, b] of g.edges) line(pos[a][0], pos[a][1], pos[b][0], pos[b][1], C('#241e38'));
  for (const s of ['marco', 'paolo', 'kat']) if (g.told) line(pos.nico[0], pos.nico[1], pos[s][0], pos[s][1], C('#7a4a2a'));
  const byId = {}; for (const n of g.nodes) byId[n.id] = n;
  if (g.told) for (const n of g.nodes) if (n.via && pos[n.via] && pos[n.id]) line(pos[n.via][0], pos[n.via][1], pos[n.id][0], pos[n.id][1], C('#e39b3a'));
  if (g.josh) for (let i = 1; i < g.josh.path.length; i++) { const a = pos[g.josh.path[i - 1]], b = pos[g.josh.path[i]]; if (a && b && Math.floor(G.xt * 3) % 2 === 0) line(a[0], a[1], b[0], b[1], C('#ffe27a')); }
  for (const n of XR_NODES) {
    const [x, yy] = pos[n], info = byId[n] || {}, heard = g.told && info.t !== null && info.t !== undefined;
    disc(x, yy, 3, n === 'nico' ? C('#3f6fb5') : heard ? C('#ffb84b') : C('#3a3456'));
    textC((PEOPLE[n] ? PEOPLE[n].name : 'Committee'), x, yy + 5, n === 'josh' ? C('#ffc46b') : C('#8c86a3'));
  }
  y = 96;
  if (!g.told) text('nothing told yet', 200, y, C('#6a6488'));
  else {
    text(g.josh ? 'Josh hears ' + g.josh.clock.replace('Fri ', '').replace('Sat ', 'Sat ') : 'Josh never hears', 200, y, C('#ffc46b')); y += 9;
    if (g.josh) { text('path: ' + g.josh.path.map(p => (PEOPLE[p] ? PEOPLE[p].name : p)).join('>'), 200, y, C('#cfc8e6')); y += 9; }
    text('odds by 2am: ' + Math.round(g.odds.by_lugaw * 100) + '%', 200, y, C('#cfc8e6')); y += 9;
    text('(' + g.odds.samples + ' sampled weeks)', 200, y, C('#6a6488'));
  }
  // ---- log + perf ----
  y = 134; text('EVENTS', 200, y, C('#5fd8ff')); if (API.line) text('line: ' + API.line.source, 250, y, C('#6a6488')); y += 9;
  for (const e of L.log.slice(-3)) { const s = '#' + e.seq + ' ' + (e.type === 'choice' ? e.data.id + ' ' + (e.data.option === 0 ? 'yes' : 'no') : e.type + ' ' + (e.data.day || '')); text(s, 200, y, C('#8c86a3')); y += 9; }
  const p = d.perf;
  text('fade ' + d.fade + ' · solve ' + p.solve_ms + 'ms', 200, 171, C('#6a6488'));
}
