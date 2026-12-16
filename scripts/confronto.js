// Uso: node scripts/confronto.js
// Confronta, sulle partite già giocate, bookmaker (quote normalizzate), modello e pronostici di Claude:
// esiti giusti, log-loss e Brier (più bassi = meglio), anche per giornata.
const fs = require('fs');
const L = f => JSON.parse(fs.readFileSync('data/' + f, 'utf8'));
const dati = L('dati.json'), pr = L('pronostici.json'), st = L('storico-quote.json');
const ris = new Map(dati.risultati.map(r => [r[1] + '|' + r[4], r]));
const bk = {};
for (const v of Object.values(st)) {
  const q = Object.values(v.quote); if (!q.length) continue;
  const inv = {}; let s = 0;
  for (const e of ['1', 'X', '2']) { inv[e] = 1 / (q.reduce((a, x) => a + x[e], 0) / q.length); s += inv[e]; }
  bk[v.casa + '|' + v.trasf] = { 1: inv[1] / s, X: inv.X / s, 2: inv[2] / s };
}
const tot = {}, perG = {};
const add = (o, k, ok, p, es) => { const t = o[k] ??= { n: 0, ok: 0, ll: 0, br: 0 }; t.n++; t.ok += ok; t.ll += -Math.log(Math.max(p[es], 1e-6)); t.br += ['1', 'X', '2'].reduce((a, e) => a + (p[e] - (e === es ? 1 : 0)) ** 2, 0); };
const best = p => Object.keys(p).reduce((a, b) => p[a] >= p[b] ? a : b);
for (const d of Object.values(pr)) {
  if (d.skip || !d.pe || !d.mod) continue;
  const key = d.h + '|' + d.a, r = ris.get(key), b = bk[key]; if (!r || !b) continue; // solo partite con quote
  const es = r[2] > r[3] ? '1' : r[3] > r[2] ? '2' : 'X';
  const pm = { 1: d.mod.p1, X: d.mod.pX, 2: d.mod.p2 };
  const pc = { 1: (1 - d.p) / 2, X: (1 - d.p) / 2, 2: (1 - d.p) / 2 }; pc[d.pe] = d.p;
  for (const [nome, p, pick] of [['Bookmaker', b, best(b)], ['Modello', pm, best(pm)], ['Claude', pc, d.pe]]) {
    add(tot, nome, pick === es, p, es); add(perG[d.g] ??= {}, nome, pick === es, p, es);
  }
}
const sm = t => ({ n: t.n, ok: t.ok, logloss: +(t.ll / t.n).toFixed(3), brier: +(t.br / t.n).toFixed(3) });
const mapo = o => Object.fromEntries(Object.entries(o).map(([k, t]) => [k, sm(t)]));
fs.writeFileSync('data/confronto.json', JSON.stringify({ aggiornato: new Date().toISOString(), totale: mapo(tot), giornate: Object.fromEntries(Object.entries(perG).map(([g, o]) => [g, mapo(o)])) }, null, 1) + '\n');
const f = t => `${t.ok}/${t.n} (${(100 * t.ok / t.n).toFixed(0)}%)  log-loss ${(t.ll / t.n).toFixed(3)}  Brier ${(t.br / t.n).toFixed(3)}`;
console.log('TOTALE (solo partite con quote storiche)');
for (const k in tot) console.log(' ', k.padEnd(10), f(tot[k]));
for (const g of Object.keys(perG).sort((a, b) => a - b)) {
  console.log('Giornata', g);
  for (const k in perG[g]) console.log(' ', k.padEnd(10), f(perG[g][k]));
}
