var GESTORE_SINTASSI_ID = '1pv_DTtlSnOSQ6GpL4FA_epLz0x2Q-XxlY4GypvyNcXI';


function apriSidebarCorrezioni_3_0() {
  // var ui = SpreadsheetApp.getUi();
  var sh = SpreadsheetApp.getActiveSheet();
  var dr = sh.getDataRange();
  var dv = dr.getDisplayValues();
  var int = dv[0];

  // Prendo le coordinate di nome/valore dell'attributo in esame
  var activeCell = sh.getActiveCell();
  var activeRow = activeCell.getRow();
  var activeCol = activeCell.getColumn();

  var tmp = HtmlService.createTemplateFromFile('SidebarCorrezioni3.0');
  tmp.intest = int;
  tmp.rowValues = dv[activeRow - 1];

  tmp.nomeAttributoRegola1 = int[activeCol - 1];
  tmp.valoreRegola1 = dv[activeRow - 1][activeCol - 1];

  tmp.nomeAttributoRegola2 = int[activeCol]; // Colonna presa a caso per popolare la sidebar
  tmp.valoreRegola2 = dv[activeRow - 1][activeCol];

  var html = tmp.evaluate();
  SpreadsheetApp.getUi().showSidebar(html);
}



/**
 * Chiamata dal pulsante Ricarica della sidebar
 * @param Number intestLength
 */
function ricaricaSidebarCorrezioni_3_0(intestLength) {
  /* // DEBUG
  var ui = SpreadsheetApp.getUi();
  intestLength = 32;
  */
  var sh = SpreadsheetApp.getActiveSheet();
  var activeCell = sh.getActiveCell();
  var activeRow = activeCell.getRow();
  var activeCol = activeCell.getColumn();

  var range = sh.getRange(1, 1, activeRow, intestLength);
  var dv = range.getValues();

  var rowValues = dv[activeRow - 1];

  var datiRicarica = {
    activeIntestIndex: activeCol - 1,
    rowValues: rowValues
  }

  // ui.alert('control');

  return datiRicarica;
}




function salvaNuovaCorrezione_3_0(regola1, regola2, regola3, azione1, azione2, azione3) {
  var ui = SpreadsheetApp.getUi();
  var ss = SpreadsheetApp.openById(GESTORE_SINTASSI_ID);
  var sh = ss.getSheetByName('CORREZIONI3.0');
  var dr = sh.getDataRange();
  var dv = dr.getValues();
  var intest = dv[0];
  var indexOf = {
    r1nomeAttributo: intest.indexOf('regola1_nome_attributo'),
    r1nomeFunzione: intest.indexOf('regola1_nome_funzione'),
    r1valoreAttributo: intest.indexOf('regola1_valore_attributo'),
    r2nomeAttributo: intest.indexOf('regola2_nome_attributo'),
    r2nomeFunzione: intest.indexOf('regola2_nome_funzione'),
    r2valoreAttributo: intest.indexOf('regola2_valore_attributo'),
    r3nomeAttributo: intest.indexOf('regola3_nome_attributo'),
    r3nomeFunzione: intest.indexOf('regola3_nome_funzione'),
    r3valoreAttributo: intest.indexOf('regola3_valore_attributo'),
    a1nomeAttributo: intest.indexOf('azione1_nome_attributo'),
    a1nomeFunzione: intest.indexOf('azione1_nome_funzione'),
    a1valoreAttributo: intest.indexOf('azione1_valore_attributo'),
    a2nomeAttributo: intest.indexOf('azione2_nome_attributo'),
    a2nomeFunzione: intest.indexOf('azione2_nome_funzione'),
    a2valoreAttributo: intest.indexOf('azione2_valore_attributo'),
    a3nomeAttributo: intest.indexOf('azione3_nome_attributo'),
    a3nomeFunzione: intest.indexOf('azione3_nome_funzione'),
    a3valoreAttributo: intest.indexOf('azione3_valore_attributo')
  };

  var newRow = [].fill('');
  newRow[indexOf.r1nomeAttributo] = regola1.nomeAttributo;
  newRow[indexOf.r1nomeFunzione] = regola1.funzione;
  newRow[indexOf.r1valoreAttributo] = regola1.valoreAttributo;
  newRow[indexOf.r2nomeAttributo] = regola2.nomeAttributo;
  newRow[indexOf.r2nomeFunzione] = regola2.funzione;
  newRow[indexOf.r2valoreAttributo] = regola2.valoreAttributo;
  newRow[indexOf.r3nomeAttributo] = regola3.nomeAttributo;
  newRow[indexOf.r3nomeFunzione] = regola3.funzione;
  newRow[indexOf.r3valoreAttributo] = regola3.valoreAttributo;

  newRow[indexOf.a1nomeAttributo] = azione1.nomeAttributo;
  newRow[indexOf.a1nomeFunzione] = azione1.funzione;
  newRow[indexOf.a1valoreAttributo] = azione1.valoreAttributo;
  newRow[indexOf.a2nomeAttributo] = azione2.nomeAttributo;
  newRow[indexOf.a2nomeFunzione] = azione2.funzione;
  newRow[indexOf.a2valoreAttributo] = azione2.valoreAttributo;
  newRow[indexOf.a3nomeAttributo] = azione3.nomeAttributo;
  newRow[indexOf.a3nomeFunzione] = azione3.funzione;
  newRow[indexOf.a3valoreAttributo] = azione3.valoreAttributo;

  //ui.alert(newRow[0]);

  sh.appendRow(newRow);
  ss.toast('Nuova correzione inserita');

  var activeSh = SpreadsheetApp.getActiveSheet();
  var activeShName = activeSh.getSheetName();
  var categoria = '';
  var invss = '';
  var invsh = '';


  if (activeShName.includes('Laptop')) {
    invss = SpreadsheetApp.openById(INV_LAPTOP_SS_ID);
    invsh = invss.getSheetByName('PRONTI');
    categoria = 'Laptop';
  } else if (activeShName.includes('Desktop')) {
    invss = SpreadsheetApp.openById(INV_DESKTOP_SS_ID);
    invsh = invss.getSheetByName('PRONTI');
    categoria = 'Desktop';
  } else if (activeShName.includes('Monitor')) {
    invss = SpreadsheetApp.openById(INV_DESKTOP_SS_ID);
    invsh = invss.getSheetByName('MONITOR');
    categoria = 'Monitor';
  } else if (activeShName.includes('Mobile')) {
    invss = SpreadsheetApp.openById(INV_MOBILE_SS_ID);
    invsh = invss.getSheetByName('PRONTI');
    categoria = 'Mobile';
  }

  if (categoria == '') {
    ui.alert('Correzione memorizzata, ma non ho riconosciuto la categoria del foglio per applicarla');
    return;
  }

  // dell'inventario dovrei andare a prendere la cella che corrisponde a quella attiva sul mio foglio
  var invRange = invsh.getDataRange();
  var activeCell = activeSh.getActiveCell();
  var invCell = invRange.getCell(activeCell.getRow(), activeCell.getColumn());
  var gestoreSintassi = GestoreSintassi.newGestoreCorrezioni();
  gestoreSintassi.applicaNuovaCorrezione(invsh, invCell, true, false);
  return true;
}

