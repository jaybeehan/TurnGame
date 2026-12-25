"""Nasty tests: kills the app at random moments, mashes every button, loads old saves and draws extreme states. Usage: python3 tests/torture.py OUTDIR"""
import sys, os, random, pathlib, json
from playwright.sync_api import sync_playwright
out = sys.argv[1]; os.makedirs(out, exist_ok=True); root = pathlib.Path(__file__).resolve().parent.parent; url = root.joinpath('app/src/main/assets/index.html').as_uri(); R = random.Random(int(os.environ.get('SEED', 5))); probs = []
OVER = "()=>{const b=[];document.querySelectorAll('.box,.cards .row,#panel,.side:not(.shake),.mid,.town,#legend').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width)return;if(r.top<-1||r.bottom>541||r.left<-1||r.right>961||e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2)b.push((e.className||e.id)+': '+e.textContent.slice(0,60))});return b}"
KEYS = ['Enter'] * 6 + ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] * 2 + ['Escape', ' ']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 960, 'height': 540}, device_scale_factor=2, is_mobile=True); pg = ctx.new_page(); pg.on('pageerror', lambda e: probs.append('script error: ' + str(e)[:200]))
    saved = lambda: pg.evaluate("()=>[0,1,2].map(n=>{try{const s=JSON.parse(localStorage.getItem('deadice.slot'+n)||'null');return s?[s.turn,s.f[0].res,s.t.map(t=>[t.o,t.a])]:null}catch(e){return 'corrupt'}})")
    st = lambda: pg.evaluate("()=>{const d=_dbg();return {S:d.S&&[d.S.turn,d.S.over],busy:d.busy,modal:d.M.length,p:!!d.P}}")
    pg.goto(url); pg.wait_for_timeout(200)
    # 1. mash and kill
    kills = 0; mx = 0
    for n in range(45):
        for _ in range(R.randint(20, 160)):
            pg.keyboard.press(R.choice(KEYS))
            if R.random() < .04: pg.wait_for_timeout(R.randint(5, 250))
        for x in pg.evaluate(OVER): probs.append('layout ' + x)
        s = st(); a = saved(); mx = max(mx, (s['S'] or [0])[0])
        if 'corrupt' in a: probs.append('corrupt save')
        if s['modal'] > 1: probs.append('stacked windows')
        pg.reload(); pg.wait_for_timeout(120); kills += 1
        if saved() != a and not s['busy']: probs.append('save changed by restarting')
        if not st()['p']: probs.append('no title after restart')
    print('killed', kills, 'times, highest turn', mx, 'watching left on', pg.evaluate('!!window._watching'))
    # 2. saves from every earlier version must load and play on
    for f in sorted(root.joinpath('tests/saves').glob('*.json')):
        pg.evaluate("s=>{localStorage.clear();localStorage.setItem('deadice.slot0',s);localStorage.setItem('deadice.last','0')}", f.read_text()); pg.reload(); pg.wait_for_timeout(150); pg.keyboard.press('Enter')
        t0 = st()['S'][0]
        for _ in range(400):
            s = st()
            if not s['S'] or s['S'][0] > t0 + 2: break
            if s['busy']: pg.wait_for_timeout(60); continue
            pg.keyboard.press('Enter' if s['modal'] else 'Escape'); pg.wait_for_timeout(5)
        print('old save', f.name, 'turn', t0, '->', st()['S'])
        if st()['S'] and st()['S'][0] <= t0: probs.append('old save stuck: ' + f.name)
    # 3. extreme states on every screen
    def state(js, name, keys):
        pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(100)
        pg.evaluate("js=>{const E=Engine,S=E.newGame(0,1,7,true);(new Function('S','E',js))(S,E);localStorage.setItem('deadice.slot0',JSON.stringify(S));localStorage.setItem('deadice.slot1',JSON.stringify(S));localStorage.setItem('deadice.slot2',JSON.stringify(S));localStorage.setItem('deadice.last','0')}", js)
        pg.reload(); pg.wait_for_timeout(120); pg.keyboard.press('Enter'); pg.wait_for_timeout(60)
        for i, k in enumerate(keys):
            pg.keyboard.press(k); pg.wait_for_timeout(40)
            for x in pg.evaluate(OVER): probs.append(f'layout [{name} key {i}] ' + x); pg.screenshot(path=f'{out}/bad_{name}_{i}.png')
        pg.screenshot(path=f'{out}/{name}.png')
    big = "S.f[0].res=[2345,23456,876];S.renown=999;S.tier=99;S.perks=['bread'].concat(Object.keys(E.PERKS));S.t.forEach((t,i)=>{t.a=[90,40,25];t.m=[0,0,0];t.b=['walls','rink','garage'].slice(0,E.slots(i));if(i%2||i===15)t.o=0});S.turn=140;"
    five = big + "S.f.push({name:'The Convoy',short:'Convoy',home:12,res:[5,5,5],alive:true});S.landed=139;S.t[12].o=5;S.t[23].o=5;S.t[4].o=5;S.t[10].o=1;S.t[8].o=2;S.t[14].o=3;S.t[22].o=4;"
    D, U, L, Rr, OK, B = 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape'
    state(big, 'crew', [B] + [D] * 4 + [OK]); state(five, 'rivals', [B] + [D] * 3 + [OK]); state(five, 'trade', [B, D, D, OK]); state(five, 'army', [OK, OK, OK, D, D, D, L]); state(five, 'battle', [OK, OK, OK, OK, OK, OK, OK, OK])
    state(big, 'recruit', [OK, D, OK, D, D]); state(big, 'build', [OK, D, D]); state(five, 'enemy', [Rr, Rr, OK, D, D, D, D, D]); state(big, 'slots', [B] + [U] + [OK, D, D, OK])
    for k in range(pg.evaluate('Engine.EVENTS.length')): state(f"S.event={k};S.f[0].res=[0,0,0];S.renown=0;", f'event{k}', [OK])
    # 4. mashing OK through rival turns must not answer an attack
    seen = 0
    for seed in range(8):
        pg.evaluate("()=>localStorage.clear()"); pg.reload(); pg.wait_for_timeout(80)
        pg.evaluate("n=>{const E=Engine,S=E.newGame(0,2,n*17+3);S.turn=20;S.t[15].a=[6,2,0];S.t[10].a=[30,8,0];S.t[17].o=2;S.t[17].a=[30,6,0];S.f.forEach(f=>f.res=[20,60,60]);localStorage.setItem('deadice.slot0',JSON.stringify(S));localStorage.setItem('deadice.last','0')}", seed)
        pg.reload(); pg.wait_for_timeout(100); [pg.keyboard.press(k) for k in ('Enter', 'Escape', 'Enter')]
        for _ in range(120):
            pg.keyboard.press('Enter'); pg.wait_for_timeout(45)
            t = pg.evaluate("()=>{const d=_dbg(),m=d.M[d.M.length-1];return m?m.title||'BATTLE':null}")
            if t and 'under attack' in t:
                pg.keyboard.press('Enter'); pg.keyboard.press('Enter'); t2 = pg.evaluate("()=>{const d=_dbg(),m=d.M[d.M.length-1];return m?m.title||'BATTLE':null}"); seen += 1
                if t2 != t: probs.append('mashing OK answered an attack')
                pg.wait_for_timeout(500); pg.keyboard.press('Enter')
                if pg.evaluate("()=>{const d=_dbg(),m=d.M[d.M.length-1];return !!m&&!!m.battle}") is False: probs.append('cannot answer an attack after the pause')
                break
            if t: break
    print('attacks caught while mashing', seen)
    # 5. Back out of every screen, and hold arrows down everywhere
    pg.evaluate("()=>localStorage.clear()"); pg.reload(); pg.wait_for_timeout(100)
    pg.keyboard.press('ArrowDown'); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); pg.keyboard.press('Escape'); pg.wait_for_timeout(50)
    if st()['modal']: probs.append('Back does not leave the help')
    ctx.close(); b.close()
print('PROBLEMS' if probs else 'survived everything'); [print('  ', x) for x in dict.fromkeys(probs)]
sys.exit(1 if probs else 0)
