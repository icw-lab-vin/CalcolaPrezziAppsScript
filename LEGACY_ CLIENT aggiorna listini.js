
/* SALVO PRIMA DI PASSARE A COLONNE_BONUS
function calcolaPrezziDaSelezioneCore_(activesh, categoria, colonneMustMatch, inventSpreadId, deviceIdentifier, sovrascriviPrezziEsistenti) {
  var ui = SpreadsheetApp.getUi();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var range = activesh.getActiveRange();
  var rangeStartRow = range.getRow();
  var rangeEndRow = range.getLastRow();

  var dr = activesh.getDataRange();
  var activeint = dr.offset(0, 0, 1, activesh.getLastColumn()).getValues()[0];
  var activedr = dr.offset(rangeStartRow - 1, 0, rangeEndRow - rangeStartRow + 1, activeint.length);
  var activedv = activedr.getValues();

  activedv.unshift(activeint);
  var activeDeviceList = DeviceList.newDeviceList(activedv, deviceIdentifier);

  var listinoSheetName = 'query' + categoria + 'ConRadice';
  var listinosh = ss.getSheetByName(listinoSheetName);
  if (listinosh == null) {
    listinoSheetName = 'query' + categoria;
    listinosh = ss.getSheetByName(listinoSheetName);
  }

  var esempiAttiviDeviceList = null;
  if (listinosh != null) {
    var listinodr = listinosh.getDataRange();
    var listinodv = listinodr.getValues();
    esempiAttiviDeviceList = DeviceList.newDeviceList(listinodv, 'ID');

    if (sovrascriviPrezziEsistenti) {
      Logger.log('Sovrascrittura prezzi abilitata: rimuovendo esempi duplicati per Marca/Modello...');
      var activeMarcaModelloSet = new Set();
      var activeDevices = activeDeviceList.getDevices();

      for (var device of activeDevices) {
        var marca = device['Marca'];
        var modello = device['Modello'];
        if (marca && modello) {
          activeMarcaModelloSet.add(marca + '||' + modello);
        }
      }

      var keysToRemoveFromEsempi = [];
      for (var [esempioKey, esempioDevice] of esempiAttiviDeviceList.deviceMap.entries()) {
        var marca = esempioDevice['Marca'];
        var modello = esempioDevice['Modello'];
        if (marca && modello) {
          var esempioMarcaModelloKey = marca + '||' + modello;
          if (activeMarcaModelloSet.has(esempioMarcaModelloKey)) {
            keysToRemoveFromEsempi.push(esempioKey);
          }
        }
      }
      let removedCount = 0;
      for (var key of keysToRemoveFromEsempi) {
        if (esempiAttiviDeviceList.deviceMap.delete(key)) {
          removedCount++;
        }
      }
      Logger.log(`Rimossi ${removedCount} device da 'esempiDeviceList'.`);
    }
  }

  var dbProdottiSheetName = 'Prodotti ' + categoria;
  var dbProdottiSh = ss.getSheetByName(dbProdottiSheetName);
  var dbProdottiDr = dbProdottiSh.getDataRange();
  var dbProdottiDv = dbProdottiDr.getValues();


  // Aggiunge i prodotti "base" alla lista degli esempi senza filtrarli
  if (esempiAttiviDeviceList) {
    esempiAttiviDeviceList.addDevicesFromDataValues(dbProdottiDv, true);
  } else {
    // Se la lista degli esempi non esiste ancora (nessun foglio query), la crea da zero
    esempiAttiviDeviceList = DeviceList.newDeviceList(dbProdottiDv, 'ID');
  }

  var variazioniSheetName = 'Variazioni ' + categoria;
  var equivalenzeSheetName = 'Equivalenze ' + categoria;
  var gestorePrezzi = DatabaseVariazioniPrezzi.newDatabaseVariazioniPrezzi(ss, variazioniSheetName, categoria, equivalenzeSheetName);
  var elencoRisultati = gestorePrezzi.calcolaPrezziMancanti(esempiAttiviDeviceList, activeDeviceList, colonneMustMatch, sovrascriviPrezziEsistenti);

  if (elencoRisultati.size == 0) {
    ui.alert('Nessun risultato (elencoRisultati.size == 0)');
    return;
  }

  var invSheetName = (categoria === 'Monitor') ? 'MONITOR' : 'PRONTI';
  var inventSheetId = SpreadsheetApp.openById(inventSpreadId).getSheetByName(invSheetName).getSheetId();

  var tmp = HtmlService.createTemplateFromFile('tabellaPrezziCalcolatiX_Azioni');

  // Ripristino del passaggio dati per il vecchio template
  tmp.results = Array.from(elencoRisultati.values());
  tmp._categoria = categoria;
  tmp._sovrascritturaAbilitata = sovrascriviPrezziEsistenti;
  tmp.inventSpreadId = inventSpreadId;
  tmp.inventSheetId = inventSheetId;
  tmp.inventSpreadName = 'inv' + categoria;
  tmp.inventSheetName = invSheetName;

  var out = tmp.evaluate();

  out.setHeight(300);
  out.setWidth(1000);
  ui.showModelessDialog(out, 'Prezzi Calcolati');
}
*/




