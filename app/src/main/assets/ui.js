/* Dead Ice - everything on screen. Input arrives through window.tv(key):
   up, down, left, right, ok, back, play. Android sends those from the remote. */
(function () {
'use strict';
var E = window.Engine, $ = function (id) { return document.getElementById(id); };
var COL = ['#ffc72c', '#f0563d', '#4aa3e8', '#b07bea', '#5fcf8f', '#f58cc0'], LAND = '#46605a', BG = '#12201f';
var S = null, slot = 0, cur = 0, P = null, M = [], busy = false, skip = false, hot = null;
var names = E.TOWNS.map(function (t) { return t[0]; });

/* ---------- phone or TV ---------- */
var TOUCH = /[?&]touch/.test(location.search) || !/[?&]tv/.test(location.search) && (function () {
  try { if (window.Native) return !!window.Native.touch(); } catch (e) { return false; }
  return navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches;
})();
var pad = false; // someone is using buttons on a phone, so show the highlight
document.body.className = TOUCH ? 'touch' : 'tv';
function lit(L, k) { return TOUCH && !pad ? L.items.length === 1 || !!L.items[k].main || L.twice && k === L.idx : k === L.idx; }

/* ---------- storage ---------- */
var mem = {};
function put(k, v) { mem[k] = v; try { if (window.Native) window.Native.save(k, v); else localStorage.setItem('deadice.' + k, v); } catch (e) { } }
function get(k) { try { var v = window.Native ? window.Native.load(k) : localStorage.getItem('deadice.' + k); return v || mem[k] || ''; } catch (e) { return mem[k] || ''; } }
function readSlot(n) { try { var s = JSON.parse(get('slot' + n)); return s && s.v === 1 ? E.modern(s) : null; } catch (e) { return null; } }
function save() { if (S && !S.practice && !window._noSave) { put('slot' + slot, JSON.stringify(S)); put('last', String(slot)); console.log('DEADICE saved turn ' + S.turn); } }
var opt = { sound: 1, fast: 0, size: 100 };
try { var o0 = JSON.parse(get('opt') || '{}'); for (var ok in o0) opt[ok] = o0[ok]; } catch (e) { }

/* ---------- sound ---------- */
var ac = null;
function beep(seq) { // [freq, start, length, type, volume]
  if (!opt.sound) return;
  try {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    seq.forEach(function (n) {
      var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + n[1];
      o.type = n[3] || 'triangle'; o.frequency.setValueAtTime(n[0], t); if (n[5]) o.frequency.exponentialRampToValueAtTime(n[5], t + n[2]);
      g.gain.setValueAtTime(n[4] || 0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + n[2]);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + n[2]);
    });
  } catch (e) { }
}
var snd = {
  tick: function () { beep([[520, 0, 0.04, 'triangle', 0.035]]); }, ok: function () { beep([[440, 0, 0.06], [660, 0.05, 0.09]]); },
  noise: function (len, freq, vol, at) { // short burst of filtered noise: thuds, clanks and dirt
    if (!opt.sound) return;
    try {
      if (!ac) beep([]); if (!ac) return; var n = Math.floor(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
      var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(ac.destination); s.start(ac.currentTime + (at || 0));
    } catch (e) { }
  },
  tactic: function (t) { if (t === 0) { snd.noise(0.42, 420, 0.35); } else if (t === 1) { beep([[620, 0.3, 0.09, 'square', 0.03], [930, 0.32, 0.12, 'square', 0.02]]); } else { snd.noise(0.38, 2400, 0.1); } },
  no: function () { beep([[150, 0, 0.14, 'square', 0.03]]); }, hit: function (n) { beep([[170, 0.32, 0.24, 'sawtooth', 0.1, 42], [84, 0.34, 0.32, 'square', 0.05, 34]]); snd.noise(0.22, 900, 0.4, 0.32); for (var i = 0; i < Math.min(n || 0, 5); i++) snd.noise(0.1, 500, 0.22, 0.5 + i * 0.07); },
  win: function () { beep([[392, 0, 0.14], [523, 0.13, 0.14], [659, 0.26, 0.3]]); }, lose: function () { beep([[330, 0, 0.2], [262, 0.18, 0.2], [196, 0.36, 0.4]]); },
  horn: function () { beep([[233, 0, 0.8, 'sawtooth', 0.05], [294, 0, 0.8, 'sawtooth', 0.05], [349, 0, 0.8, 'sawtooth', 0.04]]); }
};

/* ---------- icons ---------- */
function svg(d) { return '<svg viewBox="0 0 48 48">' + d + '</svg>'; }
var UI = [
  svg('<g fill="currentColor"><circle cx="24" cy="13" r="9"/><path d="M8 44c0-13 7-19 16-19s16 6 16 19z"/></g>'),
  svg('<path fill="currentColor" fill-rule="evenodd" d="M24 3c11 0 16 8 16 18 0 13-8 24-16 24S8 34 8 21C8 11 13 3 24 3zM13 18v7h8v-7zM27 18v7h8v-7zM18 32v3h3v-3zM27 32v3h3v-3zM22.500 27v3h3v-3z"/>'),
  svg('<path fill="currentColor" fill-rule="evenodd" d="M2 12h27v22H2zM31 18h9l6 9v7H31zM34 21v5h7l-3-5z"/><circle cx="12" cy="36" r="6" fill="currentColor"/><circle cx="37" cy="36" r="6" fill="currentColor"/>')
];
var RI = [
  svg('<path fill="#c9d3cf" fill-rule="evenodd" d="M20 3h8l1 6 5 2 5-4 5 6-4 5 2 5 4 1v6l-6 2-2 4 3 6-6 4-5-4h-6l-5 4-6-4 3-6-2-4-6-2v-6l6-1 2-5-4-5 5-6 5 4 4-2zM24 17a7 7 0 100 14 7 7 0 000-14z"/>'),
  svg('<g fill="#ffd977"><rect x="22" y="14" width="4" height="32"/><ellipse cx="24" cy="8" rx="5" ry="7"/><ellipse cx="14" cy="17" rx="5" ry="8" transform="rotate(-35 14 17)"/><ellipse cx="34" cy="17" rx="5" ry="8" transform="rotate(35 34 17)"/><ellipse cx="14" cy="30" rx="5" ry="8" transform="rotate(-35 14 30)"/><ellipse cx="34" cy="30" rx="5" ry="8" transform="rotate(35 34 30)"/></g>'),
  svg('<path fill="#ff8d6b" fill-rule="evenodd" d="M8 12h22v-6h8v6h2v34H8zM15 20l18 19 3-3-18-19zM33 17L15 36l3 3 18-19z"/>')
];
function badge(f, x, y, r) { // each faction has its own shape as well as its own colour
  var c = f < 0 ? '#263c38' : COL[f], p;
  if (f === 0) return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '" stroke="' + BG + '" stroke-width="4"/>';
  if (f < 0) return '<circle cx="' + x + '" cy="' + y + '" r="' + r * 0.86 + '" fill="' + c + '"/>';
  var n = [0, 4, 4, 6, 3, 5][f], rot = [0, 45, 0, 0, -90, -90][f], R = r * [1, 1.28, 1.3, 1.14, 1.55, 1.25][f], a = []; if (f === 4) y -= -r * 0.12;
  for (var k = 0; k < n; k++) { p = (rot + k * 360 / n) * Math.PI / 180; a.push((x + R * Math.cos(p)).toFixed(1) + ',' + (y + R * Math.sin(p)).toFixed(1)); }
  return '<polygon points="' + a.join(' ') + '" fill="' + c + '" stroke="' + BG + '" stroke-width="4" stroke-linejoin="round"/>';
}

/* ---------- map ---------- */
var Z = E.MAP, KY = 0, KB = '', polys, PT; // KY stretches the map downward to fill a phone held upright
function stretch(k) {
  if (k === KY && KB === Z.id) return; KY = k; KB = Z.id;
  polys = Z.cells.map(function (c) { return c.map(function (v) { return v.x.toFixed(1) + ',' + (v.y * k).toFixed(1); }).join(' '); });
  PT = Z.pts.map(function (p) { return [p[0], p[1] * k]; });
  $('map').setAttribute('viewBox', '-20 -20 1120 ' + (1000 * k + 40).toFixed(1));
}
stretch(1);
window._pt = function (i) { return PT[i].concat(KY); };
var layers = ['', '', ''];
function layer(n, html) { if (layers[n] !== html) { layers[n] = html; $('map' + n).innerHTML = html; } } // redraw only what changed: TV chips are slow
function drawMap() {
  E.board(S); stretch(KY);
  var hint = S && S.simple && !busy && !S.over, risk = hint ? E.dangers(S) : {}, easy = hint ? E.chances(S) : {}; // red: could lose it. green: could take it
  var o = '', top = '', base;
  polys.forEach(function (p, i) {
    if (!p) return;
    var f = S ? S.t[i].o : -1;
    o += '<polygon data-t="' + i + '" points="' + p + '" fill="' + (f < 0 ? LAND : COL[f]) + '" fill-opacity="' + (f < 0 ? 1 : 0.62) + '" stroke="' + BG + '" stroke-width="7" stroke-linejoin="round"/>';
  });
  base = o; o = '';
  if (hot) o += '<polygon points="' + polys[hot.i] + '" fill="' + hot.c + '"/>';
  var sel = P && P.sel !== undefined ? P.sel : cur;
  if (S || (P && P.sel !== undefined)) o += '<polygon points="' + polys[sel] + '" fill="#fff" fill-opacity=".16" stroke="#fff" stroke-width="9" stroke-linejoin="round"/>';
  var big = !TOUCH ? 1 : KY > 1 ? 1.22 : 1.12, zoom = S && S.quick ? 1.22 : 1; big *= zoom; // bigger names on phones, and on the small board
  PT.forEach(function (p, i) {
    if (!polys[i]) return;
    var f = S ? S.t[i].o : -1, x = p[0], y = p[1] - 8, city = E.TOWNS[i][4], r = (city ? 31 : 26) * zoom;
    if (S) {
      if (f >= 0 && S.f[f].home === i) top += '<path transform="translate(' + (x + r - 9) + ',' + (y - r - 15) + ')" fill="#fff" stroke="' + BG + '" stroke-width="2" d="M15 0l4.500 10 10.500 1-8 7 2.500 11L15 23 5.500 29 8 18 0 11l10.500-1z"/>';
      if (risk[i] || easy[i]) top += '<circle cx="' + x + '" cy="' + y + '" r="' + (r + 9) + '" fill="none" stroke="' + BG + '" stroke-width="12"/><circle cx="' + x + '" cy="' + y + '" r="' + (r + 9) + '" fill="none" stroke="' + (risk[i] ? '#ff5a4d' : '#7dff8a') + '" stroke-width="7"/>';
      top += badge(f, x, y, r) + '<text x="' + x + '" y="' + (y + 11 * zoom) + '" font-size="' + 32 * zoom + '" style="font-weight:800" fill="' + (f < 0 ? '#dfe8e3' : BG) + '">' + E.power(S.t[i].a) + '</text>';
    } else top += '<circle cx="' + x + '" cy="' + y + '" r="' + (city ? 11 : 7) + '" fill="#f5eedd"/>';
    top += '<text x="' + Math.min(x, 1092 - names[i].length * 6.4 * big) + '" y="' + (y + r + 27 * big) + '" font-size="' + (city ? 32 : 28) * big + '" fill="#fff" stroke="' + BG + '" stroke-width="6" stroke-linejoin="round" style="paint-order:stroke">' + names[i] + '</text>';
  });
  if (P && P.arrow) {
    var a = PT[P.arrow[0]], b = PT[P.arrow[1]], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    var x1 = a[0] + ux * 34, y1 = a[1] - 8 + uy * 34, x2 = b[0] - ux * 40, y2 = b[1] - 8 - uy * 40, hx = x2 - ux * 26, hy = y2 - uy * 26;
    top += '<path d="M' + x1 + ' ' + y1 + 'L' + hx + ' ' + hy + '" stroke="' + BG + '" stroke-width="22"/><path d="M' + x1 + ' ' + y1 + 'L' + hx + ' ' + hy + '" stroke="#fff" stroke-width="12"/><polygon fill="#fff" stroke="' + BG + '" stroke-width="4" points="' + [x2, y2, hx - uy * 24, hy + ux * 24, hx + uy * 24, hy - ux * 24].join(' ') + '"/>';
  }
  layer(0, base); layer(1, o); layer(2, top);
  $('legend').className = S && S.quick ? 'low' : '';
  $('legend').innerHTML = !S ? '' : (S.practice ? S.f.slice(0, 2) : S.f).map(function (f, k) {
    if (f.absent) return '';
    var n = E.owned(S, k).length;
    return '<div class="' + (f.alive ? '' : 'out') + '"><svg viewBox="0 0 48 48">' + badge(k, 24, 24, 17) + '</svg>' + f.name + '<span>' + n + (E.truce(S, 0, k) && k ? ', truce' : '') + '</span></div>';
  }).join('');
}

/* ---------- panel ---------- */
function sign(n) { return n >= 0 ? '+' + n : '−' + (-n); }
function price(c) { var r = []; ['scrap', 'food', 'fuel'].forEach(function (n, k) { if (c[k]) r.push(c[k] + ' ' + n); }); return r.join(', '); }
var TICK = '<svg viewBox="0 0 48 48"><path d="M8 25l11 11 21-24" fill="none" stroke="currentColor" stroke-width="8"/></svg>';
function pl(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
function simpleTop() { // the whole turn as two numbers: attacks left, reinforcements to place
  var n = E.owned(S, 0).length, h = E.hitsLeft(S, 0), p = Math.floor(S.f[0].pts), cold = E.season(S).name === 'Winter', last = S.quick && S.turn >= E.QUICK.turns;
  return '<div class="season"><span>' + E.season(S).name + '</span><small>Turn ' + S.turn + (S.quick ? ' of ' + E.QUICK.turns : '') + '</small></div>' +
    '<div class="sd">' + (E.rally(S) ? '<b class="up">Backs to the wall: 6 extra fighters a turn, +25% defence.</b>' : p ? '<b>' + pl(p, 'new fighter') + ' arrived.</b> Put ' + (p === 1 ? 'it' : 'them') + ' in any town.' : cold ? '<b>Ice roads: one extra attack every turn.</b>' : S.quick ? 'Winter comes on turn 5, with an extra attack.' : 'Winter brings an extra attack every turn.') + '</div>' +
    '<div>You hold <b>' + n + '</b>' + (S.endless ? ' towns' : ' of ' + E.goal(S) + (last ? ' towns. <b>Last turn: most towns wins.</b>' : ' towns to win')) + '</div><div class="prog"><i style="width:' + Math.min(100, n / E.goal(S) * 100) + '%"></i></div>' +
    '<div class="todo"><div class="' + (h ? '' : 'done') + '"><span>' + (h || TICK) + '</span>' + (h ? (h === 1 ? 'attack' : 'attacks') + ' left' : 'attacks done') + '</div><div class="' + (p ? '' : 'done') + '"><span>' + (p || TICK) + '</span>' + (p ? 'new ' + (p === 1 ? 'fighter' : 'fighters') + ' to place' : 'all placed, ' + E.gain(S, 0) + ' more next turn') + '</div></div>';
}
function simpleTown(i) {
  var t = S.t[i], T = E.TOWNS[i], f = t.o, def = Math.round(E.defBonus(S, i, f === 0 ? -1 : 0) * 100), x = '', d, c;
  if (f === 0) {
    d = E.dangers(S)[i];
    x = d ? '<b class="dn">In danger.</b> The ' + S.f[S.t[d.from].o].name + ' in ' + names[d.from] + ' have ' + pl(d.p, 'fighter') + '. Add ' + E.need(S, i, d) + ' here to make it safe, or hit them first.' : E.frontier(S, 0, i) ? 'Safe for now. Nobody next door is strong enough to take it.' : 'Safe behind your lines. These fighters head to the front when you end your turn.';
  } else {
    c = E.chances(S)[i]; var near = Z.nb[i].some(function (j) { return S.t[j].o === 0; });
    x = c ? '<b class="up">You can take this</b> from ' + names[c.from] + '. ' + chance(c.q) + '.' : E.truce(S, 0, f) ? 'You have a truce with them.' : !near ? 'Too far away. You need a town next door.' : !E.hitsLeft(S, 0) ? 'You have no attacks left this turn.' : 'Too strong for you right now. Build up next door first.';
    if (f > 0 && S.f[f].home === i) x += ' Their home base: taking it brings you 6 extra fighters.';
  }
  return '<div class="town" style="border-color:' + (f < 0 ? LAND : COL[f]) + '"><h2>' + T[0] + '</h2><div class="own">' + (f === 0 ? 'Yours' : E.fname(S, f)) + (def ? ', +' + def + '% defence' : '') + '</div><div class="army">' + UI[0] + '<span>' + pl(t.a[0], 'fighter') + '</span></div><p>' + x + '</p></div>';
}
function simpleItems(i) {
  if (S.t[i].o === 0) {
    var a = E.count(E.striker(S, i)), foes = Z.nb[i].filter(function (j) { return S.t[j].o !== 0; }), p = Math.floor(S.f[0].pts), h = E.hitsLeft(S, 0);
    var no = !foes.length ? 'No enemies next door' : !h ? 'No attacks left this turn' : !a ? 'Nobody is ready to go. Try next turn.' : '';
    return [{ l: 'Attack', d: no || pl(foes.length, 'town') + ' in reach', dis: !!no, go: function () { simpleTargets(i); } },
      { l: 'Add fighters', d: p ? p + ' new, waiting to be placed' : 'All placed. ' + E.gain(S, 0) + ' more next turn.', dis: !p, go: function () { reinforceMenu(i, 0); } }];
  }
  var from = Z.nb[i].filter(function (j) { return S.t[j].o === 0; }), why = E.canAttack(S, 0, i);
  if (!from.length) return [{ l: 'Out of reach', d: 'You need a town next door to attack from', dis: true }];
  return from.map(function (j) {
    var a = E.striker(S, j), n = E.count(a);
    return { l: 'Attack from ' + names[j], d: why || (n ? pl(n, 'fighter') + ' can go. ' + chance(E.odds(S, j, i, a)) + '.' : 'Nobody ready there this turn'), dis: !!why || !n, focus: function () { P.arrow = [j, i]; }, go: function () { sendMenu(j, i, function () { townMenu(i); }); } };
  });
}
function simpleTargets(i) {
  var a = E.striker(S, i), list = Z.nb[i].filter(function (j) { return S.t[j].o !== 0; }).sort(function (x, y) { return E.odds(S, i, y, [9, 0, 0]) - E.odds(S, i, x, [9, 0, 0]); });
  setPanel({ card: '<div class="town" style="border-color:' + COL[0] + '"><h2>From ' + names[i] + '</h2><div class="own">' + pl(E.count(a), 'fighter') + ' can go. One always stays home.</div></div>', max: 5, onBack: function () { if (TOUCH) mapView(); else townMenu(i); }, items: list.map(function (j) {
    var why = E.canAttack(S, 0, j);
    return { l: 'Attack ' + names[j], d: why || E.fname(S, S.t[j].o) + ', ' + pl(E.count(S.t[j].a), 'fighter') + '. ' + chance(E.odds(S, i, j, a)) + '.', dis: !!why, town: j, focus: function () { P.arrow = [i, j]; P.sel = j; }, go: function () { sendMenu(i, j, function () { simpleTargets(i); }); } };
  }) });
}
function exposed(i, but, left) { return Z.nb[i].some(function (j) { var o = S.t[j].o; return j !== but && o > 0 && !E.truce(S, 0, o) && E.power(S.t[j].a) >= 3 && E.power(S.t[j].a) >= 1.1 * left * (1 + E.defBonus(S, i, o)); }); }
function sendMenu(from, to, back) { // all of them or half of them. That is the only question.
  var all = E.striker(S, from), half = all.map(function (n) { return Math.ceil(n / 2); }), items = [all].concat(E.count(all) > 2 && E.count(half) < E.count(all) ? [half] : []).map(function (a, k) {
    var left = E.power(S.t[from].a) - E.power(a);
    return { l: 'Send ' + E.count(a), main: !k, d: '<b>' + chance(E.odds(S, from, to, a)) + '.</b> ' + left + (left === 1 ? ' stays' : ' stay') + ' in ' + names[from] + (exposed(from, to, left) ? ' and <b>could be attacked</b>.' : '.'), go: function () { attack(from, to, a.slice()); } };
  });
  setPanel({ card: simpleTown(to).replace(/<p>.*<\/p>/, '<p>If you win, everyone still standing moves in.</p>'), items: items, onBack: back, arrow: [from, to], sel: to, army: true });
}
function reinforceMenu(i, idx) {
  var p = Math.floor(S.f[0].pts), have = S.t[i].a[0], d = E.dangers(S)[i], safe = d ? E.need(S, i, d) : 0, opts = [p];
  if (!p) return mapView();
  if (safe && safe < p) opts.push(safe); if (p > 3 && safe !== 3) opts.push(3);
  setPanel({ card: simpleTown(i), idx: idx, onBack: mapView, items: opts.map(function (n, k) {
    return { l: k || p === 1 ? 'Put ' + n + ' here' : 'Put all ' + n + ' here', main: !k, d: names[i] + ' goes from ' + have + ' to ' + (have + n) + (safe ? n >= safe ? '. Safe.' : '. Still in danger.' : '.'), go: function () { E.reinforce(S, 0, i, n); did('r'); save(); reinforceMenu(i, 0); } };
  }) });
}
function simpleCoach() {
  var c = S.coach, h = S.f[0].home, H = names[h], ok = TOUCH ? 'Tap' : 'Choose', bk = TOUCH ? 'Tap <b>Back</b>' : 'Press <b>Back</b>', p = S.f[0].pts >= 1;
  if (S.turn > 2) return '';
  if (S.turn === 2) return P.map ? 'Same again: attack, then add your new fighters. <b class="up">Green rings</b> are towns you can take. <b class="dn">Red rings</b> are your towns in danger.' : '';
  var step = !c.a && E.hitsLeft(S, 0) ? 'a' : p ? 'r' : 'e';
  if (P.army) return c.a ? '' : 'Send everyone, or keep more at home. ' + ok + ' <b>' + P.items[0].l + '</b>.';
  if (P.map) {
    if (step === 'e') return '<b>That is a full turn.</b> ' + (TOUCH ? 'Tap <b>End turn</b>.' : 'Press <b>Back</b>, then choose <b>End turn</b>.');
    if (step === 'a') return cur === h ? '<b>' + H + ' is yours.</b> The number is how many fighters are there. Green rings are towns you can take. ' + (TOUCH ? 'Tap <b>Attack</b>.' : 'Press <b>OK</b>.') : 'Go to <b>' + H + '</b>, the town with the star.';
    return S.t[cur].o === 0 ? (E.hitsLeft(S, 0) && Object.keys(E.chances(S)).length ? 'You can attack again, or put new fighters here with <b>Add fighters</b>.' : 'Now your new fighters. They join any town you pick. ' + (TOUCH ? 'Tap <b>Add fighters</b>.' : 'Press <b>OK</b>, then <b>Add fighters</b>.')) : 'Go to one of your own towns to add new fighters.';
  }
  var f = P.items[0] ? P.items[0].l : '';
  if (f === 'Attack') return step === 'a' ? ok + ' <b>Attack</b>.' : step === 'r' ? ok + ' <b>Add fighters</b>.' : bk + '.';
  if (/^Attack ./.test(f)) return c.a ? '' : 'Easiest first. ' + ok + ' <b>' + f.replace(/^Attack (from )?/, '') + '</b>.';
  if (/^Put /.test(f)) return 'Good spots: a town with a red ring, or the one you will attack from next. ' + ok + ' <b>' + f + '</b>.';
  return '';
}
function topHtml() {
  if (S.simple) return simpleTop();
  var s = E.season(S), n = E.owned(S, 0).length, inc = E.forecast(S, 0), r = S.f[0].res;
  if (S.practice) n = 0;
  return '<div class="season"><span>' + s.name + '</span><small>' + (S.quick ? 'Turn ' + S.turn + ' of ' + E.QUICK.turns : 'Year ' + E.year(S) + ', turn ' + S.turn) + '</small></div><div class="sd">' + (E.rally(S) && !S.f[0].n ? '<b class="up">Backs to the wall: extra supplies, +25% defence.</b>' : S.f[0].n ? 'Your next attack this turn costs ' + E.attackCost(S, 0) + ' fuel.' : s.d) + '</div>' +
    (S.practice ? '<div><b>Practice game.</b> Take Edmonton to finish.</div><div class="prog"><i style="width:' + lesson().n / LESSONS * 100 + '%"></i></div>' : '<div>' + (S.landed && !S.endless ? (S.f[5].alive ? '<b class="dn">Convoy towns left: ' + E.owned(S, 5).length + '.</b> ' : '') + 'You hold ' : S.landAt && !S.landed ? '<b class="dn">The Convoy lands in ' + (S.landAt - S.turn + 1) + (S.landAt === S.turn ? ' turn' : ' turns') + '.</b> You hold ' : '') + '<b>' + n + '</b>' + (S.endless ? ' towns held' : ' of ' + E.goal(S) + (S.quick && S.turn >= E.QUICK.turns ? ' towns. <b>Last turn: most towns wins.</b>' : S.quick ? ' towns to win outright' : S.landed || S.landAt ? ' towns' : S.long ? ' towns' : ' towns to win')) + '</div><div class="prog"><i style="width:' + Math.min(100, n / E.goal(S) * 100) + '%"></i></div>') +
    '<div class="res">' + r.map(function (v, k) { return '<div>' + RI[k] + '<span>' + (v > 9999 ? Math.floor(v / 1000) + 'k' : v) + '</span><em class="' + (inc[k] < 0 ? 'neg' : '') + '">' + sign(inc[k]) + '</em></div>'; }).join('') + '</div>';
}
function armyHtml(a) { var h = a.map(function (n, k) { return n ? UI[k] + '<span>' + n + '</span>' : ''; }).join(''); return '<div class="army">' + (h || 'Empty') + '</div>'; }
function townHtml(i) {
  if (S.simple) return simpleTown(i);
  var t = S.t[i], T = E.TOWNS[i], f = t.o, y = E.yieldNext(S, i), def = Math.round(E.defBonus(S, i, f === 0 ? -1 : 0) * 100);
  var b = t.b.map(function (k) { return E.BUILD[k].name; });
  return '<div class="town" style="border-color:' + (f < 0 ? LAND : COL[f]) + '"><h2>' + T[0] + '</h2><div class="own">' + (f === 0 ? 'Yours' : E.fname(S, f)) + ', ' + E.KINDS[T[3]].name.toLowerCase() + (T[4] ? ' city' : '') +
    (def ? ', +' + def + '% defence' : '') + '</div>' + armyHtml(t.a) + '<p>' + (f === 0 ? 'Makes ' + price(y) + '. ' + (b.length ? b.join(', ') + '. ' : '') + (E.slots(i) - b.length) + ' of ' + E.slots(i) + ' lots free.' : T[5] + (b.length ? ' <b>' + b.join(', ') + '.</b>' : '')) + '</p></div>';
}
function rowHtml(it, on, k) {
  return '<div data-i="' + k + '" class="row' + (on ? ' on' : '') + (it.dis ? ' dis' : '') + '"><div><div class="l">' + it.l + '</div>' + (it.d ? '<div class="d">' + (TOUCH && it.td || it.d) + '</div>' : '') + '</div>' + (it.v !== undefined ? '<div class="v">' + it.v + '</div>' : '') + '</div>';
}
function draw() {
  drawMap();
  if (P) {
    $('panel').className = P.map ? 'idle' : P.root ? 'root' : '';
    $('top').innerHTML = P.top !== undefined ? P.top : topHtml();
    $('card').innerHTML = P.card || '';
    // keep long lists on screen
    var n = P.items.length, max = TOUCH ? n : P.max || 6, from = Math.max(0, Math.min(P.idx - max + 2, n - max)), top = P.shown ? $('list').scrollTop : 0; P.shown = true;
    $('list').innerHTML = P.items.slice(from, from + max).map(function (it, k) { return rowHtml(it, !P.map && lit(P, k + from), k + from); }).join(''); $('list').scrollTop = top;
    if (TOUCH) $('hint').innerHTML = P.root ? '' : P.map ? '<div class="btn" data-b="menu">Menu</div><div class="btn go" data-b="end">End turn</div>' : '<div class="btn" data-b="back">Back</div>';
    else $('hint').innerHTML = (P.hint || '<b>OK</b> choose &nbsp; <b>Back</b> go back') + (n > max && !P.map ? ' &nbsp; ' + (P.idx + 1) + ' of ' + n : '');
  }
  drawCoach(); drawModal();
}
function setPanel(p) { P = p; if (p.arrow) p.from = p.arrow[0]; if (P.idx === undefined) P.idx = 0; if (P.idx >= P.items.length) P.idx = P.items.length - 1; focusItem(P); draw(); }
function focusItem(L) { var it = L.items[L.idx]; if (it && it.focus) it.focus(); }

/* ---------- modals ---------- */
function drawModal() {
  var m = M[M.length - 1], el = $('modal'); el.style.display = m ? 'block' : 'none'; if (!m) { el.innerHTML = ''; return; }
  if (m.draw) { el.innerHTML = m.draw(m); return; }
  var rows = m.items.map(function (it, k) { return rowHtml(it, lit(m, k), k); }).join('');
  el.innerHTML = '<div class="box"><h1>' + m.title + '</h1><div class="t">' + (m.text || '') + '</div>' + (m.cols ? '<div class="cols" style="grid-template-columns:repeat(' + m.cols + ',1fr)">' + rows + '</div>' : '<div class="rows' + (m.items.length > 5 ? ' two' : '') + '">' + rows + '</div>') + '</div>';
}
function openModal(m) { if (busy && !window._watching && performance.now() - mash < 500) quiet = performance.now() + 450; // do not let OK mashed to skip ahead answer this
  console.log('DEADICE window ' + (m.title || 'battle')); m.idx = m.idx || 0; M.push(m); draw(); }
function closeModal(m) { var k = M.indexOf(m); if (k >= 0) M.splice(k, 1); draw(); }
function ask(title, text, items, more) { // resolves with the index chosen; Back picks `back` when given
  return new Promise(function (res) {
    var m = { title: title, text: text, items: items.map(function (it, k) { var c = {}; for (var x in it) c[x] = it[x]; c.go = function () { closeModal(m); res(k); }; return c; }) };
    for (var x in more || {}) m[x] = more[x];
    m.onBack = function () { if (m.back !== undefined) { closeModal(m); res(m.back); } };
    openModal(m);
  });
}
function tell(title, text, label) { return ask(title, text, [{ l: label || 'Continue' }], { back: 0 }); }

/* ---------- input ---------- */
var quiet = 0, mash = -1e9, stepKeys = { up: -1, down: 1, left: -1, right: 1 };
window.tv = function (k) { if (k !== 'back') pad = true; return window._watching ? window._watchKey(k) : press(k); };
function press(k) {
  var m = M[M.length - 1];
  if (k === 'ok' && performance.now() < quiet) return true; // OK mashed to skip rival turns should not open a menu
  if (busy && !m) { if (k === 'ok') { skip = true; mash = performance.now(); } return true; }
  if (!m && P && P.map) { mapKey(k); return true; }
  var L = m || P; if (!L) return true;
  var it = L.items[L.idx];
  if (k === 'play') { if (!m && S && !busy) { command(); } return true; }
  if (k === 'back') { if (L.onBack) { snd.tick(); L.onBack(); } return true; }
  if (k === 'ok') { if (!it) return true; if (it.dis) { snd.no(); return true; } snd.ok(); if (it.go) it.go(); return true; }
  if (!stepKeys[k]) return true;
  var side = k === 'left' || k === 'right';
  if (!L.cols && side) { if (it && it[k]) { snd.tick(); it[k](); draw(); } else if (k === 'left' && !m && S && L.onBack) L.onBack(); return true; }
  if (L.cols && !side && L.items.length <= L.cols) return true;
  var n = L.idx + stepKeys[k] * (L.cols && !side ? L.cols : 1);
  if (n < 0 || n >= L.items.length) { if (L.cols) return true; n = (n + L.items.length) % L.items.length; }
  if (L.fx) L.fx = null;
  if (n !== L.idx) { L.idx = n; snd.tick(); focusItem(L); draw(); }
  return true;
}
function neighbour(i, k) {
  var a = Z.pts[i], v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[k], b = -1, bs = 1e9;
  Z.pts.forEach(function (p, j) {
    if (j === i || !Z.cells[j].length) return; var dx = p[0] - a[0], dy = p[1] - a[1], along = dx * v[0] + dy * v[1], off = Math.abs(dx * v[1]) + Math.abs(dy * v[0]);
    if (along < 12 || off > along * 1.9) return; var s = along + off * 1.35; if (s < bs) { bs = s; b = j; }
  });
  return b;
}
window._neighbour = neighbour;
function mapKey(k) {
  if (k === 'ok') { snd.ok(); townMenu(cur); return; }
  if (k === 'back' || k === 'play') { snd.tick(); command(); return; }
  var n = neighbour(cur, k); if (n >= 0) { cur = n; snd.tick(); mapView(); }
}
/* Taps and mouse clicks. Everything here ends up as the same presses the remote makes. */
document.addEventListener('click', function (e) {
  var t = e.target, at = function (q) { return t.closest ? t.closest(q) : null; }, el, m = M[M.length - 1]; pad = false;
  if (window._watching) { if ((el = at('[data-w]'))) window._watchKey(el.getAttribute('data-w')); return; }
  if (m) {
    if ((el = at('#modal [data-i]'))) { m.idx = +el.getAttribute('data-i'); if (m.fx) m.fx = null; press('ok'); }
    else if (!at('.box') && !m.battle && m.back !== undefined) press('back');
    return;
  }
  if (busy) { press('ok'); return; }
  if (!P) return;
  if ((el = at('[data-b]'))) {
    var b = el.getAttribute('data-b'); if (b === 'back') press('back'); else if (b === 'menu') { snd.tick(); command(); }
    else { snd.ok(); if (idleBorder()) command(); else endTurn(); }
    return;
  }
  if ((el = at('#list [data-i]'))) {
    var k = +el.getAttribute('data-i'), side = at('[data-k]'), it = P.items[k];
    if (P.map) { if (it.dis) { snd.no(); return; } townMenu(cur); }
    P.idx = k; focusItem(P);
    if (side && P.items[k][side.getAttribute('data-k')]) { snd.tick(); P.items[k][side.getAttribute('data-k')](); draw(); }
    else if (P.items[k].left && TOUCH) return; // the numbers only change with plus and minus
    else press('ok');
    return;
  }
  if ((el = at('[data-t]'))) {
    var i = +el.getAttribute('data-t'), j = P.items.findIndex(function (x) { return x.town === i; });
    if (j >= 0) { var again = P.idx === j; P.idx = j; focusItem(P); if (P.twice && !again) { snd.tick(); draw(); } else press('ok'); }
    else if (S) { cur = i; snd.tick(); mapView(); }
  }
});
var KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', ' ': 'play', Escape: 'back', Backspace: 'back', GoBack: 'back' };
window.addEventListener('keydown', function (e) { var k = KEYS[e.key]; if (k) { e.preventDefault(); window.tv(k); } });

/* ---------- town menus ---------- */
function mapView() { E.board(S); setPanel({ map: true, card: townHtml(cur), items: townItems(cur).slice(0, 4), max: 4, hint: '<b>Arrows</b> look around &nbsp; <b>OK</b> give orders &nbsp; <b>Back</b> menu and end turn' }); }
function chance(q) { return q > 1.7 ? 'Very good odds' : q > 1.25 ? 'Good odds' : q > 0.95 ? 'Close fight' : q > 0.7 ? 'Risky' : 'Long shot'; }
function townItems(i) {
  if (S.simple) return simpleItems(i);
  var t = S.t[i];
  if (t.o === 0) {
    var rd = E.ready(S, i), r = E.count(rd);
    return [
      { l: 'March or attack', d: r ? r + ' ready to move' : E.count(t.a) ? 'Everyone here has moved. Try next turn.' : 'Nobody is here', dis: !r, go: function () { targetMenu(i); } },
      { l: 'Recruit', d: Math.max(0, E.recruitCap(i) - t.r) + ' can join here this turn', dis: t.r >= E.recruitCap(i), go: function () { recruitMenu(i, 0); } },
      { l: 'Build', d: E.slots(i) - t.b.length ? (E.slots(i) - t.b.length) + ' free lots' .replace('lots', E.slots(i) - t.b.length > 1 ? 'lots' : 'lot') : 'No room left', dis: t.b.length >= E.slots(i), go: function () { buildMenu(i, 0); } }];
  }
  var from = Z.nb[i].filter(function (j) { return S.t[j].o === 0; }), why = E.canAttack(S, 0, i);
  if (!from.length) return [{ l: 'Out of reach', d: 'You need a town next door to attack from', dis: true }];
  return from.map(function (j) {
    var a = E.ready(S, j), n = E.count(a);
    return { l: 'Attack from ' + names[j], d: why || (n ? 'Strength ' + E.power(a) + '. ' + chance(E.odds(S, j, i, a)) + '.' : 'Nobody ready there this turn'), dis: !!why || !n, v: why || !n ? '' : E.attackCost(S, 0) + ' fuel',
      focus: function () { P.arrow = [j, i]; }, go: function () { armyMenu(j, i, function () { townMenu(i); }); } };
  });
}
function townMenu(i) { cur = i; setPanel({ card: townHtml(i), items: townItems(i), max: 4, onBack: mapView }); }
function targetMenu(i) {
  var list = Z.nb[i].slice().sort(function (a, b) { return (S.t[a].o === 0) - (S.t[b].o === 0) || E.odds(S, i, b, [9, 0, 0]) - E.odds(S, i, a, [9, 0, 0]); }), rd = E.ready(S, i);
  setPanel({ card: '<div class="town" style="border-color:' + COL[0] + '"><h2>From ' + names[i] + '</h2>' + armyHtml(rd) + '</div>', max: 5, onBack: function () { townMenu(i); }, items: list.map(function (j) {
    var own = S.t[j].o === 0, why = own ? '' : E.canAttack(S, 0, j);
    return { l: (own ? 'March to ' : 'Attack ') + names[j], d: own ? 'Yours, strength ' + E.power(S.t[j].a) : why || E.fname(S, S.t[j].o) + ', strength ' + E.power(S.t[j].a) + '. ' + chance(E.odds(S, i, j, rd)) + '.', dis: !!why,
      v: own || why ? '' : E.attackCost(S, 0) + ' fuel', town: j, focus: function () { P.arrow = [i, j]; P.sel = j; }, go: function () { armyMenu(i, j, function () { targetMenu(i); }); } };
  }) });
}
function armyMenu(from, to, back) {
  var rd = E.ready(S, from), a = rd.slice(), own = S.t[to].o === 0; if (a[0] > 0 && E.count(S.t[from].a) === E.count(a) && E.count(a) > 1) a[0]--;
  function show(idx) {
    var left = E.count(S.t[from].a) - E.count(a), items = [{ main: true, l: own ? 'March' : 'Attack', dis: !E.count(a), v: 'Strength ' + E.power(a), d: (own ? '' : (E.odds(S, from, to, a) >= 3 ? 'No contest' : chance(E.odds(S, from, to, a))) + '. ') + (left ? left + ' stay behind' : names[from] + ' is left empty'),
      go: function () { if (own) { did('m'); E.move(S, from, to, a); save(); cur = to; mapView(); } else attack(from, to, a.slice()); } }];
    [0, 1, 2].forEach(function (k) {
      if (!rd[k]) return;
      items.push({ l: E.UNITS[k].plural, d: 'Left and right to change', v: TOUCH ? '<u data-k="left">−</u><s>' + a[k] + ' of ' + rd[k] + '</s><u data-k="right">+</u>' : '<span data-k="left">◀</span> ' + a[k] + ' of ' + rd[k] + ' <span data-k="right">▶</span>', td: 'Strength ' + E.UNITS[k].pow + ' each', left: function () { a[k] = Math.max(0, a[k] - 1); show(P.idx); }, right: function () { a[k] = Math.min(rd[k], a[k] + 1); show(P.idx); }, go: function () { a[k] = a[k] === rd[k] ? 0 : rd[k]; show(P.idx); } });
    });
    setPanel({ card: townHtml(to).replace(/<p>.*<\/p>/, ''), items: items, idx: idx, onBack: back, arrow: [from, to], sel: to, army: true });
  }
  show(0);
}
function recruitMenu(i, idx) {
  var t = S.t[i], inc = E.forecast(S, 0);
  setPanel({ card: townHtml(i), idx: idx, onBack: function () { townMenu(i); }, hint: '<b>OK</b> recruit one &nbsp; <b>Right</b> as many as you can feed &nbsp; <b>Back</b> done', items: E.UNITS.map(function (u, k) {
    var why = E.canRecruit(S, 0, i, k), eats = u.food ? 'Eats ' + u.food + ' food a turn.' : 'Burns ' + u.fuel + ' fuel a turn.';
    if (!why && u.food && S.f[0].res[1] + inc[1] - u.food < 0) eats = '<b>You would run out of food next turn.</b>';
    return { l: u.name + ', strength ' + u.pow, d: why ? why + '. ' + u.d : u.d + ' ' + eats, v: price(E.unitCost(S, 0, k)).replace(', ', '<br>') + (TOUCH && !why ? '<u data-k="right">Max</u>' : ''), dis: !!why, go: function () { E.recruit(S, 0, i, k); did('r'); save(); recruitMenu(i, P.idx); },
      right: function () { var n = 0; while (S.f[0].res[1] + E.forecast(S, 0)[1] - u.food >= (u.food ? 0 : -1e9) && S.f[0].res[2] + E.forecast(S, 0)[2] - u.fuel - (u.fuel ? u.cost[2] : 0) >= (u.fuel ? 0 : -1e9) && E.recruit(S, 0, i, k)) n++; (n ? snd.ok : snd.no)(); if (n) did('r'); save(); recruitMenu(i, P.idx); } };
  }) });
}
function buildMenu(i, idx) {
  setPanel({ card: '', max: 6, idx: idx, onBack: function () { townMenu(i); }, items: E.BKEYS.map(function (b) {
    var B = E.BUILD[b], why = E.canBuild(S, 0, i, b);
    return { l: B.name, d: B.d + (why ? '. ' + why + '.' : ''), v: price(B.cost).replace(', ', '<br>'), dis: !!why, go: function () { E.build(S, 0, i, b); did('b'); save(); townMenu(i); } };
  }) });
}

/* ---------- rivals talk ---------- */
function line(f, kind, town, n) {
  var v = window.VOICES[f][kind]; S.voice = S.voice || {}; var k = f + kind; S.voice[k] = ((S.voice[k] === undefined ? Math.floor(Math.random() * v.length) : S.voice[k]) + 1) % v.length;
  return v[S.voice[k]].split('{t}').join(town === undefined ? '' : names[town]).replace('{n}', n);
}
function quote(f, kind, town, n) { return '<div class="say" style="border-color:' + COL[f] + '"><svg viewBox="0 0 48 48">' + badge(f, 24, 24, 17) + '</svg><div><b>' + S.f[f].name + '</b><br>“' + line(f, kind, town, n) + '”</div></div>'; }

/* ---------- first campaign: a guide that watches what you do ---------- */
function drawCoach() {
  var el = $('coach'), t = S && S.coach && !busy && !M.length ? coachText() : '';
  el.style.display = t ? 'block' : 'none'; if (!t) return;
  el.innerHTML = (S.practice ? '<small>Lesson ' + lesson().n + ' of ' + LESSONS + '</small>' : '') + t; var y = Z.pts[P && P.sel !== undefined ? P.sel : cur][1]; el.className = y > 620 ? 'high' : '';
}
/* ---------- practice game: nine lessons, each finished by doing it ---------- */
var LESSONS = 9;
function lesson() { // what to teach now, and the exact steps that do it
  var c = S.coach, t = S.t, mine = function (i) { return t[i].o === 0; };
  function take(i, why) { // the best way to get a town, whatever the player has done so far
    var from = Z.nb[i].filter(mine).sort(function (a, b) { return E.power(E.ready(S, b)) - E.power(E.ready(S, a)); })[0];
    if (from === undefined) return i === 5 ? take(0, 'We need a town next door first.') : take(5, 'We need Slave Lake to reach Edmonton.');
    if (!E.canAttack(S, 0, i) && E.count(E.ready(S, from)) && E.odds(S, from, i, E.ready(S, from)) >= 1.15) return { why: why, at: from, path: ['March or attack', 'Attack ' + names[i], 'Attack'] };
    if (!E.canRecruit(S, 0, from, 0) && S.f[0].res[1] > 6) return { why: 'We need more people in ' + names[from] + ' before that attack.', at: from, path: ['Recruit', 'Winger'] };
    return { why: 'That is all we can do this turn. New recruits can fight on the next one.', end: true };
  }
  function n(k, o) { o.n = k; return o; }
  if (!c.one && !mine(0)) return n(1, take(0, 'The number on each town is the army there. You have 14 in Grande Prairie, and High Level has only 4. Go and take it.'));
  c.one = 1;
  if (!c.r) return E.canRecruit(S, 0, 4, 0) ? n(2, { why: 'Time for new supplies.', end: true }) : n(2, { why: '<b>High Level is yours.</b> But your army moved out, so home is nearly empty. Recruit someone to stay.', at: 4, path: ['Recruit', 'Winger'] });
  if (!c.b) return E.canBuild(S, 0, 4, 'still') ? n(3, { why: 'Time for new supplies.', end: true }) : n(3, { why: 'Every attack burns <b>fuel</b>, and each extra one in a turn costs more. A Fuel still makes 2 every turn.', at: 4, path: ['Build', 'Fuel still'] });
  if (S.turn < 2) return n(4, { why: 'Troops move once a turn, and recruits can move on the next one. We are done for now.', end: true });
  if (!c.five && !mine(5)) return n(5, take(5, 'Slave Lake will put up a real fight. In battle, watch the bars: they show what the enemy is leaning toward.'));
  c.five = 1;
  if (!c.m) return !mine(4) || !mine(0) || !E.count(E.ready(S, 4)) ? (c.m = 1, lesson()) : n(6, { why: 'Not every move is an attack. Send the people waiting at home up to High Level, closer to the front.', at: 4, path: ['March or attack', 'March to High Level', 'March'] });
  if (!c.d) return n(7, mine(5) ? { why: 'The <b>Refinery Kings</b> in Edmonton are right next door, and they have noticed you. Let us see what they do.', end: true } : take(5, 'Slave Lake is the way to Edmonton.'));
  if (!c.t && S.f[0].res[1] >= 15) return n(8, { why: 'You have plenty of food, and attacks need fuel. A trader can fix that.', menu: 'Trade', then: 'Get 5 fuel for 15 food' });
  return n(9, take(10, 'The Kings sent their best people and left home thin. <b>Take Edmonton.</b> Its walls make it 30% harder than the number looks.'));
}
function practiceText() {
  var L = lesson(), ok = TOUCH ? 'Tap' : 'Choose', back = TOUCH ? 'Tap <b>Back</b>.' : 'Press <b>Back</b>.', why = L.why + ' ';
  if (L.end) return P.map ? why + (TOUCH ? 'Tap <b>End turn</b>.' : 'Press <b>Back</b>, then choose <b>End turn</b>.') : back;
  if (L.menu) return P.map ? why + (TOUCH ? 'Tap <b>Menu</b>' : 'Press <b>Back</b>') + ', then <b>' + L.menu + '</b>, then <b>' + L.then + '</b>.' : back;
  if (P.map) return why + (cur !== L.at ? (TOUCH ? 'Tap <b>' : 'Use the <b>arrows</b> to go to <b>') + names[L.at] + '</b>.' : TOUCH ? 'Tap <b>' + L.path[0] + '</b>.' : 'Press <b>OK</b> on <b>' + names[L.at] + '</b>.');
  if (P.items.some(function (x) { return x.l === 'March or attack'; }) ? cur !== L.at : P.from !== undefined && P.from !== L.at) return back;
  for (var k = L.path.length - 1; k >= 0; k--) if ((!P.army || k === 2) && P.items.some(function (x) { return !x.dis && (L.path[k] === 'Winger' ? /^Winger,/.test(x.l) : x.l === L.path[k]); })) return ok + ' <b>' + L.path[k] + '</b>.' + (P.army ? (TOUCH ? ' Plus and minus' : ' Left and right') + ' change who goes. One stays home unless you say otherwise.' : '');
  return back;
}
window._lesson = function () { return S && S.practice ? lesson() : null; };
function practice() { S = E.newPractice((Date.now() ^ (Math.random() * 1e9)) | 0); cur = 4; snd.horn(); mapView(); }
async function graduate() {
  put('taught', '1'); snd.win(); var lost = !E.owned(S, 0).length;
  var k = await ask(lost ? 'Well, that happens' : 'You are ready', lost ? 'Everyone loses a few. Have another go.' : '<p><b>Edmonton is yours.</b> That is the whole game, only smaller.</p><p>In a real campaign there are four rivals, and you need ' + E.GOAL + ' towns. <b>Winter</b> halves your food but makes attacks cheap. You can buy a <b>truce</b> when things get rough. And your captures earn <b>renown</b>, which unlocks perks.</p>',
    [{ l: 'Start a real campaign', main: true }, { l: 'Practise again' }, { l: 'Back to title' }], { back: 2, idx: lost ? 1 : 0 });
  S = null; title(); if (k === 0) pickStart(1); else if (k === 1) practice();
}

function coachText() {
  if (S.practice) return practiceText();
  if (S.simple) return simpleCoach();
  var c = S.coach, h = S.f[0].home, H = names[h], f = P.items[0] ? P.items[0].l : '', on = function (l) { return P.items.some(function (x) { return x.l === l; }); };
  if (S.turn > 2) return '';
  if (TOUCH) return touchCoach(c, h, H, f);
  if (S.turn === 2) return P.map ? 'New supplies are in, and your recruits can move. From here it is the same again: find a town weaker than your army and take it.' : '';
  var step = nextStep(c, h);
  if (step === 'e') return P.map ? '<b>That is a full turn.</b> Press <b>Back</b>, then choose <b>End turn</b>.' : 'Nicely done. Press <b>Back</b> to return to the map.';
  if (P.map) return cur === h ? (step === 'a' ? '<b>' + H + ' is yours.</b> The number is how strong your army is there. Press <b>OK</b> to give orders.' : step === 'r' ? '<b>That town is yours now.</b> Each extra attack this turn costs more fuel, so build up instead. Press <b>OK</b> on ' + H + '.' : 'Press <b>OK</b> on ' + H + ' once more. There is room to build.')
    : (step === 'r' ? '<b>That town is yours now.</b> Time to bring in more people. ' : '') + 'Use the <b>arrows</b> to go to <b>' + H + '</b>, the town with the star.';
  if (on('March or attack')) return cur !== h ? 'Press <b>Back</b>, then go to <b>' + H + '</b>.' : step === 'a' ? 'Choose <b>March or attack</b>.' : step === 'r' ? 'Choose <b>Recruit</b>.' : 'Choose <b>Build</b>.';
  if (/^(Attack|March to) ./.test(f) && !P.army) return 'Everyone next door is listed, easiest first. <b>' + f.replace(/^\S+ /, '') + '</b> is an easy start.';
  if (P.army) return '<b>Left and right</b> change who goes. Leaving someone home is wise. Now choose <b>Attack</b>.';
  if (/^Winger/.test(f)) return c.r ? 'Good. Recruit more if you like: they can move next turn. Then press <b>Back</b>.' : 'People eat, so watch your food, the middle number up top. Press <b>OK</b> to recruit a <b>Winger</b>.';
  if (f === 'Greenhouse') return 'A <b>Greenhouse</b> feeds a bigger army. A <b>Fuel still</b> lets you attack more often. Either is a good first pick.';
  return 'Press <b>Back</b> to return.';
}
function nextStep(c, h) { return !c.a && S.f[0].res[2] >= 5 && E.count(E.ready(S, h)) ? 'a' : !c.r && !E.canRecruit(S, 0, h, 0) ? 'r' : !c.b && E.slots(h) > S.t[h].b.length && S.f[0].res[0] >= 10 ? 'b' : 'e'; }
function touchCoach(c, h, H, f) {
  if (S.turn === 2) return P.map ? 'New supplies are in, and your recruits can move. From here it is the same again: find a town weaker than your army and take it.' : '';
  var step = nextStep(c, h), home = P.map || P.items.some(function (x) { return x.l === 'March or attack'; });
  if (home && step === 'e') return '<b>That is a full turn.</b> ' + (P.map ? 'Tap <b>End turn</b>.' : 'Tap <b>Back</b>, then <b>End turn</b>.');
  if (home && cur !== h) return (step === 'r' ? '<b>That town is yours now.</b> Time to bring in more people. ' : '') + 'Tap <b>' + H + '</b>, the town with the star.';
  if (home) return step === 'a' ? '<b>' + H + ' is yours.</b> The number is how strong your army is there. Tap <b>March or attack</b>.' : step === 'r' ? 'Each extra attack this turn costs more fuel, so build up instead. Tap <b>Recruit</b>.' : 'There is room to build here. Tap <b>Build</b>.';
  if (/^(Attack|March to) ./.test(f) && !P.army) return 'You can reach these towns, easiest first. <b>' + f.replace(/^\S+ /, '') + '</b> is an easy start. Tap it on the map or in the list.';
  if (P.army) return '<b>Plus and minus</b> change who goes. Leaving someone home is wise. Now tap <b>Attack</b>.';
  if (/^Winger/.test(f)) return c.r ? 'Good. Recruit more if you like: they can move next turn. Then tap <b>Back</b>.' : 'People eat, so watch your food, the middle number up top. Tap <b>Winger</b> to recruit one.';
  if (f === 'Greenhouse') return 'A <b>Greenhouse</b> feeds a bigger army. A <b>Fuel still</b> lets you attack more often. Either is a good first pick.';
  return 'Tap <b>Back</b>.';
}
function did(k) { if (S.coach) S.coach[k] = 1; }

/* ---------- battles ---------- */
function losses(l) { if (S.simple) return l[0] ? pl(l[0], 'fighter') : 'nobody'; var r = []; l.forEach(function (n, k) { if (n) r.push(n + ' ' + (n > 1 ? E.UNITS[k].plural : E.UNITS[k].name)); }); return r.length ? r.join(', ') : 'nobody'; }
var LINES = { // yours, theirs
  '02': 'You hit them before they get around you.', '10': 'They charge straight into your line.', '21': 'You go around while they dig in.',
  '01': 'You charge into a wall of pads.', '12': 'They slip around your line.', '20': 'They catch you in the open.',
  '00': 'Both sides charge. It is ugly.', '11': 'Both sides dig in and trade shots.', '22': 'Both sides circle and clash in the ditch.' };
function battle(B) { // resolves when the fight is over
  return new Promise(function (res) {
    var foe = E.foeSide(B), me = 1 - foe, big = me === 0 ? 'Attack' : 'Defend', txt = me === 0 ? 'Break them within five rounds, or fall back.' : 'Hold for five rounds, or break them first.', fx = null;
    var m = { battle: B, cols: 5, items: [], idx: 0, onBack: function () { } };
    function side(s, cls) {
      var f = s ? B.def : B.att, a = B.a[s], p = E.power(a);
      return '<div class="side ' + cls + '" style="background:' + (f < 0 ? '#93a79f' : COL[f]) + '"><h2>' + (s === me ? 'You' : E.fname(S, f)) + '</h2><h3>' + (B.rattled[s] ? 'Rattled, 25% weaker' : s === 1 && B.bonus ? '+' + Math.round(B.bonus * 100) + '% defence' : '') + '</h3>' +
        '<div class="bar"><i style="width:' + Math.min(100, p / (B.start[s] || 1) * 100) + '%"></i></div>' +
        [0, 1, 2].map(function (k) { return B.orig[s][k] ? '<div class="u' + (a[k] ? '' : ' gone') + '">' + UI[k] + a[k] + '<small>' + (S.simple ? (a[k] === 1 ? 'Fighter' : 'Fighters') : a[k] === 1 ? E.UNITS[k].name : E.UNITS[k].plural) + '</small></div>' : ''; }).join('') + field(s, cls) + '</div>';
    }
    var per = Math.max(1, Math.ceil(Math.max(E.count(B.orig[0]), E.count(B.orig[1])) / 21)); // figures per icon in big battles
    function field(s, cls) { // the army as a crowd. The animation is all in the CSS, so any key press simply skips it.
      var now = B.a[s], was = m.fx ? m.fx.was[s] : now, h = '', beaten = B.done && (B.done === 'att' ? 0 : 1) !== s;
      [2, 1, 0].forEach(function (k) { var n = Math.ceil(now[k] / per), w = Math.ceil(was[k] / per); for (var j = 0; j < w; j++) h += '<i class="' + (j >= n ? 'fall' : '') + '" style="animation-delay:' + (j >= n ? 0.42 + (j - n) * 0.05 : 0) + 's">' + UI[k] + '</i>'; });
      return '<div class="troops ' + (m.fx ? 'go ' + ['rush', 'hold', 'flank', 'duel'][m.fx.t[s]] + (m.fx.hit[s] ? ' hit' : '') : '') + (beaten ? ' beaten' : B.done ? ' cheer' : '') + '">' + h + '</div>';
    }
    m.draw = function () {
      var read = B.done || !B.read ? '' : '<div class="read"><h4>What they might do</h4>' + E.TACTICS.map(function (t, k) { var p = Math.round(B.read[k] * 100); return '<div><span>' + t.name + '</span><u><i style="width:' + p + '%"></i></u><em>' + p + '%</em></div>'; }).join('') + '</div>';
      return '<div class="fight">' + side(me, 'L') + side(foe, 'R') + '<div class="mid"><div class="rd">' + names[B.to] + (B.done ? '' : ', round ' + B.round + ' of ' + B.max) + '</div><div class="big' + (m.fx ? ' pop' : '') + '">' + big + '</div><div class="t">' + txt + '</div>' + read + '</div>' +
        '<div class="cols cards">' + m.items.map(function (it, k) { return rowHtml(it, lit(m, k), k); }).join('') + '</div><div class="foot"><span class="hk">Left and right</span> pick, <span class="hk">OK</span> commit</div>' + (S.coach && !B.done && (S.practice || !S.coach.f) ? '<div class="tip">' + (B.round === 1 || S.practice ? (B.round === 1 ? 'The bars show what they are likely to do. ' : '') + 'They lean toward <b>' + E.TACTICS[top()].name + '</b>, and <b>' + E.TACTICS.filter(function (x) { return x.beats === top(); })[0].name + '</b> beats that.' : 'Read them again. Using the same tactic twice in a row is weaker.') + '</div>' : '') + '</div>';
    };
    function top() { return B.read.indexOf(Math.max.apply(null, B.read)); }
    function items() {
      if (B.done) { m.cols = 5; m.idx = 0; m.items = [{ l: 'Continue', go: end }]; m.onBack = end; return; }
      var a = B.a[me], p = E.power(a) || 1;
      m.items = E.TACTICS.map(function (t, k) {
        var u = [2, 1, 0][k], plus = Math.round(30 * a[u] * E.UNITS[u].pow / p), again = B.last[me] === k && !(S.perks.indexOf('lines') >= 0);
        return { l: t.name, d: 'Beats ' + E.TACTICS[t.beats].name + '. Loses to ' + E.TACTICS.filter(function (x) { return x.beats === k; })[0].name + '.' + (plus && !S.simple ? '<br><b>+' + plus + '%</b> from your ' + E.UNITS[u].plural : '') + (again ? '<br><b>−20%</b> used last round' : ''), go: function () { go(k); } };
      });
      var can = (a[1] > 0 || S.simple) && !B.duel;
      m.items.push({ l: 'Drop the gloves', dis: !can, d: B.duel ? 'Done already this battle' : !can ? 'You need an Enforcer here' : 'One on one. Loser is rattled, 25% weaker.<br><b>' + Math.round(E.duelOdds(B, me) * 100) + '%</b> to win. Free action.', go: scrap });
      m.items.push(me === 0 ? { l: 'Fall back', d: 'Give up the attack and bring most of them home', go: function () { E.retreat(S, B); after('You fall back', 'The attack is called off.'); } } : { l: 'Let them fight', d: 'Your captains finish it without you', go: function () { E.auto(S, B); after(null, 'Your captains made the calls.'); } });
    }
    function after(b, t) {
      if (B.done) {
        var won = (B.done === 'att' ? 0 : 1) === me; big = B.fled ? b : (won ? (me === 0 ? names[B.to] + ' is yours' : names[B.to] + ' holds') : me === 0 ? 'Attack failed' : names[B.to] + ' is lost');
        txt = (b && !B.fled ? '<b>' + b + '.</b> ' : '') + t + (B.wrecked ? '<br>' + B.wrecked + ' was destroyed in the fighting.' : '') + (B.loot && won ? '<br>You found their stores: ' + (price(B.loot) || 'empty shelves') + '.' : '') + (B.boost && won && me === 0 ? '<br><b>That was their home base: 6 extra fighters.</b>' : '') + (B.killed > 0 ? '<br><b>' + E.fname(S, B.killed) + ' are finished.</b>' : '') + (won && S.perks.indexOf('loot') >= 0 ? '<br>Pickers bring in 8 scrap.' : '');
        var riv = me === 0 ? B.def : B.att;
        if (riv > 0) txt += quote(riv, B.killed === riv ? 'fall' : me === 0 ? (won ? 'lost' : 'stood') : won ? 'held' : 'took', B.to);
        setTimeout(won ? snd.win : snd.lose, 450);
      } else { big = b; txt = t; }
      items(); draw();
    }
    function go(k) {
      var was = [B.a[0].slice(), B.a[1].slice()], r = E.fight(S, B, k), mt = r.t[me], ft = r.t[foe];
      m.fx = { was: was, t: r.t, hit: r.won < 0 ? [1, 1] : r.won ? [1, 0] : [0, 1] }; snd.tactic(mt); snd.hit(E.count(r.lost[0]) + E.count(r.lost[1])); hold();
      after(E.TACTICS[mt].name + ' vs ' + E.TACTICS[ft].name, (r.won === me ? '<b class="up">' : r.won < 0 ? '<b>' : '<b class="dn">') + LINES['' + mt + ft] + '</b><br>You lost ' + losses(r.lost[me]) + '. They lost ' + losses(r.lost[foe]) + '.');
    }
    function hold() { if (!opt.fast && !window._watching) quiet = performance.now() + 420; } // one press, one round
    function scrap() { var was = [B.a[0].slice(), B.a[1].slice()], r = E.duel(S, B, me); m.fx = { was: was, t: [3, 3], hit: (r.win ? foe : me) ? [0, 1] : [1, 0] }; snd.hit(1); hold(); after(r.win ? 'Your guy wins' : 'Your guy goes down', r.win ? '<b class="up">They are rattled for the rest of the battle.</b>' : '<b class="dn">Your side is rattled for the rest of the battle.</b>'); m.idx = B.done ? 0 : 0; draw(); }
    function end() { if (S.coach) S.coach.f = 1; closeModal(m); res(); }
    items(); openModal(m);
  });
}
async function attack(from, to, army) {
  did('a'); var B = E.startBattle(S, from, to, army); busy = true;
  if (!B.done && B.start[0] >= 3 * B.start[1] * (1 + B.bonus)) { // no contest: skip the battle screen
    E.auto(S, B); (B.done === 'att' ? snd.win : snd.lose)(); skip = false; mapView();
    banner((B.done === 'att' ? 'Overrun! ' + names[to] + ' is yours' : names[to] + ' somehow held') + '. You lost ' + losses(B.orig[0].map(function (n, k) { return n - B.a[0][k]; })) + '.', COL[0]); await wait(opt.fast ? 700 : 1300); banner(''); skip = false;
  } else if (!B.done) { snd.horn(); await battle(B); } else snd.win();
  busy = false; cur = B.done === 'att' ? to : from; save(); mapView(); await between();
}

/* ---------- between orders: perks, win, loss ---------- */
async function between() {
  if (S.practice && (S.t[10].o === 0 || !E.owned(S, 0).length)) return graduate();
  if (S.over) return finale();
  if (S.landAt && !S.landed && !S.told) {
    S.told = 1; save(); snd.horn();
    await tell('Lights on the prairie', '<p>You have the province. For about a day.</p><p>Scouts report a line of headlights on the Saskatchewan side, too long to count. They call themselves <b>the Convoy</b>, and they will cross in <b>' + E.LONG.wait + ' turns</b>.</p><p>They will come at the eastern towns: ' + E.LONG.east.map(function (i) { return names[i]; }).join(', ') + '. A strong garrison behind walls can turn them back.</p>', 'Get ready');
  }
  if (S.plea) {
    if (!S.f[S.plea.f].alive || E.truce(S, 0, S.plea.f)) S.plea = null;
    else {
      var pf = S.plea.f, yes = await ask(S.f[pf].name + ' want a truce', '<p>They will pay you ' + S.plea.n + ' scrap. For 6 turns, neither side can attack the other.</p>' + quote(pf, 'plea', undefined, S.plea.n), [{ l: 'Take the deal', d: '+' + S.plea.n + ' scrap' }, { l: 'No deal', d: 'Finish what you started' }]);
      E.answerPlea(S, yes === 0); save(); mapView(); if (yes === 0) await tell('Truce', quote(pf, 'truce'));
    }
  }
  while (E.makeOffer(S)) {
    snd.win(); var o = S.offer; save();
    var k = await ask('Word is spreading', 'You have ' + S.renown + ' renown. Pick something your people are known for.', o.map(function (p) { return { l: E.PERKS[p].name, d: E.PERKS[p].d }; }), { cols: 3 });
    E.takePerk(S, o[k]); save(); mapView();
  }
}
async function finale() {
  var w = S.over.win, st = S.stats; (w ? snd.horn : snd.lose)(); save();
  if (S.quick) {
    var d = S.diff, q = await ask(w ? 'You win' : 'They win', '<p>' + S.over.why + '</p><p>' + st.won + ' battles won, ' + st.lost + ' lost, ' + st.taken + ' towns taken.</p>', [{ l: 'Play again', d: 'New rivals, new corner of the map', main: true }, { l: 'Back to title' }]);
    if (!window._noSave) put('slot3', ''); S = null; if (q === 0) startQuick(d); else title(); return;
  }
  var items = [{ l: 'Back to title' }]; if (w) items.push({ l: 'Keep playing', d: 'No goal, no end. Just the province.' });
  var k = await ask(w ? 'Alberta is yours' : 'The ice goes quiet', '<p>' + S.over.why + '</p><p>' + S.turn + ' turns on ' + E.DIFF[S.diff].name + (S.long ? ', long campaign' : '') + '. ' + st.won + ' battles won, ' + st.lost + ' lost, ' + st.taken + ' towns taken.</p>', items);
  if (k === 1) { S.endless = true; S.over = null; save(); mapView(); await between(); } else { if (!window._noSave) put('slot' + slot, ''); S = null; title(); }
}

/* ---------- the rest of the turn ---------- */
function wait(ms) { return new Promise(function (r) { var t = 0, h = setInterval(function () { t += 40; if (t >= ms || skip) { clearInterval(h); r(); } }, 40); }); }
function loud() { var b = 1; for (var k = 1; k < S.f.length; k++) if (S.f[k].alive && (!S.f[b].alive || E.factionPower(S, k) > E.factionPower(S, b))) b = k; return b; }
function banner(t, c) { var b = $('banner'); b.style.display = t ? 'block' : 'none'; b.innerHTML = t || ''; b.style.background = c || ''; }
async function endTurn() {
  console.log('DEADICE end turn ' + S.turn); busy = true; skip = false; mapView(); $('hint').innerHTML = '<b>OK</b> skip ahead';
  var was = S.turn, dawn = null, slow = opt.fast ? 0.35 : 1;
  for (var st of E.endTurn(S)) {
    console.log('DEADICE step ' + st.type);
    if (st.type === 'turn') { banner(S.f[st.f].name, COL[st.f]); if (!skip) await wait(420 * slow); }
    else if (st.type === 'took') {
      hot = { i: st.i, c: '#fff' }; banner(S.f[st.f].name + ' take ' + names[st.i] + (st.from === 0 ? ' from you' : ''), COL[st.f]); draw(); if (!skip || st.from === 0) { skip = false; await wait(260 * slow); } hot = null; draw(); if (!skip) await wait(620 * slow);
    } else if (st.type === 'battle') {
      var B = st.B; skip = false; banner(''); cur = B.to; draw(); snd.horn();
      var k = await ask(names[B.to] + ' is under attack', '<p>' + E.fname(S, B.att) + ' are coming from ' + names[B.from] + '.</p><p>' + (S.simple ? 'Their fighters' : 'Their strength') + ': <b>' + E.power(B.a[0]) + '</b>. Yours: <b>' + E.power(B.a[1]) + '</b>' + (B.bonus ? ', plus ' + Math.round(B.bonus * 100) + '% for defending' : '') + '.</p>' + quote(B.att, 'attack', B.to), [{ l: 'Lead the defence' }, { l: 'Let your captains handle it' }]);
      if (k === 0) await battle(B); else { E.auto(S, B); var held = B.done === 'def'; (held ? snd.win : snd.lose)(); await tell(held ? names[B.to] + ' holds' : names[B.to] + ' is lost', held ? 'Your captains sent them home.' : 'Your captains did what they could.'); }
      draw();
    } else if (st.type === 'pact') { banner(''); await tell('The rivals make a deal', '<p>You hold ' + E.PACT + ' towns, and they have noticed. The other gangs have stopped fighting each other.</p><p><b>From now on, they are all coming for you.</b></p>' + quote(loud(), 'pact')); }
    else if (st.type === 'land') {
      banner(''); draw(); snd.horn(); skip = false; var hold = st.r.held.map(function (i) { return names[i]; }).join(', ');
      await tell('The Convoy crosses the border', '<p>They have taken ' + st.r.took.map(function (i) { return names[i]; }).join(', ') + '.' + (hold ? ' <b class="up">' + hold + ' held.</b>' : '') + '</p><p><b>Drive them out of every town and hold ' + E.GOAL + ' to win.</b> More of them will arrive every ' + E.LONG.wave + ' turns for a while.</p>', 'To the border');
    } else if (st.type === 'wave') { hot = { i: st.i, c: COL[5] }; banner('More of the Convoy arrives in ' + names[st.i], COL[5]); draw(); if (!skip) await wait(1200 * slow); hot = null; draw(); }
    else dawn = st;
  }
  banner(''); busy = false; skip = false; if (!window._watching) quiet = performance.now() + 350;
  if (E.owned(S, 0).length && S.t[cur].o !== 0) cur = E.owned(S, 0)[0];
  save(); mapView();
  if (S.over) return finale();
  var news = S.log.filter(function (l) { return l.t === was && l.w > 0; }).slice(-5), sea = E.season(S);
  var threat = dawn.threat && S.t[dawn.threat.i].o === 0 ? quote(dawn.threat.f, 'menace', dawn.threat.i) : '';
  if (news.length || dawn.notes.length || dawn.season || threat) {
    await tell(dawn.season ? sea.name + ' is here' : 'Turn ' + S.turn, (dawn.season ? '<p>' + (S.simple ? (sea.name === 'Winter' ? 'The lakes are frozen. You and your rivals get an extra attack every turn.' : 'The roads are open again.') : sea.d) + '</p>' : '') + dawn.notes.map(function (n) { return '<p class="dn"><b>' + n + '.</b></p>'; }).join('') + news.map(function (l) { return '<div class="ev">' + l.x + '</div>'; }).join('') + threat);
  }
  for (var k = 1; k < S.f.length; k++) if (!S.endless && E.owned(S, k).length >= E.nearly(S) && (S.warned || {})[k] === undefined) {
    S.warned = S.warned || {}; S.warned[k] = 1; save(); snd.horn();
    await tell(S.f[k].name + ' are close to winning', '<p>They hold ' + E.owned(S, k).length + ' towns. At ' + E.goal(S) + ', ' + (S.quick ? 'they win' : 'the province is theirs and you lose') + '.</p><p>Go after them now, starting with their weakest border towns. Any truce with them is over.</p>' + quote(k, 'winning'));
  }
  if (E.rally(S) && !S.rallied) { S.rallied = 1; save(); await tell('Backs to the wall', '<p>Word gets out that you are still standing. People start showing up with whatever they can carry.</p><p><b>While you are this far behind, you get ' + (S.simple ? '6 extra fighters' : '6 scrap, 4 food and 2 fuel extra') + ' every turn, and +25% defence.</b></p>'); }
  await between(); if (S && S.event !== null) await event();
}
async function event() {
  var e = E.EVENTS[S.event], k = await ask(e.n, e.x, e.c.map(function (c) { var b = E.eventBlock(S, c); return { l: c.l, d: c.d + (b ? '. ' + b + '.' : ''), dis: !!b }; }), { idx: Math.max(0, e.c.findIndex(function (c) { return !E.eventBlock(S, c); })) });
  var r = E.answerEvent(S, k); save(); mapView(); await tell(e.n, r); await between();
}

/* ---------- command menu ---------- */
function idleBorder() { if (S.simple) return (E.hitsLeft(S, 0) && Object.keys(E.chances(S)).length ? 1 : 0) + (S.f[0].pts >= 1 ? 1 : 0); return E.owned(S, 0).filter(function (i) { return E.count(E.ready(S, i)) && Z.nb[i].some(function (j) { return S.t[j].o !== 0; }); }).length; }
async function simpleCommand() {
  mapView();
  var p = Math.floor(S.f[0].pts), h = E.hitsLeft(S, 0), n = Object.keys(E.chances(S)).length, say = [];
  if (h && n) say.push('You have ' + pl(h, 'attack') + ' left and could take ' + pl(n, 'town') + '.'); if (p) say.push('You have ' + pl(p, 'new fighter') + ' to place.');
  var it = [{ l: 'End turn', main: true, d: p ? 'New fighters you have not placed are kept' : '', go: endTurn }];
  if (p) it.push({ l: 'Place them for me', d: 'Towns in danger come first', go: function () { var r = E.placeAll(S), k = Object.keys(r); did('r'); if (k.length) cur = +k[0]; save(); mapView(); note(k.map(function (i) { return '+' + r[i] + ' ' + names[i]; }).join(', ')); } });
  it.push({ l: 'Rivals and truces', go: function () { rivals(0); } });
  if (!S.quick) it.push({ l: 'Your crew', d: S.renown + ' renown' + (S.tier < E.RENOWN.length ? ', next reward at ' + E.RENOWN[S.tier] : ''), go: crew });
  it.push({ l: 'How to play', go: function () { help(1); } }, { l: 'Settings', go: settings }, { l: 'Save and quit', go: function () { save(); S = null; title(); } });
  var k = await ask('Turn ' + S.turn, say.join(' ') || 'You are done. Nothing left to do this turn.', it, { back: 9 });
  if (it[k]) it[k].go();
}
async function note(t) { busy = true; banner(t, COL[0]); await wait(1200); banner(''); busy = false; draw(); }
async function command() {
  if (S.simple) return simpleCommand();
  mapView();
  var back = E.idle(S, 0).length, idle = idleBorder();
  var k = await ask('Turn ' + S.turn, idle ? idle + ' border town' + (idle > 1 ? 's have' : ' has') + ' troops that have not moved.' : 'All your border troops have their orders.', [
    { l: 'End turn', main: true }, { l: 'Send troops to the front', d: back ? back + ' quiet town' + (back > 1 ? 's have' : ' has') + ' troops to move up' : 'Nobody is waiting in a quiet town', dis: !back }, { l: 'Trade', d: 'Swap food, scrap and fuel' }, { l: 'Rivals and truces' }, { l: 'Your crew', d: S.renown + ' renown' + (S.tier < E.RENOWN.length ? ', next reward at ' + E.RENOWN[S.tier] : '') }, { l: 'How to play' }, { l: 'Settings' }, { l: S.practice ? 'Leave practice' : 'Save and quit' }], { back: 8 });
  if (k === 0) endTurn(); else if (k === 1) { E.marchIdle(S, 0); save(); mapView(); } else if (k === 2) trade(4); else if (k === 3) rivals(0); else if (k === 4) crew(); else if (k === 5) { await help(); } else if (k === 6) settings(); else if (k === 7) { save(); S = null; title(); }
}
async function trade(idx) {
  var r = S.f[0].res, k = await ask('Trade', 'A caravan is always camped somewhere nearby. Its prices are never good. You have ' + r[0] + ' scrap, ' + r[1] + ' food and ' + r[2] + ' fuel.', E.TRADES.map(function (t) { return { l: 'Get ' + price(t.get), v: 'for ' + price(t.give), dis: !E.canPay(S, 0, t.give) }; }).concat([{ l: 'Done' }]), { back: 4, idx: idx });
  if (k < 4) { did('t'); E.trade(S, k); save(); mapView(); await trade(k); }
}
async function rivals(idx) {
  var who = E.RIVALS.map(function (r, n) { return n + 1; }).filter(function (f) { return S.f[f] && !S.f[f].absent && !(S.practice && f > 1); }), last = who.length, items = who.map(function (f) {
    var r = E.RIVALS[f - 1]; var w = E.truceBlock(S, f), T = E.truceTerms(S, f);
    return { l: r.name, d: !S.f[f].alive ? 'Wiped out' : towns(E.owned(S, f).length) + (S.simple ? ', ' + pl(E.factionPower(S, f), 'fighter') : ', strength ' + E.factionPower(S, f)) + '. ' + r.d + (w ? '<br>' + w : ''), v: w ? '' : T.turns + ' turn truce<br>' + T.cost + (S.simple ? ' new fighters' : ' scrap'), dis: !!w }; });
  items.push({ l: 'Done' });
  var k = await ask('Rivals', 'You hold ' + towns(E.owned(S, 0).length) + ' with strength ' + E.factionPower(S, 0) + '. During a truce, neither side can attack the other.', items, { back: last, idx: last });
  if (k < last) { E.buyTruce(S, who[k]); save(); mapView(); snd.win(); await tell('Truce', quote(who[k], 'truce')); rivals(); }
}
async function crew() { await tell('Your crew', '<div class="crew">' + S.perks.map(function (p) {
  var x = E.PERKS[p]; return '<p><b>' + (x && p !== E.STARTS[S.start].perk ? x.name : 'From ' + names[E.STARTS[S.start].t]) + '.</b> ' + (p === E.STARTS[S.start].perk ? (S.simple ? E.STARTS[S.start].sd : E.STARTS[S.start].d) : x.d) + '</p>'; }).join('') + '</div><p>Earn renown by taking towns, holding off attacks and making good choices.</p>', 'Done'); }
async function settings() {
  var up = null; try { up = window.Native && window.Native.build ? window.Native.build() : null; } catch (e) { }
  var items = [{ l: 'Sound', v: opt.sound ? 'On' : 'Off' }, { l: 'Rival turns', v: opt.fast ? 'Fast' : 'Normal' }, { l: 'Screen size', d: 'Make it smaller if the edges are cut off', v: opt.size + '%' }];
  if (up) items.push({ l: 'Check for updates', d: 'You have version 1.0.' + up });
  items.push({ l: 'Done' });
  var done = items.length - 1, k = await ask('Settings', '', items, { back: done, idx: settings.i || 0 });
  if (k === 0) opt.sound = opt.sound ? 0 : 1; if (k === 1) opt.fast = opt.fast ? 0 : 1; if (k === 2) { opt.size = opt.size > 90 ? opt.size - 2 : 100; fit(); } put('opt', JSON.stringify(opt));
  settings.i = k; if (k === 3 && up) await update(); if (k < done) await settings(); else settings.i = 0;
}
function update() { // one window that follows the native updater from check to install
  return new Promise(function (res) {
    var m = { title: 'Updates', text: '', items: [] }, over = false;
    function close() { over = true; window._update = null; closeModal(m); res(); }
    function show(text, items, back) { if (over) return; m.text = '<p>' + text + '</p>'; m.items = items; m.idx = 0; m.onBack = back === false ? function () { } : close; draw(); }
    var shut = { l: 'Close', go: close }, again = { l: 'Try again', main: true, go: check };
    function check() { show('Checking GitHub for a newer version...', [shut]); window.Native.checkUpdate(); }
    function install() { show('Getting ready...', [], false); window.Native.installUpdate(); }
    window._update = function (state, a, b) {
      console.log('DEADICE update ' + state + ' ' + a);
      if (state === 'latest') { snd.ok(); show('You have the newest version.', [shut]); }
      else if (state === 'found') { snd.win(); show('<b>Version ' + a + ' is out.</b> It is a small download (' + b + ' KB), and your saves stay where they are.', [{ l: 'Update now', main: true, go: install }, { l: 'Not now', go: close }]); }
      else if (state === 'progress') show('Downloading: ' + a + '%', [], false);
      else if (state === 'confirm') show('Android will ask if you want to update. Say yes. The game closes while it updates, so open <b>Dead Ice</b> again afterwards.', [shut]);
      else if (state === 'permission') show('Android needs your permission first. In the next screen, turn on <b>Dead Ice</b>, or <b>Allow from this source</b>. Then come back here and choose <b>Try again</b>.', [{ l: 'Open that setting', main: true, go: function () { window.Native.allowInstalls(); } }, { l: 'Try again', go: install }, shut]);
      else if (state === 'cancelled') show('No problem. Nothing was changed.', [shut]);
      else { snd.no(); show(a || 'Something went wrong. Nothing was changed.', [again, shut]); }
    };
    openModal(m); check();
  });
}
async function help(simple) {
  var G = E.GOAL;
  if (simple) { await tell('How to play', '<p>Each turn has two parts. <b>Attack</b> a town next to yours, up to twice. Then put your <b>new fighters</b> in any town you own. More towns bring more fighters.</p><p>The number on a town is how many fighters are there. When you attack, you send them all or half, and one always stays home. If you win, the survivors move in.</p><p><b class="up">Green rings</b> are towns you can take. <b class="dn">Red rings</b> are your towns in danger. Fighters in quiet towns move to the front by themselves.</p><p>In battle, <b>Rush</b> beats Flank, <b>Flank</b> beats Hold and <b>Hold</b> beats Rush. The bars show what the enemy is leaning toward.</p>', 'Got it'); return; }
  var pages = [
    ['The goal', '<p>Hold <b>' + G + ' of ' + E.TOWNS.length + ' towns</b>, or wipe out all four rivals. If a rival gets to ' + G + ' first, you lose.</p><p>The number on each town is the strength of the army there. At ' + E.PACT + ' towns the rivals team up against you. Stars mark home bases. Take one and you get half of what they had stored.</p>'],
    ['Your turn', TOUCH ? '<p>Tap a town, then choose to march, recruit or build. Each fighter moves once a turn, and new recruits wait until the next one.</p><p>When you are done, tap <b>End turn</b>.</p>' : '<p>Pick a town and press <b>OK</b> to march, recruit or build. Each fighter moves once a turn, and new recruits wait until the next one.</p><p>When you are done, press <b>Back</b> and choose <b>End turn</b>.</p>'],
    ['Supplies', '<p><b>Scrap</b> pays for troops and buildings. <b>Food</b> feeds your fighters every turn. <b>Fuel</b> is what an attack costs, and each extra attack in the same turn costs more than the last.</p><p>Too much of one thing? <b>Trade</b> is in the ' + (TOUCH ? 'menu' : 'Back menu') + '.</p><p>Run out of food and people leave. In <b>winter</b> food is cut in half, but the ice roads make attacks almost free. Stock up in the fall.</p>'],
    ['Battles', '<p><b>Rush</b> beats Flank. <b>Flank</b> beats Hold. <b>Hold</b> beats Rush.</p><p>The bars show what the enemy is leaning toward. Pick the tactic that beats it. Rigs are best at Rush, Enforcers at Hold and Wingers at Flank, and doing the same thing twice in a row is weaker.</p><p>Attackers have five rounds to break through.</p>']];
  for (var i = 0; i < pages.length; i++) if (await ask(pages[i][0], pages[i][1], [{ l: i < 3 ? 'Next' : 'Got it' }], { back: 1 }) === 1) return; // Back leaves the help
}

/* ---------- title and new campaign ---------- */
var LOGO = '<div class="logo">DEAD<br><i>ICE</i></div>';
async function helpAsk() { var k = await ask('How to play', '', [{ l: 'Simple rules', d: 'Attack, place your new fighters, done' }, { l: 'Full rules', d: 'Supplies, buildings and trading too' }], { back: 2 }); if (k < 2) await help(k === 0); }
async function quick() {
  var old = readSlot(3), items = E.DIFF.map(function (d) { return { l: d.name, d: d.d }; }); if (old) items.unshift({ l: 'Pick up where you left off', d: describe(old), main: true });
  var k = await ask('Quick game', '<p>Twelve towns, two rivals, six turns. Hold <b>' + E.SIMPLE.goal + ' towns</b> to win outright, or have the most when time runs out.</p><p>Each turn: attack twice, place your new fighters, done.</p>', items, { idx: old ? 0 : 1, back: 9 });
  if (k === 9) return; if (old && k === 0) return load(3); startQuick(k - (old ? 1 : 0));
}
function startQuick(d) { slot = 3; S = E.newQuick(d, (Date.now() ^ (Math.random() * 1e9)) | 0, true); if (!get('met2')) { put('met2', '1'); S.coach = {}; } cur = S.f[0].home; save(); snd.horn(); mapView(); }
function title() {
  M = []; busy = false; banner('');
  var last = +get('last') || 0; if (!readSlot(last)) last = [0, 1, 2, 3].filter(readSlot)[0] || 0;
  var s = readSlot(last), any = [0, 1, 2].some(readSlot), items = [];
  if (s) items.push({ l: 'Continue', d: describe(s), go: function () { load(last); } });
  items.push({ l: 'Quick game', d: s ? '' : 'Six turns, five to ten minutes. Start here.', go: quick }, { l: 'New campaign', d: s ? '' : 'The whole province', go: newCampaign });
  if (any) items.push({ l: 'Load campaign', go: slots });
  items.push({ l: 'Watch a game', go: function () { window._watchStart(); } }, { l: 'How to play', go: helpAsk }, { l: 'Settings', go: settings });
  setPanel({ max: 8, top: LOGO + (s ? '' : '<div class="lead">The power went out for good. The towns of Alberta did not. Take the province back, one frozen highway at a time.</div>'), items: items, hint: '<b>Arrows</b> move &nbsp; <b>OK</b> choose', root: true, onBack: function () { if (window.Native) window.Native.exit(); } });
}
function towns(n) { return n + (n === 1 ? ' town' : ' towns'); }
async function newCampaign() {
  var k = await ask('Which rules?', '', [{ l: 'Simple', main: true, d: 'Attack, place your new fighters, done' }, { l: 'Full', d: 'Also run supplies, buildings and trading' }, { l: 'Practice for the full rules', d: 'A small guided game, about five minutes' }], { back: 3 });
  if (k === 2) practice(); else if (k < 2) pickStart(0, k === 0);
}
function describe(s) { return s.quick ? 'Quick game, turn ' + s.turn + ' of ' + E.QUICK.turns + ', ' + towns(E.owned(s, 0).length) + ', ' + E.DIFF[s.diff].name : names[E.STARTS[s.start].t] + ', turn ' + s.turn + ', ' + towns(E.owned(s, 0).length) + ', ' + E.DIFF[s.diff].name + (s.long ? ', long' : '') + (s.simple ? ', simple rules' : ''); }
function load(n) { S = readSlot(n); if (!S) return title(); slot = n; console.log('DEADICE loaded turn ' + S.turn); cur = S.f[0].home; if (S.t[cur].o !== 0 && E.owned(S, 0).length) cur = E.owned(S, 0)[0]; mapView(); (async function () { await between(); if (S && S.event !== null) await event(); })(); }
async function slots() {
  var sv = [0, 1, 2].map(readSlot), k = await ask('Load campaign', '', sv.map(function (s, n) { return { l: 'Slot ' + (n + 1), d: s ? describe(s) : 'Empty', dis: !s }; }).concat([{ l: 'Back' }]), { back: 3, idx: sv.findIndex(Boolean) });
  if (k < 3) load(k);
}
function pickStart(idx, simple) {
  setPanel({ top: '<div class="season" style="margin-bottom:16px"><span>Where do you start?</span></div>', max: 5, twice: true, idx: idx, onBack: title, items: E.STARTS.map(function (s, k) {
    return { l: names[s.t], d: simple ? s.sd : s.d, v: simple ? s.st : s.tag, town: s.t, focus: function () { P.sel = s.t; }, go: function () { pickDiff(k, simple); } };
  }) });
}
async function pickDiff(st, simple) {
  var k = await ask('How tough are the rivals?', '', E.DIFF.map(function (d) { return { l: d.name, d: d.d }; }), { idx: 1, back: 3 }); if (k > 2) return;
  var len = simple ? 0 : await ask('How long a campaign?', '', [{ l: 'Standard', d: 'Hold ' + E.GOAL + ' towns to win' }, { l: 'Long', d: 'Taking the province is only the first half. Then you have to keep it.' }], { back: 2 }); if (len > 1) return;
  var free = [0, 1, 2].findIndex(function (n) { return !readSlot(n); });
  if (free < 0) { free = await ask('All three slots are full', 'Starting here replaces the campaign you pick.', [0, 1, 2].map(function (n) { return { l: 'Replace slot ' + (n + 1), d: describe(readSlot(n)) }; }).concat([{ l: 'Cancel' }]), { back: 3, idx: 3 }); if (free > 2) return; }
  slot = free; S = E.newGame(st, k, (Date.now() ^ (Math.random() * 1e9)) | 0, len === 1, simple); cur = S.f[0].home; save(); snd.horn(); mapView();
  if (simple) { if (!get('met2')) { put('met2', '1'); S.coach = {}; save(); mapView(); } return; }
  if (!get('taught')) {
    put('taught', '1');
    if (await ask('First time?', 'I can walk you through your first turn, right on the map. It takes about a minute.', [{ l: 'Show me around' }, { l: 'I will figure it out', d: 'There is also a practice game under New campaign' }], { back: 1 }) === 0) { S.coach = {}; save(); mapView(); }
  }
}

/* ---------- start ---------- */
// Measure the real visible area. On Android, innerWidth can grow to fit oversized content, which once left the TV showing a quarter of the game.
var wasTall = false;
function fit() { var a = $('screen'), w = a.clientWidth, h = a.clientHeight; if (!w || !h) return; var W = 1920, H = 1080, s = $('stage').style;
  var tall = TOUCH && h > w, turned = tall !== wasTall; wasTall = tall;
  if (tall) { // upright: map on top, orders underneath
    W = 800; H = W * h / w; if (H < 1500) { H = 1500; W = H * w / h; } H = Math.min(H, 1900);
    var mw = W - 28, mh = Math.max(mw * 0.9, Math.min(H - 850, mw * 1.2)); stretch((mh / mw * 1120 - 40) / 1000); s.setProperty('--mh', mh + 'px');
  } else { stretch(1); if (TOUCH) { H = 800; W = H * w / h; if (W < 1422) { H = 1422 * h / w; W = 1422; } W = Math.min(W, 1900); } } // phones: a smaller canvas, so everything on it is bigger
  if (TOUCH) document.body.className = tall ? 'touch tall' : 'touch';
  var k = Math.min(w / W, h / H) * opt.size / 100; s.width = W + 'px'; s.height = H + 'px'; s.transform = 'scale(' + k + ')'; s.left = (w - W * k) / 2 + 'px'; s.top = (h - H * k) / 2 + 'px'; if (turned && P) draw(); }
window.addEventListener('resize', fit); fit(); setTimeout(fit, 300); setTimeout(fit, 1500);
window._press = press;
window._newGame = function (st, k) { M = []; busy = false; S = st < 0 ? E.newQuick(k, (Date.now() ^ (Math.random() * 1e9)) | 0, true) : E.newGame(st, k, (Date.now() ^ (Math.random() * 1e9)) | 0); cur = S.f[0].home; mapView(); };
window._title = function () { S = null; title(); };
window._dbg = function () { return { S: S, cur: cur, P: P, M: M, busy: busy || performance.now() < quiet }; };
title(); console.log('DEADICE ready'); setTimeout(function () { console.log('DEADICE timers ok'); }, 500);
if (document.fonts) document.fonts.ready.then(function () { var b = $('stage').getBoundingClientRect(); console.log('DEADICE screen ' + $('screen').clientWidth + 'x' + $('screen').clientHeight + ' x' + devicePixelRatio + ' stage ' + Math.round(b.width) + 'x' + Math.round(b.height) + ' font ' + document.fonts.check('800 20px C') + (TOUCH ? ' touch' : ' tv')); });
})();
