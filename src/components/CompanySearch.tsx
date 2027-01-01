import { useRef } from 'react'
import type { Company, CompanyStatus } from '../types/company.ts'
import { useCompanySearch } from '../hooks/useCompanySearch.ts'
import { CompanyCard } from './CompanyCard.tsx'
import { Pagination } from './Pagination.tsx'
import { Footer } from './Footer.tsx'
import { Icon } from './Icon.tsx'
import { FilterSelect } from './FilterSelect.tsx'

export function CompanySearch({ companies }: { companies: readonly Company[] }) {
  const search = useCompanySearch(companies)
  const input = useRef<HTMLInputElement>(null)
  const resultsHeading = useRef<HTMLHeadingElement>(null)
  const hasFilters = Boolean(search.selectedState || search.selectedStatus)
  const first = companies[0]
  const incomplete = search.inputState === 'incomplete'
  const start = search.totalResults ? (search.currentPage - 1) * search.pageSize + 1 : 0
  const end = Math.min(search.currentPage * search.pageSize, search.totalResults)
  function clearSearch() { search.clearSearch(); input.current?.focus() }
  function example(query: string) { search.setQuery(query); input.current?.focus() }
  function navigate(page: number) {
    if (page === search.currentPage) return
    search.setPage(page)
    resultsHeading.current?.focus({ preventScroll: true })
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    resultsHeading.current?.scrollIntoView?.({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' })
  }
  const emptyContent = {
    'incomplete-input': ['Keep typing', 'Enter one more character to search company names.'],
    'invalid-input': ['Try a more specific search', 'Use at least 2 letters of a name or 6 characters of a CIN. Avoid legal terms alone and keep your query brief.'],
    'no-search-matches': ['No companies found', 'Try a shorter name, a former company name or a CIN. This directory contains sample records only.'],
    'no-filter-results': ['No companies match these filters', `${search.searchResultCount} ${search.searchResultCount === 1 ? 'company matches' : 'companies match'} your search. Clear the filters to see them.`],
    'empty-input': ['No records available', 'There are no company records in this dataset.'],
    results: ['No companies found', 'Try another company name or CIN.'],
  }[search.outcome]
  return <>
    <a className="skip-link" href="#main">Skip to company search</a>
    <header className="site-header"><div className="container header-inner">
      <div className="brand-lockup"><span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 40 40" focusable="false"><rect width="40" height="40" rx="8" fill="currentColor" /><circle cx="17" cy="17" r="8" fill="none" stroke="white" strokeWidth="3" /><path d="m23 23 8 8" stroke="white" strokeWidth="3" strokeLinecap="round" /></svg></span><span className="wordmark">FilePick</span></div>
      <span className="header-divider" aria-hidden="true" /><span className="workspace-label">Company directory</span>
    </div></header>
    <main id="main" className="container workspace">
      <section className="search-section" aria-labelledby="page-title">
        <h1 id="page-title">Find the company behind the name.</h1>
        <form role="search" onSubmit={(event) => event.preventDefault()}>
          <label className="search-label" htmlFor="company-query">Search companies</label>
          <div className={`search-box ${search.inputState === 'invalid' ? 'has-error' : ''}`}><Icon name="search" />
            <input ref={input} id="company-query" type="search" autoComplete="off" spellCheck={false} placeholder="Company name or CIN" value={search.query} onChange={(event) => search.setQuery(event.target.value)} aria-describedby={search.inputState === 'invalid' ? 'search-help search-feedback' : 'search-help'} aria-invalid={search.inputState === 'invalid'} onKeyDown={(event) => { if (event.key === 'Escape') clearSearch() }} />
            {search.query && <button type="button" className="clear-search" onClick={clearSearch} aria-label="Clear search"><Icon name="close" /></button>}
          </div><p id="search-help" className="search-help">Search by registered name, former name or company number.</p>
        </form>
        <div className="examples" style={{ visibility: search.inputState === 'empty' ? 'visible' : 'hidden' }}>{first && <><span>Try a search</span><button type="button" onClick={() => example(first.name)}>{first.name.split(' ').slice(0, 2).join(' ')}<span aria-hidden="true"> ↗</span></button><button type="button" onClick={() => example(first.company_number)}>Search by CIN<span aria-hidden="true"> ↗</span></button></>}</div>
      </section>
      <section className="results-section" aria-labelledby="results-heading">
        <div className="results-toolbar">
          <div className="results-heading"><h2 id="results-heading" ref={resultsHeading} tabIndex={-1}>{incomplete || search.inputState === 'invalid' ? 'Company search' : <>{search.totalResults.toLocaleString('en-IN')} {search.totalResults === 1 ? 'company' : 'companies'}{' '}<span>{search.inputState === 'empty' ? 'in the directory' : 'found'}</span></>}</h2><span className="result-order">{incomplete || search.inputState === 'invalid' ? '' : search.inputState === 'empty' ? 'Name A-Z' : 'Most relevant first'}</span></div>
          <div className="filter-toolbar" role="group" aria-label="Filter companies">
            <FilterSelect label="State" allLabel="All states" value={search.selectedState} options={search.stateOptions} onChange={search.setSelectedState} />
            <FilterSelect label="Company status" allLabel="All statuses" value={search.selectedStatus} options={search.statusOptions} onChange={(value) => search.setSelectedStatus(value as CompanyStatus | '')} status />
            {hasFilters && <button type="button" className="text-button" onClick={search.clearFilters}>Clear filters</button>}
          </div>
        </div>
        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{incomplete ? 'Enter one more character to search company names.' : search.inputState === 'invalid' ? 'Invalid search input. Try a more specific name or CIN.' : `${search.totalResults} companies. ${hasFilters ? 'Filters applied. ' : ''}${search.totalResults ? `Showing ${start} to ${end}.` : emptyContent[0]}`}</p>
        {incomplete ? <p className="search-help">Enter one more character to search company names.</p> : search.visibleResults.length ? <ul className="company-list">{search.visibleResults.map((result) => <li key={result.company.company_number}><CompanyCard result={result} /></li>)}</ul> : <div className="empty-state"><div className="empty-icon"><Icon name="search" /></div><h3>{emptyContent[0]}</h3><p id="search-feedback">{emptyContent[1]}</p>{(search.query || hasFilters) && <button type="button" className="primary-button" onClick={search.outcome === 'no-filter-results' ? search.clearFilters : clearSearch}>{search.outcome === 'no-filter-results' ? 'Show unfiltered results' : 'Clear query'}</button>}</div>}
        {search.totalResults > 0 && <div className="results-footer"><span>Showing {start}–{end} of {search.totalResults.toLocaleString('en-IN')}</span><Pagination key={JSON.stringify([search.query, search.selectedState, search.selectedStatus, search.totalPages])} currentPage={search.currentPage} totalPages={search.totalPages} onPageChange={navigate} /></div>}
      </section>
    </main>
    <Footer />
  </>
}
