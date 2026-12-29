/* Dead Ice - rules engine. No screen code in here, so it also runs in Node for tests. */
(function (root) {
'use strict';

/* ---------- map data ---------- */
// lat/lon are nudged a little so crowded towns stay readable from the couch.
var TOWNS = [
  ['High Level', 58.4, -117.3, 'ruin', 0, 'Last fuel stop before the Territories. Now the last stop, period.'],
  ['Fort Chipewyan', 58.4, -112.0, 'farm', 0, 'Lake fish and quiet. Nobody up here noticed the end for a month.'],
  ['Peace River', 56.3, -117.3, 'farm', 0, 'Good soil in a deep valley, and only one bridge still standing.'],
  ['Fort McMurray', 56.3, -111.5, 'oil', 1, 'The big trucks still run. So do the people who own them.'],
  ['Grande Prairie', 55.1, -118.9, 'oil', 0, 'Gas wells, grain and a very large steel swan.'],
  ['Slave Lake', 55.3, -115.0, 'ruin', 0, 'Burned twice before the collapse. Rebuilt three times since.'],
  ['Athabasca', 54.8, -113.1, 'farm', 0, 'River landing. Everything going north goes past here.'],
  ['Cold Lake', 54.5, -110.8, 'ruin', 0, 'The jets are gone. The hangars are full of parts.'],
  ['Whitecourt', 54.1, -116.0, 'oil', 0, 'Sawmills and pump jacks in the deep bush.'],
  ['Jasper', 53.1, -117.7, 'mount', 0, 'Elk run the townsite now. They are strict.'],
  ['Edmonton', 53.6, -113.5, 'oil', 1, 'Refinery Row never went dark. Neither did the mall.'],
  ['Vegreville', 53.5, -111.9, 'farm', 0, 'The giant egg survived. Locals consider this a sign.'],
  ['Lloydminster', 53.2, -110.5, 'oil', 0, 'Half the town still argues about which province it was in.'],
  ['Drayton Valley', 53.1, -115.2, 'oil', 0, 'Old wells, still giving if you hit them hard enough.'],
  ['Camrose', 53.0, -112.7, 'farm', 0, 'Grain elevators full of grain and guarded like banks.'],
  ['Lacombe', 52.6, -113.9, 'farm', 0, 'Best dirt in the province. Everybody knows it.'],
  ['Rocky Mtn House', 52.2, -115.4, 'mount', 0, 'A fur trade fort that is a fort again.'],
  ['Red Deer', 51.9, -113.8, 'ruin', 1, 'Halfway to everywhere, so everyone fights over it.'],
  ['Stettler', 52.1, -112.3, 'farm', 0, 'The steam train works. No one else has a steam train.'],
  ['Wainwright', 52.3, -110.7, 'ruin', 0, 'Army training ground. The bunkers were not all empty.'],
  ['Banff', 51.1, -115.6, 'mount', 0, 'One road in. The hotel makes a decent castle.'],
  ['Calgary', 50.95, -114.2, 'ruin', 1, 'Glass towers with no glass. Good pickings.'],
  ['Drumheller', 51.3, -112.6, 'ruin', 0, 'Canyons, hoodoos and an enormous concrete dinosaur.'],
  ['Oyen', 51.2, -110.7, 'farm', 0, 'Flat enough to watch your enemies come for three days.'],
  ['Brooks', 50.4, -112.0, 'farm', 0, 'Irrigation still flows. So does the beef.'],
  ['Medicine Hat', 50.0, -110.6, 'oil', 0, 'All hell for a basement, and the gas lights still burn.'],
  ['Lethbridge', 49.6, -112.7, 'farm', 1, 'The high bridge stands. The wind has not stopped once.'],
  ['Crowsnest Pass', 49.7, -114.3, 'mount', 0, 'Coal, rockslides and stubborn people.']
];
var OUTLINE = [[60,-120],[60,-110],[49,-110],[49,-114.07],[49.6,-114.75],[50.2,-114.85],[50.65,-115.3],
  [50.95,-115.75],[51.45,-116.4],[51.95,-117.1],[52.3,-117.9],[52.7,-118.4],[53.2,-119.3],[53.8,-120]];
var W = 1080, H = 1000;
function project(lat, lon) {
  var y = lat >= 56 ? (60 - lat) / 4 * 0.2 : 0.2 + (56 - lat) / 7 * 0.8;
  return [(lon + 120) / 10 * W, y * H];
}

/* Voronoi cells: clip the Alberta outline by the halfway line to every other town. */
function buildMap(ids, project, OUTLINE) {
  var pts = TOWNS.map(function (t) { return project(t[1], t[2]); }), used = function (i) { return !ids || ids.indexOf(i) >= 0; };
  var out = OUTLINE.map(function (p) { return project(p[0], p[1]); });
  var cells = [], nb = pts.map(function () { return []; });
  pts.forEach(function (p, i) {
    if (!used(i)) { cells.push([]); return; } // not on this board
    var poly = out.map(function (q) { return { x: q[0], y: q[1], e: -1 }; }); // e = neighbour across edge leaving this vertex
    pts.forEach(function (q, j) {
      if (i === j || !used(j)) return;
      var mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, dx = q[0] - p[0], dy = q[1] - p[1];
      var side = function (v) { return (v.x - mx) * dx + (v.y - my) * dy; };
      var res = [];
      for (var k = 0; k < poly.length; k++) {
        var a = poly[k], b = poly[(k + 1) % poly.length], sa = side(a), sb = side(b);
        if (sa <= 0) res.push(a);
        if ((sa <= 0) !== (sb <= 0)) {
          var t = sa / (sa - sb);
          res.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, e: sa <= 0 ? j : a.e });
        }
      }
      poly = res;
    });
    cells.push(poly);
    for (var k = 0; k < poly.length; k++) {
      var a = poly[k], b = poly[(k + 1) % poly.length];
      if (a.e >= 0 && Math.hypot(a.x - b.x, a.y - b.y) > 22 && nb[i].indexOf(a.e) < 0) nb[i].push(a.e);
    }
  });
  nb.forEach(function (l, i) { l.forEach(function (j) { if (nb[j].indexOf(i) < 0) nb[j].push(i); }); });
  return { w: W, h: H, pts: pts, cells: cells, nb: nb, outline: out };
}
var FULL = buildMap(null, project, OUTLINE), QTOWNS = [8, 10, 11, 13, 14, 15, 16, 17, 18, 20, 21, 22];
// Quick game: central Alberta only, drawn larger
var SMALL = buildMap(QTOWNS, function (lat, lon) { return [(lon + 117.2) / 6.2 * W, (54.5 - lat) / 4.1 * H]; },
  [[54.5, -117.2], [54.5, -111], [50.4, -111], [50.4, -114.95], [50.65, -115.3], [50.95, -115.75], [51.45, -116.4], [51.95, -117.1], [52, -117.2]]);
var MAP = { id: '' };
function board(S) { var b = S && S.quick ? SMALL : FULL, id = S && S.quick ? 'small' : 'full'; if (MAP.id !== id) { for (var k in b) MAP[k] = b[k]; MAP.id = id; } }
board(null);

