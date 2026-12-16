# Pronostici Serie A

Dati e quote per la pagina dei pronostici.

## Script

- `node scripts/snap.js`: previsioni del modello per il calendario.
- `node scripts/confronto.js`: precisione di bookmaker, modello e pronostici di Claude (scrive `data/confronto.json`).
- `node scripts/consigli.js [bankroll]`: operatore con la quota migliore e puntata consigliata, prudente (1/4 Kelly, tetto 2%, vantaggio minimo 5%); non piazza scommesse (scrive `data/consigli.json`).
- `node scripts/carta.js`: scommesse di carta, rendimento e closing line value (scrive `data/carta.json`); non piazza scommesse.

La scheda "Puntate" dell'app mostra entrambi i risultati.
