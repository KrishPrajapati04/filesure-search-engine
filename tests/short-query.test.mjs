import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createSearchEngine, classifySearchInput } from '../src/search/searchEngine.ts'
import { filterResults } from '../src/search/filters.ts'

const companies = JSON.parse(readFileSync(new URL('../src/data/companies.json', import.meta.url), 'utf8'))
test('two-character token prefixes discover Falconry under combined filters', () => {
  const results = createSearchEngine(companies).search('fa')
  assert.ok(results.length)
  assert.ok(results.every((result) => result.matchType === 'prefix' && result.score === undefined))
  const filtered = filterResults(results, { state: 'Telangana', status: 'Strike Off' })
  assert.ok(filtered.some((result) => result.company.name === 'Falconry Steels Limited'))
})
test('short prefixes match former and internal tokens but never substrings or legal terms', () => {
  const sample = [
    { ...companies[0], name: 'Other Trading Limited', old_name: 'Blue Falconry Limited' },
    { ...companies[1], name: 'Alfalfa Trading Private Limited', old_name: '' },
  ]
  const engine = createSearchEngine(sample)
  assert.equal(engine.search('fa').length, 1)
  assert.equal(engine.search('fa')[0].matchedField, 'old_name')
  for (const query of ['li', 'pr', 'fz']) assert.deepEqual(engine.search(query), [])
})
test('single name characters are incomplete; identifier and invalid rules remain', () => {
  assert.equal(classifySearchInput('f').kind, 'incomplete')
  assert.equal(classifySearchInput('fa').kind, 'name')
  for (const query of ['1', '12', 'U1234', '!!!', 'x'.repeat(257)]) {
    assert.equal(classifySearchInput(query).kind, 'invalid')
  }
})
