"""The update window, with a pretend Android behind it. Usage: python3 tests/update_ui.py OUTDIR"""
import sys, os, pathlib
from playwright.sync_api import sync_playwright
out = sys.argv[1]; os.makedirs(out, exist_ok=True); url = pathlib.Path(__file__).resolve().parent.parent.joinpath('app/src/main/assets/index.html').as_uri(); bad = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    for name, w, h, t in [('tv', 960, 540, 'false'), ('upright', 412, 898, 'true'), ('phone', 898, 412, 'true')]:
        pg = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True).new_page(); pg.on('pageerror', lambda e: bad.append(name + ' ' + str(e)))
        pg.add_init_script("window.calls=[];const st={};window.Native={touch:()=>%s,save:(k,v)=>{st[k]=v},load:k=>st[k]||'',exit(){},build:()=>25,checkUpdate:()=>calls.push('check'),installUpdate:()=>calls.push('install'),allowInstalls:()=>calls.push('allow')}" % t)
        pg.goto(url); pg.wait_for_timeout(200); click = lambda x: (pg.locator('.row').filter(has_text=x).last.click(), pg.wait_for_timeout(60)); text = lambda: pg.locator('.box').inner_text()
        click('Settings'); pg.screenshot(path=f'{out}/{name}_settings.png'); click('Check for updates')
        def say(want, *a):
            pg.evaluate("a=>_update(a[0],a[1]||'',a[2]||'')", list(a)); pg.wait_for_timeout(40); pg.screenshot(path=f'{out}/{name}_{a[0]}.png')
            if want not in text(): bad.append(f'{name} {a}: {text()}')
        say('Is this device online', 'error', 'Could not reach GitHub. Is this device online?'); click('Try again'); say('newest version', 'latest'); say('1.0.99', 'found', '1.0.99', '181'); click('Update now')
        say('permission', 'permission'); click('Open that setting'); click('Try again'); say('45%', 'progress', '45'); pg.keyboard.press('Escape'); say('open Dead Ice again', 'confirm'); say('Nothing was changed', 'cancelled'); click('Close')
        if 'Sound' not in text(): bad.append(name + ' does not return to settings')
        click('Done'); c = pg.evaluate('calls')
        if c != ['check', 'check', 'install', 'allow', 'install'] or pg.evaluate('_dbg().M.length'): bad.append(f'{name} calls {c}')
        pg.evaluate("()=>window._update&&_update('latest')")
    b.close()
print('PROBLEMS' if bad else 'update window works'); [print('  ', x) for x in bad]; sys.exit(1 if bad else 0)
