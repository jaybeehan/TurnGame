"""Plays the practice game by doing what it says, on TV, phone and upright phone, and again while ignoring it half the time. Usage: python3 tests/practice.py OUTDIR"""
import sys, os, random, pathlib
from playwright.sync_api import sync_playwright
out = sys.argv[1]; os.makedirs(out, exist_ok=True); url = pathlib.Path(__file__).resolve().parent.parent.joinpath('app/src/main/assets/index.html').as_uri(); bad = []
OVER = "()=>{const W=innerWidth,H=innerHeight,b=[];document.querySelectorAll('.box,.cards .row,#panel,.side,.mid,#coach,.tip').forEach(e=>{const r=e.getBoundingClientRect(),c=e.className||e.id;if(!r.width||c.startsWith('side'))return;if(r.top<-1||r.bottom>H+1||r.left<-1||r.right>W+1||(c!='box'&&(e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2)))b.push(c+': '+e.textContent.slice(0,60))});return b}"
ST = "()=>{const d=_dbg(),S=d.S,m=d.M[d.M.length-1],e=document.getElementById('coach');return {on:!!S,turn:S?S.turn:0,cur:d.cur,map:!!d.P.map,busy:d.busy,items:d.P.items.map(i=>[i.l,!!i.dis]),idx:d.P.idx,m:m?{t:m.battle?'BATTLE':m.title,done:!!(m.battle&&m.battle.done),n:m.items.map(i=>i.l),idx:m.idx,cols:m.cols||0}:null,L:_lesson(),t:e.style.display=='block'?e.textContent:'',own:S?Engine.owned(S,0).length:0}}"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    runs = [('tv', 960, 540, False, 0, 1), ('phone', 898, 412, True, 0, 2), ('upright', 412, 898, True, 0, 3)] + [('tv%d' % n, 960, 540, False, 0, 10 + n) for n in range(5)] + [('rebel%d' % n, 960, 540, False, .45, 20 + n) for n in range(16)]
    for name, w, h, touch, rebel, seed in runs:
        R = random.Random(seed); pg = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=touch).new_page(); pg.on('pageerror', lambda e: bad.append(name + ' ' + str(e)))
        pg.add_init_script(f"let s={seed*7919+1};Math.random=()=>{{s=(s*16807)%2147483647;return s/2147483647}}"); pg.goto(url + ('?touch' if touch else '?tv')); pg.wait_for_timeout(250)
        pg.evaluate("localStorage.setItem('deadice.slot0','KEEP');localStorage.setItem('deadice.opt','{\"fast\":1}')")
        key = lambda k, n=1: [pg.keyboard.press(k) for _ in range(n)]
        def click(where, text):
            e = pg.locator(where).filter(has_text=text).first
            if not e.count(): bad.append(f'{name}: no "{text}"'); return
            e.scroll_into_view_if_needed(); e.tap() if touch else e.click()
        click('#list .row', 'New campaign'); pg.wait_for_timeout(60); click('#modal .row', 'Practice for'); pg.wait_for_timeout(100); seen = []; steps = 0; end = None; shot = 0
        while steps < 1500:
            steps += 1; pg.wait_for_timeout(15); s = pg.evaluate(ST)
            for x in pg.evaluate(OVER): bad.append(f'{name} layout {x}')
            m = s['m']
            if m:
                if m['t'] in ('You are ready', 'Well, that happens'): end = m['t']; pg.screenshot(path=f'{out}/{name}_end.png'); break
                if m['t'] == 'BATTLE':
                    if m['done']: click('#modal .row', 'Continue'); continue
                    tip = pg.locator('.tip').text_content() if pg.locator('.tip').count() else ''
                    if not tip: bad.append(name + ': no advice in a practice battle'); break
                    want = next(x for x in ('Rush', 'Hold', 'Flank') if x + ' beats that' in tip); want = R.choice(['Rush', 'Hold', 'Flank']) if R.random() < rebel else want
                    if 'fight' not in seen: seen.append('fight'); pg.screenshot(path=f'{out}/{name}_fight.png')
                    pg.locator('.cards .row').nth(['Rush', 'Hold', 'Flank'].index(want)).click(); pg.wait_for_timeout(25); continue
                pg.locator('#modal .row').nth(0).click(); continue
            if s['busy']: pg.wait_for_timeout(50); continue
            L = s['L']; tag = f"{L['n']}"
            if not s['t']: bad.append(f'{name}: silent at lesson {tag}'); break
            if tag not in seen and s['map']: seen.append(tag); pg.screenshot(path=f'{out}/{name}_{tag}.png')
            if R.random() < rebel: # ignore the advice
                if s['map']: key(R.choice(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter']))
                elif R.random() < .6: key('ArrowDown', R.randint(0, 3)); key('Enter')
                else: key('Escape')
                continue
            if not s['map'] and 'Back' in s['t'].split('.')[-2]: key('Escape'); continue
            if L.get('end') or L.get('menu'):
                if not s['map']: key('Escape'); continue
                if L.get('end'):
                    if touch: click('.btn', 'End turn')
                    else: key('Escape')
                    pg.wait_for_timeout(30); q = pg.evaluate(ST)['m']
                    if q and q['t'].startswith('Turn'): click('#modal .row', 'End turn')
                else:
                    if touch: click('.btn', 'Menu')
                    else: key('Escape')
                    pg.wait_for_timeout(30); click('#modal .row', L['menu']); pg.wait_for_timeout(30); click('#modal .row', 'Get 5 fuel'); pg.wait_for_timeout(30); click('#modal .row', 'Done')
                continue
            if s['map']:
                if s['cur'] != L['at']:
                    if touch: q = pg.evaluate("i=>{const p=_pt(i),m=document.getElementById('map').getBoundingClientRect(),k=Math.min(m.width/1120,m.height/(1000*p[2]+40));return [m.left+(m.width-1120*k)/2+(p[0]+20)*k,m.top+(p[1]+4)*k]}", L['at']); pg.touchscreen.tap(*q)
                    else: key(pg.evaluate("([a,t])=>{const q=[[a,null]],s={[a]:1};while(q.length){const [c,p]=q.shift();if(c===t)return p;for(const k of ['Up','Down','Left','Right']){const n=_neighbour(c,k.toLowerCase());if(n>=0&&!s[n]){s[n]=1;q.push([n,p||'Arrow'+k])}}}}", [s['cur'], L['at']]))
                elif touch: click('#list .row', L['path'][0])
                else: key('Enter')
                continue
            j = [i for i, x in enumerate(s['items']) if not x[1] and x[0] in s['t'] or (x[0].startswith('Winger,') and 'Winger' in s['t'])]
            if not j: bad.append(f"{name}: told \"{s['t']}\" but the menu has {s['items']}"); break
            click('#list .row >> nth=' + str(j[0]), '') if False else pg.locator('#list .row').nth(j[0]).click()
        print(f"{name:9} {end} on turn {s['turn']}, lessons {[x for x in seen if x != 'fight']}, steps {steps}, save safe {pg.evaluate('localStorage.getItem(`deadice.slot0`)') == 'KEEP'}")
        if end != 'You are ready': bad.append(f'{name}: did not finish, lesson {s["L"]}')
        elif not rebel and len([x for x in seen if x != 'fight']) < 8: bad.append(f'{name}: skipped lessons, saw {seen}')
        if end:
            click('#modal .row', 'Start a real campaign'); pg.wait_for_timeout(60)
            if 'Lacombe' not in [x[0] for x in pg.evaluate(ST)['items']]: bad.append(name + ': real campaign does not open')
    b.close()
print('PROBLEMS' if bad else 'the practice game works'); [print('  ', x) for x in list(dict.fromkeys(bad))[:25]]; sys.exit(1 if bad else 0)
