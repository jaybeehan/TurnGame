"""Lets watch mode run on its own at top speed and fails on any error or freeze. Usage: python3 tests/watch.py [seconds] [shots dir]"""
import sys, os, pathlib, time
from playwright.sync_api import sync_playwright
secs = int(sys.argv[1]) if len(sys.argv) > 1 else 60; out = sys.argv[2] if len(sys.argv) > 2 else None
url = pathlib.Path(__file__).resolve().parent.parent.joinpath('app/src/main/assets/index.html').as_uri()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox']); pg = b.new_page(viewport={'width': 1920, 'height': 1080}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(url); pg.wait_for_timeout(200)
    pg.evaluate("localStorage.setItem('deadice.slot0','KEEP')")
    pg.keyboard.press('ArrowDown'); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    for _ in range(3): pg.keyboard.press('ArrowRight')
    t0 = time.time(); last = None; same = 0; n = 0; best = 0
    while time.time() - t0 < secs and not errs:
        pg.wait_for_timeout(1500); s = pg.evaluate("(()=>{const d=_dbg(),m=d.M[d.M.length-1];return [d.S&&d.S.turn,d.S&&Engine.owned(d.S,0).length,d.cur,d.P.idx,m&&m.title,m&&m.idx,document.getElementById('watch').textContent,d.S&&JSON.stringify(d.S.f[0].res)]})()")
        best = max(best, s[0] or 0); same = same + 1 if s == last else 0; last = s; n += 1
        if out and n % 8 == 1: os.makedirs(out, exist_ok=True); pg.screenshot(path=f'{out}/w{n:03d}.png')
        if same > 6: errs.append(f'stuck at {s}')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    print('highest turn', best, '| last', last, '| save untouched', pg.evaluate("localStorage.getItem('deadice.slot0')") == 'KEEP', '| back at title', pg.evaluate("!_dbg().S&&!window._watching"), '| errors', errs)
    sys.exit(1 if errs else 0)
