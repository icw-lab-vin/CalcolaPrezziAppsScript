// =================================================================
// ============== CONFIGURAZIONI GLOBALI ===========================
// =================================================================

var _colonneMustMatch = {
  colonneLaptop: ['Marca', /*'Famiglia Modello', 'Livello Prodotto',*/ 'Modello', 'Estetica', 'CPU', 'RAM', 'Storage', 'Display'],
  colonneDesktop: ['Marca',/* 'Famiglia Modello', 'Livello Prodotto',*/ 'Modello', 'Formato', 'Estetica', 'CPU', 'RAM', 'Storage'],
  // colonneMobile: ['Sottocategoria', 'Marca', 'Modello', 'Storage', 'Estetica', /*'RAM',*/ 'Network', 'Difetti'], // provo 'Famiglia Modello' obbligatorio
  colonneMobile: ['Sottocategoria', 'Marca', 'Famiglia Modello', 'Modello', 'Storage', 'Estetica', /*'RAM',*/ 'Network', 'Difetti'],
  colonneMonitor: ['Marca', 'Marca_Modello', 'Display', 'Display(grade)', 'Estetica', 'Dettaglio_Display', 'Risoluzione', 'Video Input']
};

var _radiceComponenti = {
  Mobile: ['Modello', 'Storage'],
  Desktop: ['Modello', 'Formato'],
  Laptop: ['Modello', 'Display']
};

// =================================================================
// ============== FUNZIONI DI INIZIALIZZAZIONE =====================
// =================================================================




function initCalcolaPrezziDaSelezioneMancanti() {
  var sovrascriviPrezziEsistenti = false;
  smistaCalcolaPrezziDaSelezione_(sovrascriviPrezziEsistenti);
}

function initCalcolaPrezziDaSelezioneSovrascrivendo() {
  var sovrascriviPrezziEsistenti = true;
  smistaCalcolaPrezziDaSelezione_(sovrascriviPrezziEsistenti);
}

function smistaCalcolaPrezziDaSelezione_(sovrascriviPrezziEsistenti) {
  var ui = SpreadsheetApp.getUi();
  var activesh = SpreadsheetApp.getActiveSheet();
  var activeshName = activesh.getName();
  if (activeshName.indexOf('import') != 0) {
    ui.alert('Annullato. Mi serve un foglio import.', ui.ButtonSet.OK);
    return;
  }
  var categoria = activeshName.replace('import', '');
  var colonneMustMatch, ssid, devId;

  switch (categoria) {
    case 'Laptop':
      colonneMustMatch = _colonneMustMatch.colonneLaptop;
      ssid = INV_LAPTOP_SS_ID;
      devId = 'S/N';
      break;
    case 'Desktop':
      colonneMustMatch = _colonneMustMatch.colonneDesktop;
      ssid = INV_DESKTOP_SS_ID;
      devId = 'S/N';
      break;
    case 'Mobile':
      colonneMustMatch = _colonneMustMatch.colonneMobile;
      ssid = INV_MOBILE_SS_ID;
      devId = 'S/N';
      break;
    case 'Monitor':
      colonneMustMatch = _colonneMustMatch.colonneMonitor;
      ssid = INV_DESKTOP_SS_ID;
      devId = 'ID';
      break;
    default:
      ui.alert("Annullato. Categoria sconosciuta '" + categoria + "'", ui.ButtonSet.OK);
      return;
  }
  calcolaPrezziDaSelezioneCore_(activesh, categoria, colonneMustMatch, ssid, devId, sovrascriviPrezziEsistenti);
}



// =================================================================
// ============== FUNZIONI HELPER DI PREPARAZIONE DATI =============
// =================================================================

/**
 * Carica il DB Master in memoria per una data categoria.
 * @param {string} categoria La categoria di prodotto (es. "Laptop").
 * @param {SpreadsheetApp.Spreadsheet} ss Lo spreadsheet attivo.
 * @returns {{dbMap: Map, dbHeaders: string[]}} Un oggetto contenente la mappa dei dati e le intestazioni.
 */
function _caricaDatiMaster_(categoria, ss) {
  const dbSheetName = "DB " + categoria;
  const dbSheet = ss.getSheetByName(dbSheetName);
  const dbMap = new Map();
  let dbHeaders = [];

  if (dbSheet) {
    const dbData = dbSheet.getDataRange().getValues();
    dbHeaders = dbData.shift() || [];
    const chiaveComponenti = _radiceComponenti[categoria] || ['Modello'];
    const chiaveIndici = chiaveComponenti.map(c => dbHeaders.indexOf(c));

    dbData.forEach(row => {
      const chiave = chiaveIndici.map(i => row[i]).join('||');
      if (chiave) {
        const rowData = {};
        dbHeaders.forEach((header, index) => {
          rowData[header] = row[index];
        });
        dbMap.set(chiave, rowData);
      }
    });
    Logger.log(`Caricati ${dbMap.size} record unici dal database '${dbSheetName}'.`);
  } else {
    Logger.log(`ATTENZIONE: Foglio database '${dbSheetName}' non trovato.`);
  }
  return { dbMap, dbHeaders };
}

/**
 * Arricchisce una DeviceList con i dati presi dal DB di riferimento.
 */
