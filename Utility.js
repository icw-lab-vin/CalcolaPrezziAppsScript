
function generaFamigliaModello(modello) {
  if (!modello || typeof modello !== 'string') return "";
  if (modello.includes('_')) return '-';
  let match;

  // --- INIZIO REGOLE SPECIFICHE PER MOBILE/APPLE(AGGIORNATE)-- -
  // Queste devono essere eseguite PRIMA delle regole generiche.

  // AGGIORNAMENTO: Regola per iPhone - Raggruppa le varianti (Pro, Plus, Mini) sotto la serie principale.
  // Usiamo \b (word boundary) dopo il numero/sigla per assicurarci di catturare il modello base e ignorare i suffissi.
  // Es: "iPhone 14 Pro Max" -> "iPhone 14-series"; "iPhone 11" -> "iPhone 11-series"; "iPhone SE 2022" -> "iPhone SE-series"
  match = /^iPhone\s+(\d{1,2}|SE|X[RS]?)\b/i.exec(modello);
  if (match) {
    // match[1] contiene la parte base (es. "14", "11", "XR", "SE")
    return "iPhone " + match[1].trim() + "-series";
  }

  // Regola per iPad Generazioni Standard: Es: "iPad 10.2" 7 Gen 2019" -> "iPad 7Gen-series"
  match = /^iPad.*?(\d{1,2})\s*Gen/i.exec(modello);
  if (match) {
    return "iPad " + match[1] + "Gen-series";
  }

  // Regola per iPad Linee Principali (Air, Pro, Mini)
  match = /^(iPad Air|iPad Pro|iPad Mini)(?:\s+(\d+))?\b/i.exec(modello);
  if (match) {
    let baseName = match[1];
    let version = match[2] ? " " + match[2] : "";
    return baseName + version + "-series";
  }

  // Fallback iPad generico
  if (modello.toLowerCase().startsWith('ipad')) {
    return "iPad-series";
  }

  // Regola per Samsung Galaxy S/Note/Z/A/M
  match = /^Galaxy\s+([A-Z]\d{1,3})\b/i.exec(modello);
  if (match) {
    return "Galaxy " + match[1] + "-series";
  }

  // --- FINE REGOLE SPECIFICHE ---


  match = /^(EliteBook Folio|MacBook Pro|MacBook Air|EliteBook x360)/i.exec(modello);
  if (match) return match[0] + "-series";
  match = /^(\w+).*\s(Yoga)$/i.exec(modello);
  if (match) return match[1] + " " + match[2] + "-series";
  match = /^(\w+\s[A-Z])/i.exec(modello);
  if (match) return match[1] + "-series";
  match = /^(\w+)\s\D*(\d)/.exec(modello);
  if (match) return match[1] + " " + match[2] + "-series";
  match = /^(\w+)/.exec(modello);
  if (match) return match[1] + "-series";
  return "";
}






/**
 * Popola la colonna "Livello Prodotto" del foglio attivo ("Prodotti...").
 * Recupera la mappatura corretta {Modello: Livello Prodotto}
 * dal foglio "DB..." corrispondente.
 */
