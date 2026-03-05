"use client";

import { useState } from "react";

export function TaskForm({
  onAdd,
  disabled,
}: {
  onAdd: (title: string) => Promise<void> | void;
  disabled?: boolean;
}) {
  const [title, setTitle] = useState("");

  return (
    <form
      className="flex items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const trimmed = title.trim();
        if (!trimmed) return;
        setTitle("");
        await onAdd(trimmed);
      }}
    >
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a task…"
        className="h-11 w-full rounded-2xl border border-zinc-200 bg-white px-4 text-sm outline-none ring-zinc-900/10 focus:ring-4 disabled:opacity-60"
        disabled={disabled}
      />
      <button
        type="submit"
        className="inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
        disabled={disabled || !title.trim()}
        aria-label="Add task"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4 fill-none stroke-current"
          strokeWidth="2"
        >
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </svg>
        Add
      </button>
    </form>
  );
}