function _arricchisciDeviceListDaDB_(deviceList, dbMap, dbHeaders, categoria, isSelection, warnings) {
  if (dbMap.size === 0) return;
  const chiaveComponenti = _radiceComponenti[categoria] || ['Modello'];
  for (const device of deviceList.getDevices()) {
    const chiave = chiaveComponenti.map(c => device[c]).join('||');
    if (dbMap.has(chiave)) {
      const datiMaster = dbMap.get(chiave);
      for (const header of dbHeaders) {
        if (datiMaster[header]) { // Sovrascrive solo se il dato master non è vuoto
          if (isSelection && device[header] && device[header] !== datiMaster[header]) {
            const warningMsg = `AVVISO per S/N ${device.getIdentifierValue()}: Corretto '${header}' da '${device[header]}' a '${datiMaster[header]}' in base al DB.`;
            if (!warnings.includes(warningMsg)) warnings.push(warningMsg);
          }
          device[header] = datiMaster[header];
        }
      }
    }
  }
}


// =================================================================
// ============== MOTORE PRINCIPALE DI CALCOLO =====================
// =================================================================

function calcolaPrezziDaSelezioneCore_(activesh, categoria, colonneMustMatch, inventSpreadId, deviceIdentifier, sovrascritturaAbilitati) {
  var ui = SpreadsheetApp.getUi();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var warnings = [];
  Logger.log(`--- INIZIO CALCOLO PREZZI (Categoria: ${categoria}) ---`);

  // 1. CARICA IL DB MASTER
  const { dbMap, dbHeaders } = _caricaDatiMaster_(categoria, ss);

  // 2. PREPARA LA LISTA DEI PRODOTTI DA PREZZARE
  var range = activesh.getActiveRange();
  var rangeStartRow = range.getRow();
  var rangeEndRow = range.getLastRow();
  var dr = activesh.getDataRange();
  var activeint = dr.offset(0, 0, 1, activesh.getLastColumn()).getValues()[0];
  var activedr = dr.offset(rangeStartRow - 1, 0, rangeEndRow - rangeStartRow + 1, activeint.length);
  var activedv = activedr.getValues();
  activedv.unshift(activeint);
  var activeDeviceList = DeviceList.newDeviceList(activedv, deviceIdentifier);
  _arricchisciDeviceListDaDB_(activeDeviceList, dbMap, dbHeaders, categoria, true, warnings);


  // 3. PREPARA LA LISTA DEGLI ESEMPI
  var esempiAttiviDeviceList = null;
  // --- MODIFICA: La fonte primaria degli esempi ora è 'import[Categoria]' ---
  var listinoSheetName = 'import' + categoria;
  var listinosh = ss.getSheetByName(listinoSheetName);

  if (listinosh != null) {
    var listinodv = listinosh.getDataRange().getValues();
    // NOTA: L'identificatore primario per importLaptop è 'S/N', non 'ID'.
    // La classe DeviceList lo gestirà correttamente.
    esempiAttiviDeviceList = DeviceList.newDeviceList(listinodv, deviceIdentifier);
    _arricchisciDeviceListDaDB_(esempiAttiviDeviceList, dbMap, dbHeaders, categoria, false, warnings);
  } else { // --- NUOVA LOGICA CON PROMPT --- Gestisce il caso in cui il foglio import Non viene trovato
    const response = ui.prompt(
      '⚠️ Foglio Dati Mancante',
      `Il foglio degli esempi "${listinoSheetName}" non è stato trovato.\n\nContinuare usando solo i dati storici dal foglio "Prodotti ${categoria}"?`,
      ui.ButtonSet.YES_NO
    );

    if (response.getSelectedButton() == ui.Button.YES) {
      // L'utente ha scelto di continuare. Inizializziamo una DeviceList vuota
      // per permettere allo script di proseguire senza errori.
      var dbProdottiSh_perFallback = ss.getSheetByName('Prodotti ' + categoria);
      var intestazioni = dbProdottiSh_perFallback.getRange(1, 1, 1, dbProdottiSh_perFallback.getLastColumn()).getValues();
      esempiAttiviDeviceList = DeviceList.newDeviceList(intestazioni, 'ID');
      /*
      // FALLBACK/ALTERNATIVA COMMENTATO -- Genera Una vista vuota nel caso in cui si preferisca andare avanti anche senza foglio import
      esempiAttiviDeviceList = DeviceList.newDeviceList([dbProdottiSh.getRange(1,1,1,dbProdottiSh.getLastColumn()).getValues()[0]], 'ID');
      */
    } else {
      // L'utente ha annullato l'operazione.
      ss.toast('Operazione annullata dall\'utente.');
      return; // Interrompe completamente la funzione
    }
  }


  var dbProdottiSheetName = 'Prodotti ' + categoria;
  var dbProdottiSh = ss.getSheetByName(dbProdottiSheetName);
  var dbProdottiDv = dbProdottiSh.getDataRange().getValues();

  if (esempiAttiviDeviceList) {
    esempiAttiviDeviceList.addDevicesFromDataValues(dbProdottiDv, true);
  } else {
    esempiAttiviDeviceList = DeviceList.newDeviceList(dbProdottiDv, 'ID');
  }
  _arricchisciDeviceListDaDB_(esempiAttiviDeviceList, dbMap, dbHeaders, categoria, false, warnings);

  // 4. ESEGUI IL CALCOLO
  var variazioniSheetName = 'Variazioni ' + categoria;
  var equivalenzeSheetName = 'Equivalenze ' + categoria;
  var gestorePrezzi = DatabaseVariazioniPrezzi.newDatabaseVariazioniPrezzi(ss, variazioniSheetName, categoria, equivalenzeSheetName);
  var elencoRisultati = gestorePrezzi.calcolaPrezziMancanti(esempiAttiviDeviceList, activeDeviceList, colonneMustMatch, sovrascritturaAbilitati);

  if (elencoRisultati.size == 0) {
    ui.alert('Nessun risultato', 'Impossibile calcolare i prezzi. Controlla i log.', ui.ButtonSet.OK);
    return;
  }

  // 5. MOSTRA I RISULTATI
  var invSheetName = (categoria === 'Monitor') ? 'MONITOR' : 'PRONTI';
  var inventSheetId = SpreadsheetApp.openById(inventSpreadId).getSheetByName(invSheetName).getSheetId();
  var tmp = HtmlService.createTemplateFromFile('tabellaPrezziCalcolatiX_Azioni');

  tmp.results = Array.from(elencoRisultati.values());
  tmp._categoria = categoria;
  tmp._sovrascritturaAbilitata = sovrascritturaAbilitati;
  tmp.inventSpreadId = inventSpreadId;
  tmp.inventSheetId = inventSheetId;
  tmp.inventSpreadName = 'inv' + categoria;
  tmp.inventSheetName = invSheetName;
  tmp.warnings = JSON.stringify(warnings);

  var out = tmp.evaluate();
  out.setHeight(400);
  out.setWidth(1000);
  ui.showModelessDialog(out, 'Prezzi Calcolati');
}






