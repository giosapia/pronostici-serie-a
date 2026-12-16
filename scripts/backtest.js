// Uso: node scripts/backtest.js <cartella con i CSV I1_AAAA.csv di football-data.co.uk>
// Prova "walk-forward" del modello (stesse funzioni fit/predict di index.html, partendo da valori neutri):
// per ogni partita usa solo le partite precedenti. Confronta con le quote medie del mercato.
const fs = require('fs'), path = require('path');
const dir = process.argv[2] || '/tmp/fd';
const html = fs.readFileSync('index.html', 'utf8');
const i = html.indexOf('let MU'), j = html.indexOf('const $ = id', i);
const src = html.slice(i, j).replace(/if \(typeof module[\s\S]*$/, '');
const build = s => new Function(s + '; return { TEAMS, setLeague, fit, predict };')();
const csv = f => { const [h, ...r] = fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/); const c = h.split(','); return r.map(l => { const v = l.split(','), o = {}; c.forEach((k, x) => o[k] = v[x]); return o; }); };
const M = [];
for (const f of fs.readdirSync(dir).filter(f => /^I1_\d{4}\.csv$/.test(f)).sort()) for (const r of csv(path.join(dir, f))) if (r.FTHG !== '' && r.HomeTeam && +r.AvgH > 1) M.push({ s: f.slice(3, 7), h: r.HomeTeam, a: r.AwayTeam, gh: +r.FTHG, ga: +r.FTAG, ao: [+r.AvgH, +r.AvgD, +r.AvgA], mo: [+r.MaxH, +r.MaxD, +r.MaxA], ou: [+r['Avg>2.5'], +r['Avg<2.5']], mou: [+r['Max>2.5'], +r['Max<2.5']] });
const names = [...new Set(M.flatMap(m => [m.h, m.a]))];
function run(HE, sigma, half, extra) {
  const T = build(src.replace(/HOME_EXTRA = [\d.]+;/, 'HOME_EXTRA = ' + HE + ';'));
  T.TEAMS.length = 0; names.forEach(n => T.TEAMS.push({ n, a: 1, d: 1, k: [] }));
  const ix = Object.fromEntries(names.map((n, k) => [n, k])), z = names.map(() => 0);
  const out = []; let f = null;
  for (let k = 0; k < M.length; k++) {
    if (k >= 150 && (k - 150) % 10 === 0) {
      const pl = M.slice(Math.max(0, k - 1140), k).map(m => ({ h: ix[m.h], a: ix[m.a], gh: m.gh, ga: m.ga }));
      T.setLeague(pl); f = T.fit(z, z, pl, sigma, half);
    }
    if (!f) continue;
    const m = M[k], { mk } = T.predict(f.att, f.def, ix[m.h], ix[m.a]);
    out.push({ m, p: [mk.p1, mk.pX, mk.p2], o25: mk.over[2.5] });
  }
  return out;
}
const dev = (o) => { const i = o.map(x => 1 / x), s = i[0] + i[1] + i[2]; return i.map(x => x / s); };
const res = m => m.gh > m.ga ? 0 : m.gh === m.ga ? 1 : 2;
function rep(nome, out) {
  let n = 0, a = { m: 0, b: 0, x: 0 }, ll = { m: 0, b: 0, x: 0 }, ok = { m: 0, b: 0, x: 0 }, st = {}, ou = { m: 0, b: 0, n: 0 };
  for (const { m, p, o25 } of out) {
    const b = dev(m.ao), e = res(m), x = p.map((v, i) => 0.5 * v + 0.5 * b[i]);
    n++;
    for (const [k, q] of [['m', p], ['b', b], ['x', x]]) { ll[k] += -Math.log(q[e]); ok[k] += q.indexOf(Math.max(...q)) === e; }
    if (m.ou[0] > 1) { const bo = (1 / m.ou[0]) / (1 / m.ou[0] + 1 / m.ou[1]), y = m.gh + m.ga > 2.5 ? 1 : 0; ou.n++; ou.m += -Math.log(y ? o25 : 1 - o25); ou.b += -Math.log(y ? bo : 1 - bo); }
    for (const thr of [0.05, 0.10]) {
      const s = st[thr] ??= { n: 0, ret: 0 };
      for (let i = 0; i < 3; i++) if (x[i] * m.mo[i] - 1 > thr) { s.n++; s.ret += e === i ? m.mo[i] : 0; }
    }
  }
  const f = v => v.toFixed(4);
  console.log(`${nome}: ${n} partite | log-loss mercato ${f(ll.b / n)}, modello ${f(ll.m / n)}, 50/50 ${f(ll.x / n)} | esiti giusti mercato ${(100 * ok.b / n).toFixed(1)}%, modello ${(100 * ok.m / n).toFixed(1)}% | O/U2.5 log-loss mercato ${f(ou.b / ou.n)}, modello ${f(ou.m / ou.n)} | ROI 50/50 su quota massima: ` + Object.entries(st).map(([t, s]) => `soglia ${t * 100}% ${s.n} puntate ${(100 * (s.ret - s.n) / s.n).toFixed(1)}%`).join('; '));
}
const base = run(0, 0.25, 80);
rep('TOTALE (modello attuale)', base);
for (const s of [...new Set(base.map(o => o.m.s))]) rep('stagione ' + s, base.filter(o => o.m.s === s));
rep('con la vecchia correzione casa +0,15', run(0.15, 0.25, 80));
if (process.argv[3] === 'scan') {
  for (const HE of [0, 0.05]) for (const sg of [0.15, 0.25, 0.4]) for (const hf of [40, 80, 160, 320]) {
    const o = run(HE, sg, hf); let ll = 0, lb = 0, lx = 0;
    for (const { m, p } of o) { const b = dev(m.ao), e = res(m); ll += -Math.log(p[e]); lb += -Math.log(b[e]); lx += -Math.log(0.5 * p[e] + 0.5 * b[e]); }
    console.log(`HOME_EXTRA ${HE} sigma ${sg} emivita ${hf}: modello ${(ll / o.length).toFixed(4)} (mercato ${(lb / o.length).toFixed(4)}, 50/50 ${(lx / o.length).toFixed(4)})`);
  }
}
