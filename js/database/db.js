/**
 * IndexedDB Wrapper
 */
class Database {
  constructor() {
    this.name = 'BriqueOSLite';
    this.version = 2;
    this.stores = ['produtos', 'compras', 'vendas', 'catiras', 'rolos', 'financeiro', 'categorias'];
    this.db = null;
  }

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.name, this.version);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        // Produtos
        if (!db.objectStoreNames.contains('produtos')) {
          const store = db.createObjectStore('produtos', { keyPath: 'id', autoIncrement: true });
          store.createIndex('nome', 'nome', { unique: false });
          store.createIndex('codigo', 'codigo', { unique: true });
          store.createIndex('categoria', 'categoria', { unique: false });
        }

        // Compras
        if (!db.objectStoreNames.contains('compras')) {
          const store = db.createObjectStore('compras', { keyPath: 'id', autoIncrement: true });
          store.createIndex('produtoId', 'produtoId', { unique: false });
          store.createIndex('data', 'data', { unique: false });
        }

        // Vendas
        if (!db.objectStoreNames.contains('vendas')) {
          const store = db.createObjectStore('vendas', { keyPath: 'id', autoIncrement: true });
          store.createIndex('data', 'data', { unique: false });
        }

        // Catiras
        if (!db.objectStoreNames.contains('catiras')) {
          const store = db.createObjectStore('catiras', { keyPath: 'id', autoIncrement: true });
          store.createIndex('data', 'data', { unique: false });
        }

        // Rolos
        if (!db.objectStoreNames.contains('rolos')) {
          const store = db.createObjectStore('rolos', { keyPath: 'id', autoIncrement: true });
          store.createIndex('data', 'data', { unique: false });
        }

        // Financeiro
        if (!db.objectStoreNames.contains('financeiro')) {
          const store = db.createObjectStore('financeiro', { keyPath: 'id', autoIncrement: true });
          store.createIndex('tipo', 'tipo', { unique: false });
          store.createIndex('categoria', 'categoria', { unique: false });
          store.createIndex('data', 'data', { unique: false });
          store.createIndex('origemId', 'origemId', { unique: false });
        }

        // Categorias
        if (!db.objectStoreNames.contains('categorias')) {
          const store = db.createObjectStore('categorias', { keyPath: 'id', autoIncrement: true });
          store.createIndex('nome', 'nome', { unique: true });
          store.createIndex('tipo', 'tipo', { unique: false });
        }
      };
    });
  }

  // Generics
  async getAll(storeName) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async get(storeName, id) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async add(storeName, data) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const request = store.add(data);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async put(storeName, data) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const request = store.put(data);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async delete(storeName, id) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getByIndex(storeName, indexName, value) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const index = store.index(indexName);
      const request = index.getAll(value);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async clear(storeName) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const request = store.clear();
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async clearAll() {
    const tx = this.db.transaction(this.stores, 'readwrite');
    const promises = this.stores.map(store => {
      return new Promise((resolve, reject) => {
        const storeTx = tx.objectStore(store);
        const request = storeTx.clear();
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });
    });
    await Promise.all(promises);
    return new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }

  // Backup: exporta tudo
  async exportAll() {
    const data = {};
    for (const store of this.stores) {
      data[store] = await this.getAll(store);
    }
    data._meta = {
      exportedAt: new Date().toISOString(),
      version: this.version
    };
    return data;
  }

  // Backup: importa tudo (substitui)
  async importAll(data) {
    const tx = this.db.transaction(this.stores, 'readwrite');
    const promises = this.stores.map(store => {
      if (!data[store]) return Promise.resolve();
      return new Promise((resolve, reject) => {
        const storeTx = tx.objectStore(store);
        const clearReq = storeTx.clear();
        clearReq.onsuccess = () => {
          const addPromises = data[store].map(item => {
            const req = storeTx.add(item);
            return new Promise((res, rej) => {
              req.onsuccess = () => res();
              req.onerror = () => rej(req.error);
            });
          });
          Promise.all(addPromises).then(resolve).catch(reject);
        };
        clearReq.onerror = () => reject(clearReq.error);
      });
    });
    await Promise.all(promises);
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
}

// Instância singleton (DB é a instância usada por toda a aplicação;
// db é mantido como alias para compatibilidade com imports antigos).
export const DB = new Database();
export const db = DB;