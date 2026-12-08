"""Plays Ten Friends by Friday start to finish in headless Chromium. Usage: play.py ROUTE [TIME_SCALE] [URL]

ROUTE: yes (say sige to everything), no (say what you mean), riaonly, secretonly.
"""
import base64, io, re, sys, time, json
from PIL import Image
from playwright.sync_api import sync_playwright

ROUTE = sys.argv[1] if len(sys.argv) > 1 else 'yes'
TS = float(sys.argv[2]) if len(sys.argv) > 2 else 4
URL = sys.argv[3] if len(sys.argv) > 3 else 'http://127.0.0.1:8000/'
OUT = f'/tmp/shots/{ROUTE}'
import os; os.makedirs(OUT, exist_ok=True)

STATE = """()=>{const s=G.scene||{};const o=G.overlay;return {
 kind:s.kind||null, st:s.t||0, dlg:G.dialog?{pid:G.dialog.pid,txt:G.dialog.txt,done:G.dialog.done,lines:G.dialog.lines.length}:null,
 ch:G.choice?{opts:G.choice.opts.map(x=>({t:x.t,hard:!!x.hard})),need:G.choice.need,sel:G.choice.sel,rows:G.choice.lines.map(l=>l.length)}:null,
 narr:G.narr?G.narr.txt:null, card:!!G.card, ov:o?(o.mode||(o.wallet!==undefined?'libre':'remember')):null, ovT:o?o.t:0, got:o&&o.got!==undefined?o.got:0,
 phone:G.phone?G.phone.msgs.length:-1, lock:!!G.lock, cut:!!G.cut, wipe:G.wipe||0, err:G.err||null, day:G.dayLabel, fade:G.fade, friends:G.friends.length,
 path:G.path, vig:G.vig||0, f:G.f, online:API.online, calm:!!G.calm, mode:API.mode, py:API.pyState, run:API.runId, srvfade:G.srv?G.srv.fade:null, bad:G.srv?G.srv.story:null,
 todo:(s.npcs||[]).filter(n=>n.req&&!n.done&&!n.hidden).map(n=>({id:n.pid||n.label,x:n.x,y:n.y,thing:!!n.thing})) }}"""

def snap(page, name):
    name = re.sub(r'[^\w.-]', '_', name)  # artifact uploads reject : " < > | * ? in file names
    data = page.evaluate("()=>document.getElementById('screen').toDataURL()")
    Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).resize((1280, 720), Image.NEAREST).save(f'{OUT}/{name}.png')

