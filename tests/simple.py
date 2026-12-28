"""The simple rules on TV, phone and upright phone, played by the Watch planner with real key presses. Usage: python3 tests/simple.py OUTDIR [campaign turns]"""
import sys, os, pathlib
from playwright.sync_api import sync_playwright
out = sys.argv[1]; turns = int(sys.argv[2]) if len(sys.argv) > 2 else 8; os.makedirs(out, exist_ok=True); url = pathlib.Path(__file__).resolve().parent.parent.joinpath('app/src/main/assets/index.html').as_uri(); bad = []
OVER = "()=>{const W=innerWidth,H=innerHeight,b=[],P=document.querySelector('#panel').getBoundingClientRect(),cc=document.querySelector('#coach');document.querySelectorAll('.box,#panel,#legend,.town,.btn,.todo div,.cards .row').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width)return;if(r.top<-1||r.bottom>H+1||r.left<-1||r.right>W+1||(e.className!='box'&&(e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2)))b.push((e.className||e.id)+': '+e.textContent.slice(0,70))});const l=document.getElementById('list');if(_dbg().P.root&&l.scrollHeight>l.clientHeight+2)b.push('title scrolls');if(/undefined|NaN|null|\\bscrap\\b|\\bfuel\\b/.test(document.body.innerText))b.push('odd text: '+(document.body.innerText.match(/.{0,40}(undefined|NaN|null|\\bscrap\\b|\\bfuel\\b).{0,30}/)||[''])[0]);return b}"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    for name, w, h, t in [('tv', 960, 540, 0), ('phone', 898, 412, 1), ('upright', 412, 898, 1)]:
        pg = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=bool(t)).new_page(); pg.on('pageerror', lambda e: bad.append(name + ' ' + str(e))); pg.goto(url + ('?touch' if t else '?tv')); pg.wait_for_timeout(250); seen = set()
        def look(n):
            for x in pg.evaluate(OVER): bad.append(f'{name} {n}: {x}')
            if n not in seen: seen.add(n); pg.screenshot(path=f'{out}/{name}_{n}.png')
        click = lambda q, x: (pg.locator(q).filter(has_text=x).first.click(), pg.wait_for_timeout(90))
        for mode in ('quick', 'campaign'):
            look('title'); click('#list .row', 'Quick game' if mode == 'quick' else 'New campaign'); look(mode + '_menu')
            if mode == 'campaign': click('#modal .row', 'Simple'); look('starts'); click('#list .row', 'Lacombe'); pg.wait_for_timeout(50); (pg.locator('#modal .row').count() or click('#list .row', 'Lacombe'))
            click('#modal .row', 'Normal'); look(mode + '_map'); presses = 0; start = 1
            pg.evaluate("()=>{window.__n=0;const o=window._press;window._press=k=>{const f=()=>{const d=_dbg(),m=d.M[d.M.length-1],L=m||d.P;return [d.cur,d.M.length,L&&L.idx,L&&L.items.map(i=>i.l+i.d).join(),d.busy].join('|')},a=f(),r=o(k);if(!_dbg().busy||f()!==a)if(f()!==a)window.__n++;return r};_decide(_dbg().S,1)}"); pg.evaluate("window._watching=false")
            for k in range(6000):
                s = pg.evaluate("()=>{const d=_dbg(),m=d.M[d.M.length-1];return [d.S?d.S.turn:-1,m?(m.battle?'BATTLE':m.title):'',d.busy,d.P.items[0]?d.P.items[0].l.split(' ').slice(-1)[0]:'',d.S&&d.S.simple]}")
                if s[0] < 0 or s[1] in ('You win', 'They win', 'Alberta is yours', 'The ice goes quiet') or (mode == 'campaign' and s[0] > turns): break
                if s[2] and not s[1]: pg.wait_for_timeout(40); pg.keyboard.press('Enter'); continue
                look(mode + '_' + (''.join(c for c in s[1] if c.isalnum())[:14] if s[1] and not s[1].startswith('Turn') else 'turnmenu' if s[1] else 'turn%d' % s[0] if pg.evaluate('!!_dbg().P.map') else 'p_' + ''.join(c for c in s[3] if c.isalnum())))
                pg.evaluate('_step()'); pg.wait_for_timeout(5)
            look(mode + '_end'); print(name, mode, 'reached turn', s[0], s[1], 'presses', pg.evaluate('window.__n'), 'per turn', round(pg.evaluate('window.__n') / max(1, s[0] - (mode == 'campaign')), 1))
            if mode == 'quick':
                if s[1] not in ('You win', 'They win'): bad.append(f'{name} quick did not finish: {s}'); break
                pg.wait_for_timeout(500); click('#modal .row', 'Back to title')
        if pg.evaluate("!_dbg().S.simple"): bad.append(name + ' lost the simple flag')
        pg.reload(); pg.wait_for_timeout(250); click('#list .row', 'Continue')
        if not pg.evaluate("_dbg().S&&_dbg().S.simple"): bad.append(name + ' save does not come back')
    b.close()
print('PROBLEMS' if bad else 'simple rules work'); [print('  ', x) for x in list(dict.fromkeys(bad))[:30]]; sys.exit(1 if bad else 0)
