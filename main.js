var prezzoObsoletoBackgroundColor = "#b4a7d6"; // intorno al viola
var inAttesaPrezzoBackgroundColor = "#b6feff"; // intorno al celeste


var _ss = SpreadsheetApp.getActiveSpreadsheet(); // SpreadSheet Gestore Listini
var _globalLog = '';
var _verboseMode = false;


function onOpen() {
  var ui = SpreadsheetApp.getUi();

  ui.createMenu('Utility')
    .addItem("Sidebar correzioni sintassi 3.0", 'apriSidebarCorrezioni_3_0') // codicePerClient3.0
    .addItem("Popola 'Famiglia Modello'", 'popolaFamigliaModello')
    .addItem("Popola 'Livello Prodotto'", 'popolaLivelloProdotto')
    .addItem("Popola 'DB Laptop' da Variazioni", 'popolaDBDeviceDaVariazioni')
    .addItem("Popola DB da Venduti", 'popolaDbDaVenduti')
    .addToUi();

  ui.createMenu('Memorizza Prodotto')
    .addItem('Laptop', 'memorizzaProdottoLaptop')
    .addItem('Desktop', 'memorizzaProdottoDesktop')
    .addItem('Mobile', 'memorizzaProdottoMobile')
    .addItem('Monitor', 'memorizzaProdottoMonitor')
    .addSeparator()
    .addItem('Prova', 'prova')
    .addToUi();

  ui.createMenu('Calcola Prezzi')
    .addItem("Calcola prezzi mancanti", 'initCalcolaPrezziDaSelezioneMancanti')
    .addItem("Ricalcola prezzi esistenti", 'initCalcolaPrezziDaSelezioneSovrascrivendo')
    .addSeparator()
    .addItem("Visualizza calcolo per singola caratteristica", 'risolviSingolaCaratteristica')
    .addToUi();
}





function onEdit(e) {
  try {
    const r = e.range;
    const sh = r.getSheet();
    const shName = sh.getName();

    // Controlla se la modifica è su un foglio "Prodotti..."
    if (!shName.startsWith("Prodotti ")) {
      return;
    }

    // Ignora le modifiche su più celle o sulla riga dell'intestazione
    if (r.getNumRows() > 1 || r.getNumColumns() > 1 || r.getRow() === 1) {
      return;
    }

    // Ignora se la cella è stata svuotata
    if (r.isBlank()) {
      return;
    }

    // Trova le colonne di interesse una sola volta
    const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    const lastUpdateColIndex = headers.indexOf('LastUpdate');
    const prezzoColIndex = headers.indexOf('Prezzo (i.e.)');
    const prezzoDalColIndex = headers.indexOf('Prezzo_dal');

    // Se la colonna "LastUpdate" non esiste, interrompi
    if (lastUpdateColIndex === -1) {
      return;
    }

    const editedColIndex = r.getColumn() - 1; // 0-based

    // Se la colonna modificata è proprio "LastUpdate", non fare nulla per evitare loop
    if (editedColIndex === lastUpdateColIndex) {
      return;
    }

    // Prepara la data odierna in un formato standard
    const today = new Date();

    // Se è stata modificata la colonna del prezzo, aggiorna anche "Prezzo_dal"
    if (editedColIndex === prezzoColIndex && prezzoDalColIndex !== -1) {
      sh.getRange(r.getRow(), prezzoDalColIndex + 1).setValue(today);
    }

    // Aggiorna "LastUpdate" in ogni caso (tranne quando si modifica "LastUpdate" stessa)
    sh.getRange(r.getRow(), lastUpdateColIndex + 1).setValue(today);

  } catch (err) {
    SpreadsheetApp.getUi().alert("Si è verificato un errore: " + err.message);
  }
}




function memorizzaProdottoLaptop(snToFind = null) {
  memorizzaProdottoCore_("Laptop", snToFind);
}
function memorizzaProdottoDesktop(snToFind = null) {
  memorizzaProdottoCore_("Desktop", snToFind);
}
function memorizzaProdottoMobile(snToFind = null) {
  memorizzaProdottoCore_("Mobile", snToFind);
}
function memorizzaProdottoMonitor(snToFind = null) {
  memorizzaProdottoCore_("Monitor", snToFind);
}




