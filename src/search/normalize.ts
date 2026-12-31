/** Search-only canonical form; registered names are never changed. */
export function normalizeCompanyName(value: string): string {
  return value
    .toLowerCase()
    .replace(/\bpvt\b/g, 'private')
    .replace(/\bltd\b/g, 'limited')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

export function withoutLegalSuffix(normalizedName: string): string {
  return normalizedName.replace(/(?: private limited| limited)+$/, '').trim()
}

export function normalizeCompanyNumber(value: string): string {
  return value.toUpperCase().replace(/[\s-]+/g, '')
}
