var INV_LAPTOP_SS_ID = '1Pp295-yAA1Z1-_dkWAuntZeTcwCDPnUDjxY4d5vimfI';
var INV_MOBILE_SS_ID = '1Nton21UUquwYq9bt5_ecexLAS2UZLZr3rusEYNCna3Y';
var INV_DESKTOP_SS_ID = '1fSbzYt8ZuaOdFmXPKJPlEkTfDSnwvaf7OWc0n-vz_ps';

/**
 * LA CLASSE INVENTARIO è stata copiata da OrdCli[AMM] il 24/03/2023
 * quando già esisteva per la prenotazione prodotti
 * continua qui con la numerazione 1.1
 */

class GestoreInventari {
  static getInventarioByCategoria(nomeCategoria) {
    // nomeCategoria = nomeCategoria.toUpperCase();
    var SS_ID = null;
    var prontiSheetName = '';
    var inventario = null;

    switch (nomeCategoria) {
      case 'Laptop':
        SS_ID = INV_LAPTOP_SS_ID;
        prontiSheetName = 'PRONTI';
        var inventario = new InventarioDevices(SS_ID, prontiSheetName);
        break;
      case 'Mobile':
        SS_ID = INV_MOBILE_SS_ID;
        prontiSheetName = 'PRONTI';
        var inventario = new InventarioDevices(SS_ID, prontiSheetName);
        break;
      case 'Desktop':
        SS_ID = INV_DESKTOP_SS_ID;
        prontiSheetName = 'PRONTI';
        var inventario = new InventarioDevices(SS_ID, prontiSheetName);
        break;
      case 'Monitor':
        SS_ID = INV_DESKTOP_SS_ID;
        prontiSheetName = 'MONITOR';
        var inventario = new InventarioDevices(SS_ID, prontiSheetName);
        break;
      /* case 'COMPONENTI':
        SS_ID = INV_COMPONENTI_SS_ID;
        prontiSheetName = 'Componenti';
        var inventario = new InventarioArticoli(SS_ID, prontiSheetName);
        break; */
    }

    return inventario;
  }
}

/**
 * Apre un inventario, di quelli composti da dispositivi, tipo PC o smartphone
 */
class InventarioDevices {
  constructor(SS_ID, prontiSheetName) {
    var io = this; // DEBUG
    this.ss = SpreadsheetApp.openById(SS_ID);
    this.prontish = this.ss.getSheetByName(prontiSheetName); // REALE
    this.prontidr = this.prontish.getDataRange();
    this.prontidv = this.prontidr.getValues();
    this.prontiIntest = this.prontidv[0];
    this.prontiNotes = this.prontidr.getNotes();

    this.prontiSNindex = this.prontiIntest.indexOf('S/N');
    this.prontiCLIENTEindex = this.prontiIntest.indexOf('Cliente');
    this.prontiIDindex = this.prontiIntest.indexOf('ID');

    this.isProntiSheetChanged = false;
    this.isRicondizionareSheetChanged = false;

    // INIT RICONDIZIONARE_SHEET
    this.ricondizionaresh = null; // AL MOMENTO DISABILITATO
    /* this.ricondizionaresh = this.ss.getSheetByName('Ricondizionare');
    this.ricondizionaredr = this.ricondizionaresh.getDataRange();
    this.ricondizionaredv = this.ricondizionaredr.getDisplayValues();
    this.ricondizionareintest = this.ricondizionaredv[0];
    this.ricondizionareNotes = this.ricondizionaredr.getNotes();
    this.ricondizionareSNindex = this.ricondizionareintest.indexOf('S/N');
    this.ricondizionareCLIENTEindex = this.ricondizionareintest.indexOf('Cliente');
    this.ricondizionareIDindex = this.ricondizionareintest.indexOf('ID');*/
  } // ----------------------------                         constructor END

