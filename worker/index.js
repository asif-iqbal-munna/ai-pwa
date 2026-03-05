/* Custom worker additions for next-pwa.
 *
 * This file is NOT the full service worker.
 * next-pwa (Workbox GenerateSW) generates the main `public/sw.js` at build time,
 * then `importScripts()` this worker bundle to extend SW behavior.
 *
 * We use it to implement Background Sync for our app's IndexedDB outbox:
 * - When offline, the app queues mutations in IndexedDB (outbox store)
 * - When online, the SW 'sync' event replays them to the API
 */

self.__WB_DISABLE_DEV_LOGS = true;

const DB_NAME = "ai-pwa-db";
const DB_VERSION = 1;
const TASKS_STORE = "tasks";
const OUTBOX_STORE = "outbox";
const SYNC_TAG = "sync-outbox";

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(TASKS_STORE)) {
        const s = db.createObjectStore(TASKS_STORE, { keyPath: "id" });
        s.createIndex("by-updatedAt", "updatedAt");
      }
      if (!db.objectStoreNames.contains(OUTBOX_STORE)) {
        const s = db.createObjectStore(OUTBOX_STORE, {
          keyPath: "key",
          autoIncrement: true,
        });
        s.createIndex("by-createdAt", "createdAt");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAllOutbox() {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(OUTBOX_STORE, "readonly");
    const store = tx.objectStore(OUTBOX_STORE);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function deleteOutboxKey(key) {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(OUTBOX_STORE, "readwrite");
    const store = tx.objectStore(OUTBOX_STORE);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function upsertTask(task) {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(TASKS_STORE, "readwrite");
    const store = tx.objectStore(TASKS_STORE);
    const req = store.put(task);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function syncOutbox() {
  const items = await getAllOutbox();
  items.sort((a, b) => (a.key || 0) - (b.key || 0));

  for (const item of items) {
    if (!item || typeof item.key !== "number") continue;
    try {
      const res = await fetch(item.url, {
        method: item.method,
        headers: { "Content-Type": "application/json" },
        body: item.body ? JSON.stringify(item.body) : undefined,
      });

      if (res.status === 409) {
        const data = await res.json();
        if (data?.error?.serverTask) await upsertTask(data.error.serverTask);
        await deleteOutboxKey(item.key);
        continue;
      }

      if (!res.ok) continue;
      await deleteOutboxKey(item.key);
    } catch {
      // Still offline / transient error; keep queued.
    }
  }
}

self.addEventListener("sync", (event) => {
  if (event.tag === SYNC_TAG) {
    event.waitUntil(syncOutbox());
  }
});
