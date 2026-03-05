import type { Task } from "@/lib/db";

const store = new Map<string, Task>();

function isNewer(incoming: string, existing: string) {
  return incoming > existing;
}

export function listTasks(): Task[] {
  return [...store.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getTask(id: string): Task | undefined {
  return store.get(id);
}

export function upsertTask(task: Task):
  | { ok: true; task: Task }
  | { ok: false; conflict: true; serverTask: Task } {
  const existing = store.get(task.id);
  if (existing && !isNewer(task.updatedAt, existing.updatedAt)) {
    return { ok: false, conflict: true, serverTask: existing };
  }
  store.set(task.id, task);
  return { ok: true, task };
}

export function deleteTask(
  id: string,
  updatedAt: string,
):
  | { ok: true; id: string }
  | { ok: false; notFound: true }
  | { ok: false; conflict: true; serverTask: Task } {
  const existing = store.get(id);
  if (!existing) return { ok: false, notFound: true };
  if (!isNewer(updatedAt, existing.updatedAt)) {
    return { ok: false, conflict: true, serverTask: existing };
  }
  store.delete(id);
  return { ok: true, id };
}


