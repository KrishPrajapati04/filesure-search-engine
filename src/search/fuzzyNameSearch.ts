import { compareIndexedCompanies, type FuzzyName, type IndexedCompany, type SearchIndex } from './searchIndex.ts'
import { oneEditApart } from './oneEditApart.ts'

export interface FuzzyNameMatch {
  entry: IndexedCompany
  field: FuzzyName['field']
  score: number
  extraTokens: number
}

export function searchFuzzyNames(index: SearchIndex, query: string): FuzzyNameMatch[] {
  const best = new Map<string, FuzzyNameMatch>()
  const queryTokens = query.split(' ')
  for (const { item, score } of index.fuzzyNames.search(query)) {
    if (score === undefined || score > index.fuzzyThreshold) continue
    const candidateTokens = item.value.split(' ')
    if (!queryTokens.every((token) => candidateTokens.some((candidate) =>
      candidate === token || ((token.length >= 4 ||
        (token.length === 3 && candidate.length === 4 && queryTokens.length >= 2)) &&
        oneEditApart(token, candidate))))) continue
    const extraTokens = Math.max(0, candidateTokens.length - queryTokens.length)
    const previous = best.get(item.entry.number)
    if (!previous || score < previous.score || (score === previous.score &&
      (extraTokens < previous.extraTokens || (extraTokens === previous.extraTokens && item.field === 'name')))) {
      best.set(item.entry.number, { entry: item.entry, field: item.field, score, extraTokens })
    }
  }
  return [...best.values()].sort((a, b) =>
    a.score - b.score || a.extraTokens - b.extraTokens ||
    (a.field === b.field ? 0 : a.field === 'name' ? -1 : 1) ||
    compareIndexedCompanies(a.entry, b.entry))
}
