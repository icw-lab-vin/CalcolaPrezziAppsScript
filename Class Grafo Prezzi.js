var TIPI_DIFF = {
  FIXED: 'FIXED',
  PERC: 'PERC'
}

/**
 * VERSIONE TEMPORANEA CON ALGORITMO DFS PER SBLOCCARE L'ESECUZIONE
 */

// NOTA: Le funzioni 'trovaCamminoMinimoDijkstra' e 'haUnPercorsoBreve' sono state temporaneamente disattivate.

class GrafoPrezzi {
  constructor(nomeAttributo, tipoDifferenza) {
    this.nomeAttributo = nomeAttributo;
    this.tipoDifferenza = tipoDifferenza;
    this.graphStruct = {};
  }

  addArco(da, a, costo) {
    if (!this.graphStruct[da]) {
      this.graphStruct[da] = {};
    }
    this.graphStruct[da][a] = costo;
  }

  getTipoDifferenza() {
    return this.tipoDifferenza;
  }

  getTipoDiffChar() {
    return (this.tipoDifferenza === TIPI_DIFF.PERC) ? '%' : '€';
  }

  getDifferenzaPrezzo(start, end) {
    var differenzaPrezzo = null;
    Logger.log(`[Grafo Prezzi] Calcolo differenza per "${this.nomeAttributo}" da "${start}" a "${end}"...`);
    
    // --- MODIFICA: Uso di DFS invece di Dijkstra ---
    var percorsoTrovato = trovaUnPercorsoDFS(this.graphStruct, start, end);
    var importoDiff = false;
    var pathLength = 0;

    if (percorsoTrovato) {
      // Se DFS ha trovato un percorso, ne calcoliamo il costo
      let costoTotale = 0;
      for (let i = 0; i < percorsoTrovato.length - 1; i++) {
        let u = percorsoTrovato[i];
        let v = percorsoTrovato[i + 1];
        costoTotale += this.graphStruct[u][v];
      }
      importoDiff = costoTotale;
      pathLength = percorsoTrovato.length - 1;
      Logger.log(`  -> Percorso DFS Trovato: ${percorsoTrovato.join(' -> ')} (Costo: ${importoDiff})`);
    }
    // --- FINE MODIFICA ---

    Logger.log(`[Grafo Prezzi] -> Costo minimo calcolato per "${this.nomeAttributo}": ${importoDiff}`);

    if (MySheets.isNumericOrZero(importoDiff)) {
      differenzaPrezzo = {
        nomeAttributo: this.nomeAttributo,
        tipoDiff: this.tipoDifferenza,
        importo: importoDiff,
        pathLength: pathLength,
        descr: this.nomeAttributo + ':' + start + '→' + end + '=' + importoDiff,
      }
    }
    return differenzaPrezzo;
  }
}


/**
 * Trova un percorso (non necessariamente il più breve) tra due nodi usando la Ricerca in Profondità (DFS).
 * @param {object} graph La struttura del grafo.
 * @param {string} start Il nodo di partenza.
 * @param {string} end Il nodo di arrivo.
 * @param {number} [maxDepth=10] La profondità massima della ricerca per prevenire loop.
 * @returns {string[]|null} Un array che rappresenta il percorso, o null se non trovato.
 */
function trovaUnPercorsoDFS(graph, start, end, maxDepth = 10) {
  let visited = new Set();
  
  function dfs(current, path) {
    visited.add(current);
    path.push(current);

    if (current === end) {
      return path; // Trovato!
    }

    if (path.length > maxDepth) {
      return null; // Limite di profondità raggiunto
    }

    let neighbors = graph[current];
    if (neighbors) {
      for (let neighbor in neighbors) {
        if (!visited.has(neighbor)) {
          let result = dfs(neighbor, [...path]); // Passa una copia del percorso
          if (result) return result;
        }
      }
    }
    return null;
  }
  return dfs(start, []);
}


