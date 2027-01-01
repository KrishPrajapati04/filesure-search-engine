# FilePick company directory

A responsive React and TypeScript workspace for discovering companies in a supplied sample dataset. Supports registered/former names, CIN search, conservative typo matching, state/status filters, and pagination.

## Run locally

Use Node 22.17 or newer and install the locked dependencies with `npm ci`. Run `npm run dev` and open the local URL printed by Vite. Data preparation runs automatically before development, tests, and builds.

`data/companies.csv` is the source of truth. `src/data/companies.json` is a generated, ignored artifact; missing or invalid CSV records fail preparation with row/field details.

## Commands

- `npm run prepare:data` — validate and generate the dataset.
- `npm test` — existing Node tests plus frontend integration tests through Vitest.
- `npm run lint` — Oxlint checks.
- `npm run build` — TypeScript checking and production build.
- `npm run preview` — serve the production build locally.
- `npm run evaluate:search` — reproducible relevance evaluation.

The UI uses `useCompanySearch`; search logic stays independent of React in `src/search`. Tests live in `tests/`.

See [search evaluation](docs/search-evaluation.md) for measured search quality and [frontend verification](docs/frontend.md) for design, interactions, responsive checks, and limitations. These records are sample data, not a live company registry.
