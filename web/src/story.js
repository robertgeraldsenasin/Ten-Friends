// ============================================================
//  STORY: Ten Friends by Friday (codename sige, from the original Tagalog title "Sige Lang"). Built on Gerald's people-pleaser game idea:
//  every time Nico says yes against himself, the person in front of him blurs a little more.
// ============================================================
const npc = (pid, x, y, dir, o) => Object.assign({ pid, x, y, dir, fr: 0, seed: Math.floor(Math.random() * 90) }, o || {});
function ent(id) { return G.scene && G.scene.npcs ? G.scene.npcs.find(n => n.pid === id) : null; }
function fadeUp(n) { if (API.online) return; G.fade = clamp((G.fade || 0) + n, 0, 100); }
function blurUp(pid, n) { if (API.online) return; G.blur[pid] = clamp((G.blur[pid] || 0) + n, 0, 1); }
const Y = t => ({ t, sige: true }), N = t => ({ t, hard: true });
async function yes(a, b) { return (await choose([Y(a), N(b)])) === 0; }
async function gain(ids, label) {
  for (const id of ids) {
    if (G.friends.includes(id)) continue;
    G.friends.push(id);
    const e = ent(id), x = e ? e.x : W - 30, y = e ? e.y - 30 : 22;
    FX.sparkle(x, y, [PEOPLE[id] ? PEOPLE[id].shirt : C('#7aa07a'), C('#fff3b0'), WHITE], 12);
    FX.float(x, y - 6, label || '+1 friend', C('#fff3b0')); SFX.chime(); G.hudPulse = 1;
    await wait(0.3);
  }
}
function allDone() { return until(() => G.scene.npcs.every(n => !n.req || n.done) && !G.lock); }
function objList() {
  const sc = G.scene; if (!sc || !sc.npcs) return '';
  const seen = {}, left = [];
  for (const n of sc.npcs) { if (!n.req || n.done) continue; if (n.grp) { if (seen[n.grp]) continue; seen[n.grp] = 1; left.push('the barkada'); } else left.push(nameOf(n.pid)); }
  return left.length ? 'talk to: ' + left.join(', ') : '';
}

// ---------- places ----------
function campus(day, npcs) {
  const sc = new MapScene({
    bg: () => bgCampus(day),
    obs: [[0, 0, W, 51], [44, 94, 16, 8], [60, 92, 28, 12], [112, 64, 28, 15], [180, 64, 28, 15], [236, 48, 84, 48], [0, 130, 40, 50], [124, 148, 9, 5]].concat(day > 0 ? [[148, 110, 52, 15]] : []),
    bounds: [4, 52, 316, 172], start: { x: 160, y: 58, dir: 'down' },
    props: [TRUNK, LAMP].concat(day > 0 ? [ORGTABLE] : []), npcs,
    umbrella: day === 2 ? (n => n.pid !== 'ben') : null,
    tick(dt) { const p = this.p, near = p.x < 68 && p.y > 142; if (near && !this.kn) SFX.konbini(); this.kn = near; this.door = clamp((this.door || 0) + (near ? 4 : -3) * dt, 0, 1); },
    under() { drawKonbiniDoor(this.door || 0); if (day === 1) for (let k = 0; k < 3; k++) { const cx = ((G.time * 9 + k * 150) % 480) - 80, cy = 74 + k * 36; ellF(cx, cy, 48, 13, (x, y, d) => { if (y >= 46 && (d < 0.6 || dith(x, y) < (1 - d) / 0.4)) pmul(x, y, 0.86); }); } },
    over() { drawCanopy(); },
    post() { POST.sat = clamp(1 - (G.fade || 0) / 100 * 0.85, 0.1, 1); if (day === 1) POST.tint = [0.94, 0.95, 1]; if (day === 2) POST.tint = [0.8, 0.83, 0.94]; },
  });
  sc.kind = 'campus'; setScene(sc);
  if (day === 0) WX.leaves = 0.7;
  if (day === 2) { WX.rain = 0.85; WX.floor = [54, 176]; }
  return sc;
}
function room() {
  const sc = new MapScene({
    bg: bgRoom, obs: [[0, 0, W, 77], [102, 46, 78, 42], [234, 58, 86, 94]], bounds: [8, 78, 312, 174], start: { x: 74, y: 124, dir: 'down' },
    npcs: [
      { thing: 1, label: 'phone', x: 153, y: 140, ly: 10, talk: roomPhone },
      { thing: 1, label: 'mirror', x: 211, y: 82, ly: 22, req: 1, talk: roomMirror },
      { thing: 1, label: 'sketchbook', x: 148, y: 92, ly: 12, talk: roomSketch },
      { thing: 1, label: 'window', x: 52, y: 82, ly: 16, talk: roomWindow },
      { thing: 1, label: 'futon', x: 230, y: 112, ly: 12, talk: roomBed },
    ],
    light() {
      return G.lampOn ? makeLight([0.6, 0.58, 0.64], [{ x: 167, y: 40, r: 160, c: [0.7, 0.5, 0.28] }, { x: 52, y: 100, r: 60, sy: 0.6, c: [0.12, 0.16, 0.3] }])
        : makeLight([0.3, 0.32, 0.46], [{ x: 52, y: 104, r: 66, sy: 0.6, c: [0.3, 0.35, 0.55] }, { x: 153, y: 140, r: 24, c: [0.35, 0.45, 0.7] }]);
    },
    under() {
      clip(27, 13, 50, 38);
      for (let i = 0; i < 14; i++) { const x = 27 + ((i * 37 + Math.floor(G.time * 50) * (1 + i % 3)) % 50), y = 13 + ((i * 53 + Math.floor(G.time * 140)) % 38); line(x, y, x - 1, y + 3, C('#6a7fa8')); }
      clip();
      rect(150, 135, 6, 9, C('#15131c')); rect(151, 136, 4, 6, (Math.floor(G.time * 2) % 2 && !G.f.sent) ? C('#9cc0ff') : C('#3a4a6a'));
      if (G.lampOn) rect(163, 35, 9, 1, C('#ffe7a8'));
    },
    over() { const p = this.p; if (Math.abs(p.x - 211) < 22 && p.y < 114) { clip(198, 10, 26, 50); drawPerson('nico', 211 + (211 - p.x) * 0.3, 58, 'down', 0, { blur: G.f.remembered ? 0.04 : 0.85, alpha: 0.7 }); clip(); } },
    post() {
      POST.sat = G.roomSat === undefined ? 0.08 : G.roomSat;
      if (G.wave) { const w = G.wave, base = POST.sat; POST.satFn = (x, y) => { const d = Math.hypot(x - w.x, y - w.y); return d < w.r ? 1 : d < w.r + 6 ? 1.35 : base; }; }
    },
  });
  sc.kind = 'room'; return setScene(sc);
}
function street(open) {
  const sc = new MapScene({
    bg: () => bgStreet(open), obs: [[0, 0, W, 86], [186, 50, 120, 60], [146, 114, 11, 8]], bounds: [6, 88, 314, 172], start: { x: 26, y: 134, dir: 'right' }, props: [STREETLAMP],
    light: () => makeLight([0.3, 0.32, 0.5], [{ x: 138, y: 124, r: 88, sy: 0.55, c: [0.95, 0.68, 0.35] }, { x: 138, y: 30, r: 26, c: [1, 0.85, 0.5] }, { x: 104, y: 70, r: 34, c: [0.4, 0.48, 0.62] }]
      .concat(open ? [{ x: 224, y: 80, r: 60, c: [1, 0.78, 0.45] }, { x: 262, y: 71, r: 24, c: [0.9, 0.7, 0.75] }, { x: 286, y: 86, r: 42, c: [1, 0.72, 0.4] }, { x: 236, y: 122, r: 52, sy: 0.6, c: [0.55, 0.38, 0.2] }] : [{ x: 63, y: 50, r: 22, c: [0.45, 0.16, 0.14] }])),
    init() { for (let i = 0; i < 5; i++) P_({ kind: 'moth', x: 138, y: 30, life: 1e9, seed: rr(0, 6), r: rr(5, 12), sp: rr(2, 5), up: p => { p.x = 138 + Math.cos(p.t * p.sp + p.seed) * p.r; p.y = 30 + Math.sin(p.t * p.sp * 1.3 + p.seed) * p.r * 0.5; } }); },
    tick(dt) {
      if (open) {
        this.st = (this.st || 0) - dt; if (this.st <= 0) { this.st = 0.13; FX.steam(209, 73); if (Math.random() < 0.5) FX.steam(229, 76); }
        this.tt = (this.tt === undefined ? 4 : this.tt) - dt;
        if (this.tt <= 0 && !this.train) { this.train = { x: W + 12, cars: 9 }; SFX.train(5.2); }
        if (this.train) { this.train.x -= 125 * dt; if (this.train.x < -340) { this.train = null; this.tt = 26; } }
        const p = this.p, near = Math.abs(p.x - 284) < 22 && p.y < 132;
        this.namp = (this.namp || 0.5) + ((0.5 + (near ? 2.5 : 0) + (this.train ? 1.5 : 0)) - (this.namp || 0.5)) * Math.min(1, dt * 3);
      }
      if (this.bell) { this.bt = (this.bt || 0) - dt; if (this.bt <= 0) { this.bt = 0.42; SFX.bell(this.bi = (this.bi || 0) + 1); } }
    },
    under() {
      if (this.train) drawTrain(this.train.x, this.train.cars);
      drawCrossing(!!this.bell, !!this.bell);
      if (!open) return;
      clip(255, 64, 15, 17); drawParol(262, 70); clip();
      drawNoren(275, 62, this.namp || 0.5);
      const rat = this.train ? Math.floor(G.time * 18) : -1;
      for (let i = 0; i < 3; i++) { const bx = 236 + i * 6, by = 80 - (rat >= 0 && hash(i, rat, 7) < 0.5 ? 1 : 0); rect(bx, by, 5, 4, C('#f4f0e8')); rect(bx, by, 5, 1, C('#5a9ad0')); }
    },
    post() { POST.sat = G.streetSat === undefined ? 1 : G.streetSat; },
  });
  sc.kind = 'street'; setScene(sc); return sc;
}

