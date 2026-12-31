# Search evaluation

Measured on the supplied 600-record dataset with Node 22.17.1 on Windows. These are controlled generated-query results, not a claim of universal real-world search accuracy.

## Reproduction

Run `npm run evaluate:search`. Its lifecycle hook regenerates the JSON from the source CSV. The evaluator uses the existing TypeScript stripping setup and builds each search index once, outside query timing.

For threshold experiments and saved reports:

```sh
node --experimental-strip-types scripts/evaluate-search.mjs --tuning-only --output docs/tuning-results.json
node --experimental-strip-types scripts/evaluate-search.mjs --quiet --output docs/results.json
```

On Windows, `npm.cmd run evaluate:search -- --quiet --output docs/results.json` also forwards these options correctly. Node 22 emits its experimental type-stripping warning.

Committed measurement snapshots: [baseline](evaluation-baseline.json), [baseline threshold comparison](evaluation-baseline-tuning.json), [final threshold comparison](evaluation-final-tuning.json), and [final](evaluation-final.json). Baseline means Phase 4 behavior with only configurable thresholds added. To reproduce baseline behavior on newer code, reverse the two documented changes in `fuzzyNameSearch.ts`; the current command evaluates the current implementation.

## Methodology and labels

The generator creates 9,896 cases, deterministically, with no random seed or external data. There are 394 normalized names after legal suffix removal. A fixed FNV-style integer hash assigns 316 groups to tuning and 78 to held-out evaluation (hash modulo five equals zero). All normal spelling variants of a group use the same split. The entire company corpus remains indexed in both partitions; the split is by query-name group, not by searchable company.

| Category | Cases |
| --- | ---: |
| Exact CIN | 600 |
| One-edit near-complete CIN | 2,400 |
| Current registered names | 600 |
| Former names | 90 |
| Names without legal suffixes | 394 |
| Abbreviation variants | 452 |
| Partial names | 394 |
| Reordered meaningful tokens | 394 |
| Single-token name typos | 3,776 |
| Multi-word name typos | 394 |
| Labelled no-match inputs | 401 |
| Empty query | 1 |

Insertion, deletion, substitution, and adjacent swaps are generated at deterministic positions in each eligible name token. Multi-word cases delete one character from each of the first two tokens. CIN mutations cover each edit operation at fixed positions. This deliberately limited mutation model does not sample every position or every possible typo. Registered/former-name cases are weighted per source record; other name variants are generated per unique normalized name group.

Exact labels include every company with the same normalized current or former alias. Typo labels include every company sharing the source name without its suffix; labels are unioned when different generated origins produce the same query. Partial/reordered labels include all aliases satisfying the intended partial/token query. CIN typo labels include all corpus CINs one edit away. This avoids scoring duplicate registered names or ambiguous former names as errors. There are 408 exact-name cases with multiple relevant identifiers.

Generated typos that equal a valid alias, suffix-free name, or CIN are placed in separate collision categories, labelled with the exact target identifiers. There were zero such collisions in this dataset/run. A synthetic regression test checks name-collision labelling. Cross-split generated typo collisions are excluded from tuning by assigning those queries to held-out evaluation; none occurred here.

No-match cases combine known first-name tokens with `qzxvbnm`, plus unrelated, punctuation-only, short, suffix-only, and overlong inputs. They are deliberately labelled negatives, not typos of existing records. Empty input is measured separately because its intended output is all records.

Metrics:

- Top-1/Top-5 hit rate: fraction of queries having any relevant identifier at rank one/in the first five results. Ambiguous queries need not select one particular company.
- Discovery/recall: relevant identifiers returned divided by relevant identifiers expected. Completeness: fraction of queries returning every relevant identifier. Exact CIN accuracy also requires the single exact record; precision and completeness are both 100% for that category.
- Duplicate-name completeness uses all relevant identifiers, not a single representative. All 408 ambiguous exact-name cases are complete in both versions.
- False-positive rate: fraction of labelled no-match queries returning any result. It is not the fraction of irrelevant results across positive queries.
- Supplementary precision: relevant returned identifiers divided by all returned identifiers under these explicit labels. Longer related names can appear below the intended name and reduce this number.
- Latency: `performance.now()` around search execution only, after 100 warm-up queries, excluding index construction, query generation, and report formatting. Each query is timed once. Mean and p95 are reported per category; timings are observations, not automated performance gates.

## Threshold selection using tuning queries only

Held-out measurements were not inspected until the fixes and retained threshold were fixed. Baseline held-out results were saved for later comparison. The initial comparison showed that changing the threshold did not recover the failures: all 54 missed tuning cases had a relevant Fuse candidate that was subsequently rejected by the token/input guard.

