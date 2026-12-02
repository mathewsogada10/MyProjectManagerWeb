# MyProjectManagerWeb

A responsive, private, single-owner React + TypeScript frontend. The source of truth for the API and portable data formats is `..\MyProjectManagerService\docs\CONTRACT.md`. There is no runtime mock, demo data, browser financial database, or alternate API contract.

## Local development

Requires Node.js 22 and npm 10. Run commands from this repository (`Q:\src\mogada\ProjectManagerApp\MyProjectManagerWeb`):

```powershell
npm ci
npm run dev
```

Start the sibling Spring Boot application separately on port **8080**, following its README. Open the Vite URL (normally `http://localhost:5173`). Vite proxies `/api` to `http://localhost:8080`; use the frontend URL consistently so cookies and CSRF belong to the same origin. No `.env` file is needed. No credentials are embedded in the app.

On a new installation, create the workspace and owner account (password at least 12 characters). Setup does **not** sign in: sign in with the new account afterward. Subsequent visits show the session login. Settings are available after authentication.

## Validation

```powershell
npm run build
npm test
npm run lint
```

`build` typechecks strict TypeScript and creates `dist`. `test` runs focused Vitest / Testing Library tests for exact-decimal rounding and overflow, workspace date/lifecycle boundaries, combined filters, API/CSRF behavior, owner setup/login, independent chart controls and PDF series, paginated all-match totals, service/manual entries and confirmations, transport basis changes, and transfer conflict/deletion/adoption gates. Test fixtures and HTTP doubles exist only in `*.test.*` / `src\test`; they are not imported by the application.

To inspect a production build locally, use `npm run preview`. Preview is a static preview server, **not** a production deployment and **does not proxy the backend API**.

## Production integration

The production frontend and API must share an origin. Serve `dist\index.html` and `dist\assets\*` at the site root, and forward `/api/*` to Spring Boot without rewriting the `/api` prefix. Do not send API requests through an HTML fallback. The web app uses same-origin session cookies and the CSRF header name/token supplied by `GET /api/auth/session`. Use HTTPS, preserve session cookies, and do not cache authenticated API responses. No CORS configuration or frontend secret is required.

The sibling Spring Boot repository owns the combined image, compose configuration, production static-asset integration, persistence, health checks, and server-side security. Build this repository before invoking that repository’s documented production packaging workflow. Never expose the Vite development server as the production service. Static assets have content-hashed filenames; avoid long-lived caching of `index.html` so updates pick up their new names.

The frontend is root-hosted, with accessible in-app section navigation (no deep URL routes). Its build output is a conventional Vite `dist` directory. It does not write or modify backend files. If integrating through a separate web server instead of the combined image, configure that server’s `/api` reverse proxy and serve the frontend at `/`.

## Workflows and financial semantics

- **Overview:** Current workspace month by default. Choose **From** and **Through** above the dashboard to compare any period. The monthly line graph plots Revenue (green solid), Expenses (orange dashed), and Net profit (purple dotted), with independent checkboxes, point tooltips, a labelled value axis and an expandable exact-value table. Click/tap a point, or focus it and press Enter/Space, to open the month and exact currency figures for all visible series, including overlapping points. The dialog supports Escape and returns keyboard focus when closed; changing the chart data/series/currency clears it. Months without activity stay at zero and losses appear below zero. A single-month range shows points and a reminder to widen the dates. PDF exports the same selected period and line series (disabled when none are selected). Summary metrics always include all three totals. XLSX downloads include all matching records.
- **Financial filters:** Dates, multiple projects, lifecycle, archive state, category, text, and entry type combine with AND. Clear both dates for the full recorded lifetime. Financial archive default is ALL. Ranges over 1,200 inclusive months are rejected locally when both dates are known; the server validates every range. Chart amounts are converted to `Number` only for SVG coordinates; displayed values and calculations remain exact strings / `BigInt`.
- **Ledger:** Actual received/paid cash only; future transactions rejected; explicit cash-basis and out-of-operating-period confirmations. Equipment revenue supports manual mode or quantity × rate with HALF_UP currency rounding. Lists sort/paginate locally, while totals and downloads cover the complete matching report, never a page subset.
- **Projects:** All four project types, compound directory filters, lifecycle at today in the workspace timezone, create/edit, archive/restore, and deletion only when permitted by the API. Directory archive default is UNARCHIVED. Archiving preserves historical money. Transport projects require one recording basis; changing it requires confirmation and a dated reason retained by the server in the description.
- **Settings:** Workspace name, ISO currency, IANA timezone; System / Light / Dark appearance; category creation/editing and activation/deactivation. Only the appearance preference is stored in browser local storage. System appearance follows live device changes. Currency is locked by the server once any transaction has ever existed, including tombstones. Visible transactions also disable the currency field locally; an empty live snapshot cannot prove there is no deleted history.
- **Transfers:** Full, unfiltered canonical CSV ZIP or SQLite export. Uploads are sent directly to the preview API. Each CONFLICT and DELETE needs its own KEEP or INCOMING choice, including choices on other pages. Final import requires confirmation; workspace adoption additionally requires explicit consent and server permission. Incoming-file projected totals are explicitly labeled as using incoming conflict versions, not the current choice set. Imports commit atomically on the server. Unsupported/corrupt formats, unsafe files, oversized content, and invalid links are server-validated; the client also rejects files over 25 MiB. New uploads invalidate old previews and choices.

## Failure and concurrency behavior

Network, authentication, validation, authorization, revision conflict, and transfer failures are displayed explicitly. Mutations are never automatically replayed. A 409 asks the owner to refresh and reopen the editor before retrying. A 403 asks for a full page refresh to renew CSRF metadata; an expired 401 session clears the financial UI and fetches the public session again. Login and logout always fetch a fresh session afterward. Forms preserve their input after failed saves and prevent duplicate submissions. Refresh records with the header refresh button.

Loading, empty, retryable read errors, and a top-level render recovery screen are distinct states. Dialogs trap keyboard focus, restore it on close, and support Escape when not saving. Tables have captions/column headers, navigation has accessible names/current-state markers, motion respects reduced-motion preferences, and light/dark layouts adapt to narrow screens.

### Integration assumptions

If the incoming-version projection would violate relationships (for example, an incoming deleted project has extra live destination transactions), the preview API returns `projected: null` and `projectedWarning`. The UI displays the warning without fabricated zero totals and leaves every conflict/deletion choice available. A missing projection never blocks a user-resolved import; the backend still validates the complete chosen state atomically at commit.

The API uses the exact paths, request fields, enums, decimal strings, and multipart names in the shared contract. Report month keys are `YYYY-MM`. Successful mutations may return JSON, an empty body, or 204; the frontend does not depend on a mutation response entity and reloads canonical data afterward. Read responses must use their documented JSON shapes. Client-side checks are usability aids; authorization, currency-history locks, concurrency, complete-state import validation, and all financial invariants remain authoritative on the backend.
