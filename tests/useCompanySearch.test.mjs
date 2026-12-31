import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test, { after, afterEach, before, mock } from 'node:test'
import { JSDOM } from 'jsdom'
import { act, cleanup, renderHook } from '@testing-library/react'
import Fuse from 'fuse.js'
import { useCompanySearch } from '../src/hooks/useCompanySearch.ts'
import { createSearchEngine } from '../src/search/searchEngine.ts'

const companies = JSON.parse(readFileSync(new URL('../src/data/companies.json', import.meta.url), 'utf8'))
let dom
before(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  globalThis.window = dom.window
  globalThis.document = dom.window.document
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
})
afterEach(() => { cleanup(); mock.restoreAll() })
after(() => {
  dom.window.close()
  delete globalThis.window
  delete globalThis.document
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('initial state exposes all companies, dataset options, and navigation', () => {
  const { result } = renderHook(() => useCompanySearch(companies))
  assert.equal(result.current.inputState, 'empty')
  assert.equal(result.current.outcome, 'empty-input')
  assert.equal(result.current.totalResults, 600)
  assert.equal(result.current.currentPage, 1)
  assert.equal(result.current.totalPages, 60)
  assert.equal(result.current.visibleResults.length, 10)
  act(() => result.current.nextPage())
  assert.equal(result.current.currentPage, 2)
  act(() => result.current.previousPage())
  assert.equal(result.current.currentPage, 1)
  act(() => result.current.setPage(999))
  assert.equal(result.current.currentPage, 60)
  act(() => result.current.nextPage())
  assert.equal(result.current.currentPage, 60)
})

test('query and each filter reset the page; clearing actions preserve other selections', () => {
  const { result } = renderHook(() => useCompanySearch(companies))
  act(() => result.current.setPage(4))
  act(() => result.current.setQuery('trading'))
  assert.equal(result.current.currentPage, 1)
  act(() => result.current.setPage(2))
  act(() => result.current.setSelectedStatus('Active'))
  assert.equal(result.current.currentPage, 1)
  act(() => result.current.clearSearch())
  assert.equal(result.current.selectedStatus, 'Active')
  assert.equal(result.current.query, '')
  act(() => result.current.setPage(2))
  act(() => result.current.setSelectedState(companies[0].state))
  assert.equal(result.current.currentPage, 1)
  act(() => result.current.setQuery('trading'))
  act(() => result.current.clearFilters())
  assert.equal(result.current.query, 'trading')
  assert.equal(result.current.selectedState, '')
  assert.equal(result.current.selectedStatus, '')
  act(() => result.current.resetAll())
  assert.equal(result.current.query, '')
  assert.equal(result.current.totalResults, 600)
  assert.equal(result.current.currentPage, 1)
})

test('filters and pages reuse search results and preserve engine ranking', () => {
  const spy = mock.method(Fuse.prototype, 'search')
  const { result, rerender } = renderHook(() => useCompanySearch(companies))
  const options = result.current.stateOptions
  act(() => result.current.setQuery('trading'))
  const calls = spy.mock.callCount()
  assert.ok(calls > 0)
  act(() => result.current.setPage(2))
  act(() => result.current.setSelectedStatus('Active'))
  rerender()
  assert.equal(spy.mock.callCount(), calls)
  assert.equal(result.current.stateOptions, options)
  const expected = createSearchEngine(companies).search('trading').filter((item) => item.company.status === 'Active')
  assert.equal(result.current.totalResults, expected.length)
  assert.deepEqual(result.current.visibleResults, expected.slice(0, 10))
})

test('distinguishes invalid input, no search matches, and no filter results', () => {
  const { result } = renderHook(() => useCompanySearch(companies))
  act(() => result.current.setQuery('private limited'))
  assert.equal(result.current.inputState, 'invalid')
  assert.equal(result.current.outcome, 'invalid-input')
  act(() => result.current.setQuery('qzxvbnm'))
  assert.equal(result.current.inputState, 'valid')
  assert.equal(result.current.outcome, 'no-search-matches')
  act(() => result.current.setQuery(companies[0].company_number))
  act(() => result.current.setSelectedState('__absent_state__'))
  assert.equal(result.current.searchResultCount, 1)
  assert.equal(result.current.outcome, 'no-filter-results')
  assert.equal(result.current.totalResults, 0)
  assert.equal(result.current.currentPage, 0)
  assert.equal(result.current.totalPages, 0)
  assert.equal(result.current.hasNextPage, false)
  assert.equal(result.current.hasPreviousPage, false)
  act(() => result.current.nextPage())
  assert.equal(result.current.currentPage, 0)
  act(() => result.current.clearSearch())
  assert.equal(result.current.inputState, 'empty')
  assert.equal(result.current.outcome, 'no-filter-results')
  act(() => result.current.clearFilters())
  assert.equal(result.current.totalResults, 600)
  assert.equal(result.current.currentPage, 1)
})

test('empty or replaced datasets yield valid pagination and refreshed options', () => {
  const { result, rerender } = renderHook(({ data }) => useCompanySearch(data), { initialProps: { data: companies } })
  act(() => result.current.setPage(60))
  rerender({ data: companies.slice(0, 3) })
  assert.equal(result.current.totalResults, 3)
  assert.equal(result.current.currentPage, 1)
  rerender({ data: [] })
  assert.equal(result.current.totalPages, 0)
  assert.equal(result.current.currentPage, 0)
  assert.deepEqual(result.current.visibleResults, [])
  assert.deepEqual(result.current.stateOptions, [])
})