// TODO
function risolviSingolaCaratteristica(activesh) {
  var categoria = 'Laptop';
  var colonneMustMatch = ['Marca', 'Modello', 'Estetica', 'CPU', 'RAM', 'DDR TYPE', 'Storage', 'Ottico', 'Licenza', 'Display', 'Risoluzione', 'Webcam', 'Batteria', 'Grafica', 'Altre specifiche', 'Difetti'];

  calcolaPrezziDaSelezioneCore_(activesh, categoria, colonneMustMatch, INV_LAPTOP_SS_ID, 'S/N');
}




/**
 * Salva un nuovo prezzo in un foglio inventario.
 * AGGIORNATO: Esegue un controllo per S/N duplicati prima di scrivere.
 *
 * @param {object} nuovoPrezzo Oggetto contenente i dettagli del prezzo da salvare. Esempio:
 * {
 * identifierName: 'S/N',
 * identifierValue: 'CNU3379Y64',
 * prezzoValue: 411.8,
 * invSpreadID: '1Pp295-yAA1Z1-_dkWAuntZeTcwCDPnUDjxY4d5vimfI', // INV LAPTOP
 * invSheetName: 'PRONTI'
 * }
 * @param {boolean} sovrascritturaAbilitata Indica se sovrascrivere un prezzo esistente.
 */
