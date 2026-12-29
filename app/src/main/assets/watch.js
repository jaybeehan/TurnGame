/* Watch mode: the game plays itself with the same remote presses a person would use.
   Nothing is saved, so real campaigns are never touched. Start from the title, or open index.html?watch */
(function () {
'use strict';
var E = window.Engine, Z = E.MAP, SP = [900, 450, 200, 60], NAMES = ['Slow', 'Normal', 'Fast', 'Very fast'], sp = 1, timer = 0, plan = null, note = '', gen = 0, tried = {}, turn = 0, truceAt = -9;
var el = document.getElementById('watch'), nm = function (i) { return E.TOWNS[i][0]; };
function bar() { el.style.display = window._watching ? 'flex' : 'none'; el.innerHTML = /touch/.test(document.body.className) ? '<div>' + note + '</div><span><u data-w="left">Slower</u><u data-w="right">Faster</u><u data-w="back">Stop</u></span>' : '<div>' + note + '</div><span>Left and right: speed (' + NAMES[sp] + ')&nbsp;&nbsp; Back: stop</span>'; }
function say(t) { if (t !== note) { note = t; bar(); } }

/* What a sensible player does next */
function decideSimple(S) {
  var c = E.chances(S), j, best = -1, mine = E.owned(S, 0);
  for (j in c) { var o = S.t[j].o, v = Math.min(c[j].q, 2.5) + (E.slots(+j) > 2 ? 0.6 : 0) + (o > 0 ? 0.8 : 0) + (o > 0 && S.f[o].home === +j ? 1 : 0); c[j].v = v; if (!tried[c[j].from + '>' + j] && (best < 0 || v > c[best].v)) best = +j; }
  if (best >= 0) return { i: c[best].from, j: best, a: 'attack', army: E.striker(S, c[best].from), key: c[best].from + '>' + best, say: 'Attacking ' + nm(best) + ' from ' + nm(c[best].from), go: ['Attack', 'Attack ' + nm(best), 'Send ' + E.count(E.striker(S, c[best].from))] };
  if (S.f[0].pts >= 1) {
    var d = E.dangers(S), at = -1, need = -1e9;
    mine.forEach(function (i) { if (!E.frontier(S, 0, i)) return; var n = d[i] ? 100 + d[i].p - E.power(S.t[i].a) + (S.f[0].home === i ? 5 : 0) : E.power(S.t[i].a) * 0.5; if (n > need) { need = n; at = i; } });
    if (at < 0) at = mine[0]; var p = Math.floor(S.f[0].pts), n = d[at] ? Math.min(p, E.need(S, at, d[at])) : p;
    return { i: at, a: 'reinforce', n: n, say: (d[at] ? nm(at) + ' is in danger. Sending help' : 'Building up in ' + nm(at)), go: ['Add fighters', n === p && p > 1 ? 'Put all ' + n + ' here' : 'Put ' + n + ' here'] };
  }
  return { end: true, say: 'All done. Ending the turn' };
}
function decide(S) {
  if (S.simple) return decideSimple(S);
  var best = null, mine = E.owned(S, 0), inc = E.forecast(S, 0), r = S.f[0].res;
  mine.forEach(function (i) {
    var a = E.ready(S, i); if (a[0] > 0 && E.count(a) === E.count(S.t[i].a) && E.count(a) > 1) a[0]--;
    if (!E.count(a)) return;
    Z.nb[i].forEach(function (j) {
      if (S.t[j].o === 0 || tried[i + '>' + j] || E.canAttack(S, 0, j)) return;
      var q = E.odds(S, i, j, a); if (q < 1.25) return;
      var v = Math.min(q, 3) + (E.slots(j) > 2 ? 1 : 0) + (S.t[j].o > 0 ? 0.7 : 0);
      if (!best || v > best.v) best = { v: v, i: i, say: 'Attacking ' + nm(j) + ' from ' + nm(i), key: i + '>' + j, a: 'attack', j: j, army: a, go: ['March or attack', 'Attack ' + nm(j), 'Attack'] };
    });
  });
  if (best) return best;
  for (var n = 0; n < mine.length; n++) {
    var i = mine[n]; if (S.t[i].b.length >= E.slots(i)) continue;
    var w = inc[1] < 4 ? 'farm' : inc[2] < 4 ? 'still' : S.turn > 5 && !mine.some(function (j) { return S.t[j].b.indexOf('garage') >= 0; }) ? 'garage' : 'scrap';
    if (!E.canBuild(S, 0, i, w)) return { i: i, say: 'Building a ' + E.BUILD[w].name.toLowerCase() + ' in ' + nm(i), key: 'b' + i + S.t[i].b.length, a: 'build', w: w, go: ['Build', E.BUILD[w].name] };
  }
  var front = mine.filter(function (i) { return Z.nb[i].some(function (j) { return S.t[j].o !== 0; }); }).sort(function (a, b) { return E.power(S.t[b].a) - E.power(S.t[a].a); });
  if (r[1] + 3 * inc[1] > 5) for (n = 0; n < front.length; n++) for (var u = 2; u >= 0; u--)
    if (!E.canRecruit(S, 0, front[n], u) && (u !== 2 || inc[2] > 1)) return { i: front[n], say: 'Recruiting in ' + nm(front[n]), a: 'recruit', u: u, go: ['Recruit', E.UNITS[u].name] };
  for (n = 0; n < mine.length; n++) {
    i = mine[n]; if (front.indexOf(i) >= 0 || !E.count(E.ready(S, i))) continue;
    var seen = {}, q = [[i, -1]]; seen[i] = 1;
    while (q.length) {
      var c = q.shift(); if (c[1] >= 0 && front.indexOf(c[0]) >= 0) return { i: i, say: 'Moving troops up to the front', key: 'm' + i, a: 'march', j: c[1], go: ['March or attack', 'March to ' + nm(c[1]), 'March'] };
      Z.nb[c[0]].forEach(function (j) { if (!seen[j] && S.t[j].o === 0) { seen[j] = 1; q.push([j, c[1] < 0 ? j : c[1]]); } });
    }
  }
  if (r[1] > 60 && inc[1] > 0 && r[2] < 14 && E.canPay(S, 0, E.TRADES[0].give)) return { menu: ['Trade', 0, 'Done'], a: 'trade', k: 0, say: 'Trading spare food for fuel' };
  if (r[1] > 70 && inc[1] >= 0 && r[0] < 30 && E.canPay(S, 0, E.TRADES[1].give)) return { menu: ['Trade'], a: 'trade', k: 1, say: 'Trading spare food for scrap' };
  return { end: true, say: 'Nothing left to do. Ending the turn' };
}
window._decide = function (S, reset) { if (reset) tried = {}; var p = decide(S); if (p.key) tried[p.key] = 1; return p; };
function toward(a, b) { // first arrow press on the shortest path across the map
  var q = [[a, null]], seen = {}; seen[a] = 1;
  while (q.length) { var c = q.shift(); if (c[0] === b) return c[1]; ['up', 'down', 'left', 'right'].forEach(function (k) { var n = window._neighbour(c[0], k); if (n >= 0 && !seen[n]) { seen[n] = 1; q.push([n, c[1] || k]); } }); }
  return null;
}
/* One key press. Returns how long to linger, in beats. */
function step() {
  var d = window._dbg(), S = d.S, m = d.M[d.M.length - 1], P = d.P, press = window._press;
  if (!S) { window._newGame(-1, 1); plan = null; turn = 0; say('A quick game begins in ' + nm(window._dbg().S.f[0].home)); return 4; }
  if (S.turn !== turn) { turn = S.turn; tried = {}; plan = null; }
  if (m) {
    var want = m.idx, open = m.items.map(function (x, k) { return x.dis ? -1 : k; }).filter(function (k) { return k >= 0; });
    if (m.want === undefined || m.want >= m.items.length || m.items[m.want].dis) {
      if (m.draw && m.items.length > 1) { var b = m.battle; m.want = E.bestTactic(S, b, 1 - E.foeSide(b)); say('Reading the enemy, then picking ' + E.TACTICS[m.want].name); }
      else if (/^Turn/.test(m.title || '') && m.items.length > 3) m.want = plan && plan.menu ? 2 : 0;
      else if (m.title === 'Trade') { m.want = plan && plan.menu ? plan.k : 4; plan = null; }
      else m.want = m.items.length > 1 && !/under attack|yours/.test(m.title) ? open[Math.floor(Math.random() * open.length)] : open[0];
      return m.fresh ? 1.5 : (m.fresh = 1, 3);
    }
    want = m.want; if (m.idx < want) { press(m.cols ? 'right' : 'down'); return 1; } if (m.idx > want) { press(m.cols ? 'left' : 'up'); return 1; }
    m.want = undefined; press('ok'); return m.draw ? 3.5 : 2;
  }
  if (d.busy) { say('The rivals are moving'); return 1; }
  if (!plan) { plan = decide(S); say(plan.say); if (plan.key) tried[plan.key] = 1; plan.go = plan.go || []; return 1; }
  if (plan.menu) { if (P.map) press('back'); return 1.5; }
  if (plan.end) { if (P.map) { press('back'); } else press('back'); plan = P.map ? null : plan; return 1.5; }
  if (P.map) {
    if (!plan.go.length) { plan = null; return 0.5; }
    if (d.cur !== plan.i) { var k = toward(d.cur, plan.i); if (k) press(k); else plan = null; return 0.6; }
    if (plan.opened) { plan = null; return 0.5; }
    plan.opened = 1; press('ok'); return 1;
  }
  if (!plan.go.length) { press('back'); return 0.7; }
  var t = -1; P.items.forEach(function (x, j) { if (t < 0 && !x.dis && x.l.indexOf(plan.go[0]) === 0) t = j; });
  if (t < 0) { plan.go = []; return 0.5; }
  if (P.idx !== t) { press(P.idx < t ? 'down' : 'up'); return 0.6; }
  plan.go.shift(); press('ok'); return 1;
}
function run(g) { if (g !== gen || !window._watching) return; var w = step(); timer = setTimeout(function () { run(g); }, SP[sp] * w); }
window._watchStart = function (speed) { if (speed !== undefined) sp = speed; window._watching = true; window._noSave = true; /* stays on until the page restarts */ plan = null; turn = 0; note = ''; window._title(); bar(); run(++gen); };
window._watchKey = function (k) {
  if (k === 'back') { window._watching = false; gen++; clearTimeout(timer); bar(); window._stopWatch(); }
  else if (k === 'left' || k === 'right') { sp = Math.max(0, Math.min(SP.length - 1, sp + (k === 'left' ? -1 : 1))); bar(); }
  return true;
};
window._step = step; window._watchSay = function (t) { bar(); say(t); }; // used by the video recorder
window._stopWatch = function () { console.log('DEADICE watch stopped'); if (location.search) location.replace(location.href.split('?')[0]); else location.reload(); }; // a clean restart, whatever was on screen
if (/[?&]watch/.test(location.search)) window._watchStart();
})();