/* ---------- rules data ---------- */
var KINDS = {
  farm: { name: 'Farmland', y: [0, 3, 0] }, oil: { name: 'Oil country', y: [1, 0, 2] },
  ruin: { name: 'Ruins', y: [3, 0, 0] }, mount: { name: 'Mountains', y: [1, 0, 0] }
};
var UNITS = [
  { name: 'Winger', plural: 'Wingers', pow: 1, cost: [4, 0, 0], food: 1, fuel: 0, need: null, best: 2, d: 'Cheap and quick. Best at Flank.' },
  { name: 'Enforcer', plural: 'Enforcers', pow: 3, cost: [10, 0, 0], food: 2, fuel: 0, need: 'rink', best: 1, d: 'Old hockey pads, new grudges. Best at Hold.' },
  { name: 'Rig', plural: 'Rigs', pow: 6, cost: [18, 0, 3], food: 0, fuel: 1, need: 'garage', best: 0, d: 'Armoured truck. Best at Rush. Burns fuel.' }
];
var BUILD = {
  farm: { name: 'Greenhouse', cost: [10, 0, 0], y: [0, 3, 0], d: '+3 food a turn' },
  scrap: { name: 'Scrapyard', cost: [12, 0, 0], y: [3, 0, 0], d: '+3 scrap a turn' },
  still: { name: 'Fuel still', cost: [12, 0, 0], y: [0, 0, 2], d: '+2 fuel a turn' },
  walls: { name: 'Walls', cost: [14, 0, 0], y: [0, 0, 0], d: '+30% defence here' },
  rink: { name: 'Old rink', cost: [16, 0, 0], y: [0, 0, 0], d: 'Train Enforcers here' },
  garage: { name: 'Garage', cost: [20, 0, 2], y: [0, 0, 0], d: 'Build Rigs here' }
};
var BKEYS = ['farm', 'scrap', 'still', 'walls', 'rink', 'garage'];
var TACTICS = [
  { name: 'Rush', beats: 2, d: 'Hit them head on' },
  { name: 'Hold', beats: 0, d: 'Dig in, let them come' },
  { name: 'Flank', beats: 1, d: 'Go around the side' }
];
var SEASONS = [
  { name: 'Spring', d: 'Mud. Attacks cost 5 fuel.', atk: 5, food: 1 },
  { name: 'Summer', d: 'Dry roads. Attacks cost 3 fuel.', atk: 3, food: 1 },
  { name: 'Fall', d: 'Harvest. Food is up by half. Attacks cost 3 fuel.', atk: 3, food: 1.5 },
  { name: 'Winter', d: 'Ice roads. Attacks cost 1 fuel, but food is cut in half.', atk: 1, food: 0.5 }
];
var DIFF = [
  { name: 'Easy', d: 'Rivals grow slowly and mostly leave you alone', inc: 0.85, hate: 0.4, start: 0, bonus: 14, grace: 9, grow: 0.002 },
  { name: 'Normal', d: 'A fair fight', inc: 1, hate: 0.2, start: 2, bonus: 6, grace: 7, grow: 0.01 },
  { name: 'Hard', d: 'Rivals grow fast and come looking for you', inc: 1.25, hate: 0, start: 3, bonus: 0, grace: 5, grow: 0.01 }
];
var RIVALS = [
  { name: 'Refinery Kings', short: 'Kings', home: 10, nerve: 1.35, w: [3, 1, 1], d: 'They like to Rush.' },
  { name: 'Chuckwagon Riders', short: 'Riders', home: 21, nerve: 1.3, w: [1, 1, 3], d: 'They like to Flank.' },
  { name: 'Tar Barons', short: 'Barons', home: 3, nerve: 1.55, w: [2, 3, 1], d: 'They like to Hold.' },
  { name: 'Badlanders', short: 'Badlanders', home: 22, nerve: 1.4, w: [1, 1, 1], d: 'Nobody can read them.' }
];
var STARTS = [
  { t: 15, perk: 'bread', st: 'In the thick of it', sd: 'Stuck between two big rivals, but people flock to you. +3 new fighters every turn.', tag: 'Tough spot', d: 'Great soil, stuck between two big rivals. +4 food every turn, and 2 extra Enforcers to start.', army: [6, 3, 0] },
  { t: 4, perk: 'gasoline', st: 'Slow and steady', sd: 'A quiet corner with room to grow. You start with a bigger army.', tag: 'Good first game', d: 'A quiet corner with room to grow. You start with a Rig and extra fuel.', army: [5, 1, 1] },
  { t: 25, perk: 'gas', st: 'Good first game', sd: 'Open on two sides. +3 new fighters every turn.', tag: 'Tough spot', d: 'Natural gas to burn. +3 fuel every turn, and 2 extra Enforcers to start.', army: [6, 3, 0] },
  { t: 20, perk: 'high', st: 'Defensive', sd: 'Hard to reach. +35% defence everywhere you own.', tag: 'Defensive', d: 'Hard to reach. +35% defence and +3 scrap a turn, and 2 extra Enforcers to start.', army: [6, 3, 0] },
  { t: 7, perk: 'scouts', st: 'Tactical', sd: 'Old radar crews. You read enemy tactics better in every battle.', tag: 'Tactical', d: 'Old radar crews. You read enemy tactics better in every battle. 1 extra Enforcer to start.', army: [6, 3, 0] }
];
var PERKS = {
  rush: { name: 'Full Throttle', d: 'Rush does 20% more damage' },
  hold: { name: 'Dug In', d: 'Hold does 20% more damage' },
  flank: { name: 'Back Roads', d: 'Flank does 20% more damage' },
  cheap: { name: 'Word Gets Around', d: 'Wingers cost 3 scrap, not 4' },
  equip: { name: 'Equipment Manager', d: 'Enforcers cost 7 scrap, not 10' },
  grease: { name: 'Grease Monkeys', d: 'Rigs burn no fuel between battles' },
  cellar: { name: 'Root Cellars', d: 'Winter no longer cuts your food' },
  loot: { name: 'Pickers', d: '+8 scrap for every battle you win' },
  medic: { name: 'Field Medics', d: 'Get back a third of your losses after a win' },
  siege: { name: 'Siege Crew', d: 'Enemy walls do nothing' },
  lines: { name: 'Line Changes', d: 'No penalty for using the same tactic twice in a row' },
  tongue: { name: 'Silver Tongue', d: 'Truces cost half and last 4 turns longer' },
  refine: { name: 'Backyard Refinery', d: '+3 fuel every turn' },
  home: { name: 'Home Ice', d: '+40% defence in any town with an old rink' },
  crew: { name: 'Open Tryouts', d: '+3 new fighters every turn' },
  scouts: { name: 'Long Lookouts', d: 'Read enemy tactics better in battle' }
};
var RENOWN = [6, 16, 30, 48, 70, 96, 126, 160, 200, 245];
var PACT = 13; // rivals stop fighting each other once you hold this many
var TRADES = [
  { get: [0, 0, 5], give: [0, 15, 0] }, { get: [6, 0, 0], give: [0, 15, 0] }, { get: [0, 0, 5], give: [12, 0, 0] }, { get: [0, 12, 0], give: [10, 0, 0] }
];
function trade(S, k) { var t = TRADES[k]; if (!canPay(S, 0, t.give)) return false; pay(S, 0, t.give); pay(S, 0, t.get, -1); return true; }
/* Long campaign: reaching the goal brings the Convoy over the Saskatchewan border. Win by driving it out. */
var LONG = { wait: 3, east: [12, 19, 23, 25, 7], size: [0.18, 0.25, 0.3], wave: 3, waves: 4 };
var CONVOY = { name: 'The Convoy', short: 'Convoy', home: 23, nerve: 1.2, w: [3, 2, 2], d: 'They do not make deals.' };
var HIT = 0.12, BREAK = 0.45; // damage per round, and how weak a side gets before it breaks
var QEASY = 0.5, QBOLD = 0.25;
var MID = 1; // whoever starts in the middle has neighbours on both sides, so gets stronger garrisons
var QUICK = { goal: 7, turns: 6 }; // two turns each of summer, fall and winter
var GOAL = 20, RIVAL_SCRAP = 5, BOLD = 0.25;

