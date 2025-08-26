class DatabaseVariazioniPrezzi {
  static newDatabaseVariazioniPrezzi(ss, dbVariazioniSheetName, nomeCategoria, dvEquivalenzeSheetName) {
    return new DatabaseVariazioniPrezzi(ss, dbVariazioniSheetName, nomeCategoria, dvEquivalenzeSheetName);
  }

  constructor(ss, dbVariazioniSheetName, nomeCategoria, dbEquivalenzeSheetName) {
    this.log = 'DatabaseVariazioniPrezzi → Init Start \n';
    this.nomeCategoria = nomeCategoria;

    this.pcGrafiAttributoMap = new Map();
    this.appleGrafiAttributoMap = new Map();

    this.pesiMalusMap = new Map();
    this.pesiBonusMap = new Map();
    const pesiSheet = ss.getSheetByName("PESI");
    if (pesiSheet) {
      const pesiData = pesiSheet.getDataRange().getValues();
      const header = pesiData.shift();
      const catIndex = header.indexOf('categoria');
      const attrIndex = header.indexOf('nome_attributo');
      const bonusIndex = header.indexOf('peso_bonus');
      const malusIndex = header.indexOf('peso_malus');

      pesiData.forEach(row => {
        if (row[catIndex] === nomeCategoria) {
          const attributeName = row[attrIndex];
          if (row[bonusIndex] !== '') this.pesiBonusMap.set(attributeName, row[bonusIndex]);
          if (row[malusIndex] !== '') this.pesiMalusMap.set(attributeName, row[malusIndex]);
        }
      });
    }

    const shVar = ss.getSheetByName(dbVariazioniSheetName);
    const dvVar = shVar.getDataRange().getValues();
    const intestVar = dvVar.shift();
    const nomeCategoriaIndex = intestVar.indexOf('categoria');
    const nomeAttributoIndex = intestVar.indexOf('nome_attributo');
    const stringaMinoreIndex = intestVar.indexOf('stringa_minore');
    const stringaMaggioreIndex = intestVar.indexOf('stringa_maggiore');
    const tipoDifferenzaIndex = intestVar.indexOf('tipo_differenza');
    const importoDifferenzaIndex = intestVar.indexOf('importo_differenza');

    dvVar.forEach(row => {
      const nomeCategoriaValue = row[nomeCategoriaIndex];
      const nomeAttibutoValue = row[nomeAttributoIndex];
      const tipoDifferenza = row[tipoDifferenzaIndex];

      let targetMap = null;
      if (nomeCategoriaValue.includes('Apple')) {
        targetMap = this.appleGrafiAttributoMap;
      } else if (nomeCategoriaValue.includes(nomeCategoria)) {
        targetMap = this.pcGrafiAttributoMap;
      }

      if (targetMap) {
        if (!targetMap.has(nomeAttibutoValue)) {
          targetMap.set(nomeAttibutoValue, new GrafoPrezzi(nomeAttibutoValue, tipoDifferenza));
        }
        let grafoAttibuto = targetMap.get(nomeAttibutoValue);
        if (row[tipoDifferenzaIndex] !== grafoAttibuto.getTipoDifferenza()) {
          throw new Error(`Tipo differenza non valido per l'attributo '${nomeAttibutoValue}'`);
        } else {
          let costo = row[importoDifferenzaIndex];
          let da = row[stringaMinoreIndex];
          let a = row[stringaMaggioreIndex];
          if (costo < 0) {
            [da, a] = [a, da];
            costo = Math.abs(costo);
          }
          grafoAttibuto.addArco(da, a, costo);
          grafoAttibuto.addArco(a, da, -costo);
        }
      }
    });

    if (dbEquivalenzeSheetName) {
      const equish = ss.getSheetByName(dbEquivalenzeSheetName);
      if (equish) this.addNodiEquivalenti(equish);
    }
    this.log += 'DatabaseVariazioniPrezzi → Init End \n';
  }

  addNodiEquivalenti(equish) {
    const equidv = equish.getDataRange().getDisplayValues();
    const equintest = equidv.shift();
    const nomeCaratteristicaIndex = equintest.indexOf('nome_attributo');
    const inizioValoriIndex = nomeCaratteristicaIndex + 1;

    equidv.forEach(row => {
      const nomeCaratteristica = row[nomeCaratteristicaIndex];
      if (!this.pcGrafiAttributoMap.has(nomeCaratteristica)) this.pcGrafiAttributoMap.set(nomeCaratteristica, new GrafoPrezzi(nomeCaratteristica, TIPI_DIFF.FIXED));
      if (!this.appleGrafiAttributoMap.has(nomeCaratteristica)) this.appleGrafiAttributoMap.set(nomeCaratteristica, new GrafoPrezzi(nomeCaratteristica, TIPI_DIFF.FIXED));
      const grafoPC = this.pcGrafiAttributoMap.get(nomeCaratteristica);
      const grafoApple = this.appleGrafiAttributoMap.get(nomeCaratteristica);
      const hubNode = row[inizioValoriIndex];
      if (!hubNode) return;

      for (let c = inizioValoriIndex + 1; c < equintest.length; c++) {
        const spokeNode = row[c];
        if (spokeNode) {
          grafoPC.addArco(hubNode, spokeNode, 0);
          grafoPC.addArco(spokeNode, hubNode, 0);
          grafoApple.addArco(hubNode, spokeNode, 0);
          grafoApple.addArco(spokeNode, hubNode, 0);
        } else {
          break;
        }
      }
    });
  }

  calcolaPrezziMancanti(esempiDeviceList, inventDeviceList, colonneMustMatch, sovrascriviPrezziEsistenti) {
    const inventDevices = inventDeviceList.getDevices();
    const elencoRisultati = new Map();
    for (const deviceInventario of inventDevices) {
      if (!deviceInventario.hasPrezzo() || sovrascriviPrezziEsistenti) {
        if (deviceInventario.isAvailable()) {
          const risultatoRisoluzioneSingolo = this.risolviPrezzoSingoloDevice(deviceInventario, esempiDeviceList, colonneMustMatch, sovrascriviPrezziEsistenti);
          elencoRisultati.set(risultatoRisoluzioneSingolo.identifier, risultatoRisoluzioneSingolo);
          Logger.log(risultatoRisoluzioneSingolo.isPrezzoTrovato ? 'OK,\n' + risultatoRisoluzioneSingolo.log : 'NON OK,\n' + risultatoRisoluzioneSingolo.log);
        }
      }
    }
    return elencoRisultati;
  }




  /**
   * NUOVO METODO PRIVATO HELPER
   * Esegue il ciclo di calcolo vero e proprio su una data lista di esempi.
   * @param {Device[]} listaEsempi L'array di device da usare per il confronto.
   * @param {Device} deviceDaRisolvere Il prodotto da prezzare.
   * @param {string[]} colonneMustMatch Gli attributi obbligatori.
   * @param {Map} grafiDaUsare La mappa dei grafi corretta (Apple o PC).
   * @param {CumuloDifferenzaPrezzo} migliorDifferenzaTrovata L'oggetto che tiene traccia del miglior risultato.
   * @returns {{prezzoRisolto: boolean, migliorDifferenzaAggiornata: CumuloDifferenzaPrezzo}}
   */
  _eseguiCicloDiCalcolo_(listaEsempi, deviceDaRisolvere, colonneMustMatch, grafiDaUsare, migliorDifferenzaTrovata, sovrascriviPrezziEsistenti) {
    let prezzoRisoltoInQuestoCiclo = false;
    let logDoveMiSonoFermato = null;
    if (_verboseMode) Logger.log(`  -> Eseguo ciclo di calcolo con ${listaEsempi.length} esempi.`);

    for (const deviceEsempio of listaEsempi) {
      if (_verboseMode) Logger.log(`    - Confronto con esempio: ${deviceEsempio.getIdentifierValue()} (${deviceEsempio['Modello']})`);

      // Un esempio è valido solo se ha un prezzo (>0). Altrimenti porta a calcoli basati su 0.00€.
      if (!deviceEsempio.hasPrezzo()) {
        if (_verboseMode) Logger.log(`       -> Saltato: l'esempio non ha un prezzo valido (0 o vuoto).`);
        continue;
      }

      // NUOVA LOGICA (CORRETTA) - Confronta gli attributi 'ID' per prevenire l'auto-confronto,
      // poiché l'identificatore primario può variare tra la lista da prezzare (S/N) e quella degli esempi (ID).
      if (sovrascriviPrezziEsistenti && deviceEsempio['ID'] === deviceDaRisolvere['ID']) {
        if (_verboseMode) Logger.log(`       -> Saltato: auto-confronto (ID: ${deviceEsempio['ID']}) in modalità sovrascrittura.`);
        continue;
      }

      const isScaduto = deviceEsempio['isPrezzo_scaduto'] === true;
      var cumuloDifferenza = new CumuloDifferenzaPrezzo(deviceEsempio.getPrezzoValue('RESELLER'), deviceEsempio.getIdentifierValue(), this.pesiMalusMap, this.pesiBonusMap, isScaduto);
      let tuttiObbligatoriRisolti = true;

      for (const nomeAttributo of colonneMustMatch) {
        const valoreAttributoInvent = deviceDaRisolvere[nomeAttributo];
        const valoreAttributoListino = deviceEsempio[nomeAttributo];

        if (valoreAttributoInvent == valoreAttributoListino) {
          cumuloDifferenza.sottraiPerUguaglianza(nomeAttributo, valoreAttributoListino);
        } else {
          if (grafiDaUsare.has(nomeAttributo)) {
            const differenzaPrezzo = grafiDaUsare.get(nomeAttributo).getDifferenzaPrezzo(valoreAttributoListino, valoreAttributoInvent);
            if (differenzaPrezzo != null) {
              cumuloDifferenza.aggiungiDifferenza(differenzaPrezzo);
            } else {
              tuttiObbligatoriRisolti = false;
              logDoveMiSonoFermato = `'${nomeAttributo}' da '${valoreAttributoInvent}' a '${valoreAttributoListino}'`;
              Logger.log(`      -> FALLITO: Impossibile risolvere l'attributo obbligatorio '${nomeAttributo}'.`);
              break;
            }
          } else {
            tuttiObbligatoriRisolti = false;
            logDoveMiSonoFermato = `Manca grafo per attributo obbligatorio '${nomeAttributo}'`;
            Logger.log(`      -> FALLITO: Manca il grafo per '${nomeAttributo}'.`);
            break;
          }
        }
      }

      if (tuttiObbligatoriRisolti) {
        Logger.log(`      -> SUCCESSO: Tutti gli attributi obbligatori sono stati risolti.`);
        const attributiBonus = ['Radice_Prezzo'];
        for (const nomeAttributo of attributiBonus) {
          if (deviceDaRisolvere[nomeAttributo] === deviceEsempio[nomeAttributo]) {
            if (_verboseMode) Logger.log(`        -> BONUS: Trovata corrispondenza esatta per '${nomeAttributo}'.`);
            cumuloDifferenza.sottraiPerUguaglianza(nomeAttributo, deviceDaRisolvere[nomeAttributo]);
          }
        }
        prezzoRisoltoInQuestoCiclo = true;
        if (cumuloDifferenza.variazioniCount < migliorDifferenzaTrovata.variazioniCount) {
          if (_verboseMode) Logger.log(`        -> Nuovo miglior punteggio trovato: ${cumuloDifferenza.variazioniCount.toFixed(2)} (precedente: ${migliorDifferenzaTrovata.variazioniCount.toFixed(2)})`);
          migliorDifferenzaTrovata = cumuloDifferenza;
        }
      }
    }
    return { prezzoRisolto: prezzoRisoltoInQuestoCiclo, migliorDifferenzaAggiornata: migliorDifferenzaTrovata, logFallimento: logDoveMiSonoFermato };
  }




  _filtraEsempiPerContesto_(deviceDaRisolvere, esempiDeviceList) {
    const isApple = deviceDaRisolvere['Marca'] === 'Apple';
    const esempiArray = Array.from(esempiDeviceList.getDevices());
    const esempiFiltratiMarca = isApple ? esempiArray.filter(e => e['Marca'] === 'Apple') : esempiArray.filter(e => e['Marca'] !== 'Apple');

    const famigliaDaRisolvere = deviceDaRisolvere['Famiglia Modello'];
    const esempiRicercaRistretta = esempiFiltratiMarca.filter(e =>
      (e['Famiglia Modello'] === famigliaDaRisolvere) ||
      (e['Famiglia Modello'] === '-' || !e['Famiglia Modello'])
    );

    return { ristretta: esempiRicercaRistretta, allargata: esempiFiltratiMarca };
  }

  _formattaLogRisultato_(risultatoRisoluzione, migliorDifferenzaTrovata, categoria, logFallimento) {
    if (risultatoRisoluzione.isPrezzoTrovato) {
      let logFinale = migliorDifferenzaTrovata.reportString;
      const esempioID = migliorDifferenzaTrovata.idBase;

      if (esempioID && esempioID.startsWith('_')) {
        const style = migliorDifferenzaTrovata.isBaseScaduta ? 'color:red;' : 'color:green;';
        const onclick = `google.script.run.withFailureHandler(e => alert(e.message)).activateCellById('${categoria}', '${esempioID}')`;
        const linkHtml = `<span class="id-link" style="font-weight:bold; ${style}" onclick="${onclick}" title="Vai al prodotto">${esempioID}</span>`;
        logFinale = logFinale.replace(esempioID, linkHtml);
      }

      const variazionePercString = (migliorDifferenzaTrovata.variazionePercentuale * 100).toFixed(2) + '%';
      logFinale += `(Distanza: <b>${risultatoRisoluzione.variantiCount.toFixed(2)}</b> | Base: ${migliorDifferenzaTrovata.prezzoBase}€ | Adj. Fisso: ${migliorDifferenzaTrovata.variazioneFisso.toFixed(2)}€ | Adj. %: ${variazionePercString})`;
      return logFinale;
    } else {
      return `Nessuna soluzione valida trovata. Ultimo fallimento: ${logFallimento}`;
    }
  }

  risolviPrezzoSingoloDevice(deviceDaRisolvere, esempiDeviceList, colonneMustMatch, sovrascriviPrezziEsistenti) {
    let risultatoRisoluzione = {
      identifier: deviceDaRisolvere.getIdentifierValue(),
      prezzoAttuale: deviceDaRisolvere.hasPrezzo() ? deviceDaRisolvere.getPrezzoValue('RESELLER') : '-',
      marca: deviceDaRisolvere['Marca'],
      modello: deviceDaRisolvere['Modello'],
      isPrezzoTrovato: false,
      prezzo: -1,
      variantiCount: null,
      esempioID: null,
      isEsempioScaduto: false,
      log: 'non eseguito'
    };

    const isApple = deviceDaRisolvere['Marca'] === 'Apple';
    const grafiDaUsare = isApple ? this.appleGrafiAttributoMap : this.pcGrafiAttributoMap;
    const categoria = deviceDaRisolvere['Categoria'] || this.nomeCategoria;

    // 1. FILTRA
    const { ristretta, allargata } = this._filtraEsempiPerContesto_(deviceDaRisolvere, esempiDeviceList);

    let migliorDifferenzaTrovata = new CumuloDifferenzaPrezzo(20000, 'n.d.', this.pesiMalusMap, this.pesiBonusMap, false);
    migliorDifferenzaTrovata.variazioniCount = 999;

    // 2. ORCHESTRA LA RICERCA
    Logger.log("--- Inizio 1° Tentativo (Ricerca Ristretta per Famiglia) ---");
    let risultatoCiclo = this._eseguiCicloDiCalcolo_(ristretta, deviceDaRisolvere, colonneMustMatch, grafiDaUsare, migliorDifferenzaTrovata, sovrascriviPrezziEsistenti);

    if (!risultatoCiclo.prezzoRisolto) {
      Logger.log(`--- 1° Tentativo fallito. Inizio 2° Tentativo (Ricerca Allargata) ---`);
      risultatoCiclo = this._eseguiCicloDiCalcolo_(allargata, deviceDaRisolvere, colonneMustMatch, grafiDaUsare, risultatoCiclo.migliorDifferenzaAggiornata, sovrascriviPrezziEsistenti);
    }

    // 3. FINALIZZA IL RISULTATO
    risultatoRisoluzione.isPrezzoTrovato = risultatoCiclo.prezzoRisolto;
    migliorDifferenzaTrovata = risultatoCiclo.migliorDifferenzaAggiornata;

    if (risultatoRisoluzione.isPrezzoTrovato) {
      risultatoRisoluzione.prezzo = migliorDifferenzaTrovata.calcolaPrezzoFinale(2);
      risultatoRisoluzione.variantiCount = migliorDifferenzaTrovata.variazioniCount;
      risultatoRisoluzione.esempioID = migliorDifferenzaTrovata.idBase;
      risultatoRisoluzione.isEsempioScaduto = migliorDifferenzaTrovata.isBaseScaduta;
    }

    // 4. FORMATTA IL LOG E RESTITUISCI
    risultatoRisoluzione.log = this._formattaLogRisultato_(risultatoRisoluzione, migliorDifferenzaTrovata, categoria, risultatoCiclo.logFallimento);
    return risultatoRisoluzione;
  }
}




