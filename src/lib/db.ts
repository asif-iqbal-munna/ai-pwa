import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { DB_NAME, DB_VERSION, OUTBOX_STORE, TASKS_STORE } from "./constants";

export type Task = {
  id: string;
  title: string;
  completed: boolean;
  updatedAt: string; // ISO string
};

export type OutboxItem = {
  key?: number; // auto-incremented primary key
  opId: string; // stable id for debugging
  method: "POST" | "PUT" | "DELETE";
  url: string; // absolute path, e.g. "/api/tasks" or `/api/tasks/${id}`
  body?: unknown;
  createdAt: string; // ISO string
};

interface AppDbSchema extends DBSchema {
  [TASKS_STORE]: {
    key: string;
    value: Task;
    indexes: { "by-updatedAt": string };
  };
  [OUTBOX_STORE]: {
    key: number;
    value: OutboxItem;
    indexes: { "by-createdAt": string };
  };
}

let dbPromise: Promise<IDBPDatabase<AppDbSchema>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<AppDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(TASKS_STORE)) {
          const store = db.createObjectStore(TASKS_STORE, { keyPath: "id" });
          store.createIndex("by-updatedAt", "updatedAt");
        }

        if (!db.objectStoreNames.contains(OUTBOX_STORE)) {
          const store = db.createObjectStore(OUTBOX_STORE, {
            keyPath: "key",
            autoIncrement: true,
          });
          store.createIndex("by-createdAt", "createdAt");
        }
      },
    });
  }
  return dbPromise;
}

export async function dbGetAllTasks(): Promise<Task[]> {
  const db = await getDb();
  const tasks = await db.getAll(TASKS_STORE);
  tasks.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return tasks;
}

export async function dbUpsertTask(task: Task): Promise<void> {
  const db = await getDb();
  await db.put(TASKS_STORE, task);
}

export async function dbUpsertTasks(tasks: Task[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(TASKS_STORE, "readwrite");
  await Promise.all(tasks.map((t) => tx.store.put(t)));
  await tx.done;
}

export async function dbDeleteTask(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(TASKS_STORE, id);
}

export async function dbGetOutbox(): Promise<OutboxItem[]> {
  const db = await getDb();
  const items = await db.getAll(OUTBOX_STORE);
  items.sort((a, b) => (a.key ?? 0) - (b.key ?? 0));
  return items;
}

export async function dbCountOutbox(): Promise<number> {
  const db = await getDb();
  return await db.count(OUTBOX_STORE);
}

export async function dbAddToOutbox(item: OutboxItem): Promise<number> {
  const db = await getDb();
  return await db.add(OUTBOX_STORE, item);
}

export async function dbRemoveFromOutbox(key: number): Promise<void> {
  const db = await getDb();
  await db.delete(OUTBOX_STORE, key);
}

export async function dbClearOutbox(): Promise<void> {
  const db = await getDb();
  await db.clear(OUTBOX_STORE);
}