with sync_playwright() as p:
    exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
    b = p.chromium.launch(executable_path=exe, args=['--autoplay-policy=no-user-gesture-required'])
    page = b.new_page(viewport={'width': 1000, 'height': 700})
    logs = []
    page.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    page.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    if 'standalone' in URL:
        sys.path.insert(0, os.path.dirname(__file__))
        from standalone_server import STUB
        page.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, body='/* pyodide is stubbed in tests */', content_type='text/javascript'))
        page.add_init_script(STUB)
    if os.environ.get('CALM'):
        page.emulate_media(reduced_motion='reduce')
    page.goto(URL)
    page.evaluate(f'window.__ts={TS}')
    taken = set(); dialog_lines = []; t0 = time.time(); gallery_done = False; last_dlg = None
    def once(key, cond=True):
        if cond and key not in taken:
            taken.add(key); snap(page, f'{len(taken):02d}_{key}')
    lastsig=None; lastchange=time.time()
    while time.time() - t0 < 300:
        s = page.evaluate(STATE)
        sig = json.dumps({k: s[k] for k in ('kind','dlg','ch','narr','ov','phone','lock','cut','card','got','todo')})
        if sig != lastsig: lastsig = sig; lastchange = time.time()
        elif time.time() - lastchange > 15:
            print('STUCK', sig); print(page.evaluate("()=>({wipe:G.wipe,ovdone:G.overlay&&G.overlay.done,fin:G.overlay&&G.overlay.fin,frags:G.overlay&&G.overlay.frags&&G.overlay.frags.length,waiters:WAITERS.map(w=>w.cond.toString().slice(0,90)),near:G.scene.near&&(G.scene.near.label||G.scene.near.pid),p:G.scene.p})")); snap(page,'STUCK'); break
        if s['err']:
            print('ERR', s['err']); break
        k = s['kind']
        if k == 'title' and s['st'] > 2.6:
            once('title')
            if not gallery_done and ROUTE == 'yes':
                page.keyboard.press('KeyF'); time.sleep(1.2); s2 = page.evaluate(STATE)
                time.sleep(3.0 / TS + 0.5); once('gallery'); page.keyboard.press('Space'); gallery_done = True; time.sleep(1.0); continue
            page.keyboard.press('Space'); time.sleep(0.3); continue
        if k == 'credits':
            time.sleep(0.6); once('credits'); break
        if s['ch']:
            ch = s['ch']; opts = ch['opts']; day = s['day']
            once(f'choice_{day}_{len(taken)}' if len([t for t in taken if t.startswith('choice')]) < 6 else 'x', True)
            texts = ' '.join(o['t'] for o in opts)
            if ROUTE == 'yes':
                idx = 0
            elif ROUTE == 'riaonly':
                idx = 1 if 'Ask him yourself' in texts else 0
            elif ROUTE == 'secretonly' and 'retaking Calc' in texts:
                idx = 0
            else:
                hard = [i for i, o in enumerate(opts) if o['hard']]
                idx = hard[0] if hard else len(opts) - 1
            if max(ch['rows']) > 2: print('CHOICE WRAP >2 rows', opts)
            dialog_lines.append(('CHOICE', [o['t'] for o in opts], idx))
            for _ in range(idx - ch['sel']): page.keyboard.press('ArrowDown'); time.sleep(0.05)
            if opts[idx]['hard']:
                page.keyboard.down('Space'); time.sleep((ch['need'] + 0.5) / TS + 0.15); page.keyboard.up('Space')
            else:
                page.keyboard.press('Space')
            time.sleep(0.15); continue
        if s['dlg']:
            d = s['dlg']
            if d['lines'] > 4: print('DIALOG TOO LONG', d)
            if d['done'] and d['txt'] != last_dlg:
                last_dlg = d['txt']; dialog_lines.append((d['pid'], d['txt']))
                if d['pid'] and k == 'campus': once(f"dlg_{s['day']}_{d['pid']}")
                if d['pid'] and k in ('street', 'room'): once(f"dlg_{k}_{d['pid']}")
                if s['ov']: once(f"dlg_ov_{s['ov']}")
            page.keyboard.press('Space'); time.sleep(0.06); continue
        if s['narr']:
            once('narr_' + s['narr'][:12].replace(' ', '_').replace("'", ''), 'remember' in s['narr'] or 'Ninth grade' in s['narr'] or 'QUEST' in s['narr'])
            dialog_lines.append(('NARR', s['narr'])); page.keyboard.press('Space'); time.sleep(0.12); continue
        if s['ov']:
            if s['ov'] == 'remember':
                page.evaluate("()=>{const M=G.overlay;if(!M||!M.frags)return;const f=M.frags.filter(f=>f.warm).sort((a,b)=>b.y-a.y)[0];if(f)M.px=f.x}")
                once('ov_remember', s['got'] >= 3)
            else:
                page.evaluate("""()=>{const M=G.overlay;if(!M||M.__auto)return;M.__auto=1;const u=M.update;
                  M.update=function(dt){if(!M.paused){if(M.notes){for(const n of M.notes){if(!n.st&&Math.abs((n.t-M.t)*M.sp)<4){PRESS[n.d]=true;break}}}
                  else if(M.cups){const c=M.cups.slice().sort((a,b)=>b.y-a.y)[0];if(c)M.tx=c.x}}u(dt)}}""")
                once(f"ov_{s['ov']}", s['ovT'] > 7)
                if s['ov'] in ('bea1', 'arcade') and ROUTE == 'no':
                    # play the rhythm game properly: hit the arrow nearest the box
                    d = page.evaluate("()=>{const M=G.overlay;return null}")
            time.sleep(0.08); continue
        if s['phone'] >= 0:
            once(f"phone_{s['path']}_{s['phone']}", s['phone'] >= 3)
            time.sleep(0.1); continue
        if s['vig'] > 0.5: once('storm')
        if s['card']: time.sleep(0.1); continue
        if k in ('campus', 'room', 'street') and not s['lock'] and not s['cut'] and s['wipe'] < 0.3:
            once(f"map_{k}_{s['day']}_{s['f'].get('remembered', False)}")
            for key, cond in [('xray_wed', s['day'] == 'WED' and bool(s['f'].get('ria'))), ('xray_fri', s['day'] == 'FRI' and s['f'].get('secret')), ('xray_mon', ROUTE == 'no' and s['day'] == 'MON')]:
                if cond and key not in taken:
                    page.keyboard.press('KeyX'); time.sleep(0.4); once(key); page.keyboard.press('KeyX'); time.sleep(0.2)
            if s['todo']:
                n = s['todo'][0]
                page.evaluate(f"()=>{{const p=G.scene.p;p.x={n['x']};p.y={n['y'] + (8 if n['thing'] else 11)};p.dir='up'}}")
                time.sleep(0.05); page.keyboard.press('Space'); time.sleep(0.15); continue
        time.sleep(0.08)
    print('elapsed', round(time.time() - t0, 1), 'final', json.dumps({k: s[k] for k in ('kind', 'path', 'friends', 'fade')}))
    print('flags', s['f'], 'calm', s['calm'], 'online', s['online'], 'mode', s['mode'], s['py'], 'run', s['run'], 'srv', s['srvfade'], s['bad'])
    with open(f'{OUT}/script.txt', 'w') as fh:
        for row in dialog_lines: fh.write(repr(row) + '\n')
    print('LOGS:'); [print(' ', l) for l in logs[:40]]
    b.close()
    if s['kind'] != 'credits' or s['err']:
        sys.exit(1)