class CumuloDifferenzaPrezzo {
  constructor(prezzoBase, idBase, pesiMalusMap, pesiBonusMap, isBaseScaduta = false) {
    this.prezzoBase = parseFloat(prezzoBase) || 0;
    this.idBase = idBase;
    this.isBaseScaduta = isBaseScaduta;
    this.variazioneFisso = 0;
    this.variazionePercentuale = 1;
    this.variazioniCount = 0;
    this.pesiMalus = pesiMalusMap;
    this.pesiBonus = pesiBonusMap;
    this.reportString = `From ${this.prezzoBase.toFixed(2)}€ ${idBase}: `;
  }

  aggiungiDifferenza(differenzaPrezzo) {
    this.reportString += differenzaPrezzo.descr;
    const malus = this.pesiMalus.get(differenzaPrezzo.nomeAttributo) || 1;
    const pathPenalty = differenzaPrezzo.pathLength > 0 ? differenzaPrezzo.pathLength : 1;
    this.variazioniCount += (malus * pathPenalty);
    var importo = differenzaPrezzo.importo;
    if (importo == 0) this.variazioniCount -= 0.5;
    if (differenzaPrezzo.tipoDiff == TIPI_DIFF.FIXED) {
      this.reportString += '€, ';
      this.variazioneFisso += importo;
    } else if (differenzaPrezzo.tipoDiff == TIPI_DIFF.PERC) {
      this.reportString += '%, ';
      this.variazionePercentuale += importo;
    } else {
      throw new Error('Tipo di differenza prezzo sconosciuta (' + differenzaPrezzo.tipoDiff + ')');
    }
  }

  sottraiPerUguaglianza(nomeAttributo, valoreAttributo) {
    const bonus = this.pesiBonus.get(nomeAttributo);
    if (bonus) {
      this.variazioniCount += parseFloat(bonus);
      this.reportString += valoreAttributo + `!(${bonus}), `;
    }
  }

  calcolaPrezzoFinale(roundToDecimal) {
    var totaleFisso = this.prezzoBase + this.variazioneFisso;
    var prezzoFinale = totaleFisso * this.variazionePercentuale;
    if (MySheets.isNumericOrZero(roundToDecimal)) {
      prezzoFinale = parseFloat(prezzoFinale.toFixed(roundToDecimal));
    }
    return prezzoFinale;
  }
}