function salvaNuovoPrezzoScript(nuovoPrezzo, sovrascritturaAbilitata) {
  var ui = SpreadsheetApp.getUi();
  /*
   ui.alert(
            'identifierName ' + nuovoPrezzo.identifierName + '\n' +
            'identifierValue ' + nuovoPrezzo.identifierValue + '\n' +
            'nuovoPrezzo ' + nuovoPrezzo.nuovoPrezzo + '\n' +
            'invSpreadID ' + nuovoPrezzo.invSpreadID + '\n' +
            'invSheetName ' + nuovoPrezzo.invSheetName
        );
        return;
  */

  try {
    var ss = SpreadsheetApp.openById(nuovoPrezzo.invSpreadID);
    var sh = ss.getSheetByName(nuovoPrezzo.invSheetName);

    if (!sh) {
      ui.alert("Errore", "Foglio inventario non trovato: " + nuovoPrezzo.invSheetName, ui.ButtonSet.OK);
      return;
    }

    var dv = sh.getDataRange().getValues();
    var intest = dv[0];
    var idIndex = intest.indexOf(nuovoPrezzo.identifierName);

    if (idIndex === -1) {
      ui.alert("Errore", "Colonna identificatore non trovata: " + nuovoPrezzo.identifierName, ui.ButtonSet.OK);
      return;
    }

    // Logica per trovare tutte le corrispondenze
    var matchingRows = [];
    for (var i = 1; i < dv.length; i++) {
      if (dv[i][idIndex] == nuovoPrezzo.identifierValue) {
        matchingRows.push(i + 1); // Memorizza i numeri di riga (1-based)
      }
    }

    // Controlla il numero di corrispondenze trovate
    if (matchingRows.length > 1) {
      ui.alert(
        '⚠️ Errore: S/N Duplicato',
        `Trovato S/N duplicato '${nuovoPrezzo.identifierValue}' nelle righe: ${matchingRows.join(', ')}.\n\nImpossibile salvare il prezzo. Correggere i duplicati nel foglio '${sh.getName()}' e riprovare.`,
        ui.ButtonSet.OK
      );
      return;
    }

    if (matchingRows.length === 0) {
      ui.alert("Prodotto non Trovato", `Il prodotto con ${nuovoPrezzo.identifierName} '${nuovoPrezzo.identifierValue}' non è stato trovato.`, ui.ButtonSet.OK);
      return;
    }

    var deviceRow = matchingRows[0]; // Numero di riga 1-based

    var prezzoValIndex = intest.indexOf('Prezzo (i.e.)');
    var prezzoEtaIndex = intest.indexOf('Prezzo_dal');

    var prezzoValCell = sh.getRange(deviceRow, prezzoValIndex + 1);
    var checkValue = prezzoValCell.getValue();

    if (!sovrascritturaAbilitata && checkValue !== '') {
      ui.alert("Operazione Annullata", "Per sicurezza non ho sovrascritto il valore esistente '" + checkValue + "'.", ui.ButtonSet.OK);
      return;
    }

    prezzoValCell.setValue(nuovoPrezzo.prezzoValue);

    if (prezzoEtaIndex !== -1) {
      // Se hai una libreria MySheets con todayItaliano(), puoi lasciarla,
      // altrimenti la versione standard è Utilities.formatDate
      var today = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), "dd/MM/yyyy");
      sh.getRange(deviceRow, prezzoEtaIndex + 1).setValue(today);
    }

    var isPrezzoChanged = (nuovoPrezzo.prezzoValue != checkValue);
    // Prezzo impostato, a questo punto controllo se presente su Amz, eBay, Ricond.
    if (isPrezzoChanged) {
      var amzIndex = intest.indexOf('amz');
      var riconIndex = intest.indexOf('Ricon');
      var ebayIndex = intest.indexOf('eBay');
      var widIndex = intest.indexOf('WID');

      if (amzIndex != -1) {  // era in vendita su amazon?
        var amzCell = sh.getRange(deviceRow, amzIndex + 1);
        if (amzCell.getValue() == '✔') {
          amzCell.setValue('↺');
        }
      }
      if (riconIndex != -1) { // era in vendita su Ricondizionato.it?
        var riconCell = sh.getRange(deviceRow, riconIndex + 1);
        if (riconCell.getValue() == '✔') {
          riconCell.setValue('↺');
        }
      }
      if (ebayIndex != -1) { // era in vendita su ebay?
        var ebayCell = sh.getRange(deviceRow, ebayIndex + 1);
        if (ebayCell.getValue() == '✔') {
          ebayCell.setValue('↺');
        }
      }
      if (widIndex != -1) { // era in vendita su Where Is It?
        var widCell = sh.getRange(deviceRow, widIndex + 1);
        if (widCell.getValue() == 'V') {
          widCell.setBackground('YELLOW');
        }
      }
    } // isPrezzoChanged

  } catch (e) {
    ui.alert("Si è verificato un errore: " + e.message);
  }
}







/**
 * Cancella il prezzo di un prodotto specifico da un foglio inventario.
 * La colonna 'Prezzo_dal' non viene modificata.
 * Esegue un controllo per S/N duplicati prima di agire.
 *
 * @param {object} identifiers Oggetto con i dati per identificare il prodotto.
 * Esempio: { identifierName: 'S/N', identifierValue: 'XYZ123', invSpreadID: '...', invSheetName: 'PRONTI' }
 */
function cancellaPrezzoScript(identifiers) {
  var ui = SpreadsheetApp.getUi();

  try {
    var ss = SpreadsheetApp.openById(identifiers.invSpreadID);
    var sh = ss.getSheetByName(identifiers.invSheetName);

    if (!sh) {
      ui.alert("Errore", "Foglio inventario non trovato: " + identifiers.invSheetName, ui.ButtonSet.OK);
      return;
    }

    var dv = sh.getDataRange().getValues();
    var intest = dv[0];
    var idIndex = intest.indexOf(identifiers.identifierName);

    if (idIndex === -1) {
      ui.alert("Errore", "Colonna identificatore non trovata: " + identifiers.identifierName, ui.ButtonSet.OK);
      return;
    }

    // --- Logica per trovare tutte le corrispondenze ---
    var matchingRows = [];
    for (var i = 1; i < dv.length; i++) {
      if (dv[i][idIndex] == identifiers.identifierValue) {
        matchingRows.push(i + 1); // Memorizza i numeri di riga (1-based)
      }
    }

    // --- Controlla il numero di corrispondenze trovate ---
    if (matchingRows.length > 1) {
      ui.alert(
        '⚠️ Errore: S/N Duplicato',
        `Trovato S/N duplicato '${identifiers.identifierValue}' nelle righe: ${matchingRows.join(', ')}.\n\nImpossibile cancellare il prezzo.`,
        ui.ButtonSet.OK
      );
      return;
    }

    if (matchingRows.length === 0) {
      ui.alert("Prodotto non Trovato", `Il prodotto con ${identifiers.identifierName} '${identifiers.identifierValue}' non è stato trovato.`, ui.ButtonSet.OK);
      return;
    }

    // --- Azione di cancellazione ---
    var deviceRow = matchingRows[0]; // Numero di riga 1-based
    var prezzoValIndex = intest.indexOf('Prezzo (i.e.)');
    var prezzoCancellato = false;

    // Cancella solo il prezzo
    if (prezzoValIndex !== -1) {
      var prezzoCell = sh.getRange(deviceRow, prezzoValIndex + 1);
      if (prezzoCell.getValue() !== '') {
        prezzoCell.clearContent();
        prezzoCancellato = true;
      }
    }

    // Se un prezzo è stato effettivamente cancellato, aggiorna lo stato dei marketplace
    if (prezzoCancellato) {
      var amzIndex = intest.indexOf('amz');
      if (amzIndex != -1 && sh.getRange(deviceRow, amzIndex + 1).getValue() == '✔') {
        sh.getRange(deviceRow, amzIndex + 1).setValue('↺');
      }
      // Aggiungere qui logica simile per altri canali se necessario (Ricon, eBay, etc.)
    }

    ss.toast('* PREZZO CANCELLATO *');

  } catch (e) {
    ui.alert("Si è verificato un errore: " + e.message);
  }
}







