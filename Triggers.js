var GESTORE_LISTINI_SPREAD_ID = '1CVfbQxGf8Orvt3gSPwga6kG-Xac5ZDondBzikSa-0Tc';


// Controllo ID Duplicati
function triggerControlloIdDuplicati() {
  var d = new Date().getUTCDay();
  if (d == 0) { // domenica, non eseguo
    return;
  }

  var ss = SpreadsheetApp.openById(GESTORE_LISTINI_SPREAD_ID);
  var sh = ss.getSheetByName('Controllo ID doppioni');
  var dr = sh.getDataRange();
  var dv = dr.getDisplayValues();
  var INTEST_ROW = 1;
  var intest = dv[INTEST_ROW]; // seconda riga
  var nomiCategorie = ['Desktop', 'Laptop', 'Mobile', 'Monitor'];

  var MAX_CHECK = 10; // inutile controllare di più
  for (var nomeCategoria of nomiCategorie) {
    var duplicatiColName = 'Doppioni_' + nomeCategoria;
    var duplicatiIndex = intest.indexOf(duplicatiColName);
    var idDuplicatiArray = [];
    for (var r = INTEST_ROW + 1; r < MAX_CHECK; r++) {
      var idDuplicatoValue = dv[r][duplicatiIndex];
      if (idDuplicatoValue != '') {
        idDuplicatiArray[idDuplicatiArray.length] = idDuplicatoValue;
      } else {
        break;
      }
    }

    if (idDuplicatiArray.length > 0) {
      var listinosh = ss.getSheetByName('query' + nomeCategoria);
      var listinodr = listinosh.getDataRange();
      var listinodv = listinodr.getValues();
      var listinointest = listinodv[0];
      var listinoIdIndex = listinointest.indexOf('ID');
      var listinoQtyIndex = listinointest.indexOf('Disp.');
      var descrizioniArray = []; // new Array(idDuplicatiArray.length).fill('');
      var elencoIdArray = []; // non uso idDuplicatiArray perchè per lo stesso ID possono esserci più differenze
      var nomeAttibutoArray = [];
      var numRiga1Array = [];
      var valore1Array = [];
      var numRiga2Array = [];
      var valore2Array = [];
      var rowToCompare1, rowToCompare2;
      for (var id of idDuplicatiArray) {
        var errore = true;
        var tmpdv = listinodv.slice(); // duplica
        // cerco il primo
        var rowIndex1 = MySheets.getRowIndexByColumnValue(tmpdv, listinoIdIndex, id);
        if (rowIndex1 != -1) {
          rowToCompare1 = tmpdv.splice(rowIndex1, 1)[0]; // memorizza la prima riga e la rimuove
          var rowIndex2 = MySheets.getRowIndexByColumnValue(tmpdv, listinoIdIndex, id);
          if (rowIndex2 != -1) {
            rowToCompare2 = tmpdv.splice(rowIndex2, 1)[0]; // memorizza la seconda riga e la rimuove
            var realRowNumber1 = rowIndex1 + 1;
            var realRowNumber2 = rowIndex2 + 2; // lo aumento di 1 perchè una riga l'avevo rimossa
            for (var c = 0; c < listinointest.length; c++) {
              if (c == listinoQtyIndex) {
                continue; // salto la quantità
              }
              var valore1 = rowToCompare1[c];
              var valore2 = rowToCompare2[c];
              if (valore1 != valore2) {
                var descrizione = 'riga_' + (realRowNumber1) + ":'" + valore1 + "', riga_" + (realRowNumber2) + ":'" + valore2 + "'";
                elencoIdArray[elencoIdArray.length] = id;
                nomeAttibutoArray[nomeAttibutoArray.length] = listinointest[c];
                numRiga1Array[numRiga1Array.length] = realRowNumber1;
                valore1Array[valore1Array.length] = valore1;
                numRiga2Array[numRiga2Array.length] = realRowNumber2;
                valore2Array[valore2Array.length] = valore2;
                descrizioniArray[descrizioniArray.length] = descrizione;
                var errore = false;
              }
            }
          }
        }
        if (errore) {
          throw 'Errore: mi serviva una coppia di ID ' + id + ' sul listino ' + nomeCategoria + ' ma non li ho trovati';
        }
      }
      var tmp = HtmlService.createTemplateFromFile("emailDoppioni");
      tmp.idDuplicatiArray = elencoIdArray;
      tmp.nomeAttibutoArray = nomeAttibutoArray;
      tmp.numRiga1Array = numRiga1Array;
      tmp.valore1Array = valore1Array;
      tmp.numRiga2Array = numRiga2Array;
      tmp.valore2Array = valore2Array;
      //var out = tmp.evaluate();
      // continue; // in caso di test, non mando email
      inviaEmailAvvisoDuplicatiHTMLService_(nomeCategoria, tmp);
      // inviaEmailAvvisoDuplicati_(nomeCategoria, idDuplicatiArray, descrizioniArray);
      // return; // in caso di test, mando max 1 email
    }
  }
}




function inviaEmailAvvisoDuplicatiHTMLService_(nomeCategoria, tmp) {
  var emailResponsabili = {
    Desktop: 'fabrizio@reusedistribuzione.it',
    Monitor: 'giorgio@reusedistribuzione.it',
    Laptop: 'giorgio@reusedistribuzione.it',
    Mobile: 'fausto@reusedistribuzione.it'
  }

  var oggetto = 'Controllo ID doppioni per la categoria ' + nomeCategoria;

  var testoPremessaHtml = 'Sono stati rilevati sul listino ' + nomeCategoria + ' prodotti diversi ma con lo stesso ID<br>';
  testoPremessaHtml += '<br>Gli ID da controllare sono i seguenti:<br>';

  var testoConclusioneHtml = '<br>Se i prodotti sono equivalenti, è necessario modificare i valori che non coincidono.<br><br>';
  testoConclusioneHtml += 'Se i prodotti sono diversi, assicurati che non abbiano lo stesso prezzo.';

  tmp.testoPremessa = testoPremessaHtml;
  tmp.testoConclusione = testoConclusioneHtml;
  var out = tmp.evaluate();
  var corpoEmail = out.getContent();
  //Logger.log(corpoEmail);
  var emailDestinatario = emailResponsabili[nomeCategoria];
  // var emailDestinatario = 'vincenzo@reusedistribuzione.it';

  MailApp.sendEmail({
    to: "" + emailDestinatario,
    subject: oggetto,
    name: 'Vincenzo Ferretti',
    htmlBody: corpoEmail,
    bcc: "vincenzo@reusedistribuzione.it"
  });

  Logger.log('Email per ' + nomeCategoria + ' inviata a ' + emailResponsabili[nomeCategoria]);
}


// TODO
function triggerAggiornaFogliQueryConPrezzi() {

}