// ---------- title, prologue ----------
function titleScene(skip) {
  const s = {
    kind: 'title', t: skip ? 3 : 0, on: !!skip, ty: 20,
    enter() {
      if (skip) return;
      for (const [line, sc, y] of [['TEN FRIENDS', 4, s.ty], ['BY FRIDAY', 3, s.ty + 32]]) {
        let cx = Math.round(W / 2 - textW(line, sc) / 2);
        for (const ch of line) { const g = gl(ch); for (let k = 0; k < g.px.length; k += 2) P_({ kind: 'sq', s: sc, fade: false, x: rr(0, W), y: rr(0, H), tx: cx + g.px[k] * sc + sc / 2, ty: y + g.px[k + 1] * sc + sc / 2, seek: rr(1.6, 3.2), c: pick([C('#ffd36b'), C('#ff9fbc'), C('#9cc0ff'), C('#f2e9d8')]), life: 2.5, layer: 't' }); cx += (g.w + 1) * sc; }
      }
    },
    update(dt) {
      s.t += dt;
      if (s.t > 2.3 && !s.on) { s.on = true; SFX.chime(); FX.sparkle(W / 2, 40, [C('#ffd36b'), WHITE, C('#ff9fbc')], 26); }
      if (Math.random() < dt * 14) P_({ kind: 'px', x: rr(0, W), y: H + 1, vx: rr(-3, 3), vy: rr(-16, -6), c: pick([C('#3a3456'), C('#55507a'), C('#8a7a50')]), life: rr(5, 10) });
    },
    draw() {
      vgrad(0, H, C('#0f0c1a'), C('#2a2140'));
      ellF(160, 134, 60, 8, (x, y, d) => { if (dith(x, y) < (1 - d) * 0.6) pset(x, y, C('#3a2f52')); });
      const b = (Math.sin(s.t * 0.9) + 1) / 2 * 0.8; drawShadow(160, 132, 6); drawPerson('nico', 160, 132, 'down', 0, { blur: b, seed: 3 });
    },
    drawUI() {
      if (s.on) { for (const [line, sc, y] of [['TEN FRIENDS', 4, s.ty], ['BY FRIDAY', 3, s.ty + 32]]) { textC(line, W / 2 + 1, y + 2, C('#5a2a1a'), { scale: sc }); textC(line, W / 2, y, C('#ffd36b'), { scale: sc }); } }
      textC('a short game about saying yes', W / 2, 80, C('#cfc8e6'));
      const es = API.mode === 'server' ? ['engine: server', C('#9be39a')] : API.pyState === 'ready' ? ['engine: running in your browser', C('#9be39a')]
        : API.pyState === 'loading' ? ['loading engine' + '...'.slice(0, 1 + Math.floor(s.t * 2) % 3), C('#ffd36b')] : API.pyState === 'failed' ? ['engine failed to load: built-in rules', C('#ff8a7a')] : null;
      if (es) text(es[0], W - textW(es[0]) - 4, 3, es[1]);
      if (s.t > 2.5) {
        if (Math.floor(s.t * 2) % 2 === 0) textC(G.touch ? 'tap A to start' : 'press SPACE to start', W / 2, 146, C('#f2e9d8'));
        textC(G.touch ? '' : 'F effects gallery · M mute · R reduce motion', W / 2, 158, C('#8c86a3'));
        textC(G.touch ? 'pad to walk · A to talk' : 'arrows or WASD to walk · SPACE to talk', W / 2, 169, C('#6a6488'));
      }
    },
  };
  return s;
}
async function title() {
  setScene(titleScene()); playMusic('title'); G.musDrop = 0; G.wipe = 1; await fadeIn(0.8);
  for (;;) {
    let pickd = null;
    await until(() => { if (G.scene.t < 2.4) return false; if (hit('f')) pickd = 'f'; else if (hit('a')) pickd = 'a'; return !!pickd; });
    if (pickd === 'a') break;
    await fadeOut(0.4); setScene(galleryScene()); await fadeIn(0.4);
    await until(() => hit('a') || hit('esc') || hit('f'));
    await fadeOut(0.4); setScene(titleScene(true)); await fadeIn(0.4);
  }
  SFX.select(); await fadeOut(0.8); G.musDrop = undefined;
}
async function prologue() {
  setScene(SC.black()); playMusic(null); G.wipe = 0;
  const lines = [
    'Ninth grade, my first year in Japan. I spent every lunch break in the school library.',
    'There are 212 ceiling tiles in there. I counted. Twice.',
    "I couldn't read the board yet. Nobody bothers you in the library. Nobody sits with you, either.",
    'Except Josh. He sat with me, and he helped me count the second time.',
    'First sem of college, I still ate lunch alone. Josh had his class. I had mine.',
    'Second sem is a clean save file.',
    "New rule: sige lang. Sure, go ahead, no problem. Be easy to like. Never be the reason someone's disappointed.",
    "Ten friends by Friday. That's the quest.",
  ];
  for (const l of lines) await narrate(l);
  SFX.chime(); FX.sparkle(W / 2, H / 2 + 4, [C('#ffd36b'), WHITE], 22);
  await narrate('NEW QUEST: 10 FRIENDS BY FRIDAY', { c: C('#ffd36b'), auto: 1.4 });
  G.wipe = 1;
}
async function waitForEngine() {
  if (API.pyState !== 'loading') return;
  G.wipe = 0; G.card = { title: 'starting the engine', sub: 'Python is loading in your browser', a: 1, sc: 1 };
  const t0 = G.time; await until(() => API.pyState !== 'loading' || G.time - t0 > 20);
  G.card = null; G.wipe = 1;
}
async function endDay(name, last, diary) {
  G.cut = true; await wait(0.3);
  if (last) await think(last);
  await fadeOut(0.9); G.hud = false; G.obj = null; setScene(SC.black());
  await dayCard(name, 'friends: ' + G.friends.length + '/10', { scale: 2, hold: 1.1 });
  G.wipe = 0; await narrate(diary); G.wipe = 1; G.cut = false;
}