function salvaNuovaRegolaScript(nuovaRegola) {
  var ui = SpreadsheetApp.getUi();

  if (nuovaRegola.isEquivalenza) {
    salvaNuovaEquivalenzaCore_(nuovaRegola);
  } else {
    salvaNuovaVarianteCore_(nuovaRegola);
  }
  /* ui.alert(  // DEBUG
    'Salvo la nuova *' + nuovaRegola.tipoRegola + '*\n' +
    'nomeAttributo ' + nuovaRegola.nomeAttributo + '\n' +
    'valoreMinore ' + nuovaRegola.valoreMinore + '\n' +
    'valoreMaggiore ' + nuovaRegola.valoreMaggiore + '\n' +
    'importoDiff ' + nuovaRegola.importoDiff + '\n' +
    'tipoDiffChar ' + nuovaRegola.tipoDiffChar + '\n' +
    'isEquivalenza ' + nuovaRegola.isEquivalenza + '\n' +
    'categoria ' + nuovaRegola.categoria + '\n'
  ); */
}


function salvaNuovaVarianteCore_(nuovaRegola) {
  // var ui = SpreadsheetApp.getUi();
  // DEBUG ↓
  /* var nuovaRegola = {
    categoria: 'Laptop',
    nomeAttributo: 'CPU',
    valoreMinore: 'Core iProvaMinore',
    valoreMaggiore: 'Core iProvaMaggiore',
    importoDiff: 5,
    tipoDiffChar: '€',
    isEquivalenza: false,
    tipoRegola: 'Variante'
  } */

  var ss = SpreadsheetApp.getActiveSpreadsheet(); // per client: .openById(GESTORE_SINTASSI_ID);
  var sh = ss.getSheetByName('Variazioni ' + nuovaRegola.categoria);
  var lastRow = sh.getLastRow();
  var lastCol = sh.getLastColumn();
  var newRowRange = sh.getRange(lastRow + 1, 1, 1, lastCol);
  var newRowValue = newRowRange.getValues()[0];
  var intest = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  // categoria	nome_attributo	stringa_minore	stringa_maggiore	tipo_differenza	importo_differenza
  var indexOf = {
    categoria: intest.indexOf('categoria'),
    nome_attributo: intest.indexOf('nome_attributo'),
    stringa_minore: intest.indexOf('stringa_minore'),
    stringa_maggiore: intest.indexOf('stringa_maggiore'),
    tipo_differenza: intest.indexOf('tipo_differenza'),
    importo_differenza: intest.indexOf('importo_differenza')
  };
  //var newRowValue = [].fill('');
  newRowValue[indexOf.categoria] = nuovaRegola.categoria;
  newRowValue[indexOf.nome_attributo] = nuovaRegola.nomeAttributo;
  newRowValue[indexOf.stringa_minore] = nuovaRegola.valoreMinore;
  newRowValue[indexOf.stringa_maggiore] = nuovaRegola.valoreMaggiore;
  switch (nuovaRegola.tipoDiffChar) {
    case '%':
      newRowValue[indexOf.tipo_differenza] = 'PERC';
      newRowValue[indexOf.importo_differenza] = nuovaRegola.importoDiff / 100;
      break;
    case '€':
      newRowValue[indexOf.tipo_differenza] = 'FIXED';
      newRowValue[indexOf.importo_differenza] = nuovaRegola.importoDiff;
      break;
  }

  var tipoDiffCell = newRowRange.offset(0, indexOf.tipo_differenza);
  if (nuovaRegola.tipoDiffChar == '%') {
    tipoDiffCell.setNumberFormat("0%");
  } else {
    tipoDiffCell.setNumberFormat("€ 0.00");
  }

  newRowRange.setValues([newRowValue]);
  ss.toast('Nuova Variante salvata');
  return true;
}