/* ---------- helpers ---------- */
function rnd(S) { // mulberry32, kept in the save so reloading does not reroll
  S.seed = (S.seed + 0x6D2B79F5) | 0;
  var t = Math.imul(S.seed ^ (S.seed >>> 15), 1 | S.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function ri(S, n) { return Math.floor(rnd(S) * n); }
function power(a) { return a[0] * 1 + a[1] * 3 + a[2] * 6; }
function count(a) { return a[0] + a[1] + a[2]; }
function season(S) { return SEASONS[S.quick ? (1 + Math.floor((S.turn - 1) / 2)) % 4 : Math.floor((S.turn - 1) / 3) % 4]; }
function goal(S) { return S.quick ? (S.simple ? SIMPLE.goal : QUICK.goal) : GOAL; }
function nearly(S) { return S.quick ? goal(S) - 1 : GOAL - 5; } // when a rival counts as close to winning
function year(S) { return Math.floor((S.turn - 1) / 12) + 1; }
function has(S, f, p) { return f === 0 && S.perks.indexOf(p) >= 0; }
function owned(S, f) { var r = []; S.t.forEach(function (t, i) { if (t.o === f) r.push(i); }); return r; }
function slots(i) { return TOWNS[i][4] ? 3 : 2; }
function canPay(S, f, c) { var r = S.f[f].res; return r[0] >= c[0] && r[1] >= c[1] && r[2] >= c[2]; }
function pay(S, f, c, m) { for (var k = 0; k < 3; k++) S.f[f].res[k] -= c[k] * (m || 1); }
function unitCost(S, f, u) {
  var c = UNITS[u].cost.slice();
  if (u === 0 && has(S, f, 'cheap')) c[0] = 3;
  if (u === 1 && has(S, f, 'equip')) c[0] = 7;
  return c;
}
function rally(S) { // on the ropes: the smaller you are next to the biggest gang, the more people come to help
  if (S.endless || S.quick || S.turn < 8) return false; var n = owned(S, 0).length, top = 0;
  for (var k = 1; k < S.f.length; k++) top = Math.max(top, owned(S, k).length);
  return n > 0 && n <= 4 && top >= n + 3;
}
function truce(S, a, b) { if (S.pact && a > 0 && b > 0) return true; return a >= 0 && b >= 0 && (S.truce[Math.min(a, b) + '-' + Math.max(a, b)] || 0) >= S.turn; }
function attackCost(S, f) { return season(S).atk + 5 * (S.f[f].n || 0); } // every extra attack in a turn costs more
function defBonus(S, i, attacker) {
  var t = S.t[i], b = 0;
  if (TOWNS[i][3] === 'mount') b += 0.25;
  if (t.b.indexOf('walls') >= 0 && !has(S, attacker, 'siege')) b += 0.3;
  if (has(S, t.o, 'high')) b += 0.35;
  if (t.o === 0 && rally(S)) b += 0.25;
  if (has(S, t.o, 'home') && t.b.indexOf('rink') >= 0) b += 0.4;
  return b;
}
function townYield(S, i) {
  var y = [1, 2, 0], k = KINDS[TOWNS[i][3]].y;
  if (TOWNS[i][4]) { y[0] += 2; y[1] += 1; }
  for (var n = 0; n < 3; n++) y[n] += k[n];
  S.t[i].b.forEach(function (b) { for (var n = 0; n < 3; n++) y[n] += BUILD[b].y[n]; });
  var m = season(S).food;
  if (m < 1 && has(S, S.t[i].o, 'cellar')) m = 1;
  y[1] = Math.round(y[1] * m);
  return y;
}
function upkeep(S, f) {
  var fo = 0, fu = 0;
  owned(S, f).forEach(function (i) { var a = S.t[i].a; fo += a[0] + a[1] * 2; fu += a[2]; });
  if (has(S, f, 'grease')) fu = 0;
  if (f === 5) fo = fu = 0; // the Convoy brings its own supplies
  return [0, fo, fu];
}
function income(S, f) { // net change next turn
  var g = [3, 4, 2];
  owned(S, f).forEach(function (i) { var y = townYield(S, i); for (var n = 0; n < 3; n++) g[n] += y[n]; });
  if (f > 0) g[0] += RIVAL_SCRAP * (f === 5 ? 3 : 1);
  if (f > 0) for (var n = 0; n < 3; n++) g[n] = Math.round(g[n] * (S.quick && !S.diff ? QEASY : DIFF[S.diff].inc + S.turn * DIFF[S.diff].grow));
  if (f === 0 && rally(S)) { g[0] += 6; g[1] += 4; g[2] += 2; }
  if (has(S, f, 'bread')) g[1] += 4;
  if (has(S, f, 'gas')) g[2] += 3;
  if (has(S, f, 'high')) g[0] += 3;
  if (has(S, f, 'refine')) g[2] += 3;
  var u = upkeep(S, f);
  return [g[0], g[1] - u[1], g[2] - u[2]];
}
function forecast(S, f) { S.turn++; var r = income(S, f); S.turn--; return r; } // what the next turn will really bring, season change included
function yieldNext(S, i) { S.turn++; var r = townYield(S, i); S.turn--; return r; }
function log(S, txt, i, who) { S.log.push({ t: S.turn, x: txt, i: i, w: who }); if (S.log.length > 60) S.log.shift(); }
function fname(S, f) { return f < 0 ? 'Drifters' : S.f[f].name; }

/* ---------- simple rules ----------
   Attack a few times, place your new fighters, done. No supplies, buildings or marching, and one
   kind of fighter: a town's number is how many are in it. f.pts = new fighters not placed yet. */
var SIMPLE = { goal: 8, empty: 7, home: [0, 0, 1], edge: [0, 1, 2], qinc: [0.8, 1.1, 1.4], inc: [0.7, 1.1, 1.4], hits: [1, 2, 2], start: 9, perks: ['rush', 'hold', 'flank', 'medic', 'siege', 'lines', 'scouts', 'crew'] };
function modern(S) { // simple saves from before there was one kind of fighter
  if (S && S.simple === 1) { S.simple = 2; S.t.forEach(function (t) { t.a = [power(t.a), 0, 0]; t.m = [0, 0, 0]; }); S.f.forEach(function (f) { f.pts = Math.floor((f.pts || 0) * 3); }); }
  return S;
}
function simplify(S) {
  S.simple = 2;
  if (S.quick) S.t.forEach(function (t, i) { if (QTOWNS.indexOf(i) < 0) return; if (t.o < 0) t.a = [SIMPLE.empty + ri(S, 3), 0, 0]; else if (t.o) { if (i === S.f[t.o].home) t.a[1] += SIMPLE.home[S.diff]; else t.a[0] += SIMPLE.edge[S.diff]; } });
  S.t.forEach(function (t) { t.b = []; t.a = [power(t.a), 0, 0]; });
  S.f.forEach(function (f, k) { f.res = [0, 0, 0]; f.pts = k ? 0 : SIMPLE.start; f.n = 0; if (!f.absent) S.t[f.home].b = ['walls']; });
  return S;
}
function hitsMax(S, f) { return (f ? SIMPLE.hits[S.diff] : 2) + (season(S).name === 'Winter' ? 1 : 0); }
function hitsLeft(S, f) { return Math.max(0, hitsMax(S, f) - (S.f[f].n || 0)); }
function gain(S, f) { // new fighters that arrive next turn
  var n = owned(S, f).length; if (!n) return 0;
  if (f) return 3 * (2 + n / 3) * (S.quick ? SIMPLE.qinc : SIMPLE.inc)[S.diff] * (f === 5 ? 1.5 : 1);
  return 6 + n + (rally(S) ? 6 : 0) + (has(S, 0, 'crew') ? 3 : 0) + (has(S, 0, 'bread') || has(S, 0, 'gas') ? 3 : 0);
}
function reinforce(S, f, i, n) { if (S.t[i].o !== f || n < 1 || S.f[f].pts < n) return false; S.f[f].pts -= n; S.t[i].a[0] += n; return true; }
function need(S, i, d) { return Math.max(1, Math.floor(d.p / (1.1 * (1 + defBonus(S, i, S.t[d.from].o))) - power(S.t[i].a)) + 1); } // fighters that would make a town in danger safe
function dangers(S) { // your towns a rival could take right now: { town: { from, p } }
  var r = {}; owned(S, 0).forEach(function (i) { MAP.nb[i].forEach(function (j) {
    var o = S.t[j].o; if (o < 1 || truce(S, 0, o) || power(S.t[j].a) < 3) return; var q = odds(S, j, i, S.t[j].a);
    if (q >= 1.1 && (!r[i] || q > r[i].q)) r[i] = { from: j, p: power(S.t[j].a), q: q };
  }); }); return r;
}
function striker(S, i) { var a = ready(S, i); if (count(a) && count(a) === count(S.t[i].a)) { for (var u = 0; u < 3; u++) if (a[u]) { a[u]--; break; } } return a; } // everyone but one
function chances(S) { // towns you could take right now: { town: { from, q } }
  var r = {}; if (!hitsLeft(S, 0)) return r;
  owned(S, 0).forEach(function (i) { var a = striker(S, i); if (!count(a)) return; MAP.nb[i].forEach(function (j) {
    if (S.t[j].o === 0 || truce(S, 0, S.t[j].o)) return; var q = odds(S, i, j, a); if (q >= 1.2 && (!r[j] || q > r[j].q)) r[j] = { from: i, q: q, p: power(a) };
  }); }); return r;
}
function placeAll(S) { // spend everything for the player: help towns in danger first, then back the strongest army
  var g = 0, r = {}; while (S.f[0].pts >= 1 && g++ < 99) {
    var d = dangers(S), at = -1, top = -1, mine = owned(S, 0), fr = mine.filter(function (i) { return frontier(S, 0, i); });
    (fr.length ? fr : mine).forEach(function (i) { var v = d[i] ? 1000 + d[i].q * 10 + (S.f[0].home === i ? 5 : 0) : power(S.t[i].a); if (v > top) { top = v; at = i; } });
    var n = Math.min(3, S.f[0].pts); if (!reinforce(S, 0, at, n)) break; r[at] = (r[at] || 0) + n;
  } return r;
}
function simplePlace(S, f, fronts) { // a rival spends its reinforcements
  var F = S.f[f], g = 0;
  while (F.pts >= 1 && g++ < 60) { if (!reinforce(S, f, fronts[g % 3 === 2 && fronts[1] !== undefined ? 1 : 0], Math.min(3, F.pts))) break; }
}

/* ---------- new campaign ---------- */
function newGame(startIdx, diff, seed, long, simple) {
  board(null);
  var st = STARTS[startIdx], D = DIFF[diff];
  var S = { v: 1, seed: seed | 0, turn: 1, diff: diff, start: startIdx, perks: [st.perk], renown: 0, tier: 0, offer: null, event: null,
    seen: [], truce: {}, log: [], over: null, endless: false, stats: { won: 0, lost: 0, taken: 0 }, f: [], t: [] };
  S.f.push({ name: 'You', short: 'You', home: st.t, res: [20 + D.bonus, 16 + D.bonus, 8], alive: true });
  RIVALS.slice(0, 4).forEach(function (r) { S.f.push({ name: r.name, short: r.short, home: r.home, res: [16, 14, 6], alive: true }); });
  TOWNS.forEach(function (t, i) {
    var n = 7 + ri(S, 5) + (t[4] ? 4 : 0) ;
    S.t.push({ o: -1, a: [n, t[4] ? 3 : 1, 0], m: [0, 0, 0], r: 0, b: [] });
  });
  S.f.forEach(function (f, k) {
    var t = S.t[f.home];
    t.o = k; t.b = k ? ['rink', 'walls'] : ['rink'];
    t.a = k ? [6 + D.start, 3, 0] : st.army.slice();
  });
  if (st.perk === 'gasoline') S.f[0].res[2] += 8;
  MAP.nb[st.t].forEach(function (j) { if (S.t[j].o < 0) S.t[j].a = [TOWNS[j][4] ? 6 : 4, 0, 0]; });
  if (long) S.long = 1;
  return simple ? simplify(S) : S;
}

/* Quick game: 12 towns, two rivals, 8 turns. Who you face and where everyone starts changes each time. */
function newQuick(diff, seed, simple) {
  var S = newGame(1, diff, seed), D = DIFF[diff], spots = [[10, 8, 11], [15, 16, 17], [21, 20, 22]], foes = [1, 2, 3, 4], k;
  S.quick = 1; S.perks = []; board(S);
  foes.splice(ri(S, 4), 1); foes.splice(ri(S, 3), 1);
  S.t.forEach(function (t, i) { t.o = -1; t.b = []; t.a = QTOWNS.indexOf(i) >= 0 ? [4 + ri(S, 2), 0, 0] : [0, 0, 0]; });
  S.f.forEach(function (f, n) {
    if (n && foes.indexOf(n) < 0) { f.alive = false; f.absent = 1; f.home = -1; return; }
    var s = spots.splice(ri(S, spots.length), 1)[0], mid = s[0] === 15; f.home = s[0]; f.res = n ? [16, 16, 8] : [24 + D.bonus, 16 + D.bonus, 10];
    s.forEach(function (i, j) { S.t[i].o = n; S.t[i].a = j ? [3, mid ? MID : 0, 0] : [n ? 5 + (diff ? D.start : -2) : 5, 2, n ? 0 : 1]; if (!j) S.t[i].b = n ? ['rink', 'walls'] : ['rink']; });
  });
  return simple ? simplify(S) : S;
}
function timeUp(S) { // most towns wins, then the stronger army
  var r = S.f.map(function (f, k) { return { k: k, n: owned(S, k).length, p: factionPower(S, k) }; }).filter(function (x) { return !S.f[x.k].absent; }).sort(function (a, b) { return b.n - a.n || b.p - a.p || a.k - b.k; });
  var tied = r[1].n === r[0].n;
  S.over = { win: r[0].k === 0, why: 'Time is up. ' + r.map(function (x) { return (x.k ? S.f[x.k].name : 'You') + ' ' + x.n; }).join(', ') + '.' + (tied ? ' It is level on towns, so ' + (r[0].k ? 'the ' + S.f[r[0].k].name + ' win' : 'you win') + ' with the stronger army.' : '') };
}

/* ---------- actions ---------- */
function recruitCap(i) { return TOWNS[i][4] ? 6 : 4; }
function canRecruit(S, f, i, u) {
  var t = S.t[i];
  if (UNITS[u].need && t.b.indexOf(UNITS[u].need) < 0) return 'Needs ' + (u === 1 ? 'an old rink' : 'a garage') + ' here';
  if (t.r >= recruitCap(i)) return 'No more recruits here this turn';
  if (!canPay(S, f, unitCost(S, f, u))) return 'Not enough supplies';
  return '';
}
function recruit(S, f, i, u) {
  if (canRecruit(S, f, i, u)) return false;
  pay(S, f, unitCost(S, f, u)); var t = S.t[i];
  t.a[u]++; t.m[u]++; t.r++; return true;
}
function canBuild(S, f, i, b) {
  var t = S.t[i];
  if (t.b.length >= slots(i)) return 'No room left here';
  if ((b === 'walls' || b === 'rink' || b === 'garage') && t.b.indexOf(b) >= 0) return 'Already built';
  if (!canPay(S, f, BUILD[b].cost)) return 'Not enough supplies';
  return '';
}
function build(S, f, i, b) {
  if (canBuild(S, f, i, b)) return false;
  pay(S, f, BUILD[b].cost); S.t[i].b.push(b); return true;
}
function ready(S, i) { var t = S.t[i]; return [0, 1, 2].map(function (k) { return Math.max(0, t.a[k] - t.m[k]); }); }
function move(S, from, to, army) {
  for (var k = 0; k < 3; k++) { S.t[from].a[k] -= army[k]; S.t[to].a[k] += army[k]; S.t[to].m[k] += army[k]; }
}
function canAttack(S, f, to) {
  if (truce(S, f, S.t[to].o)) return 'You have a truce';
  if (S.simple) return hitsLeft(S, f) ? '' : 'No attacks left this turn';
  if (S.f[f].res[2] < attackCost(S, f)) return 'Not enough fuel';
  return '';
}
function odds(S, from, to, army) { // rough strength ratio
  var d = power(S.t[to].a) * (1 + defBonus(S, to, S.t[from].o));
  return d ? power(army) / d : 99;
}

/* ---------- battle ---------- */
function startBattle(S, from, to, army) {
  var f = S.t[from].o; if (!S.simple) S.f[f].res[2] -= attackCost(S, f); S.f[f].n = (S.f[f].n || 0) + 1;
  for (var k = 0; k < 3; k++) S.t[from].a[k] -= army[k];
  var B = { from: from, to: to, att: f, def: S.t[to].o, a: [army.slice(), S.t[to].a.slice()], hurt: [0, 0], round: 1, max: 5,
    last: [-1, -1], rattled: [0, 0], duel: false, bonus: defBonus(S, to, f), done: null, log: [], read: null };
  B.start = [power(B.a[0]), power(B.a[1])]; B.orig = [B.a[0].slice(), B.a[1].slice()];
  if (!B.start[1]) finish(S, B, 'att'); else rollRead(S, B);
  return B;
}
function foeSide(B) { return B.att === 0 ? 1 : 0; } // the side the computer plays against you
function rollRead(S, B) {
  var side = foeSide(B), f = side ? B.def : B.att;
  var w = f > 0 ? RIVALS[f - 1].w : [2, 2, 1];
  var v = w.map(function (x, k) { var r = 0.25 + rnd(S) * 1.6; return x * r * r * (B.last[side] === k ? 0.6 : 1); });
  if ((B.att === 0 || B.def === 0) && has(S, 0, 'scouts')) v = v.map(function (x) { return x * x; });
  var s = v[0] + v[1] + v[2];
  B.read = v.map(function (x) { return x / s; });
}
function pick(S, w) { var r = rnd(S); return r < w[0] ? 0 : r < w[0] + w[1] ? 1 : 2; }
function tacticMult(S, B, side, t) { // everything except the matchup
  var a = B.a[side], p = power(a), f = side ? B.def : B.att, m = 1;
  if (S.simple) m += 0.1; else if (p) { var u = [2, 1, 0][t]; m += 0.3 * (a[u] * UNITS[u].pow) / p; }
  if (B.last[side] === t && !has(S, f, 'lines')) m *= 0.8;
  if (has(S, f, ['rush', 'hold', 'flank'][t])) m *= 1.2;
  if (B.rattled[side]) m *= 0.75;
  return m;
}
function hit(B, side, dmg) { // cheapest units fall first
  B.hurt[side] += dmg; var lost = [0, 0, 0], a = B.a[side];
  for (var k = 0; k < 3; k++) while (a[k] > 0 && B.hurt[side] >= UNITS[k].pow) { a[k]--; lost[k]++; B.hurt[side] -= UNITS[k].pow; }
  if (!count(a)) B.hurt[side] = 0;
  return lost;
}
function fight(S, B, my) { // my = tactic for the human (or side 0 when no human is involved)
  var foe = foeSide(B), me = 1 - foe, t = [0, 0];
  t[foe] = pick(S, B.read); t[me] = my;
  var dmg = [0, 0], won = -1;
  [0, 1].forEach(function (s) {
    var o = 1 - s, m = TACTICS[t[s]].beats === t[o] ? 1.5 : TACTICS[t[o]].beats === t[s] ? 0.65 : 1;
    if (m > 1) won = s;
    dmg[s] = power(B.a[s]) * HIT * (0.85 + rnd(S) * 0.3) * m * tacticMult(S, B, s, t[s]) / (s === 0 ? 1 + B.bonus : 1);
  });
  var res = { t: t, won: won, lost: [hit(B, 0, dmg[1]), hit(B, 1, dmg[0])] };
  B.last = t; B.log.push(res); B.round++;
  var pa = power(B.a[0]) / B.start[0], pd = power(B.a[1]) / B.start[1];
  if (pd <= BREAK && pa >= pd && power(B.a[0]) > 0) finish(S, B, 'att');
  else if (pa <= BREAK) finish(S, B, 'def');
  else if (B.round > B.max) finish(S, B, 'def');
  else rollRead(S, B);
  return res;
}
function duelOdds(B, side) { var d = B.a[side][1] - B.a[1 - side][1]; return Math.max(0.35, Math.min(0.7, 0.5 + 0.05 * d)); }
function duel(S, B, side) { // "drop the gloves"
  B.duel = true; var win = rnd(S) < duelOdds(B, side), loser = win ? 1 - side : side;
  B.rattled[loser] = 1;
  var lost = hit(B, loser, power(B.a[loser]) * 0.15);
  if (!count(B.a[loser])) finish(S, B, loser ? 'att' : 'def');
  return { win: win, lost: lost };
}
function retreat(S, B) { hit(B, 0, power(B.a[0]) * 0.12); finish(S, B, 'def'); B.fled = true; }
function finish(S, B, who) {
  B.done = who; var T = S.t[B.to], F = S.t[B.from], k, w = who === 'att' ? 0 : 1, wf = w ? B.def : B.att;
  if (has(S, wf, 'medic')) for (k = 0; k < 3; k++) B.a[w][k] += Math.round((B.orig[w][k] - B.a[w][k]) / 3);
  if (has(S, wf, 'loot') && B.start[1]) S.f[0].res[0] += 8;
  if (who === 'att') {
    if (T.b.length && rnd(S) < 0.35) { var g = T.b.splice(ri(S, T.b.length), 1)[0]; B.wrecked = BUILD[g].name; }
    T.o = B.att; T.a = B.a[0].slice(); T.m = B.a[0].slice(); T.r = 99;
    if (B.att === 0) { S.stats.taken++; gainRenown(S, B.def < 0 ? 2 : 4); }
    if (B.def >= 0) {
      if (B.to === S.f[B.def].home && S.simple) { S.f[B.att].pts += 6; B.boost = 6; }
      else if (B.to === S.f[B.def].home) {
        var loot = S.f[B.def].res.map(function (x) { return Math.floor(Math.max(0, x) / 2); });
        for (k = 0; k < 3; k++) { S.f[B.att].res[k] += loot[k]; S.f[B.def].res[k] -= loot[k]; }
        B.loot = loot;
      }
      if (!owned(S, B.def).length) { S.f[B.def].alive = false; B.killed = B.def; log(S, fname(S, B.def) + (B.def ? ' are finished' : ' lost everything'), B.to, B.att); if (B.att === 0) gainRenown(S, 6); }
    }
    log(S, fname(S, B.att) + ' took ' + TOWNS[B.to][0] + (B.def >= 0 ? ' from ' + (B.def ? fname(S, B.def) : 'you') : ''), B.to, B.att);
  } else {
    T.a = B.a[1].slice(); for (k = 0; k < 3; k++) { T.m[k] = Math.min(T.m[k], T.a[k]); F.a[k] += B.a[0][k]; F.m[k] += B.a[0][k]; }
    if (B.def === 0) gainRenown(S, 2);
    if (B.def >= 0) log(S, (B.def ? fname(S, B.def) : 'You') + ' held ' + TOWNS[B.to][0] + ' against ' + (B.att ? fname(S, B.att) : 'you'), B.to, B.def);
  }
  if (B.att === 0 || B.def === 0) S.stats[wf === 0 ? 'won' : 'lost']++;
  checkOver(S);
}
function auto(S, B) {
  while (!B.done) {
    var human = B.att === 0 || B.def === 0;
    fight(S, B, human ? bestTactic(S, B, 1 - foeSide(B)) : ri(S, 3));
  }
  return B;
}
function tacticScore(S, B, side, t) {
  var s = 0, r = 0; // expected damage dealt against damage taken
  B.read.forEach(function (p, o) { var w = TACTICS[t].beats === o, l = TACTICS[o].beats === t; s += p * (w ? 1.5 : l ? 0.65 : 1); r += p * (l ? 1.5 : w ? 0.65 : 1); });
  return s * tacticMult(S, B, side, t) / r;
}
function bestTactic(S, B, side) { var b = 0; for (var t = 1; t < 3; t++) if (tacticScore(S, B, side, t) > tacticScore(S, B, side, b)) b = t; return b; }

/* ---------- renown ---------- */
function gainRenown(S, n) { S.renown += n; }
function makeOffer(S) { // call when it is safe to interrupt the player
  if (S.offer || S.tier >= RENOWN.length || S.renown < RENOWN[S.tier]) return S.offer;
  var pool = Object.keys(PERKS).filter(function (p) { return S.perks.indexOf(p) < 0 && (S.simple ? SIMPLE.perks.indexOf(p) >= 0 : p !== 'crew'); }), o = [];
  while (o.length < 3 && pool.length) o.push(pool.splice(ri(S, pool.length), 1)[0]);
  S.offer = o.length ? o : null; if (!o.length) S.tier = RENOWN.length;
  return S.offer;
}
function takePerk(S, p) { S.perks.push(p); S.offer = null; S.tier++; }

/* ---------- truces ---------- */
function truceTerms(S, r) {
  var c = 12 + 2 * owned(S, 0).length, half = has(S, 0, 'tongue');
  if (S.simple) return { cost: 6, turns: 5 };
  return { cost: half ? Math.ceil(c / 2) : c, turns: half ? 10 : 6 };
}
function truceBlock(S, r) {
  var T = truceTerms(S, r), until = S.truce['0-' + r] || 0;
  if (!S.f[r].alive) return 'Wiped out';
  if (S.practice) return 'Not in the practice game';
  if (r === 5) return 'No truce with them';
  if (owned(S, r).length >= nearly(S)) return 'They are winning. No deal.';
  if (until >= S.turn) return 'Truce for ' + (until - S.turn + 1) + ' more turn' + (until > S.turn ? 's' : '');
  if (until && S.turn - until < 5) return 'Not ready to talk again yet';
  if (owned(S, 0).length >= 13) return 'You are too big to trust now';
  if (S.simple) return S.f[0].pts < T.cost ? 'Costs ' + T.cost + ' new fighters' : '';
  if (S.f[0].res[0] < T.cost) return 'Needs ' + T.cost + ' scrap';
  return '';
}
function buyTruce(S, r) { if (truceBlock(S, r)) return false; var T = truceTerms(S, r); if (S.simple) S.f[0].pts -= T.cost; else S.f[0].res[0] -= T.cost; S.truce['0-' + r] = S.turn + T.turns - 1; return true; }
function factionPower(S, f) { return owned(S, f).reduce(function (s, i) { return s + power(S.t[i].a); }, 0); }

/* ---------- turn flow ---------- */
function collect(S, f) {
  if (S.simple) {
    var g = gain(S, f), w = Math.floor(g); S.f[f].pts = (S.f[f].pts || 0) + w + (rnd(S) < g - w ? 1 : 0); S.f[f].n = 0;
    owned(S, f).forEach(function (i) { S.t[i].m = [0, 0, 0]; S.t[i].r = 0; }); return [];
  }
  var inc = income(S, f), r = S.f[f].res, notes = [], k; S.f[f].n = 0;
  for (k = 0; k < 3; k++) r[k] += inc[k];
  if (r[1] < 0) {
    var gone = Math.ceil(-r[1] / 2), list = owned(S, f), n = 0; r[1] = 0;
    for (var g = 0; g < 200 && gone > 0; g++) {
      var i = list[ri(S, list.length)]; if (i === undefined) break;
      var u = S.t[i].a[0] ? 0 : S.t[i].a[1] ? 1 : -1; if (u < 0) continue;
      S.t[i].a[u]--; gone--; n++;
    }
    if (n) notes.push(n + (n > 1 ? ' fighters' : ' fighter') + ' left because there was no food');
  }
  if (r[2] < 0) {
    var rigs = Math.ceil(-r[2] / 3), m = 0; r[2] = 0;
    owned(S, f).forEach(function (i) { while (rigs > 0 && S.t[i].a[2]) { S.t[i].a[2]--; rigs--; m++; } });
    if (m) notes.push(m + (m > 1 ? ' rigs were' : ' rig was') + ' abandoned with an empty tank');
  }
  owned(S, f).forEach(function (i) { S.t[i].m = [0, 0, 0]; S.t[i].r = 0; });
  return notes;
}
function checkOver(S) {
  if (S.over) return;
  if (!owned(S, 0).length) { S.over = { win: false, why: 'Your last town is gone.' }; return; }
  if (S.endless) return;
  var many = owned(S, 0).length >= goal(S), alone = S.f.every(function (f, k) { return !k || !f.alive; });
  if (S.long && !S.landed) { if ((many || alone) && !S.landAt) S.landAt = S.turn + LONG.wait - 1; many = alone = false; }
  if (S.landed) { if (many && !S.f[5].alive) { S.over = { win: true, why: 'The Convoy is gone, and you hold the province from the mountains to the border.' }; return; } many = alone = false; }
  if (many) { S.over = { win: true, why: 'You hold ' + goal(S) + ' towns. ' + (S.quick ? 'Central Alberta' : 'Alberta') + ' answers to you.' }; return; }
  if (alone) { S.over = { win: true, why: 'Every rival is gone.' }; return; }
  for (var k = 1; k < S.f.length; k++) if (owned(S, k).length >= goal(S)) S.over = { win: false, why: S.f[k].name + ' hold ' + goal(S) + ' towns. ' + (S.quick ? 'That settles it.' : 'The province is theirs.') };
}
function convoyArmy(p) { p = Math.round(p); var r = Math.floor(p * 0.3 / 6), e = Math.floor((p - r * 6) * 0.6 / 3); return [p - r * 6 - e * 3, e, r]; }
function convoySize(S) { return Math.max(14, factionPower(S, 0) * LONG.size[S.diff]); }
function land(S) { // the Convoy hits the eastern border towns; a strong garrison can turn it back
  var size = convoySize(S), res = { took: [], held: [] };
  S.f.push({ name: CONVOY.name, short: CONVOY.short, home: CONVOY.home, res: [50, 60, 40], alive: true, n: 0 });
  S.landed = S.turn; S.pact = true;
  LONG.east.map(function (i) { return [S.t[i].o === 5 ? 0 : power(S.t[i].a) * (1 + defBonus(S, i, 5)), i]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 4).forEach(function (x, n) {
    var i = x[1], t = S.t[i], was = t.o;
    if (n && x[0] > size) { t.a = t.a.map(function (v) { return Math.ceil(v * 0.7); }); t.m = [0, 0, 0]; res.held.push(i); return; }
    var back = MAP.nb[i].filter(function (j) { return S.t[j].o === was && was >= 0 && LONG.east.indexOf(j) < 0; })[0];
    if (back !== undefined) for (var k = 0; k < 3; k++) S.t[back].a[k] += t.a[k]; // the garrison falls back
    t.o = 5; t.a = convoyArmy(size); t.m = [0, 0, 0]; res.took.push(i);
    if (was > 0 && !owned(S, was).length) S.f[was].alive = false;
  });
  S.f[5].home = res.took[0];
  log(S, 'The Convoy crossed the border', S.f[5].home, 5); checkOver(S);
  return res;
}
function menace(S) { // the rival best placed to take one of your towns right now, so a threat means something
  var b = null; if (S.turn < (S.quick ? 2 : DIFF[S.diff].grace)) return null;
  for (var f = 1; f < S.f.length; f++) if (S.f[f].alive && !truce(S, 0, f)) owned(S, f).forEach(function (i) {
    MAP.nb[i].forEach(function (j) { if (S.t[j].o !== 0 || power(S.t[i].a) < 6) return; var q = odds(S, i, j, S.t[i].a); if (q >= 1.3 && (!b || q > b.q)) b = { f: f, i: j, q: q }; });
  });
  return b;
}
function sue(S) { // a beaten-down neighbour offers scrap for a truce
  if (S.simple || S.pact || S.endless || S.quick || S.turn < 8 || owned(S, 0).length >= PACT || S.turn - (S.sued || 0) < 5) return null;
  for (var f = 1; f < S.f.length; f++) {
    var n = Math.min(14, S.f[f].res[0]);
    if (f === 5 || !S.f[f].alive || truce(S, 0, f) || n < 5 || owned(S, f).length > 3 || factionPower(S, f) > factionPower(S, 0) * 0.5) continue;
    if (!owned(S, f).some(function (i) { return MAP.nb[i].some(function (j) { return S.t[j].o === 0; }); })) continue;
    S.sued = S.turn; return { f: f, n: n };
  }
  return null;
}
function answerPlea(S, yes) { var p = S.plea; S.plea = null; if (yes && S.f[p.f].alive) { S.f[p.f].res[0] -= p.n; S.f[0].res[0] += p.n; S.truce['0-' + p.f] = S.turn + 5; } return p; }
function frontier(S, f, i) { return MAP.nb[i].some(function (j) { return S.t[j].o !== f; }); }
function threat(S, f, i) { return MAP.nb[i].reduce(function (s, j) { var o = S.t[j].o; return o >= 0 && o !== f && !truce(S, f, o) ? Math.max(s, power(S.t[j].a)) : s; }, 0); }

/* One rival's turn. A generator, so the screen can stop for battles against the player. */
function* aiTurn(S, f) {
  var P = f ? RIVALS[f - 1] : { nerve: 1.4 }, D = DIFF[S.diff], r = S.f[f].res, i, k, mine;
  collect(S, f);
  mine = owned(S, f); if (!mine.length) return;
  // build
  for (var n = 0; n < 2 && !S.simple; n++) {
    var inc = income(S, f), spots = mine.filter(function (i) { return S.t[i].b.length < slots(i); });
    if (!spots.length || r[0] < 12) break;
    i = spots[ri(S, spots.length)]; var fr = threat(S, f, i) > 0, b;
    if (inc[1] < 4) b = 'farm'; else if (inc[2] < 3) b = 'still';
    else if (fr && !mine.some(function (j) { return S.t[j].b.indexOf('garage') >= 0; }) && S.turn > 6) b = 'garage';
    else if (fr && rnd(S) < 0.35) b = rnd(S) < 0.6 ? 'walls' : 'rink'; else b = rnd(S) < 0.6 ? 'scrap' : 'farm';
    build(S, f, i, b);
  }
  // recruit where it is most dangerous
  var fronts = mine.filter(function (i) { return frontier(S, f, i); }).sort(function (a, b) { return (threat(S, f, b) - power(S.t[b].a) * 0.5) - (threat(S, f, a) - power(S.t[a].a) * 0.5); });
  if (!fronts.length) fronts = mine;
  if (S.simple) simplePlace(S, f, fronts);
  for (var g = 0; g < 40 && !S.simple; g++) {
    var net = income(S, f), stock = r[1] + net[1] * 3; if (stock < 4) break;
    var did = false;
    for (k = 0; k < fronts.length && !did; k++) for (var u = 2; u >= 0 && !did; u--) {
      if (u === 2 && net[2] < 2) continue;
      did = recruit(S, f, fronts[k], u);
    }
    if (!did) break;
  }
  // attack
  for (var tries = 0; tries < (S.simple ? hitsMax(S, f) : f ? 1 + (S.diff > 1 || S.turn > 24 || S.quick && S.turn > 2 ? 1 : 0) : 2) && !S.over; tries++) {
    if (!S.simple && r[2] < attackCost(S, f)) break;
    var best = null;
    owned(S, f).forEach(function (i) {
      var army = ready(S, i), here = power(S.t[i].a), stay = here - power(army), want = Math.max(threat(S, f, i) * 0.4, i === S.f[f].home ? 5 : 1);
      for (var u = 0; u < 3; u++) while (army[u] > 0 && stay < want) { army[u]--; stay += UNITS[u].pow; } // leave someone home
      if (power(army) < 3) return;
      MAP.nb[i].forEach(function (j) {
        var o = S.t[j].o; if (o === f || truce(S, f, o)) return;
        var q = odds(S, i, j, army), need = P.nerve + (o === 0 ? D.hate : o < 0 ? -(S.quick && !S.diff ? QBOLD : BOLD) : 0);
        if (f && o >= 0 && owned(S, o).length >= 12) need -= 0.2;
        if (f && o === 0 && S.pact) need -= 0.15;
        if (o === 0 && S.turn < (S.quick ? 2 : D.grace)) return;
        if (o >= 0 && S.turn < 5 && !S.quick) need += 0.6;
        if (q < need) return;
        var v = (TOWNS[j][4] ? 5 : 3) + (o >= 0 ? 2 : 0) + (o >= 0 && S.f[o].home === j ? 3 : 0) + Math.min(q, 3) + rnd(S) * 2;
        if (!best || v > best.v) best = { v: v, i: i, j: j, a: army };
      });
    });
    if (!best) break;
    var B = startBattle(S, best.i, best.j, best.a);
    if (B.def === 0 && !B.done) yield { type: 'battle', B: B }; else auto(S, B);
    if (B.done === 'att' && B.def !== 0) yield { type: 'took', i: best.j, f: f, from: B.def };
    if (B.done === 'att' && B.def === 0 && !B.start[1]) yield { type: 'took', i: best.j, f: f, from: 0 };
    if (!B.done) auto(S, B);
  }
  marchIdle(S, f);
}
function idle(S, f) { return owned(S, f).filter(function (i) { return !frontier(S, f, i) && count(ready(S, i)); }); }
function marchIdle(S, f) { // one step toward the nearest border town
  idle(S, f).forEach(function (i) {
    var a = S.simple ? striker(S, i) : ready(S, i); if (!count(a)) return;
    var seen = {}, q = [[i, -1]]; seen[i] = 1;
    while (q.length) {
      var c = q.shift();
      if (c[1] >= 0 && frontier(S, f, c[0])) { move(S, i, S.simple ? c[0] : c[1], a); return; }
      MAP.nb[c[0]].forEach(function (j) { if (!seen[j] && S.t[j].o === f) { seen[j] = 1; q.push([j, c[1] < 0 ? j : c[1]]); } });
    }
  });
}
/* Practice game: the real rules on a small, rigged board. One weak rival, no surprises, nothing saved. */
function newPractice(seed) {
  var S = newGame(1, 0, seed); S.practice = 1; S.endless = true; S.coach = {};
  S.f.forEach(function (f, k) { if (k > 1) { f.alive = false; S.t[f.home].o = -1; S.t[f.home].b = []; S.t[f.home].a = [14, 3, 0]; } });
  S.f[0].res = [30, 40, 24]; S.t[4].a = [5, 1, 1];
  [0, 2, 9].forEach(function (i) { S.t[i].a = [4, 0, 0]; });
  S.t[5].a = [6, 1, 0]; S.t[10].a = [7, 1, 0]; // Slave Lake, then Edmonton
  return S;
}
function* practiceTurn(S) {
  yield { type: 'turn', f: 1 };
  if (S.f[1].alive && S.t[5].o === 0 && !S.coach.d) { // the one attack, on cue
    S.coach.d = 1; S.f[1].res[2] = 50; S.t[10].a = [7, 1, 0]; S.t[10].m = [0, 0, 0]; var B = startBattle(S, 10, 5, [5, 0, 0]);
    if (B.done) yield { type: 'took', i: 5, f: 1, from: 0 }; else { yield { type: 'battle', B: B }; auto(S, B); }
  }
  S.turn++; yield { type: 'dawn', notes: collect(S, 0), season: false, threat: null };
}
function* endTurn(S) {
  board(S);
  if (S.practice) { yield* practiceTurn(S); return; }
  if (S.simple) marchIdle(S, 0); // quiet towns send their people to the front by themselves
  if (!S.pact && !S.endless && S.diff && owned(S, 0).length >= PACT && S.f.filter(function (f, k) { return k && f.alive; }).length > 1) { S.pact = true; yield { type: 'pact' }; }
  if (S.landAt && !S.landed && S.turn >= S.landAt) yield { type: 'land', r: land(S) };
  else if (S.landed && S.f[5].alive && (S.turn - S.landed) % LONG.wave === 0 && (S.turn - S.landed) / LONG.wave <= LONG.waves) {
    var c = owned(S, 5).sort(function (a, b) { return LONG.east.indexOf(b) - LONG.east.indexOf(a) || power(S.t[b].a) - power(S.t[a].a); })[0], more = convoyArmy(convoySize(S) * 0.6);
    for (var u = 0; u < 3; u++) S.t[c].a[u] += more[u];
    yield { type: 'wave', i: c };
  }
  for (var f = 1; f < S.f.length; f++) if (S.f[f].alive && !S.over) { yield { type: 'turn', f: f }; yield* aiTurn(S, f); }
  if (S.over) return;
  for (var w = 1; w < S.f.length; w++) if (owned(S, w).length >= nearly(S) && truce(S, 0, w)) S.truce['0-' + w] = S.turn - 1; // nobody honours a truce when the end is in sight
  // drifters slowly regroup
  S.t.forEach(function (t) { if (t.o < 0 && S.turn % 4 === 0 && power(t.a) < 12) t.a[0]++; });
  if (S.quick && !S.endless && S.turn >= QUICK.turns) { timeUp(S); return; }
  var before = season(S); S.turn++;
  var notes = collect(S, 0);
  if (!S.plea && rnd(S) < 0.3) S.plea = sue(S);
  yield { type: 'dawn', notes: notes, season: season(S) !== before, threat: rnd(S) < 0.4 ? menace(S) : null };
  if (!S.quick && S.turn > 2 && rnd(S) < (S.simple ? 0.3 : 0.45)) {
    var pool = EVENTS.map(function (e, k) { return k; }).filter(function (k) { return !!EVENTS[k].s === !!S.simple && S.seen.indexOf(k) < 0 && (!EVENTS[k].when || EVENTS[k].when(S)); });
    if (!pool.length) { S.seen = []; } else { S.event = pool[ri(S, pool.length)]; S.seen.push(S.event); }
  }
}

/* ---------- events ---------- */
function give(S, a, b, c) { var r = S.f[0].res; r[0] = Math.max(0, r[0] + a); r[1] = Math.max(0, r[1] + b); r[2] = Math.max(0, r[2] + c); }
function best(S) { return owned(S, 0).sort(function (a, b) { return power(S.t[b].a) - power(S.t[a].a); })[0]; }
function troops(S, u, n) { var i = best(S); S.t[i].a[u] = Math.max(0, S.t[i].a[u] + n); return TOWNS[i][0]; }
function isWinter(S) { return season(S).name === 'Winter'; }
var EVENTS = [
  { n: 'A long line of headlights', x: 'Forty people in school buses ask to stay. They are hungry, and a few of them can fight.', c: [
    { l: 'Take them in', d: '−10 food, +4 Wingers', need: [0, 10, 0], go: function (S) { give(S, 0, -10, 0); return 'They settle in ' + troops(S, 0, 4) + ' and start asking who is in charge.'; } },
    { l: 'Trade, then send them on', d: '−4 food, +8 scrap', need: [0, 4, 0], go: function (S) { give(S, 8, -4, 0); return 'A fair deal. One kid waves from the back window.'; } },
    { l: 'Turn them away', d: 'Nothing changes', go: function () { return 'The headlights go on down the highway.'; } }] },
  { n: 'The Zamboni', x: 'Under a collapsed arena roof sits a Zamboni. It starts on the first try, as they always did.', c: [
    { l: 'Bolt armour on it', d: '−8 scrap, +1 Rig', need: [8, 0, 0], go: function (S) { give(S, -8, 0, 0); return 'It does nine kilometres an hour and fears nothing. It is parked in ' + troops(S, 2, 1) + '.'; } },
    { l: 'Strip it for parts', d: '+12 scrap', go: function (S) { give(S, 12, 0, 0); return 'The crew does it quietly, hats off.'; } },
    { l: 'Flood the rink', d: '+3 renown', go: function (S) { gainRenown(S, 3); return 'People walk in from two towns over just to skate. They will remember who did it.'; } }] },
  { n: 'Bad water', x: 'The well is making people sick.', c: [
    { l: 'Truck in clean water', d: '−4 fuel', need: [0, 0, 4], go: function (S) { give(S, 0, 0, -4); return 'Everyone is on their feet in a week.'; } },
    { l: 'Dig a new well', d: '−9 scrap', need: [9, 0, 0], go: function (S) { give(S, -9, 0, 0); return 'Cold, clear and yours.'; } },
    { l: 'Boil it and hope', d: 'Lose 3 Wingers', go: function (S) { return 'Hope was not enough in ' + troops(S, 0, -3) + '.'; } }] },
  { n: 'Tanker on its side', x: 'A fuel tanker lies in the ditch, still half full. Tire tracks say you are not the first to notice.', c: [
    { l: 'Grab it now', d: '70%: +9 fuel. 30%: lose 3 Wingers', go: function (S) { if (rnd(S) < 0.7) { give(S, 0, 0, 9); return 'You siphon it dry and are gone before dark.'; } return 'It was bait. ' + troops(S, 0, -3) + ' sends out a burial party.'; } },
    { l: 'Take a little and go', d: '+4 fuel', go: function (S) { give(S, 0, 0, 4); return 'Two barrels, no trouble.'; } }] },
  { n: 'Shinny on the slough', x: 'A rival patrol is playing shinny on a frozen slough. They are one skater short, and they have seen you.', when: isWinter, c: [
    { l: 'Lace up and play', d: '50%: +5 renown. 50%: +1 renown', go: function (S) { if (rnd(S) < 0.5) { gainRenown(S, 5); return 'You score the winner. By spring the story has you scoring six.'; } gainRenown(S, 1); return 'You lose badly, but they share their soup.'; } },
    { l: 'Take their trucks while they play', d: '+7 fuel, −2 renown', go: function (S) { give(S, 0, 0, 7); S.renown = Math.max(0, S.renown - 2); return 'It works perfectly. Nobody on your side brags about it.'; } }] },
  { n: 'Grasshoppers', x: 'The sky goes brown and the crop starts to disappear.', when: function (S) { return !isWinter(S); }, c: [
    { l: 'Burn the field edges', d: '−4 fuel', need: [0, 0, 4], go: function (S) { give(S, 0, 0, -4); return 'The smoke turns them. Most of the crop is saved.'; } },
    { l: 'Harvest what you can', d: '−7 food', go: function (S) { give(S, 0, -7, 0); return 'Every hand in town works through the night.'; } }] },
  { n: 'The mechanic', x: 'She walks in with a wrench and a price. She says she can make anything run.', c: [
    { l: 'Hire her', d: '−14 scrap, +1 Rig, +3 fuel', need: [14, 0, 0], go: function (S) { give(S, -14, 0, 3); return 'Two days later something loud rolls into ' + troops(S, 2, 1) + '.'; } },
    { l: 'Feed her and pass', d: '−3 food, +2 renown', need: [0, 3, 0], go: function (S) { give(S, 0, -3, 0); gainRenown(S, 2); return 'She tells people you were decent about it.'; } },
    { l: 'Not today', d: 'Nothing changes', go: function () { return 'She shrugs and keeps walking.'; } }] },
  { n: 'Seed vault', x: 'A sealed room in the old research station holds seed, dry and labelled in neat handwriting.', c: [
    { l: 'Plant it', d: '+12 food', go: function (S) { give(S, 0, 12, 0); return 'Barley, peas and something nobody can identify but everybody likes.'; } },
    { l: 'Sell it', d: '+12 scrap', go: function (S) { give(S, 12, 0, 0); return 'Every farmer within a day of here pays up.'; } }] },
  { n: 'Deserters', x: 'Three heavies in cracked goalie pads want to switch sides.', c: [
    { l: 'Sign them', d: '−9 scrap, +2 Enforcers', need: [9, 0, 0], go: function (S) { give(S, -9, 0, 0); return 'Two pass the tryout in ' + troops(S, 1, 2) + '. The third makes soup.'; } },
    { l: 'Buy their information', d: '−4 scrap, +3 renown', need: [4, 0, 0], go: function (S) { give(S, -4, 0, 0); gainRenown(S, 3); return 'It was good information, and you made good use of it.'; } },
    { l: 'Send them off', d: 'Nothing changes', go: function () { return 'They clank away down the road.'; } }] },
  { n: 'Chinook', x: 'It is twenty below at breakfast and plus ten by lunch. The roofs are pouring.', when: isWinter, c: [
    { l: 'Send everyone scavenging', d: '+10 scrap', go: function (S) { give(S, 10, 0, 0); return 'The drifts pull back and show you a whole hardware store.'; } },
    { l: 'Send everyone hunting', d: '+9 food', go: function (S) { give(S, 0, 9, 0); return 'The deer were just as surprised as you were.'; } }] },
  { n: 'Radio voice', x: 'A steady voice on the old AM band is reading out where the food is hidden. Is it real?', c: [
    { l: 'Follow it', d: '60%: +14 food. 40%: −4 fuel', go: function (S) { if (rnd(S) < 0.6) { give(S, 0, 14, 0); return 'Shelves to the ceiling. The voice wishes you good luck.'; } give(S, 0, 0, -4); return 'An empty barn and a long drive home.'; } },
    { l: 'Tell everyone about it', d: '+2 renown', go: function (S) { gainRenown(S, 2); return 'People eat. They remember who passed it on.'; } }] },
  { n: 'Hail', x: 'Hail the size of pucks comes through every roof you own.', when: function (S) { return !isWinter(S); }, c: [
    { l: 'Fix the roofs', d: '−10 scrap', need: [10, 0, 0], go: function (S) { give(S, -10, 0, 0); return 'Tin sheets and road signs. It keeps the rain out.'; } },
    { l: 'Save the food first', d: '−5 food', go: function (S) { give(S, 0, -5, 0); return 'You lose some, but not most.'; } }] },
  { n: 'The trophy', x: 'Someone turns up with a dented silver cup, names scratched all around it. They swear it is the real one.', c: [
    { l: 'Buy it', d: '−12 scrap, +6 renown', need: [12, 0, 0], go: function (S) { give(S, -12, 0, 0); gainRenown(S, 6); return 'It is almost certainly not the real one. Nobody cares. They line up to touch it.'; } },
    { l: 'Melt it down', d: '+7 scrap', go: function (S) { give(S, 7, 0, 0); return 'It was not silver.'; } }] },
  { n: 'Elk on the highway', x: 'Several hundred of them, in no hurry at all.', c: [
    { l: 'Hunt', d: '+10 food, −2 fuel', need: [0, 0, 2], go: function (S) { give(S, 0, 10, -2); return 'Smokehouses run for a week.'; } },
    { l: 'Wait for them to pass', d: '+1 renown', go: function (S) { gainRenown(S, 1); return 'It takes six hours. The kids talk about it for months.'; } }] }
];
EVENTS.push( // for the simple rules
  { s: 1, n: 'A long line of headlights', x: 'Forty people in school buses ask to stay. A few of them can fight.', c: [
    { l: 'Take them in', d: '+3 fighters', go: function (S) { return 'They settle in ' + troops(S, 0, 3) + ' and start asking who is in charge.'; } },
    { l: 'Feed them and see them on their way', d: '+3 renown', go: function (S) { gainRenown(S, 3); return 'One kid waves from the back window. Word gets around.'; } }] },
  { s: 1, n: 'The Zamboni', x: 'Under a collapsed arena roof sits a Zamboni. It starts on the first try, as they always did.', c: [
    { l: 'Bolt armour on it', d: '−3 new fighters, +6 fighters', np: 3, go: function (S) { S.f[0].pts -= 3; return 'It does nine kilometres an hour, fears nothing and counts as six. It is parked in ' + troops(S, 0, 6) + '.'; } },
    { l: 'Flood the rink', d: '+3 renown', go: function (S) { gainRenown(S, 3); return 'People walk in from two towns over just to skate. They will remember who did it.'; } }] },
  { s: 1, n: 'Deserters', x: 'Three heavies in cracked goalie pads want to switch sides.', c: [
    { l: 'Sign them', d: '−3 new fighters, +6 fighters', np: 3, go: function (S) { S.f[0].pts -= 3; return 'They show up in ' + troops(S, 0, 6) + ' with three friends. One of them makes soup.'; } },
    { l: 'Hear what they know', d: '+2 renown', go: function (S) { gainRenown(S, 2); return 'It was good information, and you made good use of it.'; } }] },
  { s: 1, n: 'Shinny on the slough', x: 'A rival patrol is playing shinny on a frozen slough. They are one skater short, and they have seen you.', when: isWinter, c: [
    { l: 'Lace up and play', d: '50%: +5 renown. 50%: +1 renown', go: function (S) { if (rnd(S) < 0.5) { gainRenown(S, 5); return 'You score the winner. By spring the story has you scoring six.'; } gainRenown(S, 1); return 'You lose badly, but they share their soup.'; } },
    { l: 'Take their truck while they play', d: '+6 fighters, −2 renown', go: function (S) { S.renown = Math.max(0, S.renown - 2); return 'It works perfectly. The truck counts as six, and it is parked in ' + troops(S, 0, 6) + '. Nobody brags about it.'; } }] },
  { s: 1, n: 'The trophy', x: 'Someone turns up with a dented silver cup, names scratched all around it. They swear it is the real one.', c: [
    { l: 'Trade for it', d: '−3 new fighters, +6 renown', np: 3, go: function (S) { S.f[0].pts -= 3; gainRenown(S, 6); return 'It is almost certainly not the real one. Nobody cares. They line up to touch it.'; } },
    { l: 'Melt it into armour', d: '+3 fighters', go: function (S) { return 'It was not silver, but it stops a puck. Three more people feel brave enough to join in ' + troops(S, 0, 3) + '.'; } }] },
  { s: 1, n: 'Radio voice', x: 'A steady voice on the old AM band says there are people holed up nearby who want to help. Is it real?', c: [
    { l: 'Go and look', d: '60%: +6 new fighters. 40%: lose 2 fighters', go: function (S) { if (rnd(S) < 0.6) { S.f[0].pts += 6; return 'A whole hall full of them, already packed.'; } return 'An empty barn and an ambush. ' + troops(S, 0, -2) + ' takes the loss.'; } },
    { l: 'Pass it on to everyone', d: '+2 renown', go: function (S) { gainRenown(S, 2); return 'People find each other. They remember who passed it on.'; } }] }
);
function eventBlock(S, c) { if (c.np) return S.f[0].pts < c.np ? 'Not enough new fighters waiting' : ''; return c.need && !canPay(S, 0, c.need) ? 'Not enough supplies' : ''; }
function answerEvent(S, k) { var c = EVENTS[S.event].c[k]; if (eventBlock(S, c)) return null; var r = c.go(S); S.event = null; return r; }

RIVALS.push(CONVOY); // after the maps above, so newGame starts with the first four only
root.Engine = { modern: modern, need: need, SIMPLE: SIMPLE, placeAll: placeAll, hitsLeft: hitsLeft, hitsMax: hitsMax, gain: gain, reinforce: reinforce, dangers: dangers, chances: chances, striker: striker, frontier: frontier, board: board, goal: goal, nearly: nearly, QUICK: QUICK, QTOWNS: QTOWNS, newQuick: newQuick, newPractice: newPractice, menace: menace, answerPlea: answerPlea, forecast: forecast, yieldNext: yieldNext, LONG: LONG, rally: rally, BREAK: BREAK, trade: trade, TRADES: TRADES, PACT: PACT, idle: idle, marchIdle: marchIdle, canPay: canPay, TOWNS: TOWNS, MAP: MAP, KINDS: KINDS, UNITS: UNITS, BUILD: BUILD, BKEYS: BKEYS, TACTICS: TACTICS, DIFF: DIFF, RIVALS: RIVALS,
  STARTS: STARTS, PERKS: PERKS, RENOWN: RENOWN, GOAL: GOAL, EVENTS: EVENTS, power: power, count: count, season: season, year: year, owned: owned,
  slots: slots, unitCost: unitCost, truce: truce, attackCost: attackCost, defBonus: defBonus, townYield: townYield, income: income, fname: fname,
  newGame: newGame, recruitCap: recruitCap, canRecruit: canRecruit, recruit: recruit, canBuild: canBuild, build: build, ready: ready, move: move,
  canAttack: canAttack, odds: odds, startBattle: startBattle, fight: fight, duel: duel, duelOdds: duelOdds, retreat: retreat, auto: auto,
  tacticScore: tacticScore, bestTactic: bestTactic, foeSide: foeSide, makeOffer: makeOffer, takePerk: takePerk, truceTerms: truceTerms,
  truceBlock: truceBlock, buyTruce: buyTruce, factionPower: factionPower, checkOver: checkOver, aiTurn: aiTurn, endTurn: endTurn,
  eventBlock: eventBlock, answerEvent: answerEvent, rnd: rnd };
if (typeof module !== 'undefined') module.exports = root.Engine;
})(typeof window !== 'undefined' ? window : globalThis);