// ---------- MONDAY ----------
async function monday() {
  G.dayLabel = 'MON';
  setScene(SC.black()); await recDay('Mon'); await dayCard('MONDAY', 'second sem, week one');
  campus(0, [
    npc('josh', 76, 112, 'down', { req: 1, talk: monJosh }),
    npc('bea', 198, 62, 'left', { req: 1, talk: monBea }),
    npc('marco', 256, 106, 'down', { req: 1, grp: 'b', talk: monBark }),
    npc('paolo', 276, 102, 'down', { grp: 'b', talk: monBark }),
    npc('kat', 296, 107, 'left', { grp: 'b', talk: monBark }),
    npc('ben', 48, 160, 'right', { talk: monBen }),
  ]);
  playMusic('day'); G.hud = true; G.obj = objList; G.cut = true; G.wipe = 1; await fadeIn(0.8);
  await think('Okay. Day one of the new rule.');
  await think('Sige lang to everything. Be easy to like. Ten friends by Friday.');
  G.cut = false;
  await allDone();
  const n = G.friends.length;
  await endDay('MONDAY', 'The bell. Day one, done.',
    n >= 4 ? n + ' new friends in one day. Maybe I was always good at this.' : n >= 2 ? n + ' new friends. Not bad for day one.' : "One new friend. Slow, but it's something.");
}
async function monJosh() {
  await say('josh', 'Library kid!');
  await think('Only Josh gets to call me that. We go back to ninth grade.');
  await say('josh', "Friday. Arcade, then lugaw at Lyn's at 2am. Like old times. You in?");
  const r = await choose([Y('Sige lang!'), { t: "Obviously. Friday's ours." }]); await rec('mon.josh', r);
  if (r === 0) { await say('josh', "'Sige lang.' Wow. Contain your excitement, pre."); await say('josh', "Friday, then. Don't flake."); }
  else await say('josh', "That's what I like to hear.");
  await think("I don't count Josh in the ten. Josh is just Josh.");
}
async function monBea() {
  await say('bea', "Hi! You're Nico, right? Thermo groupmate?");
  await say('bea', 'Okay, huge favor. Can you do my part of the slides? I have circle stuff tonight and I literally cannot.');
  await say('bea', "I'll send you my notes. You'd be a lifesaver, promise.");
  const said = await yes('Sige lang! Send them over.', 'I have my own part due. Can we split it?'); await rec('mon.bea', said ? 0 : 1);
  if (said) {
    G.f.bea1 = true; fadeUp(15); blurUp('bea', 0.3);
    const m = await runMinigame(Slides('bea1'));
    await say('bea', m.hits >= m.n - 2 ? "Wait, you fixed my fonts too?? You're too nice!" : "Omg, thank you! Some slides look a little... it's fine! Thank you!");
    await gain(['bea']);
    await think('Plus one. Easy.');
  } else {
    fadeUp(-5);
    await say('bea', "Oh. Yeah, okay. That's fair.");
    await say('bea', "I'll do mine tonight. Sorry for dumping it on you.");
    await think("She didn't hate me for it. Huh.");
  }
}
async function monBark() {
  await say('marco', 'Uy, the new guy! Nico, right?');
  await say('paolo', "House rule: the new guy buys everyone milk tea. Then you're officially in.");
  await say('kat', 'Just kidding.');
  await say('kat', '...Not really, though.');
  const said = await yes('Sige lang! What do you guys want?', "I'm kinda broke this week. Next time?"); await rec('mon.barkada', said ? 0 : 1);
  if (said) {
    G.f.libre = true; fadeUp(20); blurUp('marco', 0.3); blurUp('paolo', 0.35); blurUp('kat', 0.35);
    await runMinigame(Libre());
    await say('marco', "You're solid, pre!");
    await gain(['marco', 'paolo', 'kat']);
    await think("¥90 left. That's one onigiri until Friday.");
    await think('Worth it.');
  } else {
    fadeUp(-5);
    await say('marco', 'All good, pre. Sit with us anyway.');
    await say('paolo', "Next libre's on you. Kidding!");
    await gain(['marco']);
    await think("I didn't pay for anything, and I still got a seat.");
  }
}
async function monBen() { await say('ben', 'Morning, hijo. Point card?'); await say('ben', '...Okay. Ingat, hijo.'); await think('He says that to everyone. I still like hearing it.'); }

