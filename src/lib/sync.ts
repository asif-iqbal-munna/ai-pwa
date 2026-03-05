import {
  dbAddToOutbox,
  dbCountOutbox,
  dbGetOutbox,
  dbRemoveFromOutbox,
  dbUpsertTask,
  type OutboxItem,
  type Task,
} from "./db";
import { SYNC_TAG_OUTBOX } from "./constants";

type SyncResult = {
  synced: number;
  remaining: number;
  conflicts: number;
  errors: number;
};

function nowIso() {
  return new Date().toISOString();
}

function opId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

export async function queueOutbox(
  item: Omit<OutboxItem, "opId" | "createdAt">
) {
  await dbAddToOutbox({
    ...item,
    opId: opId(),
    createdAt: nowIso(),
  });
  await registerBackgroundSync();
}

export async function registerBackgroundSync() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    // Background Sync isn't supported everywhere; that's fine.
    if ("sync" in reg) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (reg as any).sync.register(SYNC_TAG_OUTBOX);
    }
  } catch {
    // Ignore; we'll still try syncing on "online" events.
  }
}

async function replayOutboxItem(item: OutboxItem): Promise<{
  ok: boolean;
  conflictServerTask?: Task;
}> {
  const res = await fetch(item.url, {
    method: item.method,
    headers: { "Content-Type": "application/json" },
    body: item.body ? JSON.stringify(item.body) : undefined,
  });

  if (res.status === 409) {
    const data = (await res.json()) as {
      ok: false;
      error: { serverTask?: Task };
    };
    return { ok: true, conflictServerTask: data.error.serverTask };
  }

  if (!res.ok) return { ok: false };
  return { ok: true };
}

export async function syncOutbox(): Promise<SyncResult> {
  const items = await dbGetOutbox();
  let synced = 0;
  let conflicts = 0;
  let errors = 0;

  for (const item of items) {
    if (!item.key) continue;
    try {
      const result = await replayOutboxItem(item);
      if (!result.ok) {
        errors += 1;
        continue;
      }

      if (result.conflictServerTask) {
        conflicts += 1;
        await dbUpsertTask(result.conflictServerTask);
      }

      await dbRemoveFromOutbox(item.key);
      synced += 1;
    } catch {
      errors += 1;
    }
  }

  const remaining = await dbCountOutbox();
  return { synced, remaining, conflicts, errors };
}

export async function bestEffortSyncNow() {
  if (!navigator.onLine) return;
  await syncOutbox();
}
