"use client";

import Link from "next/link";

export default function OfflinePage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center px-6 py-16">
      <div className="w-full rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-zinc-900 text-white">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-5 w-5 fill-none stroke-current"
              strokeWidth="2"
            >
              <path d="M3 3l18 18" />
              <path d="M8.5 8.5a4 4 0 0 1 7 2.5" />
              <path d="M5 11a7 7 0 0 1 11.5-5.5" />
              <path d="M19 11a7 7 0 0 1-2 4.9" />
            </svg>
          </div>
          <div>
            <div className="text-lg font-semibold text-zinc-900">
              You’re offline
            </div>
            <div className="text-sm text-zinc-600">
              The app still works. Your changes will sync when you’re back
              online.
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href="/"
            className="rounded-2xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Go to tasks
          </Link>
          <button
            type="button"
            className="rounded-2xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
        </div>
      </div>
    </div>
  );
}
