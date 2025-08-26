const VAT_22 = 1.22;
var SCONTO_NEGOZIO_GOLD = 0.15; // 15%


function getPrezzoNegozioTasseEscluse(categoriaProdotto, prezzoResellerTasseEscluse) {
  var categoriaControllata = categoriaProdotto.trim().replace(' ', '_').toUpperCase();
  return Prezzi.getPrezzoNegozioTasseEscluse_(categoriaControllata, prezzoResellerTasseEscluse);
}

function getPrezzoNegozioTasseIncluse(categoriaProdotto, prezzoResellerTasseEscluse) {
  var categoriaControllata = categoriaProdotto.trim().replace(' ', '_').toUpperCase();
  return Prezzi.getPrezzoNegozioTasseIncluse_(categoriaControllata, prezzoResellerTasseEscluse);
}





class Prezzi {
  static getPrezzoNegozioGoldIvaEsclusa_(categoriaProdotto, prezzoNegozio) {
    if (categoriaProdotto == 'Mobile New') {
      var ricalcoloPerc = 1;
    } else {
      var ricalcoloPerc = SCONTO_NEGOZIO_GOLD;
    }

    var prezzoNegozioGold = prezzoNegozio - (prezzoNegozio * ricalcoloPerc);

    return prezzoNegozioGold;
  }


  static getPrezzoNegozioTasseEscluse_(categoriaProdotto, prezzoResellerTasseEscluse) {
    if (typeof prezzoResellerTasseEscluse !== 'number' || isNaN(prezzoResellerTasseEscluse) || prezzoResellerTasseEscluse < 0) {
      Logger.log(`DEBUG (Prezzi): prezzoResellerTasseEscluse non valido: ${prezzoResellerTasseEscluse}. Restituzione -1.`);
      return -1;
    }
    var prezzoTasseIncluse = Prezzi.getPrezzoNegozioTasseIncluse_(categoriaProdotto, prezzoResellerTasseEscluse);

    switch (categoriaProdotto) {
      case 'LAPTOP':
        var prezzoTasseEscluse = prezzoTasseIncluse / VAT_22;
        break;
      case 'DESKTOP':
        var prezzoTasseEscluse = prezzoTasseIncluse / VAT_22;
        break;
      case 'MONITOR':
        var prezzoTasseEscluse = prezzoTasseIncluse;
        break;
      case 'MOBILE':
        var prezzoTasseEscluse = prezzoTasseIncluse;
        break;
      case 'COMPONENTI':
        var prezzoTasseEscluse = prezzoTasseIncluse / VAT_22;
        break;
      case 'VARIE':
        var prezzoTasseEscluse = prezzoTasseIncluse / VAT_22;
        break;
    }

    return prezzoTasseEscluse;
  }


  static getPrezzoNegozioTasseIncluse_(categoriaProdotto, prezzoResellerTasseEscluse) {
    var prezzoNegozioTasseIncluse = -1;

    if (typeof prezzoResellerTasseEscluse !== 'number' || isNaN(prezzoResellerTasseEscluse) || prezzoResellerTasseEscluse < 0) {
      Logger.log(`DEBUG (Prezzi): prezzoResellerTasseEscluse non valido: ${prezzoResellerTasseEscluse}. Restituzione -1.`);
      return prezzoNegozioTasseIncluse;
    }

    switch (categoriaProdotto) {
      case 'LAPTOP':
        prezzoNegozioTasseIncluse = ((prezzoResellerTasseEscluse * 1.2) + 20) * VAT_22;
        break;
      case 'DESKTOP':
        prezzoNegozioTasseIncluse = ((prezzoResellerTasseEscluse * 1.175) + 25) * VAT_22;
        break;
      case 'MONITOR':
        prezzoNegozioTasseIncluse = ((prezzoResellerTasseEscluse * 1.05) + 5) * 1.15; // *1.15 adegua l'iva inclusa con l'iva a margine;
        break;
      case 'MOBILE':
        prezzoNegozioTasseIncluse = ((prezzoResellerTasseEscluse * 1.05) + 20) * 1.15; // *1.15 adegua l'iva inclusa con l'iva a margine
        break;
      case "MOBILE_NEW": // TODO_ sostituire con equazione come da "LEGENDA" MOBILE
        prezzoNegozioTasseIncluse = ((prezzoResellerTasseEscluse * 1.05) + 20) * VAT_22;
        break;
      case 'COMPONENTI':
        prezzoNegozioTasseIncluse = ((prezzoResellerTasseEscluse * 1.25) + 2.5) * VAT_22;
        break;
      case 'VARIE':
        prezzoNegozioTasseIncluse = ((prezzoResellerTasseEscluse * 1.5) + 0.5) * VAT_22;
        break;
      default:
        Logger.log(`DEBUG (Prezzi): prezzoResellerTasseEscluse non valido: ${prezzoResellerTasseEscluse}. Restituzione -1.`);
        return -1;
    }

    prezzoNegozioTasseIncluse = Prezzi.arrotondaPrezzoNegozio_(prezzoNegozioTasseIncluse);
    return prezzoNegozioTasseIncluse;
  }