function salvaNuovaEquivalenzaCore_(nuovaRegola) {
  var ui = SpreadsheetApp.getUi();
  // DEBUG ↓
  /* var nuovaRegola = {
    categoria: 'Laptop',
    nomeAttributo: 'CPU',
    valoreMinore: 'Core i7-3632QM',
    valoreMaggiore: 'Core i7-3840QM',
    importoDiff: 0,
    tipoDiffChar: '€',
    isEquivalenza: true,
    tipoRegola: 'Equivalenza'
  } */

  var ss = SpreadsheetApp.getActiveSpreadsheet(); // per client: .openById(GESTORE_SINTASSI_ID);
  var sh = ss.getSheetByName('Equivalenze ' + nuovaRegola.categoria);
  var lastRow = sh.getLastRow();
  var lastCol = sh.getLastColumn();
  var newRowRange = sh.getRange(lastRow + 1, 1, 1, lastCol);
  var newRowValue = newRowRange.getValues()[0];
  var intest = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  // categoria	nome_attributo	stringa_minore	stringa_maggiore	tipo_differenza	importo_differenza
  var indexOf = {
    nome_attributo: intest.indexOf('nome_attributo'),
    valore_1: intest.indexOf('valori_array'),
    valore_2: intest.indexOf('valori_array') + 1
  };

  //var newRowValue = [].fill('');
  //newRowValue[indexOf.categoria] = nuovaRegola.categoria;
  newRowValue[indexOf.nome_attributo] = nuovaRegola.nomeAttributo;
  newRowValue[indexOf.valore_1] = nuovaRegola.valoreMinore;
  newRowValue[indexOf.valore_2] = nuovaRegola.valoreMaggiore;

  newRowRange.setValues([newRowValue]);
  ss.toast('Nuova Equivalenza salvata');
  return true;
}







/**
 * Trova un ID specifico in un foglio "Prodotti..." e attiva la cella corrispondente.
 * @param {string} categoria La categoria del prodotto, per determinare il nome del foglio.
 * @param {string} idToFind L'ID del prodotto da cercare.
 */
function activateCellById(categoria, idToFind) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetName = 'Prodotti ' + categoria;
    const sheet = ss.getSheetByName(sheetName);

    if (!sheet) {
      throw new Error(`Foglio '${sheetName}' non trovato.`);
    }

    const data = sheet.getDataRange().getValues();
    const header = data[0];
    const idColIndex = header.indexOf('ID');

    if (idColIndex === -1) {
      throw new Error(`Colonna 'ID' non trovata nel foglio '${sheetName}'.`);
    }

    for (let i = 1; i < data.length; i++) {
      if (data[i][idColIndex] == idToFind) {
        const rowNum = i + 1;
        const colNum = idColIndex + 1;

        sheet.activate();
        sheet.getRange(rowNum, 1, 1, header.length - 1).activate();
        return `Cella attivata: ${sheetName}, riga ${rowNum}`;
      }
    }

    throw new Error(`ID '${idToFind}' non trovato nel foglio '${sheetName}'.`);
  } catch (e) {
    SpreadsheetApp.getUi().alert(e.message);
    throw e;
  }
}









/**
 * Attiva una cella specifica in un foglio dello spreadsheet corrente.
 * @param {string} sheetName Il nome del foglio da attivare.
 * @param {number} row Il numero di riga da selezionare.
 * @param {number} col Il numero di colonna da selezionare.
 */
/* function goToCell(sheetName, row, col) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (sheet) {
    sheet.activate();
    try {
      const range = sheet.getRange(row, col);
      range.activate();
    } catch (e) {
      SpreadsheetApp.getUi().alert(`Impossibile attivare la cella ${row}:${col} nel foglio ${sheetName}.`);
    }
  }
} */




/**
 * Popola la colonna "Famiglia Modello" del foglio attivo,
 * generando i valori a partire dalla colonna "Modello".
 * Opera solo sulle colonne specifiche per non alterare le formule.
 */
function popolaFamigliaModello() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getActiveSheet();
  const ui = SpreadsheetApp.getUi();

  // 1. Trova le colonne necessarie
  const headerRange = sheet.getRange(1, 1, 1, sheet.getLastColumn());
  const headers = headerRange.getValues()[0];
  const modelloColIndex = headers.indexOf('Modello');
  const famigliaColIndex = headers.indexOf('Famiglia Modello');

  if (modelloColIndex === -1 || famigliaColIndex === -1) {
    ui.alert("Errore", "Le colonne 'Modello' e 'Famiglia Modello' devono essere presenti nel foglio attivo.", ui.ButtonSet.OK);
    return;
  }

  const firstDataRow = 2;
  const numRows = sheet.getLastRow() - 1; // Calcola quante righe di dati ci sono

  if (numRows < 1) {
    ui.alert("Nessun dato da elaborare nel foglio.");
    return;
  }

  // 2. Leggi SOLO i valori dalla colonna "Modello"
  const modelliRange = sheet.getRange(firstDataRow, modelloColIndex + 1, numRows, 1);
  const modelli = modelliRange.getValues();

  // 3. Calcola i nuovi valori per "Famiglia Modello"
  const famiglieDaScrivere = modelli.map(riga => {
    const modello = riga[0];
    const famiglia = generaFamigliaModello(modello); // Usa la funzione che abbiamo già scritto
    return [famiglia]; // Deve essere un array 2D per setValues
  });

  // 4. Scrivi i nuovi valori SOLO nella colonna "Famiglia Modello"
  const famiglieRange = sheet.getRange(firstDataRow, famigliaColIndex + 1, numRows, 1);
  famiglieRange.setValues(famiglieDaScrivere);

  ss.toast(`Colonna 'Famiglia Modello' popolata per ${numRows} righe.`);
}











/**
 * Popola un foglio DB ("DB Laptop", "DB Desktop", etc.) con i modelli
 * trovati nel corrispondente foglio "Variazioni...".
 * Gestisce chiavi composte (es. Modello+Formato) basandosi su _radiceComponenti.
 * Marca le righe usate in "Variazioni" con uno sfondo giallo.
 */
