import { compareIndexedCompanies, FUZZY_NAME_THRESHOLD, type FuzzyName, type IndexedCompany, type SearchIndex } from './searchIndex.ts'
import { oneEditApart } from './oneEditApart.ts'

export interface FuzzyNameMatch {
  entry: IndexedCompany
  field: FuzzyName['field']
  score: number
}

export function searchFuzzyNames(index: SearchIndex, query: string): FuzzyNameMatch[] {
  const best = new Map<string, FuzzyNameMatch>()
  const queryTokens = query.split(' ')
  for (const { item, score } of index.fuzzyNames.search(query)) {
    if (score === undefined || score > FUZZY_NAME_THRESHOLD) continue
    const candidateTokens = item.value.split(' ')
    if (!queryTokens.every((token) => candidateTokens.some((candidate) =>
      candidate === token || (token.length >= 4 && oneEditApart(token, candidate))))) continue
    const previous = best.get(item.entry.number)
    if (!previous || score < previous.score || (score === previous.score && item.field === 'name')) {
      best.set(item.entry.number, { entry: item.entry, field: item.field, score })
    }
  }
  return [...best.values()].sort((a, b) =>
    a.score - b.score || (a.field === b.field ? 0 : a.field === 'name' ? -1 : 1) ||
    compareIndexedCompanies(a.entry, b.entry))
}
