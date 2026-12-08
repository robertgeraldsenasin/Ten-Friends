// ============================================================
//  API: when the game is served by `python -m sige serve`, every choice goes to the engine and
//  the engine decides how blurry people get, what clashes and who hears the secret.
//  Opened as a plain file, it falls back to its own built-in rules.
// ============================================================
const API = { base: (document.querySelector('meta[name=sige-api]') || {}).content || '', mode: 'offline', py: null, pyState: 'none', online: false, runId: null, seq: 0, last: null, ms: 0, err: null, line: null, claude: false };
async function apiFetch(path, body) {
  const t0 = performance.now(), gen = G.gen;
  const r = await fetch(API.base + path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (gen !== G.gen) throw QUIT;   // the player quit to the title while this was in flight
  API.ms = Math.round(performance.now() - t0);
  if (!r.ok) { let m = ''; try { m = (await r.json()).error; } catch (_) {} throw new Error(path + ' ' + r.status + ' ' + m); }
  const out = await r.json(); if (gen !== G.gen) throw QUIT; return out;
}
function apiDown(e) { if (e === QUIT) throw e; console.warn('engine offline, using built-in rules:', e); API.online = false; API.mode = 'offline'; API.err = String(e); }
async function apiInit() {
  if (API.base || (/^https?:$/.test(location.protocol) && typeof ENGINE_SRC === 'undefined')) {  // the standalone build doesn't go looking for a server
    try { const h = await apiFetch('/api/healthz'); if (h.ok) { API.online = true; API.mode = 'server'; API.claude = !!h.claude; return true; } } catch (e) {}
  }
  loadBrowserEngine();  // no server: try running the same Python engine inside the page
  return false;
}
// The standalone build ships the engine's .py files (ENGINE_SRC) and loads Pyodide from the CDN.
async function loadBrowserEngine() {
  if (typeof ENGINE_SRC === 'undefined') return;
  if (typeof loadPyodide !== 'function') { API.pyState = 'unavailable'; return; }
  API.pyState = 'loading';
  try {
    const t0 = performance.now();
    const py = await loadPyodide({ indexURL: typeof PYODIDE_URL === 'string' ? PYODIDE_URL : undefined });
    py.FS.mkdirTree('/engine/sige/engine');
    for (const [name, src] of Object.entries(ENGINE_SRC)) py.FS.writeFile('/engine/sige/' + name, src);
    py.runPython("import sys\nsys.path.insert(0, '/engine')\nfrom sige.engine.bridge import call as sige_call");
    API.py = py.globals.get('sige_call'); API.pyState = 'ready'; API.pyLoadMs = Math.round(performance.now() - t0);
  } catch (e) { API.pyState = 'failed'; console.warn('in-browser engine failed to load, using built-in rules:', e); }
}
function pyCall(name, args) {
  const t0 = performance.now();
  const out = JSON.parse(API.py(name, JSON.stringify(args)));
  API.ms = Math.round(performance.now() - t0);
  if (out.error) throw new Error(name + ' ' + out.status + ' ' + out.error);
  return out;
}
function applyView(r) {
  API.last = r; API.seq = r.seq; API.runId = r.run_id;
  const d = r.derived; G.srv = d; G.fade = d.fade; G.blur = Object.assign({}, d.blur);
}
async function apiNewRun() {
  G.srv = null; API.line = null;
  if (API.mode !== 'server') {  // decided per run: a run that started on built-in rules stays on them
    API.online = API.pyState === 'ready'; API.mode = API.online ? 'browser' : 'offline';
    if (API.online) { const s = Number(new URLSearchParams(location.search).get('seed')); try { applyView(pyCall('new_run', Number.isInteger(s) && s > 0 ? { seed: s } : {})); } catch (e) { apiDown(e); } }
    return;
  }
  if (!API.online) return;
  const seed = Number(new URLSearchParams(location.search).get('seed'));
  try { applyView(await apiFetch('/api/runs', Number.isInteger(seed) && seed > 0 ? { seed } : {})); } catch (e) { apiDown(e); }
}
async function apiPost(type, data) {
  if (!API.online || !API.runId) return null;
  try { const r = API.mode === 'browser' ? pyCall('event', { run_id: API.runId, seq: API.seq + 1, type, data }) : await apiFetch('/api/runs/' + API.runId + '/events', { seq: API.seq + 1, type, data }); applyView(r); return r.derived; }
  catch (e) { apiDown(e); return null; }
}
const rec = (id, option) => apiPost('choice', { id, option });
const recDay = day => apiPost('day', { day });
async function apiLine(npc, at) {
  if (!API.online || !API.runId) return null;
  try { const r = API.mode === 'browser' ? pyCall('line', { run_id: API.runId, npc, at }) : await apiFetch('/api/runs/' + API.runId + '/line?npc=' + npc + '&at=' + at); API.line = r; return r; } catch (e) { if (e === QUIT) throw e; return null; }
}
async function apiStats() { if (API.mode !== 'server') return null; try { return await apiFetch('/api/stats'); } catch (e) { if (e === QUIT) throw e; return null; } }
// what the story should do, from the engine when it's there, otherwise from the built-in flags
const stoodUp = () => (API.online && G.srv) ? G.srv.story.stood_up : !!G.f.ria;
const joshHeard = () => (API.online && G.srv) ? G.srv.story.josh_heard : !!G.f.secret;
const badNightAhead = () => (API.online && G.srv) ? G.srv.story.bad_night : !!(G.f.secret || G.f.ria);
const heardVia = () => (API.online && G.srv && G.srv.gossip.josh) ? G.srv.gossip.josh : null;
