"""Follows the first-turn guide word for word from every starting town, then checks battle animation frames. Usage: python3 tests/guide.py OUTDIR"""
import sys, os, re, pathlib
from playwright.sync_api import sync_playwright
out = sys.argv[1]; os.makedirs(out, exist_ok=True); url = pathlib.Path(__file__).resolve().parent.parent.joinpath('app/src/main/assets/index.html').as_uri(); bad = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    for start in range(5):
        pg = b.new_context(viewport={'width': 960, 'height': 540}, device_scale_factor=2, is_mobile=True).new_page(); pg.on('pageerror', lambda e: bad.append(str(e))); pg.goto(url); pg.wait_for_timeout(200)
        key = lambda k, n=1: [pg.keyboard.press(k) for _ in range(n)]
        key('ArrowDown'); key('Enter'); key('ArrowDown'); key('Enter'); key('ArrowDown', start); key('Enter', 4)
        if start == 0: pg.wait_for_timeout(80)
        said = []; n = 0
        for step in range(60):
            pg.wait_for_timeout(60); s = pg.evaluate("()=>{const d=_dbg(),S=d.S,m=d.M[d.M.length-1],e=document.getElementById('coach');return {t:e.style.display=='block'?e.textContent:'',turn:S.turn,c:S.coach,busy:d.busy,m:m?m.title||'BATTLE':'',items:d.P.items.map(i=>i.l+(i.dis?'*':'')),idx:d.P.idx,cur:d.cur,home:S.f[0].home,map:!!d.P.map}}")
            if s['m']: pg.wait_for_timeout(420); key('Enter'); continue
            if s['busy']: pg.wait_for_timeout(100); continue
            if s['turn'] >= 2 and s['map'] and not s['m']: said.append(s['t']); pg.screenshot(path=f'{out}/s{start}_{n:02d}.png'); break
            if not s['t']: bad.append(f'start {start}: guide went silent at {s}'); break
            if not said or said[-1] != s['t']: said.append(s['t']); pg.screenshot(path=f'{out}/s{start}_{n:02d}.png'); n += 1
            t = s['t']; pick = None
            if 'Use the arrows' in t:
                k = pg.evaluate("([a,t])=>{const q=[[a,null]],s={[a]:1};while(q.length){const [c,p]=q.shift();if(c===t)return p;for(const k of ['Up','Down','Left','Right']){const n=_neighbour(c,k.toLowerCase());if(n>=0&&!s[n]){s[n]=1;q.push([n,p||'Arrow'+k])}}}}", [s['cur'], s['home']]); key(k); continue
            if 'End turn' in t: key('Escape'); key('Enter'); continue
            if s['map'] and 'Press OK' in t: key('Enter'); continue
            for w in ('March or attack', 'Recruit.', 'Build.', 'Attack.'):
                if ('choose ' + w).lower() in t.lower() + '.': pick = w.rstrip('.')
            if pick:
                j = next((i for i, x in enumerate(s['items']) if x.startswith(pick)), None)
                if j is None or s['items'][j].endswith('*'): bad.append(f'start {start}: told to choose {pick}, menu has {s["items"]}'); break
                key('ArrowDown', (j - s['idx']) % len(s['items'])); key('Enter'); continue
            if 'Recruit more' in t: key('Escape', 2); continue
            if 'easy start' in t or 'recruit a Winger' in t or 'good first pick' in t: key('Enter'); continue
            if 'press Back' in t or 'Press Back' in t: key('Escape'); continue
            bad.append(f'start {start}: no idea how to follow "{t}"'); break
        else: bad.append(f'start {start}: guide never finished, said {said[-3:]}')
        c = s['c'] or {}
        print(start, 'flags', c, 'turn', s['turn'], 'messages', len(said))
        if not (c.get('a') and c.get('r') and c.get('b')): bad.append(f'start {start}: guide skipped something {c}')
        if start == 0: print('\n'.join('   ' + x for x in said))
    # the same for the simple rules: do exactly what the guide says until turn 2
    for seed in range(12):
        touch = seed % 2; pg = b.new_context(viewport={'width': 412, 'height': 898} if touch else {'width': 960, 'height': 540}, is_mobile=True, has_touch=bool(touch)).new_page(); pg.on('pageerror', lambda e: bad.append(str(e))); pg.add_init_script(f"let s={seed*7919+1};Math.random=()=>{{s=(s*16807)%2147483647;return s/2147483647}}"); pg.goto(url + ('?touch' if touch else '?tv')); pg.wait_for_timeout(200)
        key = lambda k, n=1: [pg.keyboard.press(k) for _ in range(n)]; key('Enter', 2); said = []
        for step in range(80):
            pg.wait_for_timeout(60); s = pg.evaluate("()=>{const d=_dbg(),S=d.S,m=d.M[d.M.length-1],e=document.getElementById('coach');return {t:e.style.display=='block'?e.textContent:'',turn:S.turn,busy:d.busy,m:m?m.title||'BATTLE':'',items:d.P.items.map(i=>i.l+(i.dis?'*':'')),idx:d.P.idx,map:!!d.P.map}}"); t = s['t']
            if s['m']: pg.wait_for_timeout(420); key('Enter'); continue
            if s['busy']: pg.wait_for_timeout(100); continue
            if s['turn'] >= 2: break
            if t and (not said or said[-1] != t): said.append(t)
            if 'full turn' in t: key('Escape'); key('Enter'); continue
            if s['map']: key('Enter'); continue
            want = next((w for w in ('Attack', 'Reinforce') if f'Choose {w}.' in t or f'Tap {w}.' in t), None)
            if want:
                j = next((i for i, x in enumerate(s['items']) if x == want), None)
                if j is None: bad.append(f'simple {seed}: told {want}, menu has {s["items"]}'); break
                for _ in range((j - s['idx']) % len(s['items'])): key('ArrowDown')
                key('Enter'); continue
            if re.search('Easiest first|sends everyone|no wrong pick', t): key('Enter'); continue
            key('Escape')
        else: bad.append(f'simple {seed}: never finished turn 1, said {said[-4:]}')
        if seed < 2: print('\n'.join('   ' + x for x in said))
    # battle frames
    pg.evaluate("()=>{const E=Engine,S=E.newGame(1,1,5);S.turn=9;S.t[4].a=[9,4,2];S.t[2].o=2;S.t[2].a=[8,3,1];S.coach={};S.f[0].res=[50,50,50];S.f[2].home=2;localStorage.clear();localStorage.setItem('deadice.slot0',JSON.stringify(S));localStorage.setItem('deadice.last','0');localStorage.setItem('deadice.taught','1')}")
    pg.reload(); pg.wait_for_timeout(200); key('Enter'); pg.wait_for_timeout(60); key('Enter', 2); i = pg.evaluate("_dbg().P.items.findIndex(x=>x.l=='Attack Peace River')"); key('ArrowDown', i); key('Enter', 2); pg.wait_for_timeout(150); pg.screenshot(path=f'{out}/b0.png')
    freeze = lambda ms: pg.evaluate("ms=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=ms})", ms)
    for r in range(8):
        if pg.evaluate("!_dbg().M[0]||!!_dbg().M[0].battle.done"): break
        key('ArrowRight', [0, 1, 1, 1][r % 4]); key('Enter')
        for ms in ((330, 620) if r < 3 else (900,)): freeze(ms); pg.screenshot(path=f'{out}/b{r+1}_{ms}.png')
        pg.wait_for_timeout(450)
    freeze(1000); pg.screenshot(path=f'{out}/bend.png')
    if ' vs ' in pg.text_content('.mid .big'): bad.append('the battle result is not shown')
    # every line every rival can say must fill in its blanks, and fit
    print('lines', pg.evaluate("()=>{let n=0;for(const f in VOICES)for(const k in VOICES[f])for(const l of VOICES[f][k]){n++;if(l.length>75||/—|–/.test(l))throw new Error(l)}return n}")); b.close()
print('PROBLEMS' if bad else 'guide works from every town'); [print('  ', x) for x in bad]; sys.exit(1 if bad else 0)
