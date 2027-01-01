# Company directory frontend

The application uses the existing `useCompanySearch` hook and the generated JSON dataset. Search, relevance, input classification, filtering, and pagination remain in the existing application layer. The UI adds no search algorithms or dependencies.

## Design

A 1160px content container aligns a compact page introduction, search field, native filter controls, result count, and company list. The indigo-violet identity uses the requested palette with white surfaces, restrained borders, and a consistent spacing scale. Company names lead each row, followed by selectable CINs and aligned state, incorporation, and capital fields. Dates use UTC to preserve their calendar day; currency uses `en-IN` formatting.

References informed product context and interactions: [FileSure](https://www.filesure.in/), [Geist search input](https://vercel.com/geist/search-input), [Carbon search guidance](https://www.carbondesignsystem.com/building-blocks/core/components/search/guidelines), [Carbon motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview), and [OpenCorporates](https://opencorporates.com/). The layout, text treatment, favicon, and CSS are original to this assessment.

## Behavior and accessibility

- Instant search, example queries, state/status filters, a contextual clear-filter action, and page selection use the existing hook.
- Former-name matches and possible CIN matches have explicit explanations. Sample data is identified in the header and footer.
- Search has a visible label, a clear action, Escape-to-clear, and linked invalid-input feedback. Clear-search restores input focus.
- Native select controls and labelled buttons support keyboard operation. Pagination moves focus to the results heading.
- Only the result summary and action feedback are live regions; company results are not.
- CIN copy uses the browser clipboard API, with temporary success feedback and a manual-copy instruction on failure.
- Micro-interactions use 150ms transitions. Reduced-motion preferences disable transitions and animation. Result rows are not animated while typing.

## Verification

The full test command runs 40 Node tests followed by 8 frontend integration tests using the already installed Vitest, Testing Library, and jsdom. Integration coverage includes exact CIN and example search, former-name matching, approximate CIN explanations, combined filters, clear actions, page navigation/reset, invalid and overlong inputs, no-match states, and clipboard success/failure.

Rendered production output was inspected in headless Microsoft Edge through its native debugging interface:

| Viewport | First result begins at | Horizontal overflow | Search control height |
| --- | ---: | --- | ---: |
| 360 × 900 | 531px | None | 56px |
| 390 × 900 | 531px | None | 56px |
| 768 × 900 | 472.5px | None | 56px |
| 1024 × 900 | 477.8px | None | 56px |
| 1440 × 900 | 482.5px | None | 56px |

Screenshots were visually reviewed for hierarchy, spacing, alignment, and metadata wrapping. The mobile former-name result was also inspected. FilePick branding appears in the header, footer, browser title, and metadata. Short-query and empty-result states use contextual guidance. On a 1440 × 900 short result page, the footer ends at the viewport bottom (900px) with no application error overlay or horizontal overflow. Reduced-motion emulation reported a transition duration of `0s`. Full tests, lint, and production build passed.

## Limitations

These checks cover headless Edge and automated DOM interactions, not a complete cross-browser or assistive-technology audit. Clipboard access depends on a secure context and browser permissions; the manual-copy fallback remains available. Data is the supplied sample set, not a live company registry.
