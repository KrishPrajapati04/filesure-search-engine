import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { buildSearchIndex, FUZZY_NAME_THRESHOLD } from '../src/search/searchIndex.ts'
import { searchCompanies } from '../src/search/searchEngine.ts'
import { generateQueries } from './search-evaluation-data.mjs'

const companies = JSON.parse(readFileSync(new URL('../src/data/companies.json', import.meta.url), 'utf8'))
const queries = generateQueries(companies)
const tuningOnly = process.argv.includes('--tuning-only')
const thresholds = tuningOnly ? [0.22, 0.25, 0.28, 0.31, 0.34] : [FUZZY_NAME_THRESHOLD]
const percent = (value, total) => total ? +(100 * value / total).toFixed(3) : null
const report = { records: companies.length, queries: queries.length,
  duplicateNameQueries: queries.filter((item) => ['current-name', 'former-name'].includes(item.category) && item.expected.length > 1).length,
  collisions: queries.filter((item) => item.category.includes('collision')).length, thresholds: [] }
for (const threshold of thresholds) {
  const index = buildSearchIndex(companies, threshold)
  const selected = queries.filter((item) => !tuningOnly || item.split === 'tuning')
  // Warm up outside measured execution; construction and reporting are excluded.
  selected.slice(0, 100).forEach((item) => searchCompanies(index, item.query))
  const buckets = new Map()
  const failures = []
  const diagnostics = { fuseAbsent: 0, tokenOrInputGate: 0, ranking: 0 }
  for (const item of selected) {
    const start = performance.now()
    const result = searchCompanies(index, item.query)
    const elapsed = performance.now() - start
    const ids = result.map((match) => match.company.company_number)
    const expected = new Set(item.expected)
    const found = ids.filter((id) => expected.has(id)).length
    const key = `${item.split}/${item.category}`
    const bucket = buckets.get(key) ?? { count: 0, top1: 0, top5: 0, complete: 0, found: 0, expected: 0, returned: 0, falsePositive: 0, times: [] }
    bucket.count++
    bucket.top1 += expected.has(ids[0]) ? 1 : 0
    bucket.top5 += ids.slice(0, 5).some((id) => expected.has(id)) ? 1 : 0
    bucket.complete += found === expected.size ? 1 : 0
    bucket.found += found
    bucket.expected += expected.size
    bucket.returned += ids.length
    bucket.falsePositive += expected.size === 0 && ids.length > 0 ? 1 : 0
    bucket.times.push(elapsed)
    buckets.set(key, bucket)
    if (item.category.includes('typo') && !ids.slice(0, 5).some((id) => expected.has(id))) {
      if (item.category !== 'cin-typo') {
        const raw = index.fuzzyNames.search(item.query).some((match) => expected.has(match.item.entry.number))
        diagnostics[found ? 'ranking' : raw ? 'tokenOrInputGate' : 'fuseAbsent']++
      }
      if (failures.length < 15) failures.push({ query: item.query, category: item.category, split: item.split, top: result[0]?.company.name ?? null })
    }
  }
  const metrics = Object.fromEntries([...buckets].map(([key, b]) => {
    b.times.sort((a, z) => a - z)
    return [key, { count: b.count, top1: percent(b.top1, b.count), top5: percent(b.top5, b.count),
      completeness: percent(b.complete, b.count), recall: percent(b.found, b.expected),
      precision: percent(b.found, b.returned), falsePositiveRate: percent(b.falsePositive, b.count),
      meanMs: +(b.times.reduce((sum, n) => sum + n, 0) / b.count).toFixed(4),
      p95Ms: +b.times[Math.ceil(b.count * 0.95) - 1].toFixed(4) }]
  }))
  report.thresholds.push({ threshold, metrics, diagnostics, failures })
  if (!process.argv.includes('--quiet')) console.log(JSON.stringify({ threshold, metrics, diagnostics, failures }, null, 2))
}
const outputFlag = process.argv.indexOf('--output')
if (outputFlag !== -1) {
  const path = resolve(process.argv[outputFlag + 1])
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, JSON.stringify(report, null, 2) + '\n')
}
