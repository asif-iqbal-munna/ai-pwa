# Offline-First Daily Tasks PWA

Production-style Progressive Web App (PWA) built with **Next.js (App Router) + TypeScript + Tailwind + IndexedDB + `next-pwa` (Workbox)**.

This repo now **uses `next-pwa`** to generate the production service worker:
- The actual SW is generated at build time as `public/sw.js`
- Custom SW logic (Background Sync outbox replay) lives in `worker/index.js` and is imported into the generated SW via `importScripts()`

## Features

- **CRUD tasks**: create/read/update/delete daily tasks
- **Offline-first**:
  - Tasks stored in **IndexedDB**
  - UI updates optimistically (instant)
  - Offline changes are queued and **synced automatically** when online
- **Explicit service worker** (`public/sw.js`)
  - App shell + static assets caching
  - **API GET** caching using **stale-while-revalidate**
  - Offline navigation fallback (`/offline` + `public/offline.html`)
  - Versioned caches + old-cache cleanup
  - SW update handling (refresh prompt + `SKIP_WAITING`)
- **Background Sync**:
  - Pending API mutations stored in IndexedDB outbox
  - Replayed by the service worker on `sync` when supported
- **Installable**:
  - Web App Manifest (`public/manifest.json`)
  - Custom install prompt UI

## Required folder structure

This repo keeps runtime PWA assets in **root `public/`** (required by Next.js), and mirrors a copy/placeholder in `src/public/` to match the prompt’s required structure.

## Running locally

Install dependencies:

```bash
npm i
```

Generate required PWA icons (192 & 512 PNG):

```bash
npm run generate:icons
```

Run dev server:

```bash
npm run dev
```

Open `http://localhost:3000`.

## How offline + sync works (architecture)

- **Local source of truth** is IndexedDB (`src/lib/db.ts`)
  - `tasks` store: the current task list
  - `outbox` store: queued offline API mutations (POST/PUT/DELETE)
- UI reads from IndexedDB on load and updates it for every user action.
- If a network call fails (offline), we enqueue an outbox item and register background sync.
- When online:
  - the app triggers `syncOutbox()` (also the service worker can replay via Background Sync)
  - the app also pulls server tasks and merges by `updatedAt`
- The backend API resolves conflicts by `updatedAt`:
  - If the server has a newer task, it responds **409 CONFLICT** with `serverTask`.

## Service worker caching strategy

- **Navigation requests**: network-first, fallback to cached `/offline` or `public/offline.html`
- **Static assets** (`/_next/static/*`, `/icons/*`, `manifest.json`): cache-first
- **API GET** (`/api/*`): stale-while-revalidate

## Lighthouse PWA score (target ≥ 90)

1. Run a **production build**:

```bash
npm run build
npm run start
```

2. Open Chrome/Edge DevTools → **Lighthouse**
3. Run **Progressive Web App** audit
4. Confirm:
   - Installable
   - Offline support working
   - Service worker registered

