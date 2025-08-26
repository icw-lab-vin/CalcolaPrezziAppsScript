class CategoriaProdotti {
  constructor(nomeCategoria, primaryKeyName) {
    this.nomeCategoria = nomeCategoria;
    this.primaryKeyName = primaryKeyName;
    //this.sortSpecs = CategoriaProdotti.getCondizioniOrdinamento_(nomeCategoria);
    this.elencoProdotti = new ElencoProdotti(nomeCategoria, primaryKeyName);
    this.formulePrezzo = new Map(); // TODO
  }

  getNome() {
    return this.nomeCategoria;
  }

  getPrimaryKeyName() {
    return this.primaryKeyName;
  }

  getSortSpecs() {
    return this.sortSpecs;
  }

  getElencoProdotti() {
    return this.elencoProdotti;
  }

  /**
   * Imposta la formula per il calcolo del prezzo per un determinato listino.
   *
   * @param {string} nomeListino - Il nome del listino.
   * @param {Function} formula - La funzione che calcola il prezzo.
   */
  setFormulaPrezzo(nomeListino, formula) {
    this.formulePrezzo.set(nomeListino, formula);
  }

  /**
   * Calcola il prezzo per un determinato listino usando la formula specifica.
   *
   * @param {string} nomeListino - Il nome del listino.
   * @param {Prodotto} prodotto - Il prodotto per cui calcolare il prezzo.
   * @return {number} Il prezzo calcolato.
   */
  calcolaPrezzo(nomeListino, prodotto) {
    if (this.formulePrezzo.has(nomeListino)) {
      var formula = this.formulePrezzo.get(nomeListino);
      return formula(prodotto);
    } else {
      Logger.log("Errore: formula prezzo non definita per il listino '" + nomeListino + "'.");
      return 0;
    }
  }

  /**
   * Aggiunge prodotti all'ElencoProdotti della categoria.
   *
   * @param {ElencoProdotti|Prodotto[]} prodotti - Un ElencoProdotti o un array di Prodotto da aggiungere.
   */
  addProdotti(prodotti) {
    if (prodotti instanceof ElencoProdotti) {
      this.addProdottiByElencoProdotti_(prodotti);
    } else if (Array.isArray(prodotti) && prodotti.every(p => p instanceof Prodotto)) {
      this.addProdottiByProdottiArray_(prodotti);
    } else {
      Logger.log("Errore: parametro non valido. Deve essere un ElencoProdotti o un array di Prodotto.");
    }
  }

  /**
   * Aggiunge i prodotti di un ElencoProdotti alla categoria, 
   * unendoli a quelli esistenti.
   *
   * @param {ElencoProdotti} elencoProdotti - L'ElencoProdotti da aggiungere.
   * @private
   */
  addProdottiByElencoProdotti_(elencoProdotti) {
    // Converti la Map dei prodotti in un array
    var prodottiArray = Array.from(elencoProdotti.getProdottiMap().values());
    // Chiama addProdottiByProdottiArray_ per aggiungere i prodotti
    this.addProdottiByProdottiArray_(prodottiArray);
  }

  /**
   * Aggiunge un array di Prodotto alla categoria, 
   * unendoli a quelli esistenti.
   *
   * @param {Prodotto[]} prodottiArray - L'array di Prodotto da aggiungere.
   * @private
   */
  addProdottiByProdottiArray_(prodottiArray) {
    for (var prodotto of prodottiArray) {
      this.elencoProdotti.addProdotto(prodotto);
    }
  }


  /**
   * Restituisce le condizioni di ordinamento per una determinata categoria.
   *
   * @param {string} nomeCategoria - Il nome della categoria.
   * @return {Array<Object>} Le condizioni di ordinamento.
   */
  /*
  static getCondizioniOrdinamento_(nomeCategoria) {
    var condizioniOrdinamento = [];

    switch (nomeCategoria) {
      case "Laptop":
        condizioniOrdinamento = [
          { columnName: "Prezzo (i.e.)", ascending: true },
          { columnName: "Modello", ascending: true },
          { columnName: "Marca", ascending: true }
        ];
        break;
      case "Desktop":
        condizioniOrdinamento = [
          { columnName: "Prezzo (i.e.)", ascending: true },
          { columnName: "Modello", ascending: true },
          { columnName: "Formato", ascending: true },
          { columnName: "Marca", ascending: true }
        ];
        break;
      case "Mobile":
        condizioniOrdinamento = [
          { columnName: "Sottocategoria", ascending: true },
          { columnName: "Marca", ascending: false },
          { columnName: "Prezzo", ascending: true },
          { columnName: "Modello", ascending: true }
        ];
        break;
      case "Monitor":
        condizioniOrdinamento = [
          { columnName: "Prezzo", ascending: true },
          { columnName: "Modello", ascending: true },
          { columnName: "Marca", ascending: true }
        ];
        break;
      default:
        condizioniOrdinamento = [];
    }

    return condizioniOrdinamento;
  }
  */
}