  /**
   * Arrotonda un prezzo secondo regole specifiche per l'esposizione.
   * 1. Se prezzo <= 85: un solo decimale (0 o 9), arrotondato al più vicino.
   * 2. Se prezzo > 85: nessun decimale, unità finale 5 o 9, arrotondato al più vicino.
   *
   * @param {number} prezzoDaArrotondare Il prezzo originale da arrotondare.
   * @return {string} Il prezzo arrotondato come stringa.
   */
  static arrotondaPrezzoNegozio_(prezzoDaArrotondare) {
    Logger.log('Prezzo da arrotondare ricevuto: ' + prezzoDaArrotondare);
    var prezzoArrotondatoStr;

    if (prezzoDaArrotondare <= 85) {
      // Regola 1: prezzoDaArrotondare è uguale o inferiore a 85.
      // È ammesso un solo decimale dopo la virgola, che dev'essere uguale a 0 oppure 9.
      // Il primo decimale di prezzoDaArrotondare dev'essere arrotondato ad uno di questi 2 numeri.

      var prezzoBase = Math.floor(prezzoDaArrotondare); // Es: 70 da 70.123 o 70.987
      var parteDecimaleOriginale = prezzoDaArrotondare - prezzoBase; // Es: 0.123 o 0.987

      // Determiniamo se la parte decimale è più vicina a 0.0 o 0.9.
      // Il punto medio tra 0.0 e 0.9 è 0.45.
      // Se la parte decimale è < 0.45, arrotondiamo a .0.
      // Se la parte decimale è >= 0.45, arrotondiamo a .9 (gestisce anche il caso di equidistanza verso .9).
      if (parteDecimaleOriginale < 0.45) {
        prezzoArrotondatoStr = prezzoBase.toString() + ".0";
      } else {
        prezzoArrotondatoStr = prezzoBase.toString() + ".9";
      }

    } else {
      // Regola 2: prezzoDaArrotondare è superiore a 85.
      // Non sono ammessi decimali dopo la virgola.
      // La prima cifra (unità) di prezzoDaArrotondare dev'essere un 5 oppure un 9.
      // prezzoDaArrotondare dev'essere arrotondato al più vicino dei due numeri corrispondenti.

      var p = prezzoDaArrotondare;
      // Calcoliamo la base delle decine più vicina per difetto.
      // Es: per 86.3, basePerCandidati = 80. Per 101.2, basePerCandidati = 100.
      var basePerCandidati = Math.floor(p / 10) * 10;

      // Generiamo i candidati che terminano in 5 o 9 attorno alla base calcolata.
      // Questi coprono le opzioni ...X5, ...X9, (X+1)5, (X+1)9 più vicine.
      var candidati = [
        basePerCandidati - 5, // Es: 80-5=75 (o 100-5=95) -> forma (decine-1)5
        basePerCandidati - 1, // Es: 80-1=79 (o 100-1=99) -> forma (decine-1)9
        basePerCandidati + 5, // Es: 80+5=85 (o 100+5=105)
        basePerCandidati + 9  // Es: 80+9=89 (o 100+9=109)
      ];

      var prezzoFinaleNumerico = -1; // Valore iniziale
      var minDifferenza = Infinity;

      for (var i = 0; i < candidati.length; i++) {
        var candidato = candidati[i];
        var diff = Math.abs(p - candidato);

        if (diff < minDifferenza) {
          minDifferenza = diff;
          prezzoFinaleNumerico = candidato;
        } else if (diff === minDifferenza) {
          // In caso di parità di distanza, la regola è "al più vicino".
          // Se due numeri sono ugualmente vicini (es. 107 è equidistante da 105 e 109),
          // scegliamo il più alto tra i due candidati equidistanti.
          prezzoFinaleNumerico = Math.max(prezzoFinaleNumerico, candidato);
        }
      }
      prezzoArrotondatoStr = prezzoFinaleNumerico.toString();
    }

    Logger.log('Prezzo arrotondato finale: ' + prezzoArrotondatoStr);
    return prezzoArrotondatoStr;
  }


} // class Prezzi







