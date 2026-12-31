import type { IndexedCompany, SearchIndex } from './searchIndex.ts'
import { normalizeCompanyNumber } from './normalize.ts'
import { oneEditApart } from './oneEditApart.ts'

export type NumberMatch = {
  entry: IndexedCompany
  matchType: 'exact-company-number' | 'company-number-prefix' | 'approximate-company-number'
}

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
  return /^\d+$/.test(value) || /^[LU]\d/.test(value) || isPlausibleNearCin(value)
}

export function isPlausibleNearCin(value: string): boolean {
  if (value.length < 20 || value.length > 22 || !/^[A-Z0-9]+$/.test(value)) return false
  const digits = value.replace(/\D/g, '').length
  return digits >= 14 && value.length - digits >= 5
}

export function searchCompanyNumbers(index: SearchIndex, query: string): NumberMatch[] {
  const number = normalizeCompanyNumber(query)
  const exact = index.byNumber.get(number)
  if (exact) return [{ entry: exact, matchType: 'exact-company-number' }]
  const prefix = isValidCinPrefix(number) && number.length < cinShape.length
    ? index.entries.filter((entry) => entry.number.startsWith(number)) : []
  const results: NumberMatch[] = prefix.map((entry) => ({ entry, matchType: 'company-number-prefix' }))
  if (!isPlausibleNearCin(number)) return results
  const matched = new Set(prefix.map((entry) => entry.number))
  for (const entry of index.entries) {
    if (!matched.has(entry.number) && oneEditApart(number, entry.number)) {
      results.push({ entry, matchType: 'approximate-company-number' })
    }
  }
  return results
}
