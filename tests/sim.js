// Plays whole campaigns with a simple bot in the player's seat, checking the rules never break.
// Usage: node tests/sim.js [games per setup]
const E = require('../app/src/main/assets/engine.js');
const N = +process.argv[2] || 20, MAX = 150;

// map sanity: every town reachable
const seen = new Set([0]), q = [0];
while (q.length) for (const j of E.MAP.nb[q.pop()]) if (!seen.has(j)) { seen.add(j); q.push(j); }
if (seen.size !== E.TOWNS.length) throw new Error('map is not connected');

function check(S) {
  S.t.forEach((t, i) => t.a.forEach((n, k) => { if (!(n >= 0) || n % 1) throw new Error('bad army at ' + E.TOWNS[i][0] + ' ' + t.a); if (t.m[k] < 0) throw new Error('bad moved'); }));
  S.f.forEach(f => f.res.forEach(r => { if (!Number.isFinite(r) || r < 0) throw new Error('bad stores ' + f.name + ' ' + f.res); }));
  JSON.parse(JSON.stringify(S));
}
// The same planner that drives watch mode sits in the player's seat.
global.window = { Engine: E }; global.location = { search: '' }; global.document = { getElementById: () => ({ style: {} }) };
require('../app/src/main/assets/watch.js'); const decide = window._decide;
// TACTIC=random plays battles blind, to show how much reading the enemy is worth.
const spots = {}, ends = { time: 0, 'won early': 0, 'lost early': 0 }, rounds = {}, acts = [0, 0, 0, 0];
function fight(S, B) { const o = B.start[0] / (B.start[1] * (1 + B.bonus) || 1); while (!B.done) E.fight(S, B, process.env.TACTIC ? Math.floor(E.rnd(S) * 3) : E.bestTactic(S, B, 1 - E.foeSide(B))); if (B.start[1] && o < 3) rounds[B.round - 1] = (rounds[B.round - 1] || 0) + 1; }
const spread = [[0, 0], [0, 0]];
function play(start, diff, seed) {
  const simple = !!process.env.SIMPLE; let S = process.env.QUICK ? E.newQuick(diff, seed, simple) : E.newGame(start, diff, seed, !!process.env.LONG, simple); if (process.env.QUICK) spots[S.f[0].home] = spots[S.f[0].home] || [0, 0]; const home = S.f[0].home; // LONG=1 tests the long campaign
  while (!S.over && S.turn < MAX) {
    let p = decide(S, true), n = 0;
    while (!p.end && !S.over && n++ < 400) {
      if (p.a === 'attack') fight(S, E.startBattle(S, p.i, p.j, p.army));
      else if (p.a === 'reinforce') { if (!E.reinforce(S, 0, p.i, p.k)) throw new Error('bad reinforcement'); }
      else if (p.a === 'march') E.move(S, p.i, p.j, E.ready(S, p.i));
      else if (!(p.a === 'build' ? E.build(S, 0, p.i, p.w) : p.a === 'trade' ? E.trade(S, p.k) : E.recruit(S, 0, p.i, p.u))) throw new Error('planner made an illegal move ' + p.say);
      let o; while ((o = E.makeOffer(S))) E.takePerk(S, o[0]);
      check(S); p = decide(S);
    }
    if (n >= 400) throw new Error('planner never ends its turn');
    if (S.event !== null) { const c = E.EVENTS[S.event].c.findIndex(c => !E.eventBlock(S, c)); if (c < 0) throw new Error('event with no legal choice'); E.answerEvent(S, c); }
    if (S.over) break;
    for (const s of E.endTurn(S)) if (s.type === 'battle') fight(S, s.B);
    if (S.turn === 10 || S.turn === 20) { const k = S.turn / 10 - 1; spread[k][0] += [1,2,3,4].reduce((a, f) => a + E.owned(S, f).length, 0); spread[k][1]++; }
    check(S); S = JSON.parse(JSON.stringify(S)); // same as save and load
  }
  if (S.quick) { spots[home][0]++; spots[home][1] += S.over.win; ends[/Time/.test(S.over.why) ? 'time' : S.over.win ? 'won early' : 'lost early']++; }
  if (S.landed) { acts[0]++; acts[1] += S.landed; if (S.over && S.over.win) { acts[2]++; acts[3] += S.turn - S.landed; } }
  return S;
}
for (let d = 0; d < 3; d++) for (let s = 0; s < E.STARTS.length; s++) {
  let win = 0, loss = 0, turns = 0, rival = 0;
  for (let n = 0; n < N; n++) { const S = play(s, d, 1000 * d + 100 * s + n * 7919); turns += S.turn; if (S.over) { S.over.win ? win++ : loss++; if (!S.over.win && E.owned(S, 0).length) rival++; } }
  console.log(E.DIFF[d].name.padEnd(7), E.TOWNS[E.STARTS[s].t][0].padEnd(15), `won ${win} lost ${loss} (rival reached goal ${rival}) unfinished ${N - win - loss}, avg turns ${(turns / N).toFixed(0)}`);
}
console.log('towns held by all rivals together: turn 10:', (spread[0][0] / spread[0][1]).toFixed(1), ' turn 20:', (spread[1][0] / spread[1][1]).toFixed(1));
if (process.env.LONG) console.log('reached the Convoy:', acts[0], ' turn', (acts[1] / acts[0]).toFixed(0), ' then won', acts[2], ' second act lasts', (acts[3] / Math.max(1, acts[2])).toFixed(1), 'turns');
const all = Object.values(rounds).reduce((a, b) => a + b, 0); console.log('rounds per real battle:', Object.keys(rounds).map(k => k + ': ' + Math.round(rounds[k] / all * 100) + '%').join('  '));
if (process.env.QUICK) console.log('wins by home:', Object.keys(spots).map(k => E.TOWNS[k][0] + ' ' + Math.round(spots[k][1] / spots[k][0] * 100) + '%').join(', '), '| endings', JSON.stringify(ends));
