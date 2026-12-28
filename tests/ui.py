"""Plays the real game in Chrome with nothing but remote-control keys. Usage: python3 tests/ui.py OUTDIR [turns]"""
import sys, os, random, pathlib
from playwright.sync_api import sync_playwright
out = sys.argv[1]; turns = int(sys.argv[2]) if len(sys.argv) > 2 else 12
os.makedirs(out, exist_ok=True); random.seed(4)
url = pathlib.Path(__file__).resolve().parent.parent.joinpath('app/src/main/assets/index.html').as_uri()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 960, 'height': 540}, device_scale_factor=2, is_mobile=True); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(url); pg.wait_for_timeout(300)
    key = lambda k, n=1: [pg.keyboard.press(k) for _ in range(n)]
    shots = set()
    def shot(n):
        if n not in shots: shots.add(n); pg.screenshot(path=f'{out}/{n}.png')
    over = "()=>{const bad=[];document.querySelectorAll('.box,.cards .row,#panel,.side,.mid,#coach,.tip').forEach(e=>{const r=e.getBoundingClientRect();if(e.className!='side'&&r.width&&(r.top<-1||r.bottom>541||r.left<-1||r.right>961))bad.push(e.className||e.id);if(e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2)bad.push('overflow '+(e.className||e.id)+' '+e.textContent.slice(0,60))});return bad}"
    fails = set()
    def check():
        for x in pg.evaluate(over): fails.add(x)
    # every town must be reachable with the arrows
    print('unreachable towns:', pg.evaluate("()=>{const s=new Set([15]),q=[15];while(q.length){const i=q.pop();['up','down','left','right'].forEach(k=>{const n=_neighbour(i,k);if(n>=0&&!s.has(n)){s.add(n);q.push(n)}})}return Engine.TOWNS.filter((t,i)=>!s.has(i)).map(t=>t[0])}"))
    shot('01_title'); key('ArrowDown'); key('Enter'); check(); shot('01_rules'); key('ArrowDown'); key('Enter'); check(); shot('02_start'); key('Enter'); check(); shot('03_difficulty'); key('Enter'); check(); shot('03_length'); key('Enter')
    check(); shot('04_first_time'); key('Enter')
    check(); shot('05_map')
    st = lambda: pg.evaluate("()=>{const d=_dbg(),m=d.M[d.M.length-1];return {turn:d.S?d.S.turn:-1,title:m?(m.title||'BATTLE'):null,n:m?m.items.length:0,busy:d.busy,over:!!(d.S&&d.S.over),map:!!(d.P&&d.P.map),towns:d.S?Engine.owned(d.S,0).length:0,items:d.P.items.map(i=>i.l+(i.dis?'*':''))}}")
    steps = 0
    while steps < 6000:
        s = st(); steps += 1
        if s['turn'] < 0 or s['turn'] > turns: break
        if s['title']:
            check(); t = s['title']; nm = 'm_' + ''.join(c if c.isalnum() else '_' for c in t)[:18]
            shot(nm if not t.startswith('Turn') else 'm_turn')
            if t.startswith('Turn') and s['n'] == 6: key('Enter')
            elif t == 'BATTLE':
                key('ArrowRight', random.randint(0, 3)); key('Enter'); shot('battle_after'); check()
            else: key('ArrowDown', random.randint(0, 1)); key('Enter')
        elif s['busy']: key('Enter'); pg.wait_for_timeout(50)
        elif s['map']:
            r = random.random()
            if r < .55: key(random.choice(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']))
            elif r < .95: key('Enter')
            else: key('Escape')
        else:
            check(); f = s['items'][0].split(' ')[0]; shot('p_' + f)
            r = random.random()
            if r < .6: key('Enter')
            elif r < .8: key('ArrowDown')
            else: key('Escape')
    print('ended at', st(), 'steps', steps); shot('99_end')
    # reload: the save must come back
    pg.reload(); pg.wait_for_timeout(300); shot('98_reload'); print('first item after reload:', pg.evaluate("_dbg().P.items[0].l+' / '+_dbg().P.items[0].d"))
    print('layout problems:', sorted(fails)); print('script errors:', errs); b.close()
    sys.exit(1 if errs or fails else 0)
