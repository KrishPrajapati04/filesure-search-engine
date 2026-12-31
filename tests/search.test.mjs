import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { normalizeCompanyName, normalizeCompanyNumber, withoutLegalSuffix } from '../src/search/normalize.ts'
import { buildSearchIndex } from '../src/search/searchIndex.ts'
import { searchCompanies, createSearchEngine } from '../src/search/searchEngine.ts'

const companies = JSON.parse(readFileSync(new URL('../src/data/companies.json', import.meta.url), 'utf8'))
const engine = createSearchEngine(companies)

test('normalizes case, spaces, punctuation, abbreviations, and legal suffixes', () => {
  assert.equal(normalizeCompanyName('  QUILLON... Agro   India Pvt. Ltd. '), 'quillon agro india private limited')
  assert.equal(withoutLegalSuffix(normalizeCompanyName(' Quillon Agro India Pvt Ltd ')), 'quillon agro india')
  assert.equal(normalizeCompanyNumber(' u63241-up2023-ptc100000 '), 'U63241UP2023PTC100000')
  assert.equal(normalizeCompanyName('Pvtish Ltdish'), 'pvtish ltdish')
})

test('finds every company by its exact CIN, despite case and separators', () => {
  for (const company of companies) {
    const query = `${company.company_number.slice(0, 8).toLowerCase()}-${company.company_number.slice(8)}`
    const results = engine.search(query)
    assert.equal(results.length, 1, company.company_number)
    assert.equal(results[0].company.company_number, company.company_number)
    assert.equal(results[0].matchType, 'exact-company-number')
    assert.equal(results[0].matchedField, 'company_number')
  }
})

test('discovers real current and former names, including legal abbreviations', () => {
  const current = companies.find((company) => company.name === 'Chandika Textiles Private Limited')
  const currentResults = engine.search('  CHANDIKA  textiles pvt. ltd. ')
  assert.ok(currentResults.some((result) => result.company.company_number === current.company_number &&
    result.matchType === 'exact-name' && result.matchedField === 'name'))

  const former = companies.find((company) => company.old_name === 'Everline Foods Pvt Ltd')
  const formerResults = engine.search('Everline Foods Private Limited')
  assert.ok(formerResults.some((result) => result.company.company_number === former.company_number &&
    result.matchType === 'exact-name' && result.matchedField === 'old_name'))
})

test('finds partial names, names without suffixes, and valid CIN prefixes', () => {
  const company = companies[0]
  assert.ok(engine.search('Chandika Textiles').some((result) => result.company.company_number === company.company_number &&
    result.matchType === 'exact-name-without-suffix'))
  assert.ok(engine.search('Textiles Pri').some((result) => result.company.company_number === company.company_number &&
    result.matchType === 'phrase'))
  const prefixResults = engine.search(company.company_number.slice(0, 8).toLowerCase())
  assert.ok(prefixResults.some((result) => result.company.company_number === company.company_number &&
    result.matchType === 'company-number-prefix'))
})

test('matches meaningful tokens in different order without broadening to one token', () => {
  const results = engine.search('Textiles Chandika')
  assert.ok(results.some((result) => result.company.name === 'Chandika Textiles Private Limited' &&
    result.matchType === 'tokens'))
  assert.ok(results.every((result) => {
    const name = normalizeCompanyName(result.company.name)
    const former = normalizeCompanyName(result.company.old_name)
    return (name.includes('textiles') && name.includes('chandika')) ||
      (former.includes('textiles') && former.includes('chandika'))
  }))
  assert.deepEqual(engine.search('Chandika Nonsense'), [])
})

test('ranks exact former names above partial current names and keeps the strongest alias match', () => {
  const former = { ...companies[0], old_name: 'Everline Foods Pvt Ltd' }
  const partial = { ...companies[1], name: 'Everline Foods Private Limited Services' }
  const results = searchCompanies(buildSearchIndex([partial, former]), 'Everline Foods Private Limited')
  assert.equal(results[0].company.company_number, former.company_number)
  assert.equal(results[0].matchType, 'exact-name')
  assert.equal(results[0].matchedField, 'old_name')
  assert.equal(results[1].matchType, 'prefix')

  const alias = { ...companies[2], name: 'Everline Foods Private Limited', old_name: 'Everline Foods Pvt Ltd' }
  const once = searchCompanies(buildSearchIndex([alias]), 'Everline Foods Pvt Ltd')
  assert.equal(once.length, 1)
  assert.equal(once[0].matchedField, 'name')
})

test('orders exact, suffix-free, prefix, phrase, and reordered-token matches', () => {
  const names = [
    'Orchid River',
    'Orchid River Private Limited',
    'Orchid River Trading Private Limited',
    'New Orchid River Trading Private Limited',
    'River Valley Orchid Private Limited',
  ]
  const sample = companies.slice(0, names.length).map((company, index) => ({
    ...company,
    name: names[index],
    old_name: '',
  }))
  const results = searchCompanies(buildSearchIndex(sample), 'Orchid River')
  assert.deepEqual(results.map((result) => result.matchType), [
    'exact-name', 'exact-name-without-suffix', 'prefix', 'phrase', 'tokens',
  ])
  assert.deepEqual(results.map((result) => result.company.company_number),
    sample.map((company) => company.company_number))
})

test('preserves duplicate registered names and deterministic ordering', () => {
  const name = 'Chandika Textiles Private Limited'
  const expected = companies.filter((company) => company.name === name)
  const results = engine.search(name)
  assert.equal(expected.length, 3)
  for (const company of expected) {
    assert.ok(results.some((result) => result.company.company_number === company.company_number))
  }
  assert.equal(new Set(results.map((result) => result.company.company_number)).size, results.length)
  assert.deepEqual(engine.search(name), results)
})

test('handles empty, short, invalid, suffix-only, long, and unrelated queries safely', () => {
  const all = engine.search(' \t ')
  assert.equal(all.length, 600)
  assert.deepEqual(all, engine.search(''))
  assert.ok(all.every((result) => result.matchType === 'all' && result.matchedField === null))
  for (const query of ['1', '12345', 'U1234', 'U12345?', 'Pvt Ltd', 'Limited', 'a', 'x'.repeat(300),
    'Unrelated Quantum Corporation']) {
    assert.deepEqual(engine.search(query), [], query)
  }
})
