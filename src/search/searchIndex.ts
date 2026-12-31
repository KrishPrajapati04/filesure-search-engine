import type { Company } from '../types/company.ts'
import Fuse from 'fuse.js'
import { normalizeCompanyName, normalizeCompanyNumber, withoutLegalSuffix } from './normalize.ts'

export type NameField = 'name' | 'old_name'

export interface IndexedName {
  field: NameField
  normalized: string
  withoutSuffix: string
  tokens: readonly string[]
}

export interface IndexedCompany {
  company: Company
  number: string
  names: readonly IndexedName[]
}

export interface SearchIndex {
  entries: readonly IndexedCompany[]
  byNumber: ReadonlyMap<string, IndexedCompany>
  fuzzyNames: Fuse<FuzzyName>
  fuzzyThreshold: number
}

export interface FuzzyName {
  entry: IndexedCompany
  field: NameField
  value: string
}

// A conservative starting point; tune with the dedicated search evaluation set.
export const FUZZY_NAME_THRESHOLD = 0.28

export function compareIndexedCompanies(a: IndexedCompany, b: IndexedCompany): number {
  const first = a.names[0].normalized
  const second = b.names[0].normalized
  if (first !== second) return first < second ? -1 : 1
  return a.number < b.number ? -1 : a.number > b.number ? 1 : 0
}

function indexName(value: string, field: NameField): IndexedName {
  const normalized = normalizeCompanyName(value)
  const withoutSuffix = withoutLegalSuffix(normalized)
  return { field, normalized, withoutSuffix, tokens: withoutSuffix.split(' ').filter(Boolean) }
}

export function buildSearchIndex(companies: readonly Company[], fuzzyThreshold = FUZZY_NAME_THRESHOLD): SearchIndex {
  if (!Number.isFinite(fuzzyThreshold) || fuzzyThreshold < 0 || fuzzyThreshold > 1) {
    throw new Error('Fuzzy threshold must be between 0 and 1')
  }
  const byNumber = new Map<string, IndexedCompany>()
  const entries = companies.map((company) => {
    const number = normalizeCompanyNumber(company.company_number)
    if (byNumber.has(number)) throw new Error(`Duplicate company number in search index: ${number}`)
    const names = [indexName(company.name, 'name')]
    if (company.old_name.trim()) names.push(indexName(company.old_name, 'old_name'))
    const entry = { company, number, names }
    byNumber.set(number, entry)
    return entry
  })

  entries.sort(compareIndexedCompanies)
  const fuzzyNames = new Fuse<FuzzyName>(
    entries.flatMap((entry) => entry.names
      .filter((name) => name.withoutSuffix)
      .map((name) => ({ entry, field: name.field, value: name.withoutSuffix }))),
    {
      keys: ['value'],
      includeScore: true,
      threshold: fuzzyThreshold,
      ignoreLocation: true,
      ignoreFieldNorm: true,
      minMatchCharLength: 3,
    },
  )
  return { entries, byNumber, fuzzyNames, fuzzyThreshold }
}
