"""Quick game on TV, phone and upright phone: layout, arrows reach every town, resume, finish, play again, campaign save untouched. Usage: python3 tests/quick.py OUTDIR"""
import sys, os, pathlib
from playwright.sync_api import sync_playwright
out = sys.argv[1]; os.makedirs(out, exist_ok=True); url = pathlib.Path(__file__).resolve().parent.parent.joinpath('app/src/main/assets/index.html').as_uri(); bad = []
OVER = "()=>{const W=innerWidth,H=innerHeight,b=[];document.querySelectorAll('.box,#panel,#legend,.town,.btn').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width)return;if(r.top<-1||r.bottom>H+1||r.left<-1||r.right>W+1||(e.className!='box'&&(e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2)))b.push((e.className||e.id)+': '+e.textContent.slice(0,60))});return b}"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    for name, w, h, t in [('tv', 960, 540, 0), ('phone', 898, 412, 1), ('upright', 412, 898, 1)]:
        pg = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=bool(t)).new_page(); pg.on('pageerror', lambda e: bad.append(name + ' ' + str(e))); pg.goto(url + ('?touch' if t else '?tv')); pg.wait_for_timeout(250)
        def look(n):
            if pg.evaluate("()=>{const l=document.getElementById('list');return _dbg().P.root&&l.scrollHeight>l.clientHeight+2}"): bad.append(f'{name} {n}: title menu needs scrolling')
            for x in pg.evaluate(OVER): bad.append(f'{name} {n}: {x}')
            pg.screenshot(path=f'{out}/{name}_{n}.png')
        click = lambda q, x: (pg.locator(q).filter(has_text=x).first.click(), pg.wait_for_timeout(80))
        pg.evaluate("()=>{const s=JSON.stringify(Engine.newGame(1,1,5));[0,1,2].forEach(n=>localStorage.setItem('deadice.slot'+n,s));localStorage.setItem('deadice.last','1')}"); pg.reload(); pg.wait_for_timeout(250); look('title')
        click('#list .row', 'Quick game'); look('menu'); click('#modal .row', 'Normal'); look('map')
        n = pg.evaluate("()=>{const a=_dbg().cur,s=new Set([a]),q=[a];while(q.length){const i=q.pop();['up','down','left','right'].forEach(k=>{const n=_neighbour(i,k);if(n>=0&&!s.has(n)){s.add(n);q.push(n)}})}return s.size}")
        if n != 12: bad.append(f'{name}: arrows reach {n} of 12 towns')
        for turn in range(1, 7):
            for k in range(200):
                s = pg.evaluate("()=>{const d=_dbg(),m=d.M[d.M.length-1];return [d.S?d.S.turn:0,m?(m.battle?'BATTLE':m.title):'',d.busy]}")
                if s[1] in ('You win', 'They win') or s[0] > turn: break
                if s[1]: pg.locator('#modal .row').nth(0).click(); pg.wait_for_timeout(30)
                elif s[2]: pg.wait_for_timeout(60)
                else: pg.keyboard.press('Escape'); pg.wait_for_timeout(30)
            if s[1] in ('You win', 'They win'): break
            if turn == 2:
                pg.reload(); pg.wait_for_timeout(250); look('resume'); click('#list .row', 'Continue')
                if pg.evaluate("_dbg().S.turn") != 3 or not pg.evaluate("_dbg().S.quick"): bad.append(name + ' does not resume the quick game')
            if turn == 5:
                for _ in range(6):
                    if pg.evaluate("_dbg().M.length"): pg.locator('#modal .row').nth(0).click(); pg.wait_for_timeout(60)
                look('last')
        pg.wait_for_timeout(700); look('end'); print(name, s, pg.locator('.box .t').inner_text().replace('\n', ' ')[:200]); click('#modal .row', 'Play again')
        if pg.evaluate("_dbg().S.turn") != 1: bad.append(name + ' play again fails')
        click('.btn' if t else 'body', 'Menu') if t else pg.keyboard.press('Escape'); pg.wait_for_timeout(60); look('command'); click('#modal .row', 'Rivals and truces'); look('rivals'); 
        if pg.locator('#modal .row').count() != 3: bad.append(name + ' rivals list is wrong')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(50); pg.keyboard.press('Escape') if not t else click('.btn', 'Menu'); pg.wait_for_timeout(60); click('#modal .row', 'Save and quit')
        if pg.evaluate("Engine.MAP.id") != 'full': bad.append(name + ' title keeps the small map')
        if pg.evaluate("[0,1,2].some(n=>!localStorage.getItem('deadice.slot'+n)||JSON.parse(localStorage.getItem('deadice.slot'+n)).quick)"): bad.append(name + ' touched a campaign save')
    b.close()
print('PROBLEMS' if bad else 'quick game works'); [print('  ', x) for x in list(dict.fromkeys(bad))[:25]]; sys.exit(1 if bad else 0)