/**
 * Copia un prodotto da un foglio di origine a uno di destinazione.
 * Può operare sulla riga attiva o cercando un S/N specifico.
 *
 * @param {string} categoria La categoria del prodotto (es. "Laptop").
 * @param {string|null} snToFind L'S/N opzionale da cercare. Se null, usa la riga attiva.
 */
function memorizzaProdottoCore_(categoria, snToFind = null) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  const origineSheet = ss.getActiveSheet();
  const destinoSheetName = "Prodotti " + categoria;
  const destinoSheet = ss.getSheetByName(destinoSheetName);

  if (!destinoSheet) {
    ui.alert("Operazione annullata", `Il foglio di destinazione '${destinoSheetName}' non è stato trovato.`, ui.ButtonSet.OK);
    return;
  }

  let indiceRigaDaCopiare;

  // --- Logica Biforcata: Cerca S/N o Usa Riga Attiva ---
  if (snToFind) {
    Logger.log(`Ricerca S/N '${snToFind}' nel foglio '${origineSheet.getName()}'...`);
    const data = origineSheet.getDataRange().getValues();
    const header = data[0];
    let idColIndex = header.indexOf('S/N');
    if (idColIndex === -1) idColIndex = header.indexOf('ID');

    if (idColIndex === -1) {
      throw new Error("Colonna 'S/N' o 'ID' non trovata nel foglio di origine.");
    }

    for (let i = 1; i < data.length; i++) {
      if (data[i][idColIndex] == snToFind) {
        indiceRigaDaCopiare = i + 1; // Le righe sono 1-based
        break;
      }
    }

    if (!indiceRigaDaCopiare) {
      throw new Error(`Prodotto con S/N '${snToFind}' non trovato nel foglio '${origineSheet.getName()}'.`);
    }
    Logger.log(`Trovato alla riga ${indiceRigaDaCopiare}.`);

  } else {
    const rigaAttiva = origineSheet.getActiveRange();
    if (rigaAttiva.getNumRows() > 1) {
      ui.alert("Attenzione", "Per favore, seleziona una singola riga da memorizzare.", ui.ButtonSet.OK);
      return;
    }
    indiceRigaDaCopiare = rigaAttiva.getRow();
  }
  // --- Fine Logica Biforcata ---

  // --- 2. Lettura delle intestazioni e dei dati (Corretta) ---
  const intestazioniOrigine = origineSheet.getRange(1, 1, 1, origineSheet.getLastColumn()).getValues()[0];
  const intestazioniDestinazione = destinoSheet.getRange(1, 1, 1, destinoSheet.getLastColumn()).getValues()[0];
  const datiRigaOrigine = origineSheet.getRange(indiceRigaDaCopiare, 1, 1, intestazioniOrigine.length).getValues()[0];

  const mappaIndiciOrigine = {};
  intestazioniOrigine.forEach((h, i) => mappaIndiciOrigine[h] = i);

  const indicePrezzoOrigine = mappaIndiciOrigine["Prezzo (i.e.)"];
  const prezzo = (indicePrezzoOrigine !== undefined) ? datiRigaOrigine[indicePrezzoOrigine] : "";
  const hasPrice = (prezzo && !isNaN(parseFloat(prezzo)) && isFinite(prezzo));

  if (!hasPrice) {
    const response = ui.alert('Conferma Spostamento', 'Il prodotto di origine non ha un prezzo. Vuoi copiarlo ugualmente?', ui.ButtonSet.OK_CANCEL);
    if (response != ui.Button.OK) {
      ss.toast('Operazione annullata dall\'utente.');
      return;
    }
  }

  // --- 4. Trova la prima riga vuota nel foglio di destinazione ---
  const mappaIndiciDestinazione = {};
  intestazioniDestinazione.forEach((h, i) => mappaIndiciDestinazione[h] = i);

  const indiceColID_Dest = mappaIndiciDestinazione["ID"];
  const indiceColMarca_Dest = mappaIndiciDestinazione["Marca"];

  if (indiceColID_Dest === undefined || indiceColMarca_Dest === undefined) {
    ui.alert("Errore", "Le colonne 'ID' e 'Marca' sono necessarie nel foglio di destinazione.", ui.ButtonSet.OK);
    return;
  }

  const datiDestinazione = destinoSheet.getDataRange().getValues();
  let rigaDiDestinazione = -1;
  for (let i = 1; i < datiDestinazione.length; i++) {
    if (!datiDestinazione[i][indiceColID_Dest] && !datiDestinazione[i][indiceColMarca_Dest]) {
      rigaDiDestinazione = i + 1;
      break;
    }
  }
  if (rigaDiDestinazione === -1) {
    rigaDiDestinazione = destinoSheet.getLastRow() + 1;
  }

  // --- 5. Mappatura, modifica ID, attivazione e scrittura ---
  const nuovaRigaDati = intestazioniDestinazione.map(h => {
    const index = mappaIndiciOrigine[h];
    return (index !== undefined) ? datiRigaOrigine[index] : "";
  });

  if (indiceColID_Dest !== undefined) {
    let idValue = nuovaRigaDati[indiceColID_Dest];
    if (idValue && !idValue.toString().startsWith('_')) {
      nuovaRigaDati[indiceColID_Dest] = "_" + idValue;
    }
  }

  destinoSheet.activate();
  SpreadsheetApp.flush();

  destinoSheet.getRange(rigaDiDestinazione, 1, 1, nuovaRigaDati.length).setValues([nuovaRigaDati]);

  // --- 6. Gestione delle colonne speciali nella nuova riga ---
  const todayString = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), "dd/MM/yyyy");

  const indiceColLastUpdate = mappaIndiciDestinazione["LastUpdate"];
  if (indiceColLastUpdate !== undefined) {
    destinoSheet.getRange(rigaDiDestinazione, indiceColLastUpdate + 1).setValue(todayString);
  }

  const prezzoDestinazione = (indicePrezzoOrigine !== undefined) ? nuovaRigaDati[mappaIndiciDestinazione["Prezzo (i.e.)"]] : "";
  if (prezzoDestinazione && !isNaN(parseFloat(prezzoDestinazione)) && isFinite(prezzoDestinazione)) {
    const indiceColPrezzoDal = mappaIndiciDestinazione["Prezzo_dal"];
    if (indiceColPrezzoDal !== undefined) {
      destinoSheet.getRange(rigaDiDestinazione, indiceColPrezzoDal + 1).setValue(todayString);
    }
  }

  if (rigaDiDestinazione > 2) {
    const colonneDaCopiare = ["isPrezzo_scaduto", "Radice_Prezzo", "Famiglia"];
    colonneDaCopiare.forEach(nomeColonna => {
      let indiceCol = mappaIndiciDestinazione[nomeColonna];
      if (indiceCol !== undefined) {
        let cellaModello = destinoSheet.getRange(rigaDiDestinazione - 1, indiceCol + 1);
        let cellaDestinazione = destinoSheet.getRange(rigaDiDestinazione, indiceCol + 1);
        cellaModello.copyTo(cellaDestinazione);
      }
    });
  }

  // --- 7. Conferma operazione ---
  ss.toast('* PRODOTTO COPIATO *');
}