function popolaDBDeviceDaVariazioni() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();

  const dbSheet = ss.getActiveSheet();
  const dbSheetName = dbSheet.getName();

  if (!dbSheetName.startsWith("DB ")) {
    ui.alert("Errore", "Questa funzione deve essere eseguita da un foglio 'DB...' (es. 'DB Laptop').", ui.ButtonSet.OK);
    return;
  }

  const categoria = dbSheetName.replace("DB ", "");
  const variazioniSheetName = "Variazioni " + categoria;
  const fontiDati = ["Prodotti " + categoria, "import" + categoria];
  const chiaveCompostaComponenti = _radiceComponenti[categoria]; // Usa la configurazione esistente

  const variazioniSheet = ss.getSheetByName(variazioniSheetName);
  if (!variazioniSheet) {
    ui.alert("Errore", `Assicurati che il foglio delle variazioni '${variazioniSheetName}' esista.`, ui.ButtonSet.OK);
    return;
  }

  const dbData = dbSheet.getDataRange().getValues();
  const dbHeaders = dbData.shift() || [];
  const dbModelloColIndex = dbHeaders.indexOf('Modello');

  // Funzione helper per creare la chiave univoca
  const creaChiave = (riga, intestazioni) => {
    if (chiaveCompostaComponenti) {
      return chiaveCompostaComponenti.map(c => riga[intestazioni.indexOf(c)]).join('||');
    }
    return riga[intestazioni.indexOf('Modello')];
  };

  const combinazioniEsistenti = new Set(dbData.map(row => creaChiave(row, dbHeaders)));

  const knowledgeBase = new Map();
  const dbHeaderMap = new Map(dbHeaders.map((h, i) => [h, i]));

  fontiDati.forEach(sheetName => {
    const sourceSheet = ss.getSheetByName(sheetName);
    if (sourceSheet) {
      const sourceData = sourceSheet.getDataRange().getValues();
      const sourceHeaders = sourceData.shift();

      sourceData.forEach(row => {
        const chiave = creaChiave(row, sourceHeaders);
        if (chiave && !knowledgeBase.has(chiave)) {
          const rowData = {};
          sourceHeaders.forEach((header, index) => {
            if (dbHeaderMap.has(header)) {
              rowData[header] = row[index];
            }
          });
          knowledgeBase.set(chiave, rowData);
        }
      });
    }
  });

  const variazioniData = variazioniSheet.getDataRange().getValues();
  const varHeader = variazioniData.shift();
  const vAttrIndex = varHeader.indexOf('nome_attributo');
  const vMinoreIndex = varHeader.indexOf('stringa_minore');
  const vMaggioreIndex = varHeader.indexOf('stringa_maggiore');
  const vImportoIndex = varHeader.indexOf('importo_differenza');

  const nuoveRigheDaAggiungere = [];
  const righeDaColorare = [];

  variazioniData.forEach((row, index) => {
    if (row[vAttrIndex] === 'Modello' && row[vImportoIndex] == 0) {
      const tier = row[vMinoreIndex];
      const modelloReale = row[vMaggioreIndex];

      if (tier.includes('_') && modelloReale) {
        // Se la categoria ha una chiave composta (Desktop), dobbiamo cercare tutte le sue varianti
        if (chiaveCompostaComponenti) {
          for (const [chiave, dati] of knowledgeBase.entries()) {
            if (dati['Modello'] === modelloReale && !combinazioniEsistenti.has(chiave)) {
              let nuovaRiga = new Array(dbHeaders.length).fill('');
              dbHeaders.forEach((h, i) => nuovaRiga[i] = dati[h] || '');
              nuovaRiga[dbHeaderMap.get('Livello Prodotto')] = tier;
              nuoveRigheDaAggiungere.push(nuovaRiga);
              combinazioniEsistenti.add(chiave);
              if (!righeDaColorare.includes(index + 2)) righeDaColorare.push(index + 2);
            }
          }
        } else { // Altrimenti, gestisci come modello semplice (Laptop, Mobile)
          if (!combinazioniEsistenti.has(modelloReale)) {
            let nuovaRiga = new Array(dbHeaders.length).fill('');
            nuovaRiga[dbModelloColIndex] = modelloReale;
            nuovaRiga[dbHeaderMap.get('Livello Prodotto')] = tier;

            if (knowledgeBase.has(modelloReale)) {
              const datiAggiuntivi = knowledgeBase.get(modelloReale);
              for (const header in datiAggiuntivi) {
                const colIndex = dbHeaderMap.get(header);
                if (colIndex !== undefined) nuovaRiga[colIndex] = datiAggiuntivi[header];
              }
            }
            nuoveRigheDaAggiungere.push(nuovaRiga);
            combinazioniEsistenti.add(modelloReale);
            righeDaColorare.push(index + 2);
          }
        }
      }
    }
  });

  if (nuoveRigheDaAggiungere.length > 0) {
    const startRow = dbSheet.getLastRow() + 1;
    dbSheet.getRange(startRow, 1, nuoveRigheDaAggiungere.length, dbHeaders.length)
      .setValues(nuoveRigheDaAggiungere);

    righeDaColorare.forEach(rowNum => {
      variazioniSheet.getRange(rowNum, 1, 1, variazioniSheet.getLastColumn()).setBackground("yellow");
    });

    ui.alert('Operazione Completata', `${nuoveRigheDaAggiungere.length} nuove combinazioni sono state aggiunte a '${dbSheetName}'.`, ui.ButtonSet.OK);
  } else {
    ui.alert('Nessuna Novità', 'Tutti i modelli presenti nelle Variazioni sono già nel DB.', ui.ButtonSet.OK);
  }
}






