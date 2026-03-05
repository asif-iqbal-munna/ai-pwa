import type { NextConfig } from "next";

// next-pwa is CommonJS; using require keeps Next.js config compatibility.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const withPWA = require("next-pwa")({
  dest: "public",
  register: true,
  // Keep the "update available" UX (waiting SW + prompt) instead of silently swapping.
  skipWaiting: false,
  clientsClaim: true,
  cleanupOutdatedCaches: true,
  // next-pwa disables meaningful caching in dev anyway; keep it off to avoid confusion.
  disable: process.env.NODE_ENV === "development",
  // Avoid next-pwa auto-reloading the page on "online"—we already run sync ourselves.
  reloadOnOnline: false,
  // Offline fallback page (App Router route).
  fallbacks: {
    document: "/offline",
  },
  // Custom worker additions (imported into the generated service worker via importScripts()).
  customWorkerDir: "worker",
  // Caching strategy:
  // - App shell/static assets handled by default rules
  // - API GET: stale-while-revalidate
  // - API mutations: network-only (our app-level outbox handles offline)
  runtimeCaching: (() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const defaultCache = require("next-pwa/cache");
    const withoutApiRule = defaultCache.filter(
      // Remove the default "/api/* GET" rule so we can replace it with SWR.
      (entry: {
        handler?: string;
        method?: string;
        options?: { cacheName?: string };
      }) => !(entry?.method === "GET" && entry?.options?.cacheName === "apis")
    );

    const apiGetSWR = {
      urlPattern: ({ url }: { url: URL }) =>
        self.origin === url.origin && url.pathname.startsWith("/api/"),
      handler: "StaleWhileRevalidate",
      method: "GET",
      options: {
        cacheName: "apis",
        expiration: {
          maxEntries: 32,
          maxAgeSeconds: 24 * 60 * 60,
        },
      },
    };

    const apiMutationsNetworkOnly = ["POST", "PUT", "DELETE", "PATCH"].map(
      (method) => ({
        urlPattern: ({ url }: { url: URL }) =>
          self.origin === url.origin && url.pathname.startsWith("/api/"),
        handler: "NetworkOnly",
        method,
        options: { cacheName: `api-${method.toLowerCase()}` },
      })
    );

    return [apiGetSWR, ...apiMutationsNetworkOnly, ...withoutApiRule];
  })(),
});

const nextConfig: NextConfig = {
  turbopack: {
    // Silence Next.js root inference warning when other lockfiles exist elsewhere on disk.
    root: __dirname,
  },
  async headers() {
    return [
      // Ensure the service worker itself isn't aggressively cached by the browser/CDN.
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      // Same idea for the manifest; updates should be picked up quickly.
      {
        source: "/manifest.json",
        headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }],
      },
    ];
  },
};

export default withPWA(nextConfig);