/*
class GrafoPrezzi {
  constructor(nomeAttributo, tipoDiff) {
    Logger.log(`[Grafo Prezzi] Creato nuovo grafo per l'attributo: "${nomeAttributo}"`);
    this.nomeAttributo = nomeAttributo;
    this.graphStruct = {};
    this.tipoDiff = tipoDiff;
  }

  addArco(nomeNodo1, nomeNodo2, diffPrezzo) {
    // Logger.log(`[Grafo Prezzi] Attributo "${this.nomeAttributo}": Aggiunto arco da "${nomeNodo1}" a "${nomeNodo2}" con costo: ${diffPrezzo}`);
    if (!this.graphStruct.hasOwnProperty(nomeNodo1)) {
      this.graphStruct[nomeNodo1] = {};
    }
    this.graphStruct[nomeNodo1][nomeNodo2] = diffPrezzo;
  }

  getTipoDifferenza() {
    return this.tipoDiff;
  }

  getTipoDiffChar() {
    return (this.tipoDifferenza === TIPI_DIFF.PERC) ? '%' : '€';
  }


  getDifferenzaPrezzo(start, end) {
    var differenzaPrezzo = null;
    //Logger.log(`[Grafo Prezzi] Calcolo differenza per "${this.nomeAttributo}" da "${start}" a "${end}"...`); // DEBUG

    // --- NUOVO: "Guard Clause" per l'attributo Modello ---
    // Se l'attributo è "Modello", eseguiamo un pre-controllo veloce.
     if (this.nomeAttributo === 'Modello' || this.nomeAttributo === 'CPU') {
      if (!haUnPercorsoBreve(this.graphStruct, start, end, 8)) {
        //Logger.log(`  -> PRE-CHECK: Nessun percorso breve (<8 passaggi) trovato per ${this.nomeAttributo}. Salto Dijkstra.`); // DEBUG
        return null; // Risparmia il calcolo pesante
      }
    } 
    // --- FINE NUOVO ---

    var risultatoDijkstra = trovaCamminoMinimoDijkstra(this.graphStruct, start, end);
    var importoDiff = risultatoDijkstra.costo;

    // Logger.log(`[Grafo Prezzi] -> Costo minimo calcolato per "${this.nomeAttributo}": ${importoDiff}`); // DEBUG

    if (MySheets.isNumericOrZero(importoDiff)) {
      differenzaPrezzo = {
        nomeAttributo: this.nomeAttributo,
        tipoDiff: this.tipoDifferenza,
        importo: importoDiff,
        pathLength: risultatoDijkstra.percorso.length - 1,
        descr: this.nomeAttributo + ':' + start + '→' + end + '=' + importoDiff,
      }
    }
    return differenzaPrezzo;
  }
  
}




function trovaCamminoMinimoDijkstra(graph, start, end) {
  Logger.log(`  -> Inizio Dijkstra. Analisi grafo con ${Object.keys(graph).length} nodi.`);

  let distances = {}, priorityQueue = new Set(), previous = {}, pathLengths = {};
  const MAX_PATH_DEPTH = 6;
  const MAX_ITERATIONS = 500;
  const epsilon = 1e-9;

  Logger.log(`     Inizializzazione delle distanze...`);
  for (let node in graph) {
    distances[node] = Infinity;
    previous[node] = null;
    pathLengths[node] = Infinity;
  }
  Logger.log(`     Inizializzazione completata.`);

  if (!graph[end]) {
    distances[end] = Infinity;
    previous[end] = null;
    pathLengths[end] = Infinity;
  }

  distances[start] = 0;
  pathLengths[start] = 0;
  priorityQueue.add(start);

  Logger.log(`     Inizio ciclo di ricerca...`);
  let iterazione = 0;

  while (priorityQueue.size > 0) {
    iterazione++;
    if (iterazione > MAX_ITERATIONS) {
      Logger.log(`  -> ⚠️ LIMITE ITERAZIONI RAGGIUNTO (${MAX_ITERATIONS}): Ricerca interrotta.`);
      return { costo: false, percorso: [] };
    }

    let currentNode = null;
    let shortestDistance = Infinity;
    for (let node of priorityQueue) {
      if (distances[node] < shortestDistance) {
        shortestDistance = distances[node];
        currentNode = node;
      }
    }

    if (currentNode === end || currentNode === null) break;

    if (pathLengths[currentNode] >= MAX_PATH_DEPTH) {
      let pathToLog = [];
      let currentForLog = currentNode;
      while (currentForLog !== null) {
        pathToLog.unshift(currentForLog);
        currentForLog = previous[currentForLog];
      }
      Logger.log(`  -> ⚠️ PERCORSO TROPPO LUNGO (${pathLengths[currentNode]} passaggi): Interrotta esplorazione. Sequenza: ${pathToLog.join(' -> ')}`);
      priorityQueue.delete(currentNode);
      continue;
    }

    priorityQueue.delete(currentNode);
    let neighbors = graph[currentNode];
    if (!neighbors) continue;

    for (let neighbor in neighbors) {
      let costToNeighbor = neighbors[neighbor];
      let newDistance = distances[currentNode] + costToNeighbor;
      if (distances[neighbor] - newDistance > epsilon) {
        distances[neighbor] = newDistance;
        previous[neighbor] = currentNode;
        pathLengths[neighbor] = pathLengths[currentNode] + 1;
        priorityQueue.add(neighbor);
      }
    }
  }

  if (distances[end] === Infinity) {
    return { costo: false, percorso: [] };
  } else {
    let path = [];
    let current = end;
    while (current !== null) {
      path.unshift(current);
      current = previous[current];
    }
    return { costo: distances[end], percorso: path };
  }
}

*/









/**
 * Esegue una ricerca rapida in ampiezza (BFS) per verificare se esiste un percorso
 * tra due nodi entro una profondità massima, senza calcolare i costi.
 * @param {object} graph La struttura del grafo.
 * @param {string} start Il nodo di partenza.
 * @param {string} end Il nodo di arrivo.
 * @param {number} maxDepth Il numero massimo di passaggi consentiti.
 * @returns {boolean} True se un percorso breve esiste, altrimenti false.
 */
function haUnPercorsoBreve(graph, start, end, maxDepth) {
  if (start === end) return true;
  if (!graph[start] || !graph[end]) return false;

  let queue = [{ node: start, depth: 0 }];
  let visited = new Set([start]);

  while (queue.length > 0) {
    let { node, depth } = queue.shift();

    if (depth >= maxDepth) continue;

    let neighbors = graph[node];
    if (!neighbors) continue;

    for (let neighbor in neighbors) {
      if (neighbor === end) {
        return true; // Trovato!
      }
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push({ node: neighbor, depth: depth + 1 });
      }
    }
  }

  return false; // Non trovato entro la profondità massima
}