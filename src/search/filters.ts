import type { Company, CompanyStatus } from '../types/company.ts'
import type { SearchResult } from './searchEngine.ts'

export interface CompanyFilters {
  state: string
  status: CompanyStatus | ''
}

/** Empty selections mean all values; filtering keeps the engine's ordering. */
export function filterResults(results: readonly SearchResult[], filters: CompanyFilters): SearchResult[] {
  return results.filter(({ company }) =>
    (!filters.state || company.state === filters.state) &&
    (!filters.status || company.status === filters.status))
}

export function getFilterOptions(companies: readonly Company[]) {
  return {
    states: [...new Set(companies.map((company) => company.state))].sort(),
    statuses: [...new Set(companies.map((company) => company.status))].sort(),
  }
}