// Creata per chiamare Memorizza Prodotto direttemente dalle "Azioni" dell'HTML "Prezzi calcolati"
/**
 * Funzione "dispatcher" chiamata dall'interfaccia HTML per memorizzare un prodotto.
 * @param {string} sourceSheetName Il nome del foglio di origine (es. "importMobile").
 * @param {number} rowNumber Il numero di riga del prodotto nel foglio di origine.
 * @param {string} categoria La categoria del prodotto (es. "Mobile").
 */
function memorizzaProdottoDaFinestra(sourceSheetName, rowNumber, categoria) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sourceSheet = ss.getSheetByName(sourceSheetName);

    if (!sourceSheet || !rowNumber || !categoria) {
      throw new Error("Dati mancanti per la memorizzazione.");
    }

    // Imposta il contesto (foglio e riga attivi) richiesto dalle funzioni esistenti
    ss.setActiveSheet(sourceSheet);
    sourceSheet.setActiveRange(sourceSheet.getRange(rowNumber, 1));

    // Chiama la funzione specifica per la categoria
    switch (categoria) {
      case 'Laptop':
        memorizzaProdottoLaptop();
        break;
      case 'Desktop':
        memorizzaProdottoDesktop();
        break;
      case 'Mobile':
        memorizzaProdottoMobile();
        break;
      case 'Monitor':
        memorizzaProdottoMonitor();
        break;
      default:
        throw new Error("Categoria non valida: " + categoria);
    }
    return `Prodotto dalla riga ${rowNumber} memorizzato con successo.`;
  } catch (e) {
    Logger.log(`Errore in memorizzaProdottoDaFinestra: ${e.message}`);
    throw e; // Rilancia l'errore per farlo gestire dal .withFailureHandler()
  }
}




















