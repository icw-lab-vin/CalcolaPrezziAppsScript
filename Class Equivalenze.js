// TODO da esportare a servizio concluso

var GESTORE_SINTASSI_SPREAD_ID = '1pv_DTtlSnOSQ6GpL4FA_epLz0x2Q-XxlY4GypvyNcXI';
var SPEC_NAME_COL_INDEX = 0; // il 'Nome caratteristica' si trova alla prima colonna del foglio
var ARRAY_VALUES_START_INDEX = 1; // la matrice dei valori inizia dalla seconda colonna

/**
 * Memorizza le informazioni su quali valori sono equivalenti tra di loro, ad esempio:
 * con differenza pari a 0 euro in caso di calcolo prezzo
 * intercambiabili tra di loro come valore da visualizzare, o differenza nulla nel confronto
 * la 'mappaEquivalenze' contiene un oggetto Map per ogni nome di caratteristica
 * ad es. la mappa con chiave 'CPU' è una matrice,
 * ogni array della matrice contiene i valori equivalenti tra di loro, in ordine di importanza
 */
class GestoreEquivalenze {
  constructor(sh) {
    var istanzaGestoreEquivalenze = this; // DEBUG
    this.mappaEquivalenze = new Map(); // <String><Array[][]> // ad es. <"CPU"><[["240Gb SSD", "256Gb SSD"],[]]>
    this.sh = sh; // this.ss.getSheetByName('Equivalenze'); ← non dovrebbe essere accessibile a terzi
    this.dr = this.sh.getDataRange();
    this.dv = this.dr.getDisplayValues();
    this.intest = this.dv[0];

    this.cache = {
      lastNomeCaratteristica: 'NULL',
      lastValore1: '1',
      lastValore2: '2',
      lastResult: false
    }; // serve a getMinore() se chiamato dopo sonoEquivalenti()

    for (var r = 1; r < this.dv.length; r++) { // scorro le righe per creare le mappe di equivalenza
      var nomeCaratteristica = this.dv[r][SPEC_NAME_COL_INDEX];
      var isCaratteristicaPresente = this.mappaEquivalenze.has(nomeCaratteristica);
      if (isCaratteristicaPresente) { // caratteristica nuova
        var matriceValoriEquivalenti = this.mappaEquivalenze.get(nomeCaratteristica);
      } else {
        var matriceValoriEquivalenti = [];
        this.mappaEquivalenze.set(nomeCaratteristica, matriceValoriEquivalenti);
      }

      var vettoreValoriEquivalenti = [];
      for (var y = 1; y < this.intest.length; y++) { // y gira le colonne per prendere i valori uno ad uno
        var nuovoValore = this.dv[r][y];
        if (nuovoValore != '') { // c'è un valore
          vettoreValoriEquivalenti[vettoreValoriEquivalenti.length] = nuovoValore;
        } else { // riga terminata
          break;
        }
      }

      matriceValoriEquivalenti[matriceValoriEquivalenti.length] = vettoreValoriEquivalenti;
    }
  }

  /**
   * @param CPU
   * @param Core i5-2520M
   * @param Core i5-2540M
   * @returns {Boolean} appartengono allo stesso vettore di equivalenza
   */
  sonoEquivalenti(nomeCaratteristica, valore1, valore2) {
    if (valore1 == valore2) { // 1) Chiudo subito se sono uguali
      return true;
    } else if (this.cache.lastNomeCaratteristica == nomeCaratteristica) { // 2) SFRUTTO CACHE
      if (this.cache.lastValore1 == valore1) {
        if (this.cache.lastValore2 == valore2) {
          return this.cache.lastResult;
        }
      }
    } else { // 3) MI TOCCA CALCOLARE
      var risultato = false;
      var interrompiRicerca = false; // se trovo uno solo dei due valori, senza l'altro, mi posso fermare perchè non stanno insieme

      var isCaratteristicaPresente = this.mappaEquivalenze.has(nomeCaratteristica);
      if (isCaratteristicaPresente) { // caratteristica nuova
        var matriceValoriEquivalenti = this.mappaEquivalenze.get(nomeCaratteristica);
        for (var r = 0; r < matriceValoriEquivalenti.length; r++) {
          var vettoreValoriEquivalenti = matriceValoriEquivalenti[r];
          if (vettoreValoriEquivalenti.includes(valore1)) { // controllo il primo
            if (vettoreValoriEquivalenti.includes(valore2)) { // controllo il secondo insieme al primo
              risultato = true;  // equivalenti
              // Logger.log("Equivalenti: '" + valore1 + "' e '" + valore2 + "'"); // DEBUG
            }
            interrompiRicerca = true;
          } else if (vettoreValoriEquivalenti.includes(valore2)) { // ho già capito che il primo non c'è, se trovo il secondo da solo mi fermo proprio
            interrompiRicerca = true;
          }
          if (interrompiRicerca) {
            break; // esce dal for, per esito positivo o negativo
          }
        }
      }

      this.cache.lastNomeCaratteristica = nomeCaratteristica;
      this.cache.lastValore1 = valore1;
      this.cache.lastValore2 = valore2;
      this.cache.lastResult = risultato;

      return risultato;
    }
  }

  /**
   * @returns il più basso tra 2 valori da confrontare - TODO e se non sono confrontabili??
   */
  getMinoreTraDueValori(nomeCaratteristica, valore1, valore2) {
    var valoreMinore = null;
    var ok = true;

    if (this.cache.lastNomeCaratteristica != nomeCaratteristica) { // non posso basarmi su una ricerca precedente
      var ok = this.sonoEquivalenti(nomeCaratteristica, valore1, valore2);
      // con la scusa di controllare, mi calcola la cache
    }

    if (ok) { // if (this.cache.lastNomeCaratteristica == nomeCaratteristica) { // l'avevo appena trovato
      var vettoreValoriEquivalenti = this.cache.lastVettoreValoriEquivalenti;
      var indice1 = vettoreValoriEquivalenti.indexOf(valore1);
      var indice2 = vettoreValoriEquivalenti.indexOf(valore2);
      if (indice1 > 0) { // mi assicuro intanto che non sia -1
        if (indice2 < indice1) {
          valoreMinore = valore2;
        } //  else - di default è già valore1, quindi al massimo non cambia niente
      } else { // il primo non c'è proprio, restituisco il secondo
        valoreMinore = valore2;
      }
    }

    return valoreMinore;
  }
}

