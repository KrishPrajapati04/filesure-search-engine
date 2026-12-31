export const DEFAULT_PAGE_SIZE = 10

export function paginateResults<T>(results: readonly T[], requestedPage = 1, pageSize = DEFAULT_PAGE_SIZE) {
  if (!Number.isSafeInteger(pageSize) || pageSize < 1) throw new Error('Page size must be a positive safe integer')
  const totalResults = results.length
  const totalPages = Math.ceil(totalResults / pageSize)
  const page = Number.isFinite(requestedPage) ? Math.trunc(requestedPage) : 1
  // Page zero denotes an empty result set, with both navigation actions disabled.
  const currentPage = totalPages === 0 ? 0 : Math.min(totalPages, Math.max(1, page))
  return {
    totalResults,
    totalPages,
    currentPage,
    pageSize,
    visibleResults: currentPage === 0 ? [] : results.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    hasPreviousPage: currentPage > 1,
    hasNextPage: currentPage > 0 && currentPage < totalPages,
  }
}
