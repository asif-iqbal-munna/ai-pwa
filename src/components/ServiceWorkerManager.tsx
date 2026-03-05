"use client";

import { useEffect, useState } from "react";

type WorkboxLike = {
  addEventListener: (type: string, cb: (...args: unknown[]) => void) => void;
  messageSkipWaiting: () => Promise<void>;
};

export function ServiceWorkerManager() {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    // Service workers + aggressive caching are best validated in production.
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    let refreshing = false;

    const onControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      onControllerChange
    );

    // next-pwa injects a Workbox instance into `window.workbox` and registers it.
    const wb = (window as unknown as { workbox?: WorkboxLike }).workbox;
    if (wb) {
      wb.addEventListener("waiting", () => setUpdateReady(true));
      return () => {
        navigator.serviceWorker.removeEventListener(
          "controllerchange",
          onControllerChange
        );
      };
    }

    // Fallback: if something disabled auto-register, detect a waiting SW via the registration.
    (async () => {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg?.waiting) setUpdateReady(true);
      } catch {
        // ignore
      }
    })();

    return () => {
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange
      );
    };
  }, []);

  if (!updateReady) return null;

  return (
    <div className="fixed inset-x-0 bottom-3 z-50 mx-auto flex w-[calc(100%-1.5rem)] max-w-xl items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-3 shadow-lg">
      <div className="text-sm">
        <div className="font-medium text-zinc-900">Update available</div>
        <div className="text-zinc-600">Refresh to get the latest version.</div>
      </div>
      <button
        type="button"
        className="rounded-full bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-800"
        onClick={async () => {
          const wb2 = (window as unknown as { workbox?: WorkboxLike }).workbox;
          if (wb2) {
            await wb2.messageSkipWaiting();
            return;
          }

          const reg = await navigator.serviceWorker.getRegistration();
          reg?.waiting?.postMessage({ type: "SKIP_WAITING" });
        }}
      >
        Refresh
      </button>
    </div>
  );
}