  /* return String serialNumber of the reserved product, if found
  */
  prenotaDevice(deviceID, orderID) {
    var sn = '';

    // PRIMA CONTROLLO SU PRONTI
    for (var row of this.prontidv) {
      if ( // isProductAvailable(row)
        (row[this.prontiIDindex] == deviceID) // l'ID del device da prenotare viene trovato sulla colonna ID
        && (row[this.prontiCLIENTEindex] == '') // La colonna 'Cliente' è libera
        && (row[this.prontiSNindex] != '') // La colonna 'S/N' non è vuota
      ) {
        var rowIndex = this.prontidv.indexOf(row); // funziona ???
        this.prontiNotes[rowIndex][this.prontiCLIENTEindex] = MySheets.todayItaliano();
        row[this.prontiCLIENTEindex] = orderID;
        sn = row[this.prontiSNindex];
        this.isProntiSheetChanged = true;
        break; // controllare che esca dal FOR
      }
    }


    if (sn == '') { // ricerca su PRONTI andata a vuoto, controllo su Ricondizionare
      if (this.ricondizionaresh != null) { // non sarà eseguito su inventario Mobile
        for (var row of this.ricondizionaredv) {
          if ( // isProductAvailable(row)
            (row[this.ricondizionareIDindex] == deviceID) // l'ID del device da prenotare viene trovato sulla colonna ID
            && (row[this.ricondizionareCLIENTEindex] == '') // La colonna 'Cliente' è libera
            && (row[this.ricondizionareSNindex] != '') // La colonna 'S/N' non è vuota
          ) { // ID trovato & disponibile, il device viene prenotato
            var rowIndex = this.ricondizionaredv.indexOf(row); // funziona ???
            this.ricondizionareNotes[rowIndex][this.ricondizionareCLIENTEindex] = MySheets.todayItaliano();
            row[this.ricondizionareCLIENTEindex] = orderID;
            sn = row[this.ricondizionareSNindex];
            this.isRicondizionareSheetChanged = true;
            break; // controllare che esca dal FOR
          }
        }
      }
    }

    return sn;
  }


  /* @param sn serial number of the product to be released
  /* @param orderID used to be sure that S/N is correct
  return @boolean isReleased */
  liberaDevice(sn, orderID) {
    var liberato = false;

    if (this.ricondizionaresh != null) { // non sarà eseguito su inventario Mobile
      for (var row of this.ricondizionaredv) {
        if ( // productMatchs(row)
          (row[this.ricondizionareCLIENTEindex] == orderID) // Probabilmente inutile, ma evita possibili S/N omonimi o altri errori di sincronizzazione
          && (row[this.ricondizionareSNindex] == sn) // 'S/N' corrisponde
        ) { // Trovato, il device viene liberato
          var rowIndex = this.ricondizionaredv.indexOf(row); // funziona ???
          this.ricondizionareNotes[rowIndex][this.ricondizionareCLIENTEindex] = '';
          row[this.ricondizionareCLIENTEindex] = '';
          liberato = true;
          this.isRicondizionareSheetChanged = true;
          break; // controllare che esca dal FOR
        }
      }
    }

    if (!liberato) { // ricerca su ricondizionare andata a vuoto, controllo su pronti
      for (var row of this.prontidv) {
        if ( // productMatchs(row)
          (row[this.prontiCLIENTEindex] == orderID) // Probabilmente inutile, ma evita possibili S/N omonimi o altri errori di sincronizzazione
          && (row[this.prontiSNindex] == sn) // 'S/N' corrisponde
        ) {
          var rowIndex = this.prontidv.indexOf(row); // funziona ???
          this.prontiNotes[rowIndex][this.prontiCLIENTEindex] = ''; // rimuove note
          row[this.prontiCLIENTEindex] = ''; // rimuove ID ordine
          liberato = true;
          this.isProntiSheetChanged = true;
          break; // controllare che esca dal FOR
        }
      }
    }

    return liberato;
  }

  // salva modifiche
  applyChanges() {
    if (this.isRicondizionareSheetChanged) {
      this.ricondizionaredr.setValues(this.ricondizionaredv);
      this.ricondizionaredr.setNotes(this.ricondizionareNotes);
    }
    if (this.isProntiSheetChanged) {
      this.prontidr.setValues(this.prontidv);
      this.prontidr.setNotes(this.prontiNotes);
    }
  }
}


// Accessori, alimentatori, Ricambi
class InventarioArticoli {

}