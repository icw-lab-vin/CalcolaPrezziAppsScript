/**
 * Per rappresentare ad esempio, l'attributo 'Altre specifiche'
 */
class AttributoMultiplo {
  static isAttributoMultiplo (nomeAttributo){
    var attributiStatici = ['Specifiche per modello', 'Altre specifiche'];
    return attributiStatici.includes(nomeAttributo);
  }


  constructor(databaseSheet, nomeAttributo) {
    var dbsh = databaseSheet; // alias
    var dbdr = dbsh.getDataRange();
    var dbdv = dbdr.getDisplayValues();
    var dbntest = dbdv[0];
    var nomeAttributoIndex = dbntest.indexOf('nome_attributo'); // 0
    var valoreCaratteristicaIndex = dbntest.indexOf('valore_caratteristica'); // 1
    this.elencoValoriConosciuti = [];

    for (var r = 1; r < dbdv.length; r++) { // scorro le righe
      var nomeAttributoValue = dbdv[r][nomeAttributoIndex];
      if (nomeAttributoValue == nomeAttributo) { // se mi servono 'Altre specifiche', è un valore 'commento'?
        elencoValoriAmmessi[elencoValoriAmmessi.length] = dbdv[r][valoreCaratteristicaIndex];
      }
    }
  }

  isValoreConosciuto(valore){
    return this.elencoValoriConosciuti.includes(valore);
  }

  /**
   * @param {String} separatoreValoriNoti carattere da utilizzare per separare l'elenco dei valori noti
   * @param {String} separatoreValoriSconosciuti carattere da utilizzare per separare i 2 elenchi
   * @param {String} separatoreValoriSconosciuti carattere da utilizzare per separare l'elenco dei valori sconosciuti
   * @param {Boolean} useWhiteSpaces usa spazi vuoti per separare le caratteristiche, oltre i separatori
   */
  dividiPerValoriNoti(cellaValue, separatoreValoriNoti, separatoreValoriSconosciuti, useWhiteSpaces){
    var newCellaValue = '';
    var valoriSconosciuti = '';
    // controllo valori noti
    for (var valore of this.elencoValoriConosciuti){
      if (cellaValue.includes(valore)){ // separo i valori conosciuti
       newCellaValue += valore + separatoreValoriNoti;
       if (useWhiteSpaces) {
        newCellaValue += ' ';
       }
      }
      cellaValue.replace(valore, ''); // valore già analizzato, lo elimino
    }

    // aggiungo il separatore dei 2 elenchi (noti/sconosciuti)
    if (useWhiteSpaces) {
        newCellaValue += ' ';
       } else {
        newCellaValue += ' ';
       }

    valoriSconosciuti = cellaValue.trim().replace(',,,',',').replace(',,',',').replace(',,',',');
    newCellaValue += valoriSconosciuti + ' ' + separatoreValoriSconosciuti + ' ' + valoriSconosciuti;
    return newCellaValue;
  }
}
