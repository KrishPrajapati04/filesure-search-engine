import type { Company } from '../types/company.ts'
import { isIdentifierLike, searchCompanyNumbers } from './companyNumberSearch.ts'
import { normalizeCompanyName, normalizeCompanyNumber, withoutLegalSuffix } from './normalize.ts'
import { buildSearchIndex, type IndexedName, type NameField, type SearchIndex } from './searchIndex.ts'

export type MatchType =
  | 'all'
  | 'exact-company-number'
  | 'company-number-prefix'
  | 'exact-name'
  | 'exact-name-without-suffix'
  | 'prefix'
  | 'phrase'
  | 'tokens'

export interface SearchResult {
  company: Company
  matchType: MatchType
  matchedField: 'company_number' | NameField | null
}

const legalTokens = new Set(['private', 'limited'])
const maxQueryLength = 256

type NameMatch = { rank: number; matchType: MatchType; matchedField: NameField }

function matchName(name: IndexedName, query: string, tokens: readonly string[]): NameMatch | null {
  if (name.normalized === query) return { rank: 0, matchType: 'exact-name', matchedField: name.field }
  if (name.withoutSuffix === query) return { rank: 1, matchType: 'exact-name-without-suffix', matchedField: name.field }

  for (const candidate of [name.normalized, name.withoutSuffix]) {
    if (candidate.startsWith(query)) return { rank: 2, matchType: 'prefix', matchedField: name.field }
    if (candidate.includes(` ${query}`)) return { rank: 3, matchType: 'phrase', matchedField: name.field }
  }

  if (tokens.length >= 2 && tokens.every((token) => name.tokens.includes(token))) {
    return { rank: 4, matchType: 'tokens', matchedField: name.field }
  }
  return null
}

export function searchCompanies(index: SearchIndex, rawQuery: string): SearchResult[] {
  const query = rawQuery.trim()
  if (!query) {
    return index.entries.map(({ company }) => ({ company, matchType: 'all', matchedField: null }))
  }
  if (query.length > maxQueryLength) return []

  const normalizedNumber = normalizeCompanyNumber(query)
  if (isIdentifierLike(normalizedNumber)) {
    return searchCompanyNumbers(index, query).map(({ entry, matchType }) => ({
      company: entry.company,
      matchType,
      matchedField: 'company_number',
    }))
  }

  const normalizedName = normalizeCompanyName(query)
  const nameWithoutSuffix = withoutLegalSuffix(normalizedName)
  const meaningfulTokens = nameWithoutSuffix.split(' ').filter((token) => token && !legalTokens.has(token))
  if (normalizedName.length < 3 || meaningfulTokens.length === 0) return []

  const matches: { result: SearchResult; rank: number; fieldRank: number }[] = []
  for (const entry of index.entries) {
    let best: NameMatch | null = null
    for (const name of entry.names) {
      const match = matchName(name, normalizedName, meaningfulTokens)
      if (match && (!best || match.rank < best.rank ||
        (match.rank === best.rank && match.matchedField === 'name' && best.matchedField === 'old_name'))) {
        best = match
      }
    }
    if (best) {
      matches.push({
        result: { company: entry.company, matchType: best.matchType, matchedField: best.matchedField },
        rank: best.rank,
        fieldRank: best.matchedField === 'name' ? 0 : 1,
      })
    }
  }

  // Entries are already sorted by registered name and CIN, which breaks remaining ties.
  matches.sort((a, b) => a.rank - b.rank || a.fieldRank - b.fieldRank)
  return matches.map(({ result }) => result)
}

export function createSearchEngine(companies: readonly Company[]) {
  const index = buildSearchIndex(companies)
  return { index, search: (query: string) => searchCompanies(index, query) }
}