function provaCalcoloPrezziConGrafo() {
  var inventsh = _ss.getSheetByName('PRONTI_prova');
  var inventdr = inventsh.getDataRange();
  var inventdv = inventdr.getValues();
  var inventDeviceList = new DeviceList(inventdv, 'S/N');

  var listinosh = _ss.getSheetByName('LISTINO_prova');
  var listinodr = listinosh.getDataRange();
  var listinodv = listinodr.getValues();
  var listinoDeviceList = new DeviceList(listinodv, 'ID');


  var gestorePrezzi = new DatabaseVariazioniPrezzi(_ss, 'DB Variazioni', 'Laptop', 'DB Equivalenze');
  var colonneMustMatch = ['Marca', 'Modello', 'Estetica', 'CPU', 'RAM', 'DDR TYPE', 'Storage', 'Display', 'Risoluzione', 'Ottico', 'Webcam', 'Licenza', 'Batteria', 'Altre specifiche'];
  //var colonneAttributoMultiplo = ['Altre specifiche'];
  gestorePrezzi.calcolaPrezziMancanti(listinoDeviceList, inventDeviceList, colonneMustMatch);
}






/**
 * Scansiona tutti i fogli "Prodotti", trova la colonna "ID" e ne corregge
 * i valori. Legge e scrive solo la colonna "ID" per non alterare le formule
 * presenti in altre colonne.
 */
function correggiPrefissoID() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();

  // 1. Trova tutti i fogli rilevanti
  const fogliProdotti = ss.getSheets().filter(sheet => sheet.getName().startsWith("Prodotti"));

  if (fogliProdotti.length === 0) {
    ui.alert("Nessun foglio trovato con il prefisso 'Prodotti'.");
    return;
  }

  let fogliModificati = 0;

  // 2. Itera su ogni foglio trovato
  fogliProdotti.forEach(foglio => {
    Logger.log(`Analisi foglio: ${foglio.getName()}`);
    const intestazioni = foglio.getRange(1, 1, 1, foglio.getLastColumn()).getValues()[0];
    const indiceColonnaID = intestazioni.indexOf("ID");

    if (indiceColonnaID === -1) {
      Logger.log(` -> Colonna "ID" non trovata. Salto.`);
      return;
    }

    const startRow = 2; // Inizia dalla seconda riga per saltare l'intestazione
    const numRows = foglio.getLastRow() - 1;

    if (numRows < 1) {
      Logger.log(` -> Nessun dato da analizzare. Salto.`);
      return; // Salta il foglio se non ci sono dati
    }

    // 3. Leggi i valori della SOLA colonna "ID"
    const idColumnRange = foglio.getRange(startRow, indiceColonnaID + 1, numRows, 1);
    const idValues = idColumnRange.getValues(); // Array 2D con i soli valori di ID

    let modificheEffettuate = false;

    // 4. Itera sui valori ID per applicare le modifiche
    for (let i = 0; i < idValues.length; i++) {
      let id = idValues[i][0]; // Il valore è il primo elemento dell'array interno

      if (!id || typeof id.toString !== 'function') continue;

      id = id.toString();

      if (id.startsWith('_')) {
        continue;
      } else if (id.startsWith('P')) {
        idValues[i][0] = '_' + id.substring(1);
        modificheEffettuate = true;
      } else {
        idValues[i][0] = '_' + id;
        modificheEffettuate = true;
      }
    }

    // 5. Scrivi i dati modificati ESCLUSIVAMENTE nella colonna "ID"
    if (modificheEffettuate) {
      idColumnRange.setValues(idValues);
      fogliModificati++;
      Logger.log(` -> Modifiche applicate con successo.`);
    } else {
      Logger.log(` -> Nessuna modifica necessaria.`);
    }
  });

  // 6. Messaggio di completamento
  ui.alert("Operazione Completata", `Sono stati aggiornati gli ID in ${fogliModificati} fogli.`, ui.ButtonSet.OK);
}