// ---------- WEDNESDAY ----------
async function wednesday() {
  G.dayLabel = 'WED';
  setScene(SC.black()); await recDay('Wed'); await dayCard('WEDNESDAY', 'festival helpers wanted');
  campus(1, [
    npc('josh', 76, 112, 'down', { req: 1, talk: wedJosh }),
    npc('bea', 104, 90, 'right', { req: 1, talk: wedBea }),
    npc('marco', 232, 128, 'left', { req: 1, talk: wedMarco }),
    npc('paolo', 250, 122, 'left', { talk: wedPaolo }),
    npc('ria', 174, 116, 'down', { req: 1, talk: wedRia }),
    npc('ben', 48, 160, 'right', { talk: wedBen }),
  ]);
  playMusic('day'); G.hud = true; G.obj = objList; G.cut = true; G.wipe = 1; await fadeIn(0.8);
  await think(G.friends.length >= 4 ? "My phone hasn't stopped buzzing since Monday. Group chats, mostly." : "Wednesday. The courtyard's packed with circle booths.");
  if (G.fade >= 30) await think('Everything looks a little washed out today. Must be the clouds.');
  G.cut = false;
  await allDone();
  await endDay('WEDNESDAY', 'Okay. Two days down.',
    G.fade >= 40 ? 'Everyone needs something from me. That means they need me. Right?' : 'Said no to someone today. Nothing exploded.');
}
async function wedBea() {
  if (G.f.bea1) await say('bea', 'Niiico! Sensei loved the slides. Like, LOVED.');
  else await say('bea', "Hey! I did my own slides Monday. Sensei said they were 'fine.' Ha.");
  await say('bea', "Sooo, the written report. Could you...? You're just better at this stuff.");
  const said = await yes('Sige lang!', G.f.bea1 ? "I did the slides already. The report's yours." : "I'll proofread it. But you write it."); await rec('wed.bea', said ? 0 : 1);
  if (said) {
    G.f.bea2 = true; fadeUp(15); blurUp('bea', 0.35);
    await runMinigame(Slides('bea2'));
    await say('bea', 'Love you, bestie!');
    if (!G.friends.includes('bea')) await gain(['bea']);
    await think("Bestie. We've had, like, two conversations.");
  } else {
    fadeUp(-5); G.blur.bea = Math.max(0, (G.blur.bea || 0) - 0.2);
    await say('bea', "...Yeah. Okay. That's fair.");
    await say('bea', 'Thanks for not just saying yes, actually. Weirdly.');
    if (!G.friends.includes('bea')) await gain(['bea']);
  }
}
async function wedMarco() {
  await say('marco', "Pre! Roll call later. Do daihen for me? Say 'Hai!' in two voices.");
  await say('paolo', 'He does a mean Marco voice, I bet.');
  const said = await yes("Sige lang! 'Hai!'", "If Sensei catches me, we're both dead. No."); await rec('wed.marco', said ? 0 : 1);
  if (said) {
    G.f.marco = true; fadeUp(10); blurUp('marco', 0.25);
    await say('marco', 'Legend.');
    await think("At roll call I said 'Hai!' in two voices. Neither one sounded like me.");
  } else {
    fadeUp(-5);
    await say('marco', 'Hahaha. Chicken! Kidding, kidding. Fair.');
  }
}
async function wedPaolo() { await say('paolo', "Marco's looking for you, pre. Something about roll call."); }
async function wedRia() {
  if (G.f.bea1) await say('ria', "Hi! You're the guy who did Bea's slides, right?");
  else await say('ria', 'Hi! First-year? Want to help with the festival?');
  await say('ria', 'We need logistics help for Festival Eve. This Friday, 7pm. Free happi coat!');
  const said = await yes('Sige lang! Sign me up.', 'I have plans Friday. Next event?'); await rec('wed.ria', said ? 0 : 1);
  if (said) {
    G.f.ria = true; fadeUp(15); blurUp('ria', 0.35);
    await say('ria', "Yay! Medium happi? I'll add you to the committee chat on Friday.");
    await gain(['ria']);
    await think("Friday. Something's on Friday.");
    await think("...It's probably fine.");
  } else {
    fadeUp(-5);
    await say('ria', 'Mottainai! Next time, okay?');
  }
}
async function wedJosh() {
  await say('josh', "Pre. Can I tell you something? Don't make it weird.");
  await say('josh', "I failed Calc 1. I'm retaking it. My parents don't even know.");
  await say('josh', "You're the only one I told. Library rules.");
  await think('Library rules. What gets said in the library stays there. We made that up when we were fourteen.');
  const r = await choose([Y('Sige lang.'), { t: 'Library rules. I got you.' }]); await rec('wed.josh', r);
  if (r === 0) await say('josh', '...Okay. Thanks, I guess.');
  else await say('josh', 'Thanks, pre.');
  await say('josh', 'See you Friday!');
}
async function wedBen() {
  await say('ben', 'Hijo, have you eaten yet?');
  await say('ben', 'You look like you skipped breakfast. Go eat something.');
  await say('nico', 'Later, Kuya.');
  await think("Later. There's always later.");
}

// ---------- FRIDAY ----------
async function friday() {
  G.dayLabel = 'FRI';
  setScene(SC.black()); await recDay('Fri'); await dayCard('FRIDAY', 'rain all day');
  campus(2, [
    npc('marco', 256, 106, 'down', { req: 1, grp: 'b', talk: friBark }),
    npc('paolo', 276, 102, 'down', { grp: 'b', talk: friBark }),
    npc('kat', 296, 107, 'left', { grp: 'b', talk: friBark }),
    npc('bea', 198, 62, 'left', { req: 1, talk: friBea }),
    npc('ria', 174, 116, 'down', { req: G.f.ria ? 1 : 0, talk: friRia }),
    npc('ben', 48, 160, 'right', { talk: friBen }),
  ]);
  playMusic('day'); G.hud = true; G.obj = objList; G.cut = true; G.wipe = 1; await fadeIn(0.8);
  await think("Friday. It's been raining since six.");
  if (G.fade >= 40) await think('I keep blanking on names lately. They all know mine, though.');
  const clash = API.online && G.srv && G.srv.schedule.clashes[0];
  await think(clash ? clash.thought : G.f.ria ? "Festival Eve at seven. Arcade with Josh at seven. I'll figure it out." : 'Arcade with Josh tonight. Just get through the day.');
  G.cut = false;
  await allDone();
  G.cut = true; await wait(0.4);
  await think(G.f.ria ? "Seven o'clock. Festival Eve first. I'll text Josh after." : "Seven o'clock. Arcade time.");
  await fadeOut(1); G.hud = false; G.obj = null; G.cut = false;
}
async function friBen() {
  await say('ben', "It'll rain all day, hijo. Got an umbrella?");
  await say('nico', "I'm fine, Kuya.");
  await think("Sige lang. Daijoubu. I'm fine. Same thing, three languages.");
}
async function friBea() {
  if (G.f.bea2) {
    await say('bea', 'Bestie!! We got an S on the report!! An S!!');
    await think("...What's her name again?");
    await think("B-something. We've been groupmates all week.");
    await say('bea', "I'll treat you sometime! Bye!");
  } else if (G.f.bea1) {
    await say('bea', 'Nico! Got an A on the report. Did it all myself!');
    await say('bea', 'Thanks for Monday, though. Seriously.');
  } else {
    await say('bea', 'Nico! Got a B on the report. All mine, haha.');
    await say('bea', 'Lunch next week? My treat, for real.');
    await think('I said no to her once. Now she wants to buy me lunch.');
  }
  const ln = await apiLine('bea', 6000);
  if (ln && ln.text && ln.text !== '...') await say('bea', ln.text);
}
async function friBark() {
  await say('kat', "Wait, why's Josh been so quiet lately? He used to be so loud.");
  await say('paolo', 'Broken hearted? Hahaha.');
  await say('marco', "Nico, you're his friend. Spill.");
  const said = await yes("He's retaking Calc 1, lol. Don't tell him I said.", 'Ask him yourself.'); await rec('fri.barkada', said ? 0 : 1);
  if (said) {
    G.f.secret = true; fadeUp(25);
    for (let i = 0; i < 9; i++) { FX.ha(276, 70); await wait(0.07); }
    await say('marco', "HAHAHA Calc 1?! Pare, that's the easy one!");
    await say('paolo', 'Calc boy! Hahaha!');
    await think("They're laughing. I made them laugh.");
    await think("That's the point, right?");
  } else {
    fadeUp(-10);
    await say('marco', 'Whoa. Okay, okay. Loyal, huh.');
    await say('kat', 'Respect.');
    await think('Three words. My heart was going like I just ran up five floors.');
  }
}
async function friRia() {
  if (!G.f.ria) { await say('ria', "Hi Nico! Festival Eve's tonight, if you change your mind!"); return; }
  await say('ria', "Nico! 7pm sharp, okay? I'm adding you to the committee chat now!");
  await gain(['org1', 'org2', 'org3', 'org4', 'org5'], '+1 (committee)');
  if (G.friends.length >= 10) {
    SFX.chime(); FX.confetti([C('#ffd36b'), C('#ff6a8a'), C('#5fd8ff'), C('#8fe06a')], true);
    FX.float(W / 2, 64, 'QUEST COMPLETE: 10 FRIENDS', C('#ffd36b'), { life: 2.6, vy: -4 });
    await wait(1.6);
    await think('Ten. Ten friends by Friday.');
    await think('I thought it would feel like something.');
  } else await think(G.friends.length + '. Close enough.');
}

