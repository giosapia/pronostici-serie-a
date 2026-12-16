// Uso: node scripts/snap.js   (dalla radice del repository)
// Per ogni partita del calendario stampa la previsione del modello attuale (mod), quella del modello
// con la vecchia correzione del fattore campo del 30/11/2026, tolta il 16/12/2026 (mod0, solo per confronto) e i 4 punteggi più probabili.
const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const data = JSON.parse(fs.readFileSync('data/dati.json', 'utf8'));
const i = html.indexOf('let MU'), j = html.indexOf('const $ = id', i);
const src = html.slice(i, j).replace(/if \(typeof module[\s\S]*$/, '');
const build = s => new Function(s + '; return { TEAMS, setLeague, fit, predict };')();
const NEW = build(src), OLD = build(src.replace('HOME_EXTRA = 0;', 'HOME_EXTRA = 0.15;'));
const r = (x, d) => +x.toFixed(d);
function previsioni(M) {
  const { TEAMS, setLeague, fit, predict } = M;
  const ix = n => TEAMS.findIndex(t => t.n === n);
  const played = data.risultati.map(x => ({ g: x[0], h: ix(x[1]), gh: x[2], ga: x[3], a: ix(x[4]) }));
  setLeague(played);
  const f = fit(TEAMS.map(t => Math.log(t.a)), TEAMS.map(t => Math.log(t.d)), played, 0.25);
  const out = {};
  for (const c of data.calendario) {
    const { mk } = predict(f.att, f.def, ix(c[1]), ix(c[2])), t = mk.top[0];
    out[c[0] + '_' + c[1] + '_' + c[2]] = { g: c[0], h: c[1], a: c[2], when: c[3],
      mod: { p1: r(mk.p1, 4), pX: r(mk.pX, 4), p2: r(mk.p2, 4), lh: r(mk.lh, 3), la: r(mk.la, 3), o25: r(mk.over[2.5], 4), gg: r(mk.btts, 4), tx: t.x, ty: t.y, tp: r(t.p, 4) },
      top: mk.top.slice(0, 4).map(s => `${s.x}-${s.y} ${(s.p * 100).toFixed(1)}%`) };
  }
  return out;
}
const nuovo = previsioni(NEW), vecchio = previsioni(OLD);
for (const k of Object.keys(nuovo)) nuovo[k].mod0 = vecchio[k].mod;
console.log(JSON.stringify(nuovo, null, 1));
