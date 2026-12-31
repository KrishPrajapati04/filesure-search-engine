import type { IndexedCompany, SearchIndex } from './searchIndex.ts'
import { normalizeCompanyNumber } from './normalize.ts'

export type NumberMatch = { entry: IndexedCompany; matchType: 'exact-company-number' | 'company-number-prefix' }

const cinShape = 'LDDDDDLLDDDDLLLDDDDDD'

/** CIN prefixes must start with L/U, then follow the positional CIN shape. */
export function isValidCinPrefix(value: string): boolean {
  if (value.length < 6 || value.length > cinShape.length || !/^[LU]/.test(value)) return false
  for (let i = 1; i < value.length; i++) {
    if (cinShape[i] === 'D' ? !/\d/.test(value[i]) : !/[A-Z]/.test(value[i])) return false
  }
  return true
}

export function isIdentifierLike(value: string): boolean {
  return /^\d+$/.test(value) || /^[LU]\d/.test(value)
}

export function searchCompanyNumbers(index: SearchIndex, query: string): NumberMatch[] {
  const number = normalizeCompanyNumber(query)
  if (!isValidCinPrefix(number)) return []
  const exact = index.byNumber.get(number)
  if (exact) return [{ entry: exact, matchType: 'exact-company-number' }]
  if (number.length === cinShape.length) return []
  return index.entries
    .filter((entry) => entry.number.startsWith(number))
    .map((entry) => ({ entry, matchType: 'company-number-prefix' }))
}