function getEquazioneRetta(p1, p2) {
  return MyMath.coreGeneraEquazioneRetta_(p1, p2);
}

function getEquazioneParabola(p1, p2, p3) {
  return MyMath.coreGeneraEquazioneParabola_(p1, p2, p3);
}


function getEquazioneInterpola4(p1, p2, p3, p4) {
  return MyMath.coreGeneraEquazioneInterpola4_(p1, p2, p3, p4);
}


class MyMath {
  /**
 * Genera un oggetto che rappresenta l'equazione di una retta 
 * passante per due punti dati.
 * @param {object} p1 Oggetto che rappresenta il primo punto, con proprietà x e y.
 * @param {object} p2 Oggetto che rappresenta il secondo punto, con proprietà x e y.
 * @return {object} Un oggetto che rappresenta l'equazione della retta.
 */
  static coreGeneraEquazioneRetta_(p1, p2) {
    // Estrai le coordinate dai punti
    var x1 = p1.x, y1 = p1.y;
    var x2 = p2.x, y2 = p2.y;

    // Calcola i coefficienti a e b.
    var a = (y2 - y1) / (x2 - x1);
    var b = y1 - a * x1;

    // Crea l'oggetto equazione.
    var equazione = {
      calcolaY: function (x) {
        return a * x + b;
      },

      stampaEquazione: function () {
        var equazioneStringa = "";
        if (a !== 0) {
          equazioneStringa += a + "x";
        }
        if (b !== 0) {
          if (equazioneStringa !== "") {
            equazioneStringa += (b > 0 ? " + " : " - ") + Math.abs(b);
          } else {
            equazioneStringa += b;
          }
        }
        if (equazioneStringa === "") {
          equazioneStringa = "0";
        }
        return equazioneStringa;
      }
    };

    // Restituisci l'oggetto equazione.
    return equazione;
  }



  /**
   * Genera un oggetto che rappresenta l'equazione di una parabola 
   * passante per tre punti dati.
   * @param {object} p1 Oggetto che rappresenta il primo punto, con proprietà x e y.
   * @param {object} p2 Oggetto che rappresenta il secondo punto, con proprietà x e y.
   * @param {object} p3 Oggetto che rappresenta il terzo punto, con proprietà x e y.
   * @return {object} Un oggetto che rappresenta l'equazione della parabola.
   */
  static coreGeneraEquazioneParabola_(p1, p2, p3) {
    // Estrai le coordinate dai punti
    var x1 = p1.x, y1 = p1.y;
    var x2 = p2.x, y2 = p2.y;
    var x3 = p3.x, y3 = p3.y;

    // Calcola i coefficienti a, b e c.
    var a = ((y3 - y1) * (x2 - x1) - (y2 - y1) * (x3 - x1)) /
      ((x3 * x3 - x1 * x1) * (x2 - x1) - (x2 * x2 - x1 * x1) * (x3 - x1));
    var b = ((y2 - y1) - a * (x2 * x2 - x1 * x1)) / (x2 - x1);
    var c = y1 - a * x1 * x1 - b * x1;

    // Crea l'oggetto equazione.
    var equazione = {
      calcolaY: function (x) {
        return a * x * x + b * x + c;
      },

      stampaEquazione: function () {
        var equazioneStringa = "";
        if (a !== 0) {
          equazioneStringa += a + "x^2";
        }
        if (b !== 0) {
          if (equazioneStringa !== "") {
            equazioneStringa += (b > 0 ? " + " : " - ") + Math.abs(b) + "x";
          } else {
            equazioneStringa += b + "x";
          }
        }
        if (c !== 0) {
          if (equazioneStringa !== "") {
            equazioneStringa += (c > 0 ? " + " : " - ") + Math.abs(c);
          } else {
            equazioneStringa += c;
          }
        }
        if (equazioneStringa === "") {
          equazioneStringa = "0";
        }
        return equazioneStringa;
      }
    };

    // Restituisci l'oggetto equazione.
    return equazione;
  }




