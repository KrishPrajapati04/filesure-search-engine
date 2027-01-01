import { useCallback, useMemo, useState } from 'react'
import type { Company, CompanyStatus } from '../types/company.ts'
import { classifySearchInput, createSearchEngine } from '../search/searchEngine.ts'
import { filterResults, getFilterOptions } from '../search/filters.ts'
import { paginateResults } from '../search/pagination.ts'

export type SearchOutcome = 'empty-input' | 'incomplete-input' | 'invalid-input' | 'no-search-matches' | 'no-filter-results' | 'results'

const initialState = { query: '', selectedState: '', selectedStatus: '' as CompanyStatus | '', page: 1 }

/** Pass a stable dataset reference; replacing it rebuilds the index and options. */
export function useCompanySearch(companies: readonly Company[]) {
  const [state, setState] = useState(initialState)
  const engine = useMemo(() => createSearchEngine(companies), [companies])
  const options = useMemo(() => getFilterOptions(companies), [companies])
  const search = useMemo(() => ({
    input: classifySearchInput(state.query),
    results: engine.search(state.query),
  }), [engine, state.query])
  const filtered = useMemo(() => filterResults(search.results, {
    state: state.selectedState, status: state.selectedStatus,
  }), [search, state.selectedState, state.selectedStatus])
  const pagination = useMemo(() => paginateResults(filtered, state.page), [filtered, state.page])

  const setQuery = useCallback((query: string) => {
    setState((previous) => previous.query === query ? previous : { ...previous, query, page: 1 })
  }, [])
  const setSelectedState = useCallback((selectedState: string) => {
    setState((previous) => previous.selectedState === selectedState ? previous : { ...previous, selectedState, page: 1 })
  }, [])
  const setSelectedStatus = useCallback((selectedStatus: CompanyStatus | '') => {
    setState((previous) => previous.selectedStatus === selectedStatus ? previous : { ...previous, selectedStatus, page: 1 })
  }, [])
  const setPage = useCallback((page: number) => {
    const safePage = paginateResults(filtered, page).currentPage || 1
    setState((previous) => ({ ...previous, page: safePage }))
  }, [filtered])
  const nextPage = useCallback(() => setPage(pagination.currentPage + 1), [setPage, pagination.currentPage])
  const previousPage = useCallback(() => setPage(pagination.currentPage - 1), [setPage, pagination.currentPage])
  const clearSearch = useCallback(() => setQuery(''), [setQuery])
  const clearFilters = useCallback(() => {
    setState((previous) => ({ ...previous, selectedState: '', selectedStatus: '', page: 1 }))
  }, [])
  const resetAll = useCallback(() => setState(initialState), [])

  const inputState = search.input.kind === 'name' || search.input.kind === 'number' ? 'valid' : search.input.kind
  let outcome: SearchOutcome = inputState === 'empty' ? 'empty-input' : 'results'
  if (inputState === 'invalid') outcome = 'invalid-input'
  else if (inputState === 'incomplete') outcome = 'incomplete-input'
  else if (search.results.length === 0 && inputState === 'valid') outcome = 'no-search-matches'
  else if (search.results.length > 0 && filtered.length === 0) outcome = 'no-filter-results'

  return {
    query: state.query, setQuery,
    selectedState: state.selectedState, setSelectedState,
    selectedStatus: state.selectedStatus, setSelectedStatus,
    stateOptions: options.states, statusOptions: options.statuses,
    searchResultCount: search.results.length,
    ...pagination,
    setPage, nextPage, previousPage,
    clearSearch, clearFilters, resetAll,
    inputState, outcome,
  }
}
