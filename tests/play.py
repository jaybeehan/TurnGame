"""Plays full campaigns through the real screens with remote keys and a real strategy, then reports how they went.
Usage: python3 tests/play.py OUTDIR [game numbers...]"""
import sys, os, json, pathlib, collections, random
from playwright.sync_api import sync_playwright
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
url = pathlib.Path(__file__).resolve().parent.parent.joinpath('app/src/main/assets/index.html').as_uri()
# start, difficulty, attack threshold, battle style, uses truces, likes building
GAMES = [(1,1,1.25,'read',0,1),(0,1,1.25,'read',1,1),(2,1,1.1,'read',0,0),(3,1,1.6,'read',1,1),(4,1,1.25,'read',0,1),
         (1,0,1.25,'random',0,1),(0,2,1.25,'read',1,1),(1,2,1.25,'read',0,1),(3,2,1.4,'auto',1,1),(4,0,1.7,'random',0,0)]
rg = random.Random(99)  # games 11-35: a wider mix of starts, levels and habits
for n in range(25): GAMES.append((n % 5, [1, 1, 2, 0, 1][(n + n // 5) % 5], rg.choice([1.0, 1.15, 1.25, 1.4, 1.7]), rg.choice(['read', 'read', 'read', 'random', 'auto', 'duel']), rg.randint(0, 1), rg.choice([1, 1, 1, 0])))
pick = [int(x) for x in sys.argv[2:]] or range(len(GAMES))
JS = """()=>{const d=_dbg(),S=d.S,E=Engine,m=d.M[d.M.length-1],o={busy:d.busy,cur:d.cur,modal:m?{t:m.title||'BATTLE',n:m.items.map(i=>[i.l,!!i.dis]),idx:m.idx,cols:m.cols||0}:null,
 map:!!(d.P&&d.P.map),items:d.P?d.P.items.map(i=>[i.l,!!i.dis]):[],idx:d.P?d.P.idx:0,turn:S?S.turn:-1};
 if(S){o.res=S.f[0].res;o.inc=E.income(S,0);o.own=S.f.map((f,k)=>E.owned(S,k).length);o.over=S.over;o.perks=S.perks;o.renown=S.renown;o.stats=S.stats;o.event=S.event}return o}"""
PLAN = """([thr,bld])=>{const S=_dbg().S,E=Engine,Z=E.MAP;let best=null;
 for(const i of E.owned(S,0)){const a=E.ready(S,i);if(a[0]>0&&E.count(a)>1&&E.count(a)===E.count(S.t[i].a))a[0]--;if(!E.count(a))continue;for(const j of Z.nb[i]){if(S.t[j].o===0||E.canAttack(S,0,j))continue;const q=E.odds(S,i,j,a);if(q<thr)continue;const v=Math.min(q,3)+(E.slots(j)>2?1:0)+(S.t[j].o>0?.7:0);if(!best||v>best.v)best={k:'attack',i,j,v,q}}}
 if(best)return best;const inc=E.forecast(S,0),r=S.f[0].res,mine=E.owned(S,0);
 if(bld)for(const i of mine){if(S.t[i].b.length>=E.slots(i))continue;const w=inc[1]<4?'farm':inc[2]<4?'still':!mine.some(j=>S.t[j].b.includes('garage'))&&S.turn>5?'garage':'scrap';if(!E.canBuild(S,0,i,w))return {k:'build',i,w:E.BUILD[w].name}}
 const front=mine.filter(i=>Z.nb[i].some(j=>S.t[j].o!==0)).sort((a,b)=>E.power(S.t[b].a)-E.power(S.t[a].a));
 if(r[1]+3*inc[1]>5)for(const i of front)for(const u of [2,1,0])if(!E.canRecruit(S,0,i,u)&&(u!==2||inc[2]>1))return {k:'recruit',i,u};
 for(const i of mine){if(front.includes(i)||!E.count(E.ready(S,i)))continue;const seen={[i]:1},q=[[i,-1]];while(q.length){const [c,f]=q.shift();if(f>=0&&front.includes(c))return {k:'march',i,j:f};for(const n of Z.nb[c])if(!seen[n]&&S.t[n].o===0){seen[n]=1;q.push([n,f<0?n:f])}}}
 return {k:'end'}}"""
OVER = "()=>{const b=[];document.querySelectorAll('.box,.cards .row,#panel,.side,.mid').forEach(e=>{const r=e.getBoundingClientRect();if(r.top<-1||r.bottom>541||r.left<-1||r.right>961||e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2)b.push((e.className||e.id)+': '+e.textContent.slice(0,70))});return b}"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    bad = 0
    for g in pick:
        st, diff, thr, style, tr, bld = GAMES[g]; rng = random.Random(g)
        pg = b.new_context(viewport={'width': 960, 'height': 540}, device_scale_factor=2, is_mobile=True).new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script(f"let s={g*991+7};Math.random=()=>{{s=(s*16807)%2147483647;return s/2147483647}};Date.now=()=>{g}*1e6;try{{localStorage.setItem('deadice.opt','{{\"sound\":0,\"fast\":1}}')}}catch(e){{}}")
        pg.goto(url); pg.wait_for_timeout(150)
        fun = dict(odds=[], rounds=[], wins=0, events=0, falls=0); rnds = 0; seen_ev = collections.Counter(); keys = 0; issues = collections.Counter(); rows = []; tac = collections.Counter(); bt = collections.Counter(); quiet = 0
        def key(k, n=1):
            global keys
            for _ in range(n): pg.keyboard.press(k); keys += 1
        S = lambda: pg.evaluate(JS)
        def choose(label):  # move the panel cursor to the item that starts with label
            s = S(); k = next((i for i, x in enumerate(s['items']) if x[0].startswith(label) and not x[1]), None)
            if k is None: issues[f'menu item missing: {label}'] += 1; return False
            key('ArrowDown' if k >= s['idx'] else 'ArrowUp', abs(k - s['idx'])); key('Enter'); return True
        def goto(t):
            path = pg.evaluate("([a,t])=>{const q=[[a,[]]],s={[a]:1};while(q.length){const [c,p]=q.shift();if(c===t)return p;for(const k of ['Up','Down','Left','Right']){const n=_neighbour(c,k.toLowerCase());if(n>=0&&!s[n]){s[n]=1;q.push([n,p.concat('Arrow'+k)])}}}return null}", [S()['cur'], t])
            for k in path: key(k)
        quick = bool(os.environ.get('QUICK'))
        if quick: key('ArrowDown'); key('Enter'); s = S(); [issues.update(['layout ' + x]) for x in pg.evaluate(OVER)]; key('ArrowDown' if diff else 'ArrowUp', abs(diff - 1)); key('Enter')
        else: key('Enter'); key('ArrowDown', st); key('Enter'); s = S(); key('ArrowDown' if diff > s['modal']['idx'] else 'ArrowUp', abs(diff - s['modal']['idx'])); key('Enter'); long = bool(os.environ.get('LONG')); key('ArrowDown', int(long)); key('Enter')
        acts = 0; last = 0; truce_turn = -9; end = None
        for step in range(20000):
            s = S()
            if errs: break
            m = s['modal']
            if m:
                for x in pg.evaluate(OVER): issues['layout ' + x] += 1
                t = m['t']
                if t in ('Lights on the prairie', 'The Convoy crosses the border', 'Rivals', 'The rivals make a deal', 'Backs to the wall') or 'close to winning' in t: pg.screenshot(path=f"{out}/g{g}_{t.split()[0]}{t.split()[-1]}.png"); seen_ev[t] += 1
                ok = [i for i, x in enumerate(m['n']) if not x[1]]
                if t in ('Alberta is yours', 'The ice goes quiet', 'You win', 'They win'): end = s; pg.screenshot(path=f'{out}/g{g}_end.png'); break
                if t == 'BATTLE':
                    lab = [x[0] for x in m['n']]
                    if lab == ['Continue']: fun['rounds'].append(rnds); rnds = 0; key('Enter'); continue
                    if style == 'duel' and not m['n'][3][1]: k = 3; key('ArrowRight', max(0, k - m['idx'])); key('Enter'); continue
                    rnds += 1
                    bars = [int(x.rstrip('%')) for x in pg.eval_on_selector_all('.read em', 'e=>e.map(x=>x.textContent)')]
                    top = bars.index(max(bars)); k = {0: 1, 1: 2, 2: 0}[top] if style in ('read', 'duel') else rng.randint(0, 2)
                    key('ArrowRight' if k >= m['idx'] else 'ArrowLeft', abs(k - m['idx'])); key('Enter')
                    big = pg.text_content('.mid .big'); txt = pg.inner_html('.mid .t')
                    tac['win' if 'class="up"' in txt else 'lose' if 'class="dn"' in txt else 'even'] += 1
                    continue
                if 'under attack' in t: bt['defences'] += 1; key('ArrowDown', 1 if style == 'auto' else 0); key('Enter'); continue
                if s['event'] is not None and len(ok) and len(m['n']) > 1: fun['events'] += 1
                if not ok: issues['window with nothing to choose: ' + t] += 1; break
                k = rng.choice(ok) if len(ok) > 1 else ok[0]
                key('ArrowRight' if m['cols'] else 'ArrowDown', (k - m['idx']) % len(m['n'])) if not m['cols'] or k >= m['idx'] else key('ArrowLeft', m['idx'] - k); key('Enter'); continue
            if s['busy']: pg.wait_for_timeout(40); continue
            if not s['map']: issues['left in a submenu: ' + str(s['items'][:1])] += 1; key('Escape'); continue
            if s['turn'] != last:
                if last and acts == 0: quiet += 1
                rows.append(dict(turn=s['turn'], own=s['own'], res=s['res'], inc=s['inc'], acts=acts)); last = s['turn']; acts = 0
                if s['turn'] in ((2, 5, 8) if quick else (10, 20, 35, 45)): pg.screenshot(path=f'{out}/g{g}_t{s["turn"]}.png')
            if s['turn'] > 130: end = s; break
            if tr and s['turn'] - truce_turn > 7 and s['res'][0] > 40:
                truce_turn = s['turn']; key('Escape'); key('ArrowDown', 3); key('Enter'); q = S()['modal']
                a = [i for i, x in enumerate(q['n'][:4]) if not x[1]]; tgt = a[0] if a else 4
                key('ArrowUp', q['idx'] - tgt); key('Enter')
                if a: bt['truces'] += 1; key('Escape')
                continue
            pl = pg.evaluate(PLAN, [thr, bld]); before = json.dumps([s['res'], s['own']])
            if pl['k'] == 'end' or acts > 60: key('Escape'); key('Enter'); continue
            goto(pl['i']); key('Enter'); acts += 1; name = lambda i: pg.evaluate('i=>Engine.TOWNS[i][0]', i)
            if pl['k'] == 'attack':
                bt['attacks'] += 1; fun['odds'].append(round(pl['q'], 2))
                if not (choose('March or attack') and choose('Attack ' + name(pl['j'])) and choose('Attack')): key('Escape', 3)
            elif pl['k'] == 'march': choose('March or attack') and choose('March to ' + name(pl['j'])) and choose('March'); key('Escape', 0)
            elif pl['k'] == 'build':
                if choose('Build') and choose(pl['w']): key('Escape')
            else:
                if choose('Recruit'):
                    if not S()['modal']: choose(['Winger', 'Enforcer', 'Rig'][pl['u']]); key('Escape', 2)
            if pl['k'] in ('build', 'recruit') and json.dumps([S()['res'], S()['own']]) == before: issues['order did nothing: ' + pl['k']] += 1
        e = end or S(); w = e.get('over')
        print(f"\nGAME {g+1}: {['Lacombe','Grande Prairie','Medicine Hat','Banff','Cold Lake'][st]}, {['Easy','Normal','Hard'][diff]}, {style} battles -> {'WON' if w and w['win'] else 'LOST: '+w['why'] if w else 'UNFINISHED'} on turn {e['turn']}")
        print('  keys', keys, '| per turn', round(keys / max(1, e['turn'])), '| quiet turns', quiet, '| rounds', dict(tac), '|', dict(bt), '| perks', len(e.get('perks', [])) - 1, '| renown', e.get('renown'), '|', dict(seen_ev))
        for r in rows[::5]: print('  t%-3d towns %s stores %s income %s orders %d' % (r['turn'], r['own'], r['res'], r['inc'], r['acts']))
        lead = [0 if r['own'][0] >= max(r['own'][1:]) else 1 for r in rows]; hit = next((r['turn'] for r in rows if r['own'][0] >= 13), None)
        print('FUN ' + json.dumps(dict(g=g+1, start=st, diff=diff, thr=thr, style=style, build=bld, truce=tr, won=bool(w and w['win']), turns=e['turn'], keys=keys, quiet=quiet, attacks=bt['attacks'], defences=bt['defences'], swaps=sum(a != b for a, b in zip(lead, lead[1:])), drag=(e['turn'] - hit) if hit else None, odds=fun['odds'], rounds=fun['rounds'], events=fun['events'], perks=len(e.get('perks', [])) - 1, stores=e.get('res'))))
        sys.stdout.flush()
        if errs: print('  SCRIPT ERRORS', errs)
        for k, v in issues.items(): print('  ISSUE x%d %s' % (v, k))
        bad += len(errs) + len(issues); pg.context.close()
    b.close(); sys.exit(1 if bad else 0)
