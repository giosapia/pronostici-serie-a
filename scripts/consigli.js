// Uso: node scripts/consigli.js [bankroll_euro=500]
// Per le partite con quote e pronostico: mostra l'operatore con la quota migliore e una puntata consigliata.
// ATTENZIONE: non piazza scommesse. Prudenza: probabilità = 50% modello/Claude + 50% mercato,
// puntata = 1/4 Kelly con tetto al 2% del bankroll, solo se il vantaggio stimato è >= 5%.
// Mercati con quote disponibili: 1X2 e Over/Under 2.5 (i punteggi esatti non sono nei dati).
const fs = require('fs');
const L = f => JSON.parse(fs.readFileSync('data/' + f, 'utf8'));
const bank = +process.argv[2] || 500, qd = L('quote.json'), pr = Object.values(L('pronostici.json'));
const ora = Date.now();
let tr = 0; const out = [];
for (const m of qd.partite) {
  if (new Date(m.inizio) <= ora) continue;
  const d = pr.find(x => x.h === m.casa && x.a === m.trasf && x.pe && x.mod); if (!d) continue;
  const ops = Object.entries(m.quote), media = e => ops.reduce((a, [, q]) => a + (q[e] || 0), 0) / ops.length;
  const inv = { 1: 1 / media('1'), X: 1 / media('X'), 2: 1 / media('2') }, s = inv[1] + inv.X + inv[2];
  const pmod = { 1: d.mod.p1, X: d.mod.pX, 2: d.mod.p2 };
  const cand = [];
  for (const e of ['1', 'X', '2']) cand.push([e, 0.5 * pmod[e] + 0.5 * inv[e] / s, e === '1' ? `vittoria ${m.casa}` : e === '2' ? `vittoria ${m.trasf} (trasferta)` : 'pareggio']);
  const iu = 1 / media('O25') / (1 / media('O25') + 1 / media('U25'));
  cand.push(['O25', 0.5 * d.mod.o25 + 0.5 * iu, 'Over 2.5'], ['U25', 0.5 * (1 - d.mod.o25) + 0.5 * (1 - iu), 'Under 2.5']);
  let top = null;
  for (const [e, p, nome] of cand) {
    const [op, q] = ops.map(([o, x]) => [o, x[e] || 0]).sort((a, b) => b[1] - a[1])[0];
    const edge = p * q - 1, k = Math.max(0, (p * q - 1) / (q - 1)) / 4;
    if (!top || edge > top.edge) top = { e, nome, op, q, p, edge, stake: Math.min(k, 0.02) * bank };
  }
  const when = new Date(m.inizio).toLocaleString('it-IT', { timeZone: 'Europe/Rome' });
  if (top.edge >= 0.05 && top.stake >= 1) {
    tr++; out.push({ e: top.e, casa: m.casa, trasf: m.trasf, partita: `${m.casa}-${m.trasf}`, inizio: m.inizio, mercato: top.nome, operatore: top.op, quota: top.q, puntata: Math.round(top.stake), prob: +top.p.toFixed(3), vantaggio: +top.edge.toFixed(3) }); console.log(`${m.casa}-${m.trasf} (${when}): punta ${top.stake.toFixed(0)} € su ${top.nome} da ${top.op} a quota ${top.q} (prob. ${(top.p * 100).toFixed(0)}%, vantaggio stimato ${(top.edge * 100).toFixed(0)}%)`);
  } else console.log(`${m.casa}-${m.trasf} (${when}): nessuna puntata consigliata (miglior vantaggio ${(top.edge * 100).toFixed(1)}%: ${top.nome} da ${top.op} a ${top.q})`);
}
fs.writeFileSync('data/consigli.json', JSON.stringify({ aggiornato: new Date().toISOString(), bankroll: bank, consigli: out }, null, 1) + '\n');
console.log(`\nBankroll ${bank} €. Puntate consigliate: ${tr}.`);