  /**
 * Genera un oggetto che rappresenta l'equazione di una curva interpolante
 * passante per quattro punti dati.
 * Utilizza l'interpolazione polinomiale di Lagrange.
 *
 * @param {object} p1 Oggetto che rappresenta il primo punto, con proprietà x e y.
 * @param {object} p2 Oggetto che rappresenta il secondo punto, con proprietà x e y.
 * @param {object} p3 Oggetto che rappresenta il terzo punto, con proprietà x e y.
 * @param {object} p4 Oggetto che rappresenta il quarto punto, con proprietà x e y.
 * @return {object} Un oggetto che rappresenta l'equazione interpolante.
 */
  static coreGeneraEquazioneInterpola4_(p1, p2, p3, p4) {
    // Estrai le coordinate dai punti
    var x1 = p1.x, y1 = p1.y;
    var x2 = p2.x, y2 = p2.y;
    var x3 = p3.x, y3 = p3.y;
    var x4 = p4.x, y4 = p4.y;

    // Calcola i coefficienti del polinomio interpolante di Lagrange
    var a = y1 / ((x1 - x2) * (x1 - x3) * (x1 - x4)) + y2 / ((x2 - x1) * (x2 - x3) * (x2 - x4)) +
      y3 / ((x3 - x1) * (x3 - x2) * (x3 - x4)) + y4 / ((x4 - x1) * (x4 - x2) * (x4 - x3));
    var b = -y1 * (x2 + x3 + x4) / ((x1 - x2) * (x1 - x3) * (x1 - x4)) -
      y2 * (x1 + x3 + x4) / ((x2 - x1) * (x2 - x3) * (x2 - x4)) -
      y3 * (x1 + x2 + x4) / ((x3 - x1) * (x3 - x2) * (x3 - x4)) -
      y4 * (x1 + x2 + x3) / ((x4 - x1) * (x4 - x2) * (x4 - x3));
    var c = y1 * (x2 * x3 + x2 * x4 + x3 * x4) / ((x1 - x2) * (x1 - x3) * (x1 - x4)) +
      y2 * (x1 * x3 + x1 * x4 + x3 * x4) / ((x2 - x1) * (x2 - x3) * (x2 - x4)) +
      y3 * (x1 * x2 + x1 * x4 + x2 * x4) / ((x3 - x1) * (x3 - x2) * (x3 - x4)) +
      y4 * (x1 * x2 + x1 * x3 + x2 * x3) / ((x4 - x1) * (x4 - x2) * (x4 - x3));
    var d = -y1 * (x2 * x3 * x4) / ((x1 - x2) * (x1 - x3) * (x1 - x4)) -
      y2 * (x1 * x3 * x4) / ((x2 - x1) * (x2 - x3) * (x2 - x4)) -
      y3 * (x1 * x2 * x4) / ((x3 - x1) * (x3 - x2) * (x3 - x4)) -
      y4 * (x1 * x2 * x3) / ((x4 - x1) * (x4 - x2) * (x4 - x3));

    // Crea l'oggetto equazione.
    var equazione = {
      calcolaY: function (x) {
        return a * x * x * x + b * x * x + c * x + d;
      },

      stampaEquazione: function () {
        var equazioneStringa = "";
        if (a !== 0) {
          equazioneStringa += a + "x^3";
        }
        if (b !== 0) {
          if (equazioneStringa !== "") {
            equazioneStringa += (b > 0 ? " + " : " - ") + Math.abs(b) + "x^2";
          } else {
            equazioneStringa += b + "x^2";
          }
        }
        if (c !== 0) {
          if (equazioneStringa !== "") {
            equazioneStringa += (c > 0 ? " + " : " - ") + Math.abs(c) + "x";
          } else {
            equazioneStringa += c + "x";
          }
        }
        if (d !== 0) {
          if (equazioneStringa !== "") {
            equazioneStringa += (d > 0 ? " + " : " - ") + Math.abs(d);
          } else {
            equazioneStringa += d;
          }
        }
        if (equazioneStringa === "") {
          equazioneStringa = "0";
        }
        return equazioneStringa;
      }
    };

    // Restituisci l'oggetto equazione.
    return equazione;
  }


}



/**
 * Esempio di utilizzo della funzione generaEquazioneParabola_.
 */
function testGeneraEquazione() {

  /*
  Genera l'immagine del grafo di una equazione di terzo grado, passante da questi quattro punti:
1. (50, 1.1)
2. (150, 1.09)
3. (450, 1.07)
4. (1000, 1.06) 
   */

  /*
  var x1 = 50, y1 = 1.1;
  var x2 = 300, y2 = 1.07;
  var x3 = 750, y3 = 1.05;
  //var equazione = coreGeneraEquazioneRetta_(x1, y1, x2, y2);
  var equazione = MyMath.getEquazioneParabola(x1, y1, x2, y2, x3, y3);
  */


  var p1 = { x: 50, y: 1.1 };
  var p2 = { x: 150, y: 1.09 };
  var p3 = { x: 450, y: 1.07 };
  var p4 = { x: 1000, y: 1.06 };
  var equazione = MyMath.getEquazioneInterpola4(p1, p2, p3, p4);


  var yCalcolato = equazione.calcolaY(1500);
  Logger.log(yCalcolato);
  Logger.log(equazione.stampaEquazione());
}







