import type { Company } from '../types/company.ts'
import { isIdentifierLike, isPlausibleNearCin, isValidCinPrefix, searchCompanyNumbers } from './companyNumberSearch.ts'
import { searchFuzzyNames } from './fuzzyNameSearch.ts'
import { normalizeCompanyName, normalizeCompanyNumber, withoutLegalSuffix } from './normalize.ts'
import { buildSearchIndex, type IndexedName, type NameField, type SearchIndex } from './searchIndex.ts'

export type MatchType =
  | 'all'
  | 'exact-company-number'
  | 'company-number-prefix'
  | 'approximate-company-number'
  | 'exact-name'
  | 'exact-name-without-suffix'
  | 'prefix'
  | 'phrase'
  | 'tokens'
  | 'fuzzy-name'

export interface SearchResult {
  company: Company
  matchType: MatchType
  matchedField: 'company_number' | NameField | null
  /** Fuse score (0 is best), present only for fuzzy name matches. */
  score?: number
}

const legalTokens = new Set(['private', 'limited'])
const maxQueryLength = 256

export type SearchInput =
  | { kind: 'empty' | 'invalid' | 'incomplete' }
  | { kind: 'number'; query: string }
  | { kind: 'name'; normalizedName: string; nameWithoutSuffix: string; meaningfulTokens: string[] }

/** Shared input rules for the search engine and application state. */
export function classifySearchInput(rawQuery: string): SearchInput {
  const query = rawQuery.trim()
  if (!query) return { kind: 'empty' }
  if (query.length > maxQueryLength) return { kind: 'invalid' }
  const number = normalizeCompanyNumber(query)
  if (isIdentifierLike(number)) {
    return isValidCinPrefix(number) || isPlausibleNearCin(number)
      ? { kind: 'number', query } : { kind: 'invalid' }
  }
  const normalizedName = normalizeCompanyName(query)
  const nameWithoutSuffix = withoutLegalSuffix(normalizedName)
  const meaningfulTokens = nameWithoutSuffix.split(' ').filter((token) => token && !legalTokens.has(token))
  if (meaningfulTokens.length === 0) return { kind: 'invalid' }
  if (normalizedName.length === 1) return { kind: 'incomplete' }
  return { kind: 'name', normalizedName, nameWithoutSuffix, meaningfulTokens }
}

type NameMatch = { rank: number; matchType: MatchType; matchedField: NameField }

function matchName(name: IndexedName, query: string, tokens: readonly string[]): NameMatch | null {
  if (query.length === 2) {
    return name.tokens.some((token) => !legalTokens.has(token) && token.startsWith(query))
      ? { rank: 2, matchType: 'prefix', matchedField: name.field } : null
  }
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
  const input = classifySearchInput(rawQuery)
  if (input.kind === 'empty') {
    return index.entries.map(({ company }) => ({ company, matchType: 'all', matchedField: null }))
  }
  if (input.kind === 'invalid') return []
  if (input.kind === 'number') {
    return searchCompanyNumbers(index, input.query).map(({ entry, matchType }) => ({
      company: entry.company,
      matchType,
      matchedField: 'company_number',
    }))
  }

  if (input.kind !== 'name') return []
  const { normalizedName, nameWithoutSuffix, meaningfulTokens } = input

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
  const results = matches.map(({ result }) => result)
  if (meaningfulTokens.join('').length < 5 || !meaningfulTokens.some((token) => token.length >= 4)) {
    return results
  }
  const found = new Set(results.map((result) => result.company.company_number))
  for (const match of searchFuzzyNames(index, nameWithoutSuffix)) {
    if (found.has(match.entry.company.company_number)) continue
    found.add(match.entry.company.company_number)
    results.push({
      company: match.entry.company,
      matchType: 'fuzzy-name',
      matchedField: match.field,
      score: match.score,
    })
  }
  return results
}

export function createSearchEngine(companies: readonly Company[]) {
  const index = buildSearchIndex(companies)
  return { index, search: (query: string) => searchCompanies(index, query) }
}
