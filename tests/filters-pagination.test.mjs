import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createSearchEngine, classifySearchInput } from '../src/search/searchEngine.ts'
import { filterResults, getFilterOptions } from '../src/search/filters.ts'
import { paginateResults } from '../src/search/pagination.ts'

const companies = JSON.parse(readFileSync(new URL('../src/data/companies.json', import.meta.url), 'utf8'))
const engine = createSearchEngine(companies)

test('derives unique sorted options from the supplied dataset', () => {
  const sample = companies.slice(0, 10)
  const options = getFilterOptions(sample)
  assert.deepEqual(options.states, [...new Set(sample.map((company) => company.state))].sort())
  assert.deepEqual(options.statuses, [...new Set(sample.map((company) => company.status))].sort())
  assert.deepEqual(getFilterOptions([]), { states: [], statuses: [] })
})

test('filters empty-query results by state, status, or both with AND logic', () => {
  const results = engine.search('')
  const company = companies[0]
  for (const filters of [
    { state: company.state, status: '' },
    { state: '', status: company.status },
    { state: company.state, status: company.status },
    { state: '', status: '' },
  ]) {
    const expected = results.filter(({ company: item }) =>
      (!filters.state || item.state === filters.state) && (!filters.status || item.status === filters.status))
    assert.deepEqual(filterResults(results, filters), expected)
  }
})

test('filtering preserves relevance, metadata, record identity, and its input', () => {
  const results = engine.search('Chndika Textiles')
  const original = [...results]
  const status = results[0].company.status
  const filtered = filterResults(results, { state: '', status })
  assert.deepEqual(filtered, original.filter((result) => result.company.status === status))
  assert.equal(filtered[0], original.find((result) => result.company.status === status))
  assert.deepEqual(results, original)
})

test('paginates after filtering the entire result set', () => {
  const state = companies[0].state
  const filtered = filterResults(engine.search(''), { state, status: '' })
  const page = paginateResults(filtered)
  assert.equal(page.totalResults, companies.filter((company) => company.state === state).length)
  assert.equal(page.totalPages, Math.ceil(filtered.length / 10))
  assert.deepEqual(page.visibleResults, filtered.slice(0, 10))
})

test('pagination handles final pages, invalid page numbers, and zero results', () => {
  const results = engine.search('').slice(0, 23)
  for (const [request, expected] of [[-1, 1], [0, 1], [NaN, 1], [Infinity, 1], [2.9, 2], [999, 3]]) {
    assert.equal(paginateResults(results, request).currentPage, expected)
  }
  const last = paginateResults(results, 3)
  assert.equal(last.totalResults, 23)
  assert.equal(last.totalPages, 3)
  assert.equal(last.visibleResults.length, 3)
  assert.equal(last.hasNextPage, false)
  assert.equal(last.hasPreviousPage, true)
  const empty = paginateResults([], 100)
  assert.equal(empty.currentPage, 0)
  assert.equal(empty.totalPages, 0)
  assert.equal(empty.totalResults, 0)
  assert.deepEqual(empty.visibleResults, [])
  assert.equal(empty.hasNextPage, false)
  assert.equal(empty.hasPreviousPage, false)
  assert.throws(() => paginateResults(results, 1, 0), /Page size/)
})

test('shared input classification preserves search acceptance rules', () => {
  assert.equal(classifySearchInput(' \t ').kind, 'empty')
  for (const query of ['a', '12', 'U1234', 'Private Limited', '!!!', 'x'.repeat(257)]) {
    assert.equal(classifySearchInput(query).kind, 'invalid', query)
    assert.deepEqual(engine.search(query), [])
  }
  assert.equal(classifySearchInput(companies[0].company_number).kind, 'number')
  assert.equal(classifySearchInput('qzxvbnm').kind, 'name')
  assert.deepEqual(engine.search('qzxvbnm'), [])
})
