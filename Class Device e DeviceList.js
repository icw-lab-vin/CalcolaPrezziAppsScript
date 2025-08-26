/**
 * Rappresenta l'elenco di prodotti come da Inventario. Idealmente,
 * viene creata a partire dai prodotti Pronti, ma se possibile anche da Ricondizionare, etc.
 * Inoltre in una DeviceList i prodotti sono singoli, non è presente il concetto di quantità multipla.
 * I device della DeviceList si vanno ad aggiungere ad un ElencoProdotti, vuoto o già esistente.
**/
class DeviceList {
  static newDeviceList(values, nomeAttributoIdentificatore) {
    return new DeviceList(values, nomeAttributoIdentificatore);
  }

  /**
   * @param {values} I values che rappresentano i Devices, il primo vettore sono le intestazioni
   * @param {primaryKeyName} Il nome dell'attributo che identifica univocamente il Device nella lista, (ad es. 'S/N' oppure 'ID')
   */
  constructor(values, primaryKeyName) { // of DeviceList
    var io = this;
    this.primaryKeyName = primaryKeyName;
    this.intest = values[0];
    // this.dv = values; // Valutare se si può togliere dv
    values.splice(0, 1); // rimuove le intestazioni

    this.priceResellerIndex = this.intest.indexOf('Prezzo (i.e.)'); // ci provo
    if (this.priceResellerIndex == -1) {
      this.priceResellerIndex = null;
    }

    this.deviceMap = new Map(); // <{String}primaryKey>,<{Device}device>

    for (var r = 0; r < values.length; r++) {
      var newDevice = new Device(this.intest, values[r], primaryKeyName);

      // newDevice.setIdentifierName(nomeAttributoIdentificatore);
      var newDeviceIdentifier = newDevice[primaryKeyName];

      var marcaValue = newDevice['Marca'];
      var modelloValue = newDevice['Modello'];
      if ((marcaValue + modelloValue) != '') { // Controllo che la riga non sia vuota
        if (newDeviceIdentifier == '') {
          Logger.log("Attenzione! identificatore mancante, il Device 'MARCA MODELLO' andrà perso"
            .replace('MARCA', marcaValue).replace('MODELLO', modelloValue)
          );
        } else {
          if (this.deviceMap.has(newDeviceIdentifier)) {
            Logger.log("Attenzione! Device già presente con lo stesso identificatore 'ID' verrà sovrascritto".replace('ID', newDeviceIdentifier));
          }
          this.deviceMap.set(newDeviceIdentifier, newDevice);
        }
      }
    }
  }

  /**
   * Aggiunge altri Devices successivamente al costruttore
   * @param {Object[][]} values
   * @param {Boolean} valuesIncludesIntest
   */
  addDevicesFromDataValues(values, valuesIncludesIntest) {
    var debug_this_DeviceList = this;
    // i seguenti ↓ devono essere già inizializzati
    // this.primaryKeyName;
    // this.intest;

    if (valuesIncludesIntest) {
      var intest = values[0];
      values.splice(0, 1); // rimuove le intestazioni
    } else {
      var intest = this.intest; // may be ok?
    }

    if (typeof this.deviceMap === 'undefined') {
      this.deviceMap = new Map(); // <{String}primaryKey>,<{Device}device>
    }

    for (var r = 0; r < values.length; r++) {
      var newDevice = new Device(intest, values[r]);
      newDevice.setIdentifierName(this.primaryKeyName);
      var newDeviceIdentifier = newDevice[this.primaryKeyName];
      this.deviceMap.set(newDeviceIdentifier, newDevice);
    }
  }

  getPriceColName() {
    return this.intest[this.priceResellerIndex];
  }

  setPriceCol(newPriceColName) {
    this.priceResellerIndex = this.intest.indexOf(newPriceColName);
    var devices = this.deviceMap.values();
    for (var device of devices) {
      device.setPrezzoColName(newPriceColName);
    }
  }

  hasDevice(deviceKey) {
    return this.deviceMap.has(deviceKey);
  }

  getDevice(deviceKey) {
    return this.deviceMap.get(deviceKey);
  }

  getDevices() {
    return this.deviceMap.values();
  }

  /**
   * @param {String} deviceKey l'identificatore del Device, tipo S/N
   * @param {String} nomeAttributo intestazione
   * @param {String} valoreAttributo nuovo valore
   */
  changeDeviceProperty(deviceKey, nomeAttributo, valoreAttributo) {
    var deviceToModidify = this.deviceMap.get(deviceKey);
    deviceToModidify[nomeAttributo] = valoreAttributo;
  }
}







/** Utilizzato negli Inventario
 * contiene le informazioni tecniche relative al dispositivo elettronico
 * Più 'Devices' possono successivamente confluire in un unico 'Prodotto'
 */
/** Rappresenta il computer/smartphone singolo */
class Device {
  /**
   * @param {String[]} intest
   * @param {String[]} values
   * @param {String} primaryKeyName
   */
  constructor(intest, values, primaryKeyName = null) {
    for (let i = 0; i < intest.length; i++) {
      this[intest[i]] = values[i];
    }

    // Se la colonna 'Famiglia Modello' non esiste o è vuota, la genera dal Modello.
    if (!this['Famiglia Modello'] && this['Modello']) {
      this['Famiglia Modello'] = generaFamigliaModello(this['Modello']);
    }

    this.prezzoResellerIntestName = 'Prezzo (i.e.)';
    this.clienteIntestName = 'Cliente';
    this.primaryKeyName = primaryKeyName;
  }

  setIdentifierName(primaryKeyName) {
    this.primaryKeyName = primaryKeyName;
  }

  getIdentifierValue() {
    var primaryKeyValue = this[this.primaryKeyName];
    return primaryKeyValue;
  }

  setPrezzoResellerColName(newPrezzoColName) {
    this.prezzoResellerIntestName = newPrezzoColName;
  }

  setPrezzoResellerValue(prezzoValue) {
    this[this.prezzoResellerIntestName] = prezzoValue;
  }

  getPrezzoValue(listinoName){
    switch (listinoName){
      case 'RESELLER': return this.getPrezzoResellerValue_();
      case 'NEGOZIO': // TODO
    }
  }

  getPrezzoResellerValue_() {
    var prezzoValue = this[this.prezzoResellerIntestName];
    return prezzoValue;
  }

  hasPrezzo() {
    var result = false;
    if (this.prezzoResellerIntestName != '') {
      var prezzoValue = this[this.prezzoResellerIntestName];
      if (MySheets.isNumericNotZero(prezzoValue)) {
        result = true;
      }
    }
    return result;
  }

  /** @returns {Boolean} isAvailable controlla che il device non sia bloccato
   * NOTA: il device può anche non avere un prezzo, ritorna true se il device non è bloccato,
   * ad. es., dalla colonna 'Cliente'
   */
  isAvailable() {
    if (this[this.clienteIntestName] == '') {
      return true;
    } else {
      return false;
    }
  }

  isSellable() {
    return this.hasPrezzo() && this.isAvailable();
  }

  getRipianoMagazzino() {
    return this['WID'];
  }
}










