import { normalizeCompanyName, withoutLegalSuffix } from '../src/search/normalize.ts'
import { oneEditApart } from '../src/search/oneEditApart.ts'

export function splitFor(group) {
  let hash = 2166136261
  for (const char of group) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0
  return hash % 5 === 0 ? 'held-out' : 'tuning'
}

function errors(word) {
  const i = Math.floor(word.length / 2)
  let swap = 0
  while (swap < word.length - 1 && word[swap] === word[swap + 1]) swap++
  return [
    ['insertion', word.slice(0, i) + 'x' + word.slice(i)],
    ['deletion', word.slice(0, i) + word.slice(i + 1)],
    ['substitution', word.slice(0, i) + (word[i] === 'x' ? 'z' : 'x') + word.slice(i + 1)],
    ['transposition', word.slice(0, swap) + word[swap + 1] + word[swap] + word.slice(swap + 2)],
  ].filter(([, value]) => value !== word)
}

export function generateQueries(companies) {
  const aliases = new Map()
  const bases = new Map()
  const addTo = (map, key, id) => map.set(key, new Set([...(map.get(key) ?? []), id]))
  for (const company of companies) {
    for (const name of [company.name, company.old_name].filter(Boolean)) {
      const normalized = normalizeCompanyName(name)
      addTo(aliases, normalized, company.company_number)
      addTo(bases, withoutLegalSuffix(normalized), company.company_number)
    }
  }
  const queries = []
  const add = (category, query, expected, group, extra = {}) => queries.push({
    category, query, expected: [...expected], group, split: splitFor(group), ...extra,
  })
  for (const company of companies) {
    const group = withoutLegalSuffix(normalizeCompanyName(company.name))
    add('exact-cin', company.company_number, [company.company_number], group)
    for (const [, query] of errors(company.company_number)) {
      const exact = companies.filter((item) => item.company_number === query)
      const expected = exact.length ? exact : companies.filter((item) => oneEditApart(query, item.company_number))
      add(exact.length ? 'cin-collision' : 'cin-typo', query, expected.map((item) => item.company_number), group)
    }
    for (const field of ['name', 'old_name']) {
      if (!company[field]) continue
      const name = normalizeCompanyName(company[field])
      const base = withoutLegalSuffix(name)
      add(field === 'name' ? 'current-name' : 'former-name', company[field], aliases.get(name), base)
    }
  }
  for (const [base, ids] of bases) {
    const words = base.split(' ')
    add('suffix-free', base, ids, base)
    // Abbreviations apply to actual aliases, preserving their legal form.
    for (const [alias, aliasIds] of aliases) {
      if (withoutLegalSuffix(alias) === base) {
        add('abbreviation', alias.replace(/\bprivate\b/g, 'pvt.').replace(/\blimited\b/g, 'ltd.'), aliasIds, base)
      }
    }
    const partial = words.slice(0, 2).join(' ')
    const partialIds = new Set([...bases].filter(([name]) => name.startsWith(partial)).flatMap(([, values]) => [...values]))
    add('partial-name', partial, partialIds, base)
    const reversed = [...words].reverse().join(' ')
    const reorderedIds = new Set([...bases].filter(([name]) => words.every((word) => name.split(' ').includes(word))).flatMap(([, values]) => [...values]))
    add('reordered', reversed, reorderedIds, base)
    for (let i = 0; i < words.length; i++) {
      if (words[i].length < 3) continue
      for (const [kind, changed] of errors(words[i])) {
        const copy = [...words]
        copy[i] = changed
        add('name-typo', copy.join(' '), ids, base, { kind })
      }
    }
    if (words.length >= 2) {
      const copy = [...words]
      copy[0] = errors(copy[0])[1][1]
      copy[1] = errors(copy[1])[1][1]
      add('multi-word-typo', copy.join(' '), ids, base)
    }
    add('no-match', words[0] + ' qzxvbnm', [], base)
  }
  for (const query of ['qzxvbnm', 'unrelated quantum corporation', '!!!', 'a', '12', 'private limited', 'x'.repeat(300)]) {
    add('no-match', query, [], query)
  }
  add('empty', '', companies.map((company) => company.company_number), 'empty-query')

  // Merge generated typo labels when several name groups produce the same query.
  // Cross-split typo collisions are excluded from tuning to avoid group leakage.
  const typoLabels = new Map()
  for (const item of queries.filter((item) => item.category.includes('word-typo') || item.category === 'name-typo')) {
    const previous = typoLabels.get(item.query) ?? { ids: new Set(), splits: new Set() }
    item.expected.forEach((id) => previous.ids.add(id))
    previous.splits.add(item.split)
    typoLabels.set(item.query, previous)
  }
  for (const item of queries.filter((item) => item.category.includes('word-typo') || item.category === 'name-typo')) {
    const labels = typoLabels.get(item.query)
    item.expected = [...labels.ids]
    if (labels.splits.size > 1) item.split = 'held-out'
    const exact = aliases.get(item.query) ?? bases.get(item.query)
    if (exact) {
      item.category = 'name-collision'
      item.expected = [...exact]
    }
  }
  return queries
}