function popolaLivelloProdotto() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getActiveSheet();
  const ui = SpreadsheetApp.getUi();
  const sheetName = sheet.getName();

  // --- MODIFICA CHIAVE: Logica di controllo del foglio attivo ---
  let categoria = '';
  if (sheetName.startsWith("DB ")) {
    ui.alert("Azione non necessaria", "Questa funzione serve per popolare i fogli 'Prodotti...' usando i dati già presenti in questo foglio 'DB...'. Non c'è nulla da fare qui.", ui.ButtonSet.OK);
    return;
  } else if (sheetName.startsWith("Prodotti ")) {
    categoria = sheetName.replace("Prodotti ", "");
  } else {
    ui.alert("Errore", "Questa funzione può essere eseguita solo da un foglio 'Prodotti...'.", ui.ButtonSet.OK);
    return;
  }
  // --- FINE MODIFICA ---

  // 1. Costruisce la mappa di traduzione dal foglio DB
  const dbSheetName = "DB " + categoria;
  const dbSheet = ss.getSheetByName(dbSheetName);
  if (!dbSheet) {
    ui.alert("Errore", `La fonte dati '${dbSheetName}' non è stata trovata. Impossibile continuare.`, ui.ButtonSet.OK);
    return;
  }

  const dbData = dbSheet.getDataRange().getValues();
  const dbHeader = dbData.shift(); // Rimuove l'intestazione
  const dbModelloIndex = dbHeader.indexOf('Modello');
  const dbLivelloIndex = dbHeader.indexOf('Livello Prodotto');

  if (dbModelloIndex === -1 || dbLivelloIndex === -1) {
    ui.alert("Errore", `Le colonne 'Modello' e 'Livello Prodotto' devono essere presenti nel foglio '${dbSheetName}'.`, ui.ButtonSet.OK);
    return;
  }

  const modelloToTierMap = new Map();
  dbData.forEach(row => {
    const modello = row[dbModelloIndex];
    const livello = row[dbLivelloIndex];
    // Aggiunge alla mappa solo se entrambi i valori esistono e il modello non è già stato mappato
    if (modello && livello && !modelloToTierMap.has(modello)) {
      modelloToTierMap.set(modello, livello);
    }
  });

  // 2. Trova le colonne necessarie nel foglio attivo ("Prodotti...")
  const headerRange = sheet.getRange(1, 1, 1, sheet.getLastColumn());
  const headers = headerRange.getValues()[0];
  const modelloColIndex = headers.indexOf('Modello');
  const livelloColIndex = headers.indexOf('Livello Prodotto');

  if (modelloColIndex === -1 || livelloColIndex === -1) {
    ui.alert("Errore", "Le colonne 'Modello' e 'Livello Prodotto' devono essere presenti nel foglio attivo.", ui.ButtonSet.OK);
    return;
  }

  // 3. Legge i modelli dal foglio attivo e li popola
  const firstDataRow = 2;
  const numRows = sheet.getLastRow() - 1;
  if (numRows < 1) {
    ui.alert("Nessun dato da elaborare nel foglio attivo.");
    return;
  }

  const modelliRange = sheet.getRange(firstDataRow, modelloColIndex + 1, numRows, 1);
  const modelli = modelliRange.getValues();
  const livelliRange = sheet.getRange(firstDataRow, livelloColIndex + 1, numRows, 1);
  const livelliAttuali = livelliRange.getValues(); // Leggiamo anche i valori attuali

  // 4. Calcola i nuovi valori, sovrascrivendo solo se necessario
  const livelliDaScrivere = modelli.map((riga, index) => {
    const modello = riga[0];
    const livelloAttuale = livelliAttuali[index][0];
    const nuovoLivello = modelloToTierMap.get(modello);

    // Se troviamo un nuovo livello, lo usiamo. Altrimenti, manteniamo quello esistente.
    return [nuovoLivello !== undefined ? nuovoLivello : livelloAttuale];
  });

  // 5. Scrive i nuovi valori nella colonna "Livello Prodotto"
  livelliRange.setValues(livelliDaScrivere);

  ss.toast(`Colonna 'Livello Prodotto' aggiornata per ${numRows} righe.`);
}

















/**
 * @OnlyCurrentDoc
 * Lo script è progettato per pulire e normalizzare la colonna 'LastUpdate'
 * nel foglio 'DB Laptop'.
 */

// --- COSTANTI GLOBALI ---
const _SHEET_NAME = 'DB Desktop';
const _COLUMN_HEADER = 'LastUpdate';
const _DEFAULT_DATE = '31/12/2023';

/**
 * Funzione principale che orchestra il processo di pulizia della colonna.
 * Trova la colonna, legge i dati, li processa in memoria e li scrive nuovamente sul foglio.
 */
