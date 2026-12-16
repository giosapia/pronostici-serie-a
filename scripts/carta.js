// Uso: node scripts/carta.js   (dopo consigli.js)
// "Scommesse di carta": registra le puntate consigliate in data/carta.json con la quota del momento,
// le chiude quando c'è il risultato e calcola rendimento (ROI) e closing line value (CLV).
// CLV = quota presa / quota di chiusura dello stesso operatore - 1 (solo 1X2: per Over/Under non c'è storico). Positivo = abbiamo battuto il mercato.
// Non piazza nessuna scommessa reale.
const fs = require('fs');
const D = process.env.DATA_DIR || 'data', L = f => { try { return JSON.parse(fs.readFileSync(D + '/' + f, 'utf8')); } catch (e) { return null; } };
const cons = L('consigli.json') || { consigli: [] }, dati = L('dati.json'), st = L('storico-quote.json') || {};
const carta = L('carta.json') || { puntate: [] };
const ris = new Map(dati.risultati.map(r => [r[1] + '|' + r[4], r]));
for (const c of cons.consigli) {
  const id = `${c.casa}_${c.trasf}_${String(c.inizio).slice(0, 10)}_${c.e}`;
  if (!carta.puntate.some(p => p.id === id)) carta.puntate.push({ id, casa: c.casa, trasf: c.trasf, inizio: c.inizio, e: c.e, mercato: c.mercato, operatore: c.operatore, quota: c.quota, puntata: c.puntata, prob: c.prob, registrata: cons.aggiornato, stato: 'aperta' });
}
for (const p of carta.puntate) {
  if (p.stato !== 'aperta') continue;
  const r = ris.get(p.casa + '|' + p.trasf); if (!r) continue;
  const tot = r[2] + r[3], es = r[2] > r[3] ? '1' : r[3] > r[2] ? '2' : 'X';
  const vinta = p.e === 'O25' ? tot > 2.5 : p.e === 'U25' ? tot < 2.5 : p.e === es;
  p.stato = vinta ? 'vinta' : 'persa'; p.risultato = `${r[2]}-${r[3]}`;
  p.profitto = +(vinta ? p.puntata * (p.quota - 1) : -p.puntata).toFixed(2);
  const chiu = (st[`${p.casa}_${p.trasf}_${String(p.inizio).slice(0, 10)}`] || {}).quote;
  const qc = chiu && chiu[p.operatore] && chiu[p.operatore][p.e];
  if (qc) { p.quotaChiusura = qc; p.clv = +(p.quota / qc - 1).toFixed(4); }
}
const chiuse = carta.puntate.filter(p => p.stato !== 'aperta'), puntato = chiuse.reduce((a, p) => a + p.puntata, 0), pr = chiuse.reduce((a, p) => a + p.profitto, 0);
const cl = chiuse.filter(p => p.clv != null);
carta.riepilogo = { aggiornato: new Date().toISOString(), aperte: carta.puntate.length - chiuse.length, chiuse: chiuse.length, vinte: chiuse.filter(p => p.stato === 'vinta').length, puntato, profitto: +pr.toFixed(2), roi: puntato ? +(pr / puntato).toFixed(4) : null, clvMedio: cl.length ? +(cl.reduce((a, p) => a + p.clv, 0) / cl.length).toFixed(4) : null, puntateConClv: cl.length };
fs.writeFileSync(D + '/carta.json', JSON.stringify(carta, null, 1) + '\n');
console.log(JSON.stringify(carta.riepilogo));
