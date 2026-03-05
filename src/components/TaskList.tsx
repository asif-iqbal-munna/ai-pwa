"use client";

import { useMemo, useState } from "react";
import type { Task } from "@/lib/db";

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function TaskList({
  tasks,
  onToggle,
  onRename,
  onDelete,
  disabled,
}: {
  tasks: Task[];
  onToggle: (id: string, completed: boolean) => Promise<void> | void;
  onRename: (id: string, title: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  disabled?: boolean;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");

  const items = useMemo(() => tasks, [tasks]);

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-6 text-sm text-zinc-600">
        No tasks yet. Add one above — it works offline too.
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {items.map((t) => {
        const isEditing = editingId === t.id;
        return (
          <li
            key={t.id}
            className="rounded-2xl border border-zinc-200 bg-white p-3"
          >
            <div className="flex items-start gap-3">
              <button
                type="button"
                disabled={disabled}
                className="mt-1 inline-flex h-5 w-5 items-center justify-center rounded-md border border-zinc-300 bg-white disabled:opacity-60"
                aria-label={t.completed ? "Mark incomplete" : "Mark complete"}
                onClick={() => onToggle(t.id, !t.completed)}
              >
                {t.completed ? (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-4 w-4 fill-none stroke-emerald-600"
                    strokeWidth="3"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                ) : null}
              </button>

              <div className="min-w-0 flex-1">
                {!isEditing ? (
                  <button
                    type="button"
                    disabled={disabled}
                    className="block w-full text-left"
                    onClick={() => {
                      setEditingId(t.id);
                      setDraftTitle(t.title);
                    }}
                  >
                    <div
                      className={[
                        "text-sm font-medium text-zinc-900",
                        t.completed ? "line-through opacity-60" : "",
                      ].join(" ")}
                    >
                      {t.title}
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-500">
                      Updated {formatTime(t.updatedAt)}
                    </div>
                  </button>
                ) : (
                  <form
                    className="flex items-center gap-2"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const trimmed = draftTitle.trim();
                      if (!trimmed) return;
                      setEditingId(null);
                      await onRename(t.id, trimmed);
                    }}
                  >
                    <input
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none ring-zinc-900/10 focus:ring-4"
                      autoFocus
                      disabled={disabled}
                    />
                    <button
                      type="submit"
                      className="h-10 rounded-xl bg-zinc-900 px-3 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
                      disabled={disabled || !draftTitle.trim()}
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-60"
                      disabled={disabled}
                      onClick={() => setEditingId(null)}
                    >
                      Cancel
                    </button>
                  </form>
                )}
              </div>

              <button
                type="button"
                disabled={disabled}
                className="inline-flex h-9 items-center justify-center rounded-xl border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-60"
                aria-label="Delete task"
                onClick={() => onDelete(t.id)}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-4 w-4 fill-none stroke-current"
                  strokeWidth="2"
                >
                  <path d="M3 6h18" />
                  <path d="M8 6V4h8v2" />
                  <path d="M19 6l-1 14H6L5 6" />
                </svg>
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}