function cleanLastUpdateColumn() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(_SHEET_NAME);

  if (!sheet) {
    SpreadsheetApp.getUi().alert(`Errore: Foglio "${_SHEET_NAME}" non trovato.`);
    return;
  }

  const dataRange = sheet.getDataRange();
  const allData = dataRange.getValues();
  const headers = allData[0];

  // Trova l'indice della colonna (basato su 0) in modo dinamico.
  const columnIndex = headers.indexOf(_COLUMN_HEADER);

  if (columnIndex === -1) {
    SpreadsheetApp.getUi().alert(`Errore: Colonna "${_COLUMN_HEADER}" non trovata.`);
    return;
  }

  // Definisce l'intervallo da leggere e scrivere, escludendo l'intestazione.
  // Riga di partenza: 2 (per saltare l'intestazione)
  // Colonna di partenza: columnIndex + 1 (gli indici dei range sono basati su 1)
  // Numero di righe: allData.length - 1
  // Numero di colonne: 1
  const targetRange = sheet.getRange(2, columnIndex + 1, allData.length - 1, 1);
  const originalValues = targetRange.getValues();

  // Processa ogni valore in memoria.
  const newValues = originalValues.map(row => {
    // Passa il valore della cella alla funzione di pulizia.
    // Il risultato è già in un array, pronto per setValues().
    return [processCell_(row[0])];
  });

  // Scrive tutti i nuovi valori sul foglio in una singola operazione.
  targetRange.setValues(newValues);

  SpreadsheetApp.getUi().alert('Processo di pulizia completato con successo!');
}


/**
 * Processa il valore di una singola cella per estrarre e validare le date.
 * Gestisce input di tipo Date, stringa o vuoto.
 * @param {string|Date|number} cellValue Il valore grezzo della cella.
 * @returns {string} Il valore pulito e normalizzato.
 * @private
 */
function processCell_(cellValue) {
  // 1. GESTIONE DEGLI OGGETTI DATE
  // Se il valore è già un oggetto Date, lo formattiamo correttamente e terminiamo.
  // Questo è il caso più comune per le celle che contengono già date valide.
  if (cellValue instanceof Date) {
    // Utilities.formatDate(date, timeZone, format)
    // Usiamo il timezone dello script per coerenza.
    return Utilities.formatDate(cellValue, Session.getScriptTimeZone(), 'dd/MM/yyyy');
  }

  // 2. GESTIONE DELLE STRINGHE E ALTRI TIPI
  // Se non è un oggetto Date, lo trattiamo come stringa per l'analisi.
  const valueAsString = String(cellValue || '').trim();

  // Se la cella è effettivamente vuota, applichiamo il default.
  if (!valueAsString) {
    return _DEFAULT_DATE;
  }

  // Espressione Regolare per trovare date nel formato GG/MM/AAAA.
  const dateRegex = /\b\d{2}\/\d{2}\/\d{4}\b/g;
  const foundDates = valueAsString.match(dateRegex);

  if (foundDates && foundDates.length > 0) {
    // Se ha trovato una o più date, le unisce con una virgola.
    return foundDates.join(',');
  } else {
    // Se non trova nessuna data valida, la cella viene considerata non valida.
    // Applichiamo il valore di default.
    return _DEFAULT_DATE;
  }
}



























/**
 * @OnlyCurrentDoc
 * Script per riconciliare i dati tra i fogli "Variazioni Laptop" e "DB Laptop".
 * Identifica le variazioni che corrispondono allo stato attuale del DB e le processa
 * in base alla modalità scelta (evidenziazione o eliminazione).
 */

// --- COSTANTI GLOBALI ---
const _VARIAZIONI_SHEET = 'Variazioni Desktop';
const _DB_SHEET = 'DB Desktop';
const _HIGHLIGHT_COLOR = '#FF0000'; // Rosso per l'evidenziazione

/**
 * Normalizza una stringa per rendere i confronti affidabili.
 * @param {any} value Il valore da pulire.
 * @returns {string} La stringa normalizzata.
 * @private
 */
function normalizeString_(value) {
  const str = String(value || '');
  if (!str) {
    return '';
  }
  // \s+ -> sostituisce uno o più caratteri di spaziatura con un singolo spazio
  // [^\x20-\x7E] -> rimuove qualsiasi carattere che non sia ASCII standard stampabile
  const cleanedStr = str
    .replace(/\s+/g, ' ')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();
  return cleanedStr;
}

/**
 * Funzione di helper per trovare gli indici delle colonne richieste da un'intestazione.
 * @param {string[]} headers Array contenente i nomi delle colonne.
 * @param {string[]} requiredHeaders Array delle colonne che ci servono.
 * @returns {Object} Un oggetto mappa con nome_colonna: indice.
 * @private
 */
