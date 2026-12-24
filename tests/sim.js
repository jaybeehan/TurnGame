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
function play(start, diff, seed) {
  let S = E.newGame(start, diff, seed);
  while (!S.over && S.turn < MAX) {
    // collect() already ran for the player, so give back what the shared AI code collects
    const keep = S.f[0].res.slice(), a = S.t.map(t => t.a.slice());
    const g = E.aiTurn(S, 0); let first = true;
    const inc = E.income(S, 0); S.f[0].res = keep.map((v, k) => v - inc[k]);
    if (S.f[0].res[1] + inc[1] < 0 || S.f[0].res[2] + inc[2] < 0) S.f[0].res = keep.slice();
    for (const _ of g) { }
    let o; while ((o = E.makeOffer(S))) E.takePerk(S, o[0]);
    if (S.event !== null) { const c = E.EVENTS[S.event].c.findIndex(c => !E.eventBlock(S, c)); if (c < 0) throw new Error('event with no legal choice'); E.answerEvent(S, c); }
    E.checkOver(S); check(S);
    if (S.over) break;
    for (const s of E.endTurn(S)) if (s.type === 'battle') E.auto(S, s.B);
    check(S); S = JSON.parse(JSON.stringify(S)); // same as save and load
  }
  return S;
}
for (let d = 0; d < 3; d++) for (let s = 0; s < E.STARTS.length; s++) {
  let win = 0, loss = 0, turns = 0, rival = 0;
  for (let n = 0; n < N; n++) { const S = play(s, d, 1000 * d + 100 * s + n * 7919); turns += S.turn; if (S.over) { S.over.win ? win++ : loss++; if (!S.over.win && E.owned(S, 0).length) rival++; } }
  console.log(E.DIFF[d].name.padEnd(7), E.TOWNS[E.STARTS[s].t][0].padEnd(15), `won ${win} lost ${loss} (rival reached goal ${rival}) unfinished ${N - win - loss}, avg turns ${(turns / N).toFixed(0)}`);
}