// ---------- FESTIVAL EVE: the circle room, seen for a few seconds ----------
function circleScene() {
  const ppl = [['cm', 22, 128, 'right', 11], ['cm', 100, 120, 'right', 23], ['ria', 186, 104, 'down', 5], ['cm', 228, 150, 'left', 37], ['cm', 150, 104, 'down', 51]];
  const s = { kind: 'circle', t: 0, beat: 0.3, pulse: 0,
    enter() { FB.fill(BLACK); clip(); bgCircle(); s.bg = new Uint32Array(FB); },
    update(dt) { s.t += dt; s.pulse = Math.max(0, s.pulse - dt * 3); s.beat -= dt; if (s.beat <= 0) { s.beat = 0.62; SFX.taiko(); s.pulse = 1; } },
    draw() {
      FB.set(s.bg);
      for (let x = 0; x < W; x++) pset(x, 6 + Math.round(Math.sin(x / W * Math.PI) * 8), C('#2a2226'));
      for (let k = 0; k < 10; k++) { const lx = 14 + k * 32; drawLantern(lx, 7 + Math.round(Math.sin((lx + 1) / W * Math.PI) * 8), k % 2 ? C('#f4efe4') : C('#d8453a'), 0.55 + s.pulse * 0.45); }
      const nx = 84 + Math.min(80, s.t * 16), L = ppl.map(([pid, x, y, dir, seed]) => [y, () => { drawShadow(x, y); drawPerson(pid, x, y, dir, 0, { blur: 0.9, seed }); }]);
      L.push([160, () => {
        drawShadow(nx, 160); drawPerson('nico', nx, 160, 'right', (s.t * 7) % 4, { blur: blurOf('nico'), seed: 3 });
        rect(nx + 3, 140, 11, 2, C('#7a8290')); rect(nx + 3, 140, 2, 13, C('#5a6270')); rect(nx + 12, 140, 2, 13, C('#5a6270'));
      }]);
      L.sort((a, b) => a[0] - b[0]); for (const e of L) e[1]();
      const sw = s.pulse > 0.5 ? 6 : 0; line(27, 112, 34 + sw, 104 + sw, C('#d8c8a8'));
      POST.sat = clamp(1 - (G.fade || 0) / 100 * 0.85, 0.1, 1); POST.tint = [1, 0.95, 0.86];
    },
  };
  return s;
}
async function circleRoom() {
  await dayCard('7:00 PM', 'festival eve', { scale: 2 });
  setScene(circleScene()); G.wipe = 1; await fadeIn(0.8);
  await wait(3.4); await fadeOut(0.8); setScene(SC.black());
}

// ---------- FRIDAY NIGHT: the version where it goes wrong ----------
async function badNight() {
  G.path = 'bad';
  setScene(SC.black());
  const hv = heardVia(), late = hv && hv.t > 6900;
  if (stoodUp()) { await circleRoom(); G.wipe = 0; await narrate('I hung lanterns and carried chairs for three hours. Everybody said thanks.'); await narrate("I couldn't tell you who."); }
  else if (late) { await dayCard('7:00 PM', 'kanto arcade', { scale: 2 }); G.wipe = 0; await narrate('Arcade with Josh. He beat me twice and paid for the second round.'); await narrate('Then his phone buzzed.'); }
  else { await dayCard('7:00 PM', 'kanto arcade', { scale: 2 }); G.wipe = 0; await narrate('I got to the arcade at seven. Josh is never late.'); await narrate("By eight, he still wasn't there."); }
  const sc = street(false); sc.p.x = 160; sc.p.y = 132; sc.p.dir = 'down'; WX.rain = 1; WX.floor = [88, 176]; sc.bell = true;
  G.cut = true; playMusic('sad'); G.musDrop = 0.3; G.wipe = 1; await fadeIn(1);
  await think(G.f.ria ? 'Walking home. My phone keeps buzzing.' : "Outside the arcade. My phone keeps buzzing.");
  sc.bell = false;
  await phoneOpen('Josh', { clock: hv && hv.by_lugaw && hv.t > 6900 ? hv.clock.split(' ')[1].replace(/[ap]m/, '') : '9:47' });
  if (stoodUp()) {
    await phoneMsg('Josh', "i'm at the arcade"); await phoneMsg('Josh', 'pre?'); await phoneMsg('Josh', 'nico');
    await phoneMsg('Josh', "waited 2 hrs. it's fine"); await phoneMsg('Josh', 'sige lang, right?', { after: 1.3 });
  }
  if (joshHeard()) {
    const via = hv ? hv.via : 'marco';
    const first = via === 'bea' ? 'bea just asked if im ok. "about calc"' : via === 'ria' || via === 'org' ? 'the committee chat knows about calc. the COMMITTEE chat' : via + ' just called me calc boy in front of the whole class';
    await phoneMsg('Josh', first); await phoneMsg('Josh', 'only one person knew that', { after: 1.5 });
  }
  G.phone.title = 'ENG 1-B (41)'; G.phone.group = true; G.phone.msgs = []; SFX.pop(); await wait(0.5);
  await phoneMsg('Josh', "fyi nico doesn't actually like any of u");
  await phoneMsg('Josh', 'he just likes being liked');
  await phoneMsg('Josh', 'watch. @nico can u do my thesis');
  await phoneMsg('Kat', 'grabe', { typing: 0.4 });
  await phoneMsg('Paolo', "lol so he's plastic", { typing: 0.3 });
  await phoneMsg('Marco', "that's why he's so nice", { typing: 0.3 });
  await phoneMsg('Bea', 'wait what happened??', { typing: 0.3 });
  await phoneMsg('Josh', "ask him. he'll say yes", { after: 1.2 });
  await phoneClose();
  // the storm: notifications everywhere, the count drains, Nico comes apart
  G.hud = true; G.dayLabel = 'FRI'; playMusic(null); G.dropT = 0;
  const pool = [['Kat', 'grabe'], ['Paolo', 'plastic'], ['Marco', 'he says sige lang lol'], ['Bea', 'wait what'], ['Josh', 'ask him lol'], ['Kat', 'who even is he'], ['Paolo', 'HAHAHA'], ['Marco', 'treat us again'], ['Ria', 'shirts are in storage'], ['Bea', 'nico??'], ['Josh', "he'll say yes"], ['Kat', 'seen'], ['Paolo', 'lol'], ['Marco', 'unfollow']];
  const t0 = G.time; let next = 0;
  await until(() => {
    const t = G.time - t0;
    if (t >= next) { next = t + Math.max(0.07, 0.45 - t * 0.08); const m = pick(pool); FX.notif(m[0] + ':', m[1], NAMECOL[m[0]] || C('#555')); SFX.buzz(); G.shake = Math.min(1, 0.2 + t * 0.12); }
    G.glitch = Math.min(0.9, t * 0.15); G.vig = Math.min(0.85, t * 0.15);
    if (t > 1.2 && G.friends.length && t >= G.dropT) { G.dropT = t + 0.35; G.friends.pop(); G.counterGlitch = 2; SFX.glitch(); FX.sparkle(W - 8 - G.friends.length * 4, 6, [C('#55506a'), C('#8c86a3')], 6); }
    return t > 5.5 && !G.friends.length;
  });
  G.glitch = 1; SFX.glitch(); FX.shatter('nico', sc.p.x, sc.p.y, 'down', { gray: true }); sc.p.hidden = true;
  await wait(2.6);
  await fadeOut(1.2); G.hud = false; G.glitch = 0; G.vig = 0; WX.rain = 0;
  setScene(SC.black()); for (let i = 0; i < 3; i++) { SFX.heart(); await wait(0.9); }
  G.wipe = 0; await narrate("I don't really remember getting home."); G.wipe = 1; G.cut = false;
}