function getHeaderIndices_(headers, requiredHeaders) {
  const indices = {};
  requiredHeaders.forEach(header => {
    const index = headers.indexOf(header);
    if (index === -1) {
      throw new Error(`Colonna obbligatoria non trovata: "${header}"`);
    }
    indices[header] = index;
  });
  return indices;
}

/**
 * Funzione principale che esegue la logica di riconciliazione e processamento.
 */
function reconcileAndProcessVariations() {
  // --- CONFIGURAZIONE MODALITÀ DI ESECUZIONE ---
  // Scegli l'azione da eseguire sulle righe corrispondenti.
  // Opzioni valide: 'DELETE' oppure 'HIGHLIGHT'
  const executionMode = 'DELETE'; // <-- MODIFICA QUI per cambiare modalità

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const variazioniSheet = ss.getSheetByName(_VARIAZIONI_SHEET);
  const dbSheet = ss.getSheetByName(_DB_SHEET);

  if (!variazioniSheet || !dbSheet) {
    SpreadsheetApp.getUi().alert('Errore: Uno o entrambi i fogli necessari non sono stati trovati.');
    return;
  }

  const variazioniData = variazioniSheet.getDataRange().getValues();
  const dbData = dbSheet.getDataRange().getValues();

  const variazioniHeaders = variazioniData.shift();
  const dbHeaders = dbData.shift();

  let variazioniIndices, dbIndices;
  try {
    variazioniIndices = getHeaderIndices_(variazioniHeaders, ['nome_attributo', 'stringa_minore', 'stringa_maggiore']);
    dbIndices = getHeaderIndices_(dbHeaders, ['Modello', 'Livello Prodotto']);
  } catch (e) {
    SpreadsheetApp.getUi().alert(`Errore di configurazione: ${e.message}`);
    return;
  }

  const dbMap = dbData.reduce((map, row) => {
    const modello = normalizeString_(row[dbIndices['Modello']]);
    const livelloProdotto = normalizeString_(row[dbIndices['Livello Prodotto']]);
    if (modello) {
      map[modello] = livelloProdotto;
    }
    return map;
  }, {});

  let processedRowCount = 0;
  for (let i = variazioniData.length - 1; i >= 0; i--) {
    const currentRow = variazioniData[i];

    const nomeAttributo = normalizeString_(currentRow[variazioniIndices['nome_attributo']]);
    const stringaMinore = normalizeString_(currentRow[variazioniIndices['stringa_minore']]);
    const stringaMaggiore = normalizeString_(currentRow[variazioniIndices['stringa_maggiore']]);

    if (nomeAttributo === 'Modello') {
      const livelloProdottoInDB = dbMap[stringaMaggiore];
      if (livelloProdottoInDB !== undefined && livelloProdottoInDB === stringaMinore) {

        const rowToProcess = i + 2;

        // --- BLOCCO DECISIONALE DELL'AZIONE ---
        if (executionMode.toUpperCase() === 'DELETE') {
          variazioniSheet.deleteRow(rowToProcess);
          processedRowCount++;
        } else if (executionMode.toUpperCase() === 'HIGHLIGHT') {
          variazioniSheet.getRange(rowToProcess, 1, 1, variazioniHeaders.length).setBackground(_HIGHLIGHT_COLOR);
          processedRowCount++;
        }
        // Se la modalità non è una delle due, non fa nulla.
      }
    }
  }

  // Messaggio di feedback dinamico in base alla modalità scelta
  let feedbackMessage = 'Processo di riconciliazione completato. ';
  if (executionMode.toUpperCase() === 'DELETE') {
    feedbackMessage += `${processedRowCount} righe corrispondenti sono state eliminate.`;
  } else if (executionMode.toUpperCase() === 'HIGHLIGHT') {
    feedbackMessage += `${processedRowCount} righe corrispondenti sono state evidenziate.`;
  } else {
    feedbackMessage += `Nessuna azione eseguita (modalità non valida: "${executionMode}").`;
  }

  SpreadsheetApp.getUi().alert(feedbackMessage);
}