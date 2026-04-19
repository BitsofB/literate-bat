# MES Log Analyzer — Svelte SPA Migration

**Date:** 2026-04-19
**Status:** Approved

## Context

The current frontend is a single 3,510-line `static/index.html` that bundles all HTML, CSS, and JavaScript. It functions as a SPA conceptually (one page, show/hide sections, modals) but has no component boundaries, no build tooling, and pulls Chart.js from a CDN. The deployment environment has no internet access at runtime, so all dependencies must be bundled before deployment.

## Goal

Migrate `index.html` to a Svelte SPA with client-side routing, self-contained build output, and no runtime CDN dependencies. No changes to `server.js` or `config.json`.

## Approach

Svelte + Vite in a `frontend/` subdirectory. `vite build` outputs to `static/`, which the existing Express server continues serving unchanged. Hash-based routing (`svelte-spa-router`) requires no server config changes.

## Project Structure

```
logger/
├── frontend/                  ← Svelte project (source, never deployed)
│   ├── package.json
│   ├── vite.config.js         ← outDir: '../static', emptyOutDir: true
│   ├── src/
│   │   ├── main.js
│   │   ├── App.svelte         ← router shell + layout
│   │   ├── routes/
│   │   │   ├── Upload.svelte  ← /#/
│   │   │   └── Results.svelte ← /#/results
│   │   ├── components/
│   │   │   ├── DropZone.svelte
│   │   │   ├── SftpPanel.svelte
│   │   │   ├── FilterBar.svelte
│   │   │   ├── TransactionTable.svelte
│   │   │   ├── StatsBar.svelte
│   │   │   ├── Charts.svelte
│   │   │   ├── ApiStats.svelte
│   │   │   ├── DetailModal.svelte
│   │   │   └── ExportButtons.svelte
│   │   ├── lib/
│   │   │   └── parser.js      ← log parsing logic extracted from index.html
│   │   └── stores/
│   │       └── logData.js     ← Svelte writable store for parsed data
│   └── node_modules/          ← never deployed
├── static/                    ← Vite build output (deployed as-is)
│   ├── index.html
│   └── assets/
├── server.js                  ← unchanged
└── config.json                ← unchanged
```

## Routes

| Route | Component | Purpose |
|---|---|---|
| `/#/` | `Upload.svelte` | File drop zone + SFTP panel |
| `/#/results` | `Results.svelte` | Filters, table, stats, charts, export |

Navigating directly to `/#/results` with no store data redirects to `/#/`.

## Data Flow

1. User uploads files or triggers SFTP fetch on `Upload.svelte`
2. Parsing logic in `lib/parser.js` processes the data
3. Result is written to the `logData` Svelte writable store: `{ transactions, stats, fileInfo, error }`
4. App navigates to `/#/results`
5. `Results.svelte` and all child components read reactively from the store
6. Filters derive a filtered view of `transactions` via a Svelte derived store

The `DetailModal` remains a modal overlay on `Results.svelte`, triggered by row click in `TransactionTable`. No separate route for detail views.

## Component Responsibilities

| Component | Single responsibility |
|---|---|
| `DropZone` | File drag/drop and input selection; emits file list |
| `SftpPanel` | SFTP form, fetch progress, inline result badge |
| `Upload.svelte` | Orchestrates DropZone + SftpPanel; owns parsing; writes store |
| `FilterBar` | Controlled filter inputs; emits filter state |
| `TransactionTable` | Renders rows, handles sort; emits row-click |
| `DetailModal` | Receives a transaction object; shows/hides |
| `Charts` | Chart.js timeline + pareto; re-renders on filtered data change |
| `StatsBar` | Pure display; receives computed stats as props |
| `ApiStats` | Per-API breakdown cards |
| `ExportButtons` | CSV/Excel download from filtered data |

## Dependencies (all bundled by Vite)

- `svelte` + `@sveltejs/vite-plugin-svelte`
- `vite`
- `svelte-spa-router`
- `chart.js` (moved from CDN to npm)
- `chartjs-adapter-date-fns`

## Error Handling

- **Parse error** — `logData.error` is set; `Upload.svelte` shows inline error banner; no navigation occurs
- **SFTP error** — handled locally in `SftpPanel`, shown as inline badge
- **Empty results** — `Results.svelte` shows empty state + "Back to Upload" link
- **Direct navigation to `/#/results` with no data** — redirect to `/#/`

## Build & Deploy

```bash
cd frontend
npm install        # once, on dev machine
npm run build      # outputs to ../static/
```

Deploy the `static/` directory. The Express server in `server.js` requires no changes.

For local development:
```bash
npm run dev        # Vite dev server with HMR, proxies /api/* to Express on :5000
```

## Unit Testing

Tests live in `tests/frontend/` (alongside the existing `tests/EdgeLogs/`). The test runner is **Vitest** (bundled with Vite — no extra tooling needed).

**What is tested:**

| Test file | Covers |
|---|---|
| `tests/frontend/parser.test.js` | Log parsing logic in `lib/parser.js` — field extraction, UTC→local conversion, deduplication, enrichment |
| `tests/frontend/stores.test.js` | `logData` store initial state, error state, reset behaviour |

**What is not tested:** Svelte components (UI rendering) — those require a browser environment and are out of scope for this migration.

Run tests:
```bash
cd frontend
npm run test        # vitest (watch mode)
npm run test:run    # vitest --run (single pass, CI-friendly)
```

## Out of Scope

- Svelte component rendering tests
- SSR / SvelteKit
- Any changes to server.js or config.json
- UI redesign (visual appearance is preserved)