/**
 * Popola e ARRICCHISCE il foglio DB attivo da "Venduti".
 * - AGGIORNA le righe esistenti, compilando le celle vuote.
 * - SOVRASCRIVE sempre la colonna "LastUpdate" con il valore dalla colonna "Data" di Venduti.
 * - AGGIUNGE i modelli non ancora presenti nel DB.
 * - Se un modello compare più volte, usa i dati dell'occorrenza più recente.
 */
function popolaDbDaVenduti() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();

  const dbSheet = ss.getActiveSheet();
  const dbSheetName = dbSheet.getName();
  if (!dbSheetName.startsWith("DB ")) {
    ui.alert("Errore", "Questa funzione va eseguita da un foglio 'DB...' (es. 'DB Laptop').", ui.ButtonSet.OK);
    return;
  }
  const categoria = dbSheetName.replace("DB ", "");
  const chiaveCompostaComponenti = _radiceComponenti[categoria];

  const inventario = GestoreInventari.getInventarioByCategoria(categoria);
  if (!inventario) {
    ui.alert("Errore", `Nessun inventario trovato per la categoria '${categoria}'.`, ui.ButtonSet.OK);
    return;
  }

  const vendutiSheet = inventario.ss.getSheetByName("Venduti");
  if (!vendutiSheet) {
    ui.alert("Informazione", `Nessun foglio 'Venduti' trovato nell'inventario '${categoria}'.`, ui.ButtonSet.OK);
    return;
  }

  const dbDataRange = dbSheet.getDataRange();
  const dbValues = dbDataRange.getValues();
  const dbHeaders = dbValues.shift() || [];

  const vendutiData = vendutiSheet.getDataRange().getValues();
  const vendutiHeaders = vendutiData.shift() || [];

  const creaChiave = (riga, intestazioni, componentiChiave) => {
    if (componentiChiave) {
      const indici = componentiChiave.map(c => intestazioni.indexOf(c));
      if (indici.some(i => i === -1)) return null;
      return indici.map(i => riga[i]).join('||');
    }
    const modelloIndex = intestazioni.indexOf('Modello');
    if (modelloIndex === -1) return null;
    return riga[modelloIndex];
  };

  const knowledgeBase = new Map();
  const vendutiDataIndex = vendutiHeaders.indexOf('Data'); // Trova l'indice della colonna "Data"

  vendutiData.forEach(row => {
    const chiave = creaChiave(row, vendutiHeaders, chiaveCompostaComponenti);
    if (chiave) {
      const rowData = {};
      vendutiHeaders.forEach((header, index) => {
        if (dbHeaders.includes(header)) {
          rowData[header] = row[index];
        }
      });
      // --- MODIFICA CHIAVE: Mappa "Data" su "LastUpdate" ---
      if (vendutiDataIndex !== -1 && row[vendutiDataIndex]) {
        rowData['LastUpdate'] = row[vendutiDataIndex];
      }
      knowledgeBase.set(chiave, rowData);
    }
  });

  let updatedRows = 0;
  let addedRows = 0;

  dbValues.forEach(row => {
    const chiave = creaChiave(row, dbHeaders, chiaveCompostaComponenti);
    if (chiave && knowledgeBase.has(chiave)) {
      const datiVenduti = knowledgeBase.get(chiave);
      let rowUpdated = false;
      dbHeaders.forEach((header, index) => {
        if (header === 'LastUpdate' && datiVenduti['LastUpdate']) {
          row[index] = datiVenduti['LastUpdate'];
          rowUpdated = true;
        } else {
          if (!row[index] && datiVenduti[header]) {
            row[index] = datiVenduti[header];
            rowUpdated = true;
          }
        }
      });
      if (rowUpdated) updatedRows++;
    }
  });

  const combinazioniEsistenti = new Set(dbValues.map(row => creaChiave(row, dbHeaders, chiaveCompostaComponenti)));
  const nuoveRigheDaAggiungere = [];
  for (const [chiave, dati] of knowledgeBase.entries()) {
    if (!combinazioniEsistenti.has(chiave)) {
      let nuovaRiga = new Array(dbHeaders.length).fill('');
      dbHeaders.forEach((header, index) => {
        if (dati[header] !== undefined) {
          nuovaRiga[index] = dati[header];
        }
      });
      nuoveRigheDaAggiungere.push(nuovaRiga);
      addedRows++;
    }
  }

  if (updatedRows > 0) {
    dbSheet.getRange(2, 1, dbValues.length, dbHeaders.length).setValues(dbValues);
  }
  if (addedRows > 0) {
    dbSheet.getRange(dbSheet.getLastRow() + 1, 1, nuoveRigheDaAggiungere.length, dbHeaders.length)
      .setValues(nuoveRigheDaAggiungere);
  }

  ui.alert('Operazione Completata', `Righe aggiornate: ${updatedRows}\nNuovi modelli aggiunti: ${addedRows}`, ui.ButtonSet.OK);
}











