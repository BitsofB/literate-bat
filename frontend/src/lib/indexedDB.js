import { processLine } from './parser.js'

const DB_NAME = 'MESLogAnalyzer'
const DB_VERSION = 1
const STORE_NAME = 'transactions'
const CHUNK_READ_SIZE = 10 * 1024 * 1024

export async function initIndexedDB() {
            return new Promise((resolve, reject) => {
                const request = indexedDB.open(DB_NAME, DB_VERSION);
                
                request.onupgradeneeded = (event) => {
                    const db = event.target.result;
                    if (!db.objectStoreNames.contains(STORE_NAME)) {
                        const store = db.createObjectStore(STORE_NAME, { autoIncrement: true });
                        store.createIndex('timestamp', 'timestamp', { unique: false });
                        store.createIndex('apiName', 'apiName', { unique: false });
                    }
                };
                
                request.onsuccess = (event) => {
                    resolve(event.target.result);
                };
                
                request.onerror = (event) => {
                    reject(new Error('IndexedDB initialization failed: ' + event.target.error));
                };
            });
        }

export async function saveTransactionsToDB(db, transactions) {
            const BATCH_SIZE = 500;
            for (let i = 0; i < transactions.length; i += BATCH_SIZE) {
                const batch = transactions.slice(i, i + BATCH_SIZE);
                await new Promise((resolve, reject) => {
                    const tx = db.transaction(STORE_NAME, 'readwrite');
                    const store = tx.objectStore(STORE_NAME);
                    for (const item of batch) {
                        store.add(item);
                    }
                    tx.oncomplete = () => resolve();
                    tx.onerror = (event) => reject(new Error('IndexedDB save failed: ' + event.target.error));
                });
                // Release batch reference
                batch.length = 0;
            }
        }

export async function loadLightTransactionsFromDB(db) {
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readonly');
                const store = tx.objectStore(STORE_NAME);
                const results = [];
                
                const request = store.openCursor();
                
                request.onsuccess = (event) => {
                    const cursor = event.target.result;
                    if (cursor) {
                        results.push(cursor.value);
                        cursor.continue();
                    } else {
                        resolve(results);
                    }
                };
                
                request.onerror = (event) => {
                    reject(new Error('IndexedDB load failed: ' + event.target.error));
                };
            });
        }

export async function loadFullTransactionFromDB(key) {
            const db = await initIndexedDB();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readonly');
                const store = tx.objectStore(STORE_NAME);
                const request = store.get(key);
                
                request.onsuccess = () => {
                    db.close();
                    resolve(request.result);
                };
                request.onerror = (event) => {
                    db.close();
                    reject(new Error('IndexedDB get failed: ' + event.target.error));
                };
            });
        }

export async function getTransactionCountFromDB(db) {
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readonly');
                const store = tx.objectStore(STORE_NAME);
                const request = store.count();
                
                request.onsuccess = () => resolve(request.result);
                request.onerror = (event) => reject(new Error('IndexedDB count failed: ' + event.target.error));
            });
        }

export async function clearIndexedDB() {
            try {
                const db = await initIndexedDB();
                return new Promise((resolve, reject) => {
                    const tx = db.transaction(STORE_NAME, 'readwrite');
                    const store = tx.objectStore(STORE_NAME);
                    const request = store.clear();
                    
                    request.onsuccess = () => {
                        db.close();
                        resolve();
                    };
                    request.onerror = (event) => {
                        db.close();
                        reject(new Error('IndexedDB clear failed: ' + event.target.error));
                    };
                });
            } catch (error) {
                console.error('IndexedDB clear error:', error);
            }
        }

export async function processVirtualChunk(chunk, keepDetail) {
            const transactions = [];
            const state = { keepDetail, excluded: 0 };
            const pendingCalls = new Map();
            let buffer = '';
            let offset = 0;
            
            while (offset < chunk.size) {
                const subChunk = chunk.slice(offset, offset + CHUNK_READ_SIZE);
                const text = await subChunk.text();
                const lines = (buffer + text).split('\n');
                buffer = lines.pop();
                
                for (const line of lines) {
                    processLine(line, pendingCalls, transactions, state);
                }
                
                offset += subChunk.size;
                await new Promise(resolve => setTimeout(resolve, 5));
            }
            
            // 最後のバッファ処理
            if (buffer) {
                processLine(buffer, pendingCalls, transactions, state);
            }
            
            // メモリクリア
            pendingCalls.clear();
            buffer = null;
            
            return transactions;
        }