// ---------- seclusion ----------
async function seclusion() {
  setScene(SC.black());
  for (const [a, b] of [['SATURDAY', ''], ['SUNDAY', ''], ['MONDAY', 'absent'], ['TUESDAY', 'absent']]) await dayCard(a, b, { hold: 0.5, c: C('#8c86a3'), scale: 2 });
  const sc = room(); playMusic('sad'); G.musDrop = 0.35; G.fade = 70; G.roomSat = 0.08; G.hud = false;
  G.cut = true; G.wipe = 1; await fadeIn(1.2);
  await think("Four days. I haven't opened the group chat."); await think("I haven't really opened anything."); G.cut = false;
  await until(() => G.f.remembered && !G.lock);
  const ph = sc.npcs[0]; ph.req = 1; ph.done = false;
  await until(() => G.f.sent && !G.lock);
  G.cut = true; await think('Okay.'); await fadeOut(1); G.cut = false;
  setScene(SC.black()); await dayCard('2:00 AM', "Lyn's, under the tracks", { scale: 2 });
}
async function roomMirror() {
  if (G.f.remembered) { await think('Still me. Good.'); return; }
  await think('...');
  await think("I know that's me. I just can't really see him.");
  await think('Okay. Who am I when nobody needs anything from me?');
  await runMinigame(Remember());
  G.f.remembered = true; G.fade = 0; G.musDrop = 0; playMusic('night');
  G.lampOn = true; G.scene.relight();
  G.wave = { x: 211, y: 40, r: 0 }; SFX.chime(); await tween(v => G.wave.r = v, 0, 360, 2.2); G.roomSat = 1; G.wave = null;
  await think('There he is.');
  await think("Lugaw at 2am. Drawing in the margins. Josh's dumb laugh.");
  await think('Okay. One message. Just one.');
}
async function roomPhone() {
  if (!G.f.remembered) { await think(pick(['47 unread. I put it face down again.', 'It keeps lighting up. I keep not looking.'])); return; }
  if (G.f.sent) { await think('Sent. No take-backs.'); return; }
  await phoneOpen('Josh', { clock: '1:12' });
  if (stoodUp()) G.phone.msgs.push({ from: 'Josh', txt: 'sige lang, right?' });
  if (joshHeard()) G.phone.msgs.push({ from: 'Josh', txt: 'only one person knew that' });
  await wait(1.6); await phoneClose();
  await think('What do I even say.');
  const honest = G.f.secret && G.f.ria ? 'I stood you up AND told them about Calc. No excuse. Sorry, pre.' : G.f.secret ? "I traded your secret for a laugh. That's on me. Sorry, pre." : "I picked a free shirt over you. That's on me. Sorry, pre.";
  const r = await choose([{ t: 'sorry pre, i was just trying to fit in. u know how it is' }, N(honest)]);
  if (r === 0) { await think("No. That's just another 'sige lang' with extra steps."); await choose([N(honest)]); }
  await phoneOpen('Josh', { clock: '1:14' });
  if (stoodUp()) G.phone.msgs.push({ from: 'Josh', txt: 'sige lang, right?' });
  if (joshHeard()) G.phone.msgs.push({ from: 'Josh', txt: 'only one person knew that' });
  await phoneMsg('Nico', honest, { me: true, after: 1.2 });
  G.phone.typing = 'Josh'; await wait(1.6); G.phone.typing = null; await wait(1.4); G.phone.typing = 'Josh'; await wait(1.8);
  await phoneMsg('Josh', stoodUp() ? 'u owe me 2 hrs' : 'took u 4 days', { typing: 0 });
  await phoneMsg('Josh', 'and lugaw', { typing: 0.8 });
  await phoneMsg('Josh', "kanto. 2am. don't be late this time", { typing: 1, after: 1.4 });
  await phoneClose(); G.f.sent = true;
}
async function roomSketch() { await think('My old sketchbook. The margins are full of game ideas.'); await think("I haven't drawn anything since the semester started."); }
async function roomWindow() { await think('Still raining. Or raining again. Hard to tell.'); }
async function roomBed() { await think(G.f.remembered ? 'Not yet. I have somewhere to be.' : "I've spent most of the week here. It hasn't helped."); }

