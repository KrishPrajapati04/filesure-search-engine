import type { Company } from '../types/company.ts'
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
}

function indexName(value: string, field: NameField): IndexedName {
  const normalized = normalizeCompanyName(value)
  const withoutSuffix = withoutLegalSuffix(normalized)
  return { field, normalized, withoutSuffix, tokens: withoutSuffix.split(' ').filter(Boolean) }
}

export function buildSearchIndex(companies: readonly Company[]): SearchIndex {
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

  entries.sort((a, b) => {
    const first = a.names[0].normalized
    const second = b.names[0].normalized
    if (first !== second) return first < second ? -1 : 1
    return a.number < b.number ? -1 : a.number > b.number ? 1 : 0
  })
  return { entries, byNumber }
}
