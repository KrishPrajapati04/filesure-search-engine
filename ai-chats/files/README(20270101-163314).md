# FilePick — Company Directory

FilePick is a responsive, typo-tolerant company search application built for the FileSure web development assessment. It helps users discover the correct company even when they enter an incomplete name, a former registered name, a misspelling, or an incorrect character in a company number.

**Live demo:** [filesure-search-engine.vercel.app](https://filesure-search-engine.vercel.app/)  
**Repository:** [GitHub](https://github.com/KrishPrajapati04/filesure-search-engine)

> This application uses 600 fictional company records supplied for the assessment. It is not a live company registry.

## Features

- Instant search by registered company name, former name, or company identification number (CIN).
- Case-insensitive search, common abbreviation normalization, partial names, and spelling-error tolerance.
- Relevance-based ranking that prioritizes exact and deterministic matches.
- State and company-status filters that can be applied together.
- Distinct results for companies with identical names, identified by their unique CINs.
- Clear company metadata, former-name match explanations, and possible CIN match indicators.
- Pagination, direct page navigation, and CIN copying.
- Context-specific feedback for incomplete, invalid, excessively long, and unsuccessful searches.
- Responsive interface with keyboard-accessible controls and reduced-motion support.

## Dataset

The supplied CSV contains:

| Property | Count |
| --- | ---: |
| Company records | 600 |
| Unique company numbers | 600 |
| Unique registered names | 424 |
| Companies with former names | 90 |
| States | 10 |
| Company statuses | 4 |

Each record includes the company number, registered name, former name (if available), state, incorporation date, status, and paid-up capital in INR.

The original CSV is retained as the source of truth. A preparation script validates its contents and generates the JSON dataset used by the application. Duplicate company names are intentionally preserved because they may represent different registered entities.

## Architecture

```mermaid
flowchart TD
    A[Original CSV] --> B[Data preparation and validation]
    B --> C[Generated JSON]
    C --> D[Reusable search index]
    Q[User query] --> N[Normalization and classification]
    D --> S[Hybrid search engine]
    N --> S
    S --> R[Relevance ranking and CIN deduplication]
    R --> F[State and status filtering]
    F --> P[Pagination]
    P --> U[React interface]
```

FilePick uses a **client-side architecture**. The complete dataset is small, static, and read-only, so introducing a database, REST API, or separate search service would add unnecessary complexity.

Data preparation runs at build time. Search indexes are created in memory and reused across queries. Search, ranking, and filtering are independent of React components; the `useCompanySearch` hook connects the application logic to the interface.

This keeps the application straightforward to test and deploy while avoiding a network request for every search.

## Search strategy

FilePick combines deterministic matching with fuzzy matching rather than relying on a fuzzy search library alone.

### Company names

Names are normalized for case, whitespace, punctuation, and common abbreviations such as `Pvt` and `Ltd`. Suffix-free representations reduce the influence of common legal terms such as “Private Limited”. Both current and former names are indexed.

Matches are prioritized as follows:

1. Exact normalized name.
2. Exact suffix-free name.
3. Prefix or contiguous phrase match.
4. Meaningful token match, including reordered tokens.
5. Fuzzy name match using Fuse.js.

Two-character name queries use conservative deterministic prefix matching. Longer queries can use the hybrid search strategy. Meaningful-token checks help avoid irrelevant fuzzy results caused by shared generic words.

### Company numbers

Company number matching is handled separately because an incorrect character may identify a different entity.

- Exact normalized CIN matches take priority.
- Valid partial CINs can be matched from six characters.
- Plausible, nearly complete CIN queries of 20–22 characters can be matched using a conservative one-edit check covering insertions, deletions, substitutions, and adjacent transpositions.
- Approximate identifier matches are presented as possible matches, not confirmed identities.

Results are deduplicated by CIN, retaining the strongest matching strategy and corresponding match information. Companies sharing the same name remain distinct.

### Why Fuse.js?

Fuse.js provides lightweight, configurable fuzzy text matching for the 600-record dataset. Deterministic rules provide predictable exact matches, while fuzzy relevance and meaningful-token checks recover common spelling errors. Dedicated server-side search infrastructure or AI embeddings would be disproportionate to this assessment's requirements.

## Search quality evaluation

A reproducible evaluation suite of **9,896 generated and controlled queries** was used during the search-tuning phase. The evaluation covers exact names and CINs, former names, spelling variations, ambiguous records, and labelled no-match inputs.

| Held-out metric | Baseline | After tuning |
| --- | ---: | ---: |
| Single-token typo — Top-1 hit rate | 70.718% | 100% |
| Single-token typo — Top-5 hit rate | 98.895% | 100% |
| Multi-word typo — Top-1 hit rate | 61.538% | 100% |
| No-match false-positive rate | 0% | 0% |

Exact-name completeness and exact CIN accuracy remained 100% in the reported evaluation. The Fuse.js threshold was retained at **0.28** after comparing alternative settings.

Top-1 and Top-5 measure whether a relevant record appears first or within the first five results, respectively. Multiple companies may legitimately match the same query.

These are the recorded results of the controlled evaluation, not a guarantee of perfect accuracy for arbitrary real-world queries. Re-run the evaluation to measure the current version.

See [Search evaluation methodology and results](docs/search-evaluation.md) for further details.

## Technology stack

| Technology | Purpose |
| --- | --- |
| React and TypeScript | User interface and type-safe application logic |
| Vite | Development and production builds |
| Fuse.js | Fuzzy company-name matching |
| CSV Parse | Dataset parsing and preparation |
| CSS | Responsive design, component styling, and micro-interactions |
| Vercel | Static web deployment |

## Project structure

```text
├── data/                # Original company dataset
├── scripts/             # Data preparation and search evaluation
├── src/
│   ├── components/      # Search interface, filters, results and pagination
│   ├── data/            # Generated JSON dataset
│   ├── hooks/           # Search application state
│   ├── search/          # Normalization, indexing, matching and filtering
│   ├── types/           # TypeScript data models
│   └── App.tsx          # Application composition
├── tests/               # Search and application tests
├── docs/
│   └── search-evaluation.md
├── ai-chats/             # Raw AI development conversations for submission
└── package.json
```

## Getting started

### Prerequisites

- A supported Node.js version compatible with the project's Vite configuration.
- npm and Git.

### Run locally

```bash
git clone https://github.com/KrishPrajapati04/filesure-search-engine.git
cd filesure-search-engine
npm ci
npm run dev
```

Open the local URL printed in the terminal.

The dataset is prepared automatically through the project scripts. No database setup, API keys, or environment variables are required.

### Available commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run prepare:data` | Validate the CSV and regenerate the JSON dataset |
| `npm run test` | Run automated tests |
| `npm run evaluate:search` | Reproduce the search relevance evaluation |
| `npm run lint` | Check code quality |
| `npm run build` | Generate the production build |
| `npm run preview` | Serve the production build locally |

## Deployment

The application is hosted on Vercel using the GitHub repository.

| Setting | Value |
| --- | --- |
| Framework | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |
| Production branch | `main` |

No backend service or database is required for deployment.

## Limitations

- The dataset is fictional and does not contain real-time registry information.
- Conservative fuzzy matching can miss larger spelling errors and some misspelled legal suffixes.
- Approximate CIN results require user verification.
- The application is designed for a small, static dataset. A significantly larger or frequently updated registry may require server-side storage and search.

## AI-assisted development

AI was used to evaluate architecture and search algorithms, plan focused implementation phases, develop and test individual features, and iteratively refine the user interface.

The original AI conversations are provided separately as part of the assessment's submission materials, with Markdown copies intended for the `ai-chats/` directory.

## Author

**Krish Prajapati**  
[GitHub](https://github.com/KrishPrajapati04)