| Threshold | Baseline single-token Top-1 / Top-5 | Baseline multi-word Top-1 / Top-5 | Final single-token Top-1 / Top-5 | Final multi-word Top-1 / Top-5 | No-match FP, baseline/final |
| --- | --- | --- | --- | --- | --- |
| 0.22 | 74.509 / 99.115% | 64.241 / 91.456% | 100 / 100% | 100 / 100% | 0 / 0% |
| 0.25 | 74.509 / 99.115% | 64.241 / 91.456% | 100 / 100% | 100 / 100% | 0 / 0% |
| 0.28 | 74.509 / 99.115% | 64.241 / 91.456% | 100 / 100% | 100 / 100% | 0 / 0% |
| 0.31 | 74.509 / 99.115% | 64.241 / 91.456% | 100 / 100% | 100 / 100% | 0 / 0% |
| 0.34 | 74.509 / 99.115% | 64.241 / 91.456% | 100 / 100% | 100 / 100% | 0 / 0% |

Final tuning precision was also identical across thresholds: 83.301% for single-token and 81.140% for multi-word typos. Retain **0.28**: this evaluation provides no measured benefit for changing it, and no basis for claiming a different value is superior. Both Fuse and the post-search score check now read the same per-index threshold, permitting controlled experiments without changing production constants.

## Targeted changes

1. Permit a three-character query token to match a four-character candidate by one edit only when the query has multiple tokens. Previously `quillon ago india` could not recover `Quillon Agro India Private Limited`. Short standalone fuzzy queries remain blocked.
2. When Fuse scores tie, prefer the alias with fewer extra tokens before existing field/name/CIN tie-breaks. Previously `parvtiya trading` ranked `Parvatiya Trading (India) Private Limited` above `Parvatiya Trading Private Limited` at the same Fuse score. The shorter complete name now wins. This applies within a company's aliases as well as across companies.

Deterministic priorities, exact former-name priority, and conservative CIN matching were preserved. No company-specific exceptions were introduced.

## Baseline versus final held-out measurements

| Metric | Cases | Baseline | Final |
| --- | ---: | ---: | ---: |
| Exact CIN accuracy | 114 | 100% | 100% |
| Current-name completeness | 114 | 100% | 100% |
| Former-name completeness | 21 | 100% | 100% |
| Single-token typo Top-1 | 724 | 70.718% | 100% |
| Single-token typo Top-5 | 724 | 98.895% | 100% |
| Multi-word typo Top-1 | 78 | 61.538% | 100% |
| Multi-word typo Top-5 | 78 | 89.744% | 100% |
| Approximate CIN Top-1 and completeness | 456 | 100% | 100% |
| No-match false-positive rate | 82 | 0% | 0% |

Across both splits, all 600 exact CINs, 600 current-name cases, 90 former-name cases, and 2,400 CIN typo cases retain 100% discovery and completeness. Suffix-free names, abbreviation variants, partial names, and reordered names are complete in both versions.

Recovery does not imply every returned record is relevant: held-out single-token typo precision changed from 81.812% to 81.720%; multi-word precision changed from 80.537% to 79.882%. Recovering previously empty queries also introduces their lower-ranked alternatives. This is a remaining relevance limitation, despite perfect hit rates on this controlled set.

Final held-out latency (milliseconds):

| Category | Mean | p95 |
| --- | ---: | ---: |
| Exact CIN | 0.0043 | 0.0086 |
| Approximate CIN | 0.0682 | 0.1206 |
| Current name | 3.0141 | 4.7733 |
| Single-token typo | 3.2393 | 5.1418 |
| Multi-word typo | 2.6350 | 3.9490 |
| No-match | 2.6025 | 4.0811 |

Raw reports include baseline timings, but baseline and tuning runs overlapped other processes. These observations are not evidence of a speed improvement or a production latency guarantee.

## Examples and remaining limits

Measured successful queries include `quillon ago india` (both legitimate Quillon Agro India records returned) and `parvtiya trading` (the complete Parvatiya Trading name first). Exact CINs and exact former aliases retain priority.

Measured unsuccessful examples include `chandxxika textiles` (two added characters in a token) and `Chandika Textiles Privte Limted` (misspelled legal suffixes are not removed). Both return no results. Token tolerance remains deliberately conservative, and the fixed-position generator does not cover such cases, omitted words, all word-boundary errors, or all real user language. The synthetic negative set is easy compared with plausible near-neighbour queries. A manually labelled real-query set is needed before making broader accuracy claims.

Verification: 26 tests passed, lint passed, and the TypeScript/Vite production build passed. Tests cover both discovered ranking issues and reproducible collision labelling; none assert machine-specific timings.