// ---------- 2AM: lugaw ----------
async function lugaw(talk) {
  const sc = street(true);
  sc.npcs.push(npc('josh', 232, 128, 'left', { req: 1, talk }), npc('manang', 292, 112, 'left', { talk: manangTalk }));
  G.fade = 0; G.hud = false; G.streetSat = 1; playMusic('night'); G.musDrop = 0; G.blur = {};
  G.cut = true; G.wipe = 1; await fadeIn(1.2);
  await think(G.path === 'bad' ? "2:00 AM. He's already there. Of course he is." : '2:00 AM. Lugaw time.'); G.cut = false;
  await allDone();
}
async function manangTalk() { await say('manang', 'Two bowls, hijo? Extra tokwa?'); await say('nico', 'Yes please, Manang. Thank you.'); }
async function joshBad() {
  await say('josh', "You're late.");
  await say('nico', "It's 2:00 exactly.");
  await say('josh', 'Late by like four days, pre.');
  await say('josh', joshHeard() ? "You know what's dumb? I wasn't even that mad about Calc." : "You know what's dumb? I wasn't even that mad about the arcade.");
  await say('josh', "I was mad you'd pick a bunch of people you barely know over the guy who sat with you in the library.");
  await think('212 ceiling tiles. He counted with me the second time.');
  await say('nico', 'Yeah. I know.');
  await say('josh', "Also, you never say no. It's creepy, pre.");
  await say('nico', 'No.');
  await say('josh', 'No what?');
  await say('nico', "No, it's not creepy. ...I'm practicing.");
  await say('josh', "Baliw. Eat, the lugaw's getting cold.");
}
async function goodNight() {
  G.path = 'good';
  setScene(SC.black()); await dayCard('7:00 PM', 'kanto arcade', { scale: 2 });
  playMusic('arcade'); G.musDrop = 0;
  const m = Slides('arcade');
  m.after = async () => {
    await say('josh', m.hits * 100 > m.josh ? "Okay, okay. You win. Lugaw's on me." : "HAHA. Lugaw's on you, pre.");
    if (G.f.bea1) { await think("Same arrows as Bea's slides, basically."); await think("Way more fun when it's mine."); }
    else await think('I forgot how much I like this.');
  };
  await runMinigame(m, async () => { await say('josh', 'You came!'); await say('nico', "Friday's ours."); await say('josh', 'Rhythm machine. Loser buys lugaw.'); });
  await fadeOut(0.6); setScene(SC.black()); await dayCard('2:00 AM', "Lyn's, under the tracks", { scale: 2 });
}
async function joshGood() {
  await say('josh', 'Thanks for not flaking, pre.');
  if (G.f.secret) {
    await say('josh', 'Weird day, though. Paolo kept looking at me funny.');
    await think("He doesn't know. It never reached him. Not yet.");
    await think('I should tell him myself. First.');
  } else {
    await say('josh', "Marco asked me why I've been so quiet. Said you told him to ask me himself.");
    await say('josh', 'So I told him about Calc. On my own terms, at least.');
    await think('Library rules.');
  }
  await say('josh', "So. How's the ten friends quest?");
  await say('nico', 'I stopped counting.');
  await say('josh', 'Good. It was a weird quest.');
  await say('josh', "Eat, the lugaw's getting cold.");
}
async function ending() {
  G.cut = true; await wait(0.4);
  G.hud = true; G.dayLabel = 'SAT'; G.obj = null; await wait(0.6);
  if (G.path === 'bad') {
    G.counterGlitch = 2; SFX.glitch(); await wait(0.4);
    G.friends = ['josh']; G.counterText = 'FRIENDS: 1'; FX.sparkle(W - 8, 6, [PEOPLE.josh.shirt, WHITE, C('#ffd36b')], 16); SFX.chime(); G.hudPulse = 1;
    await wait(0.6); await think('One.'); await think('Josh counts. He always counted.');
  } else {
    G.counterGlitch = 2; SFX.glitch(); await wait(0.4); G.counterText = 'FRIENDS: stopped counting'; G.friends = []; SFX.pop();
    await think('Somewhere around Wednesday, I stopped counting.');
  }
  await fadeOut(1.4); G.hud = false; setScene(SC.black()); playMusic('title'); G.wipe = 0;
  const lines = G.path === 'bad'
    ? ['I still say yes a lot.', 'But I check first now. Is this yes mine, or am I just scared of the no?', "Turns out you can't really be friends with people you can't even see."]
    : ['I still say yes a lot.', 'But I check first now. Is this yes mine, or am I just scared of the no?', 'Ten was never the number. The one who counted already sat with me in the library.'];
  for (const l of lines) await narrate(l);
  G.wipe = 1; G.cut = false;
}
function creditsScene() {
  const L = [['TEN FRIENDS BY FRIDAY', 2, C('#ffd36b')], ['', 1], ['story and concept: Gerald Senasin', 1, C('#f2e9d8')],
    ['effects hand-coded in the spirit of patch-gg/pixelfx', 1, C('#cfc8e6')], ['zero image files. every pixel is code.', 1, C('#cfc8e6')], ['', 1],
    [G.statLine || '', 1, C('#9be39a')], ['you said "sige lang" ' + (G.sige || 0) + (G.sige === 1 ? ' time' : ' times'), 1, C('#9cc0ff')], ['you said what you meant ' + (G.honest || 0) + (G.honest === 1 ? ' time' : ' times'), 1, C('#ffe7b0')], ['', 1], ['thanks for playing', 1, C('#f2e9d8')]];
  const s = { kind: 'credits', t: 0,
    update(dt) { s.t += dt; if (Math.random() < dt * 8) P_({ kind: 'glow', x: rr(0, W), y: rr(0, H), c: pick([C('#ffd36b'), C('#ffe7b0')]), seed: rr(0, 6), life: rr(2, 4) }); },
    draw() { FB.fill(C('#0c0a14')); },
    drawUI() {
      let y = 18;
      for (const [t, sc, c] of L) { if (t) textC(t, W / 2, y, c, { scale: sc }); y += sc === 3 ? 30 : 12; }
      if (s.t > 1.5 && Math.floor(s.t * 2) % 2 === 0) textC(G.touch ? 'tap A to play again' : 'SPACE to play again', W / 2, 166, C('#8c86a3'));
    } };
  return s;
}
async function credits() {
  const st = await apiStats(); G.statLine = st && st['mon.bea'] ? Math.round(st['mon.bea'].sige * 100) + '% of ' + st['mon.bea'].total + (st['mon.bea'].total === 1 ? ' player' : ' players') + " did Bea's slides" : '';
  setScene(creditsScene()); G.wipe = 1; await fadeIn(1);
  await until(() => G.scene.t > 1.5 && hit('a'));
  await fadeOut(0.8);
}

