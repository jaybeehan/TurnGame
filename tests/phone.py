"""Plays by touch alone on phone-sized screens: follows the guide, taps the map, fights, and checks sizes. Usage: python3 tests/phone.py OUTDIR"""
import sys, os, random, pathlib
from playwright.sync_api import sync_playwright
out = sys.argv[1]; os.makedirs(out, exist_ok=True); url = pathlib.Path(__file__).resolve().parent.parent.joinpath('app/src/main/assets/index.html').as_uri(); bad = []
OVER = "()=>{const W=innerWidth,H=innerHeight,b=[];document.querySelectorAll('.box,.cards .row,#panel,.side,.mid,.town,#hint,.btn,.tip,#coach').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width)return;const c=e.className||e.id;if(r.top<-1||r.bottom>H+1||r.left<-1||r.right>W+1)b.push('off screen '+c+': '+e.textContent.slice(0,50));if(c!='side L'&&c!='side R'&&c!='box'&&(e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2))b.push('overflow '+c+': '+e.textContent.slice(0,50))});const c=document.getElementById('coach').getBoundingClientRect(),t=document.getElementById('top').getBoundingClientRect();if(c.height&&c.bottom>t.top+1&&c.left<t.right&&c.right>t.left+1)b.push('the guide covers the panel');document.querySelectorAll('.row,.btn,[data-k]').forEach(e=>{const r=e.getBoundingClientRect();if(r.height&&r.height<28&&!(e.closest('#panel')&&document.getElementById('modal').style.display=='block'))b.push('small target '+e.textContent)});return b}"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    only = sys.argv[2:]
    for name, w, h, d in [('oppo', 898, 412, 3), ('small', 740, 360, 3), ('tablet', 1280, 800, 2), ('wide', 640, 360, 3), ('up_oppo', 412, 898, 3), ('up_small', 360, 640, 3), ('up_tablet', 800, 1280, 2)]:
        if only and name not in only: continue
        pg = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=d, is_mobile=True, has_touch=True).new_page(); pg.on('pageerror', lambda e: bad.append(name + ' ' + str(e))); pg.goto(url); pg.wait_for_timeout(300); rng = random.Random(3); shots = set()
        def look(n):
            for x in pg.evaluate(OVER): bad.append(f'{name} {n}: {x}')
            if n not in shots: shots.add(n); pg.screenshot(path=f'{out}/{name}_{len(shots):02d}_{n}.png')
        def tap(text, where=''):
            e = pg.locator(f'{where} .row:visible, .btn:visible'.strip()).filter(has_text=text).first
            if not e.count(): bad.append(f'{name}: cannot find "{text}"'); return
            e.scroll_into_view_if_needed(); e.tap(); pg.wait_for_timeout(60)
        def town(n):
            q = pg.evaluate("n=>{const i=Engine.TOWNS.findIndex(t=>t[0]==n),p=_pt(i),m=document.getElementById('map').getBoundingClientRect(),k=Math.min(m.width/1120,m.height/(1000*p[2]+40));return [m.left+(m.width-1120*k)/2+(p[0]+20)*k,m.top+(p[1]+4)*k]}", n); pg.touchscreen.tap(*q); pg.wait_for_timeout(60)
        if not pg.evaluate("/touch/.test(document.body.className)"): bad.append(name + ' not in touch mode')
        look('title'); tap('New campaign'); look('rules'); tap('Full'); town('Grande Prairie'); look('start')
        if pg.evaluate("_dbg().P.sel") != 4: bad.append(name + ' tapping the map does not pick a start')
        town('Grande Prairie'); look('difficulty'); tap('Normal'); tap('Standard'); look('firsttime'); tap('Show me around'); look('map')
        tap('March or attack'); look('targets'); town('High Level'); look('army')
        pg.locator('[data-k=left]').first.tap(); pg.wait_for_timeout(50)
        if '3 of 5' not in pg.locator('#list').text_content(): bad.append(name + ' minus does not work: ' + pg.locator('#list').text_content())
        pg.locator('[data-k=right]').first.tap(); tap('Attack'); pg.wait_for_timeout(1900)
        look('after_attack'); town('Grande Prairie'); tap('Recruit'); look('recruit'); tap('Winger'); tap('Back'); tap('Build'); look('build'); tap('Greenhouse'); tap('Back'); look('done')
        t = pg.locator('#coach').text_content()
        if 'End turn' not in t: bad.append(f'{name} guide did not finish: {t}')
        tap('Menu'); look('menu'); tap('Rivals and truces'); look('rivals'); pg.touchscreen.tap(4, h - 5); pg.wait_for_timeout(80)
        if pg.evaluate("_dbg().M.length"): bad.append(name + ' tapping outside does not close a window')
        tap('End turn'); pg.wait_for_timeout(100)
        # now play on by random taps on whatever is tappable
        last = 0
        for n in range(700):
            s = pg.evaluate("()=>{const d=_dbg(),m=d.M[d.M.length-1];return [d.S?d.S.turn:-1,m?(m.battle?'battle'+(m.battle.done?'_end':''):(m.title||'')):'',d.busy]}")
            if s[0] < 0 or s[0] > 14: break
            if s[1]: look('m_' + ''.join(c for c in s[1] if c.isalpha() or c == '_')[:14] if not s[1].startswith('Turn') else 'm_turn')
            elif not s[2] and s[0] != last: last = s[0]; look('turn%d' % s[0] if s[0] in (5, 10) else 'any')
            if s[2] and not s[1]: pg.touchscreen.tap(w / 3, h / 2); pg.wait_for_timeout(30); continue
            c = pg.locator('#modal .row:visible') if s[1] else pg.locator('#panel .row:visible, #panel .btn:visible')
            if not s[1] and rng.random() < .4: town(pg.evaluate("n=>Engine.TOWNS[n][0]", rng.randrange(28))); continue
            k = c.count()
            if k:
                e = c.nth(rng.randrange(k)); bx = e.bounding_box()
                if bx and 'Save and quit' not in (e.text_content() or ''):
                    e.scroll_into_view_if_needed(); e.tap(); pg.wait_for_timeout(15)
        print(name, 'reached turn', s[0], 'screens', len(shots))
        # turn the phone in the middle of whatever is on screen, and back
        for turn in range(2):
            pg.set_viewport_size({'width': h, 'height': w} if turn == 0 else {'width': w, 'height': h}); pg.wait_for_timeout(250); look(f'turned{turn}')
        if name in ('oppo', 'up_oppo'): pg.goto(url + '?touch&watch'); pg.wait_for_timeout(2500); look('watch'); tap2 = pg.locator('[data-w=back]'); tap2.tap(); pg.wait_for_timeout(500); print('watch stops:', pg.evaluate("!window._watching"))
    b.close()
print('PROBLEMS' if bad else 'the phone version works'); [print('  ', x) for x in list(dict.fromkeys(bad))[:40]]; sys.exit(1 if bad else 0)
