"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { InstallPrompt } from "@/components/InstallPrompt";
import { TaskForm } from "@/components/TaskForm";
import { TaskList } from "@/components/TaskList";
import {
  apiCreateTask,
  apiDeleteTask,
  apiGetTasks,
  apiUpdateTask,
} from "@/lib/api";
import {
  dbCountOutbox,
  dbDeleteTask,
  dbGetAllTasks,
  dbUpsertTask,
  dbUpsertTasks,
  type Task,
} from "@/lib/db";
import { queueOutbox, syncOutbox } from "@/lib/sync";
import { APP_NAME } from "@/lib/constants";

function nowIso() {
  return new Date().toISOString();
}

function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

function useOnlineStatus() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("online", cb);
      window.addEventListener("offline", cb);
      return () => {
        window.removeEventListener("online", cb);
        window.removeEventListener("offline", cb);
      };
    },
    () => navigator.onLine,
    () => true
  );
}

function mergeTaskList(local: Task[], incoming: Task): Task[] {
  const next = [...local];
  const idx = next.findIndex((t) => t.id === incoming.id);
  if (idx === -1) return [incoming, ...next];
  if (incoming.updatedAt > next[idx].updatedAt) next[idx] = incoming;
  next.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return next;
}

export default function HomePage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const isOnline = useOnlineStatus();
  const [syncState, setSyncState] = useState<
    "idle" | "syncing" | "error" | "ok"
  >("idle");
  const [pendingCount, setPendingCount] = useState(0);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);

  const headerBadge = useMemo(() => {
    if (!isOnline) {
      return (
        <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800">
          Offline
        </span>
      );
    }
    return (
      <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-800">
        Online
      </span>
    );
  }, [isOnline]);

  async function refreshPendingCount() {
    setPendingCount(await dbCountOutbox());
  }

  async function pullFromServer() {
    try {
      const res = await apiGetTasks();
      if (!res.ok) return;

      // Merge by updatedAt so we don't overwrite newer local (offline) edits.
      const local = await dbGetAllTasks();
      const localById = new Map(local.map((t) => [t.id, t] as const));
      const toUpsert: Task[] = [];
      for (const serverTask of res.data.tasks) {
        const localTask = localById.get(serverTask.id);
        if (!localTask || serverTask.updatedAt > localTask.updatedAt) {
          toUpsert.push(serverTask);
        }
      }
      if (toUpsert.length) await dbUpsertTasks(toUpsert);

      const merged = await dbGetAllTasks();
      setTasks(merged);
    } catch {
      // Ignore; offline or transient error.
    }
  }

  useEffect(() => {
    (async () => {
      const local = await dbGetAllTasks();
      setTasks(local);
      await refreshPendingCount();

      if (navigator.onLine) {
        setSyncState("syncing");
        const result = await syncOutbox();
        setPendingCount(result.remaining);
        setSyncState(result.errors > 0 ? "error" : "ok");
        setLastSyncAt(new Date().toISOString());
        await pullFromServer();
      }
    })();

    const onOnline = async () => {
      setSyncState("syncing");
      const result = await syncOutbox();
      setPendingCount(result.remaining);
      setSyncState(result.errors > 0 ? "error" : "ok");
      setLastSyncAt(new Date().toISOString());
      await pullFromServer();
    };

    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("online", onOnline);
    };
  }, []);

  async function addTask(title: string) {
    const task: Task = {
      id: newId(),
      title,
      completed: false,
      updatedAt: nowIso(),
    };
    setTasks((prev) => mergeTaskList(prev, task));
    await dbUpsertTask(task);

    try {
      const res = await apiCreateTask(task);
      if (res.ok) {
        await dbUpsertTask(res.data.task);
        setTasks((prev) => mergeTaskList(prev, res.data.task));
        return;
      }
      if (res.error.code === "CONFLICT" && res.error.serverTask) {
        await dbUpsertTask(res.error.serverTask);
        setTasks((prev) => mergeTaskList(prev, res.error.serverTask!));
      }
    } catch {
      await queueOutbox({ method: "POST", url: "/api/tasks", body: { task } });
      await refreshPendingCount();
    }
  }

  async function toggleTask(id: string, completed: boolean) {
    const existing = tasks.find((t) => t.id === id);
    if (!existing) return;
    const next: Task = { ...existing, completed, updatedAt: nowIso() };

    setTasks((prev) => mergeTaskList(prev, next));
    await dbUpsertTask(next);

    try {
      const res = await apiUpdateTask(next);
      if (res.ok) {
        await dbUpsertTask(res.data.task);
        setTasks((prev) => mergeTaskList(prev, res.data.task));
      } else if (res.error.code === "CONFLICT" && res.error.serverTask) {
        await dbUpsertTask(res.error.serverTask);
        setTasks((prev) => mergeTaskList(prev, res.error.serverTask!));
      }
    } catch {
      await queueOutbox({
        method: "PUT",
        url: `/api/tasks/${id}`,
        body: { task: next },
      });
      await refreshPendingCount();
    }
  }

  async function renameTask(id: string, title: string) {
    const existing = tasks.find((t) => t.id === id);
    if (!existing) return;
    const next: Task = { ...existing, title, updatedAt: nowIso() };

    setTasks((prev) => mergeTaskList(prev, next));
    await dbUpsertTask(next);

    try {
      const res = await apiUpdateTask(next);
      if (res.ok) {
        await dbUpsertTask(res.data.task);
        setTasks((prev) => mergeTaskList(prev, res.data.task));
      } else if (res.error.code === "CONFLICT" && res.error.serverTask) {
        await dbUpsertTask(res.error.serverTask);
        setTasks((prev) => mergeTaskList(prev, res.error.serverTask!));
      }
    } catch {
      await queueOutbox({
        method: "PUT",
        url: `/api/tasks/${id}`,
        body: { task: next },
      });
      await refreshPendingCount();
    }
  }

  async function deleteTask(id: string) {
    const updatedAt = nowIso();

    setTasks((prev) => prev.filter((t) => t.id !== id));
    await dbDeleteTask(id);

    try {
      const res = await apiDeleteTask(id, updatedAt);
      if (!res.ok && res.error.code === "CONFLICT" && res.error.serverTask) {
        // Delete was rejected because server has a newer version; restore it locally.
        await dbUpsertTask(res.error.serverTask);
        setTasks((prev) => mergeTaskList(prev, res.error.serverTask!));
      }
    } catch {
      await queueOutbox({
        method: "DELETE",
        url: `/api/tasks/${id}`,
        body: { updatedAt },
      });
      await refreshPendingCount();
    }
  }

  return (
    <div className="min-h-dvh bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-semibold text-zinc-900">
                {APP_NAME}
              </h1>
              {headerBadge}
            </div>
            <div className="mt-1 text-xs text-zinc-600">
              {pendingCount > 0 ? (
                <span>
                  Pending sync:{" "}
                  <span className="font-medium">{pendingCount}</span>
                </span>
              ) : (
                <span>All changes synced</span>
              )}
              <span className="mx-2 text-zinc-300">•</span>
              <span>
                Sync:{" "}
                <span className="font-medium">
                  {syncState === "syncing"
                    ? "syncing…"
                    : syncState === "error"
                    ? "issues"
                    : syncState === "ok"
                    ? "ok"
                    : "idle"}
                </span>
              </span>
              {lastSyncAt ? (
                <>
                  <span className="mx-2 text-zinc-300">•</span>
                  <span>Last: {new Date(lastSyncAt).toLocaleTimeString()}</span>
                </>
              ) : null}
            </div>
          </div>

          <div className="shrink-0">
            <InstallPrompt />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        <div className="rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm">
          <TaskForm onAdd={addTask} />
        </div>

        <div className="mt-4">
          <TaskList
            tasks={tasks}
            onToggle={toggleTask}
            onRename={renameTask}
            onDelete={deleteTask}
          />
        </div>
      </main>
    </div>
  );
}