// ---------- FX gallery (from the title screen, press F) ----------
function galleryScene() {
  const cells = [
    { n: 'dust puff', tick(c, dt) { c.d = (c.d || 0) - dt; if (c.d <= 0 && c.px) { c.d = 0.22; FX.dust(c.px, c.y0 + 40); } },
      draw(c) { const t = G.time; c.px = c.x + 18 + (Math.sin(t * 1.2) * 0.5 + 0.5) * 44; drawShadow(c.px, c.y0 + 40); drawPerson('nico', c.px, c.y0 + 40, Math.cos(t * 1.2) > 0 ? 'right' : 'left', (t * 8) % 4); } },
    { n: '+1 friend', tick(c, dt) { c.d = (c.d || 0) - dt; if (c.d <= 0) { c.d = 1.4; FX.sparkle(c.x + 40, c.y0 + 14, [C('#e07a98'), C('#fff3b0'), WHITE], 14); FX.float(c.x + 40, c.y0 + 8, '+1 friend', C('#fff3b0')); } },
      draw(c) { drawShadow(c.x + 40, c.y0 + 40); drawPerson('bea', c.x + 40, c.y0 + 40, 'down', 0); } },
    { n: 'rain + ripples', bg: C('#1f2a3a'), tick(c, dt) { c.a = (c.a || 0) + dt * 40; while (c.a > 1) { c.a--; const fy = c.y0 + rr(30, 46); P_({ kind: 'drop', x: rr(c.x, c.x + 96), y: c.y0 - 4, vx: -40, vy: 240, c: C('#a7b8cf'), life: 2, floor: fy, onFloor: p => { p.dead = 1; if (Math.random() < 0.5) FX.ripple(p.x, p.y, p.cell); } }); } },
      draw(c) { rect(c.x + 1, c.y0 + 28, 78, 27, C('#2a3446')); } },
    { n: 'ginkgo leaves', bg: C('#22301e'), tick(c, dt) { c.a = (c.a || 0) + dt * 3; while (c.a > 1) { c.a--; P_({ kind: 'leaf', x: rr(c.x + 6, c.x + 74), y: c.y0 + 2, vy: rr(8, 14), c: pick(GINKGO), c2: C('#b8861e'), seed: rr(0, 6), life: 5, floor: c.y0 + rr(34, 44), up: (p, dt) => { if (p.y < p.floor) p.x += Math.sin(p.t * 2 + p.seed) * 12 * dt; } }); } } },
    { n: 'milk tea splash', tick(c, dt) { if (!c.cup || c.cup.y > c.y0 + 34) { if (c.cup) { FX.splash(c.cup.x, c.y0 + 44, c.cup.c); } c.cup = { x: c.x + rr(20, 60), y: c.y0 - 12, vy: 10, c: pick([C('#c9a47a'), C('#9a7bbf'), C('#7a5238')]) }; } c.cup.vy += 80 * dt; c.cup.y += c.cup.vy * dt; },
      draw(c) { rect(c.x + 1, c.y0 + 44, 78, 11, C('#c9b48e')); if (c.cup) drawCup(c.cup.x, c.cup.y, c.cup.c); } },
    { n: 'confetti', tick(c, dt) { c.a = (c.a || 0) + dt * 30; while (c.a > 1) { c.a--; P_({ kind: 'conf', x: rr(c.x, c.x + 80), y: c.y0 - 3, vx: rr(-12, 12), vy: rr(20, 45), g: 8, c: pick([C('#ffd36b'), C('#ff6a8a'), C('#5fd8ff'), C('#8fe06a')]), life: 2.2, seed: Math.random() }); } } },
    { n: 'chat storm', bg: C('#141020'), tick(c, dt) { c.d = (c.d || 0) - dt; if (c.d <= 0) { c.d = 0.35; const m = pick([['J:', 'lol'], ['K:', 'grabe'], ['P:', 'plastic'], ['M:', 'HAHA'], ['B:', '??']]); const w = textW(m[0]) + textW(m[1]) + 11; FX.notif(m[0], m[1], C('#c4473e'), rr(c.x + w / 2 + 3, c.x + 77 - w / 2), rr(c.y0 + 8, c.y0 + 38)); } } },
    { n: 'people blur', draw(c) { const b = (Math.sin(G.time * 0.9) + 1) / 2; drawShadow(c.x + 40, c.y0 + 40); drawPerson('bea', c.x + 40, c.y0 + 40, 'down', 0, { blur: b }); textC(b > 0.85 ? '???' : 'Bea', c.x + 40, c.y0 + 6, PEOPLE.bea.tag, { scramble: Math.max(0, (b - 0.3) * 1.4) }); } },
    { n: 'pixel shatter', tick(c, dt) { c.ph = (c.ph || 0) + dt; if (c.ph > 4.8) { c.ph = 0; c.state = 0; } if (c.ph > 1 && !c.state) { c.state = 1; FX.shatter('nico', c.x + 40, c.y0 + 40, 'down'); } if (c.ph > 3.3 && c.state === 1) { c.state = 2; FX.assemble('nico', c.x + 40, c.y0 + 40, 'down', { life: 1.5 }); } },
      draw(c) { if (!c.state) { drawShadow(c.x + 40, c.y0 + 40); drawPerson('nico', c.x + 40, c.y0 + 40, 'down', 0); } } },
    { n: 'steam + lamp', bg: C('#141020'), tick(c, dt) { c.d = (c.d || 0) - dt; if (c.d <= 0) { c.d = 0.14; FX.steam(c.x + 40, c.y0 + 28); } },
      draw(c) { rect(c.x + 30, c.y0 + 28, 20, 12, C('#9aa3ad')); rect(c.x + 28, c.y0 + 27, 24, 2, C('#c9d0d8')); rect(c.x + 8, c.y0 + 40, 64, 6, C('#8a5a38')); },
      post(c) { rectFn(c.x + 1, c.y0 + 1, 78, 54, (v, x, y) => { const d = Math.hypot(x - (c.x + 40), y - (c.y0 + 18)) / 52, f = d < 1 ? 0.45 + 0.9 * (1 - d) * (1 - d) : 0.45, q = Math.round(f * 5 + dith(x, y) - 0.5) / 5; return rgb(cR(v) * q * 1.08, cG(v) * q * 0.92, cB(v) * q * 0.72); }); } },
    { n: 'glitch', draw(c) { textC('sige lang', c.x + 40, c.y0 + 8, C('#ffd36b'), { sh: INK }); textC('sige lang', c.x + 40, c.y0 + 18, C('#ff9fbc')); drawShadow(c.x + 40, c.y0 + 40); drawPerson('nico', c.x + 40, c.y0 + 40, 'down', 0); },
      post(c) { const tq = Math.floor(G.time * 20); if (hash(1, tq, 5) < 0.55) for (let Y = (c.y0 + 1) * S; Y < (c.y0 + 55) * S; Y++) { const y = Y >> 1; if (hash(y >> 2, tq, 7) < 0.35) { const sh = Math.round((hash(y >> 2, tq, 8) - 0.5) * 14) * S, x0 = Y * FW + (c.x + 1) * S, n = 78 * S, row = FB.slice(x0, x0 + n); for (let x = 0; x < n; x++) FB[x0 + x] = row[((x - sh) % n + n) % n]; } } } },
    { n: 'color returns', draw(c) { rect(c.x + 1, c.y0 + 1, 78, 34, C('#7fb8e8')); disc(c.x + 64, c.y0 + 12, 6, C('#f2c46b')); rect(c.x + 1, c.y0 + 34, 78, 21, C('#5f8d40')); drawPerson('josh', c.x + 30, c.y0 + 42, 'right', 0); drawPerson('nico', c.x + 50, c.y0 + 42, 'left', 0); },
      post(c) { const r = (G.time * 30) % 100; rectFn(c.x + 1, c.y0 + 1, 78, 54, (v, x, y) => { const d = Math.hypot(x - (c.x + 40), y - (c.y0 + 30)); if (d < r) return v; if (d < r + 2) return WHITE; const l = lum(v); return rgb(l, l, l); }); } },
  ];
  const S = { kind: 'gallery',
    update(dt) { cells.forEach((c, i) => { c.x = (i % 4) * 80; c.y0 = 12 + Math.floor(i / 4) * 56; FXCELL = i; if (c.tick) c.tick(c, dt); FXCELL = undefined; }); },
    draw() {
      FB.fill(C('#0c0a14'));
      cells.forEach((c, i) => {
        const x = (i % 4) * 80, y = 12 + Math.floor(i / 4) * 56; c.x = x; c.y0 = y;
        clip(x + 1, y + 1, 78, 54); rect(x + 1, y + 1, 78, 54, c.bg || C('#1d1830'));
        if (c.draw) c.draw(c); fxDraw('w', p => p.cell === i); fxDraw('t', p => p.cell === i); if (c.post) c.post(c);
        clip(); frameR(x, y, 80, 56, C('#3a3456')); rectA(x + 1, y + 46, 78, 9, C('#0c0a14'), 0.65); text(c.n, x + 3, y + 47, C('#cfc8e6'));
      });
      textC('FX GALLERY · every pixel is code · SPACE to go back', W / 2, 3, C('#ffd36b'));
    },
  };
  return S;
}

// ---------- main loop ----------
function resetState() {
  Object.assign(G, { fade: 0, friends: [], blur: {}, f: {}, lock: false, cut: false, hud: false, obj: null, dialog: null, choice: null, narr: null, card: null, phone: null, overlay: null,
    glitch: 0, glitchMin: 0, srv: null, xray: false, statLine: '', flash: 0, shake: 0, vig: 0, counterText: null, sige: 0, honest: 0, roomSat: undefined, wave: null, lampOn: false, clear: false, streetSat: undefined, musDrop: undefined, dayLabel: '', path: null });
}
async function main() {
  for (;;) {
    resetState();
    await title();
    await prologue();
    await waitForEngine();
    await apiNewRun();
    await monday();
    await wednesday();
    await friday();
    if (badNightAhead()) { await badNight(); await seclusion(); await lugaw(joshBad); }
    else { await goodNight(); await lugaw(joshGood); }
    await ending();
    await credits();
  }
}
let last = 0;
function frame(now) {
  let dt = (now - last) / 1000; last = now; if (dt > 0.05) dt = 0.05; if (dt < 0) dt = 0; dt *= (window.__ts || 1);
  try { update(dt); draw(); } catch (e) { console.error(e); G.err = String((e && e.stack) || e); }
  for (const k in PRESS) PRESS[k] = false;
  requestAnimationFrame(frame);
}
G.touch = matchMedia('(pointer:coarse)').matches;
function fit() {
  // s is the size of one game unit in CSS pixels; the canvas itself is FW x FH
  const aw = innerWidth - 16, ah = innerHeight - (G.touch ? 190 : 40); let s = Math.min(aw / W, ah / H);
  if (s >= 2) s = Math.floor(s * 2) / 2; s = Math.max(0.5, s);
  cv.style.width = Math.round(W * s) + 'px'; cv.style.height = Math.round(H * s) + 'px';
  cv.style.imageRendering = s >= 2 ? 'pixelated' : 'auto';
}
addEventListener('resize', fit); fit();
document.querySelectorAll('[data-k]').forEach(b => {
  const k = b.dataset.k;
  const dn = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} kdown(k); b.classList.add('on'); };
  const up = e => { e.preventDefault(); kup(k); b.classList.remove('on'); };
  b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
});
cv.addEventListener('pointerdown', () => { cv.focus(); audioInit(); });
G.f = {}; G.friends = []; G.blur = {};
G.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
run(async () => { await apiInit(); await main(); });
