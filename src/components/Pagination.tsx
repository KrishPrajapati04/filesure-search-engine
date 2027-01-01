import { type FormEvent, useEffect, useState } from 'react'
import { Icon } from './Icon.tsx'

interface PaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
}

function visiblePages(currentPage: number, totalPages: number, compact: boolean): (number | 'ellipsis')[] {
  const pages = new Set<number>([1, totalPages, currentPage])
  if (totalPages <= (compact ? 5 : 7)) {
    for (let page = 1; page <= totalPages; page++) pages.add(page)
  } else {
    const radius = compact ? 0 : 1
    for (let page = Math.max(2, currentPage - radius); page <= Math.min(totalPages - 1, currentPage + radius); page++) {
      pages.add(page)
    }
    if (compact) {
      pages.add(currentPage <= 2 ? currentPage + 1 : currentPage - 1)
    } else {
      if (currentPage === 1) pages.add(2)
      if (currentPage === totalPages) pages.add(totalPages - 1)
    }
  }

  const sorted = [...pages].sort((a, b) => a - b)
  const items: (number | 'ellipsis')[] = []
  let previous = 0
  for (const page of sorted) {
    if (previous && page - previous > 1) items.push('ellipsis')
    items.push(page)
    previous = page
  }
  return items
}

export function Pagination({ currentPage, totalPages, onPageChange }: PaginationProps) {
  const [jumpPage, setJumpPage] = useState('')
  const [jumpError, setJumpError] = useState('')
  const [compact, setCompact] = useState(() =>
    typeof window !== 'undefined' && (window.matchMedia?.('(max-width: 520px)').matches ?? false))

  useEffect(() => {
    const media = window.matchMedia?.('(max-width: 520px)')
    if (!media) return
    const update = () => setCompact(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  if (totalPages <= 1) return null

  function changePage(page: number) {
    setJumpError('')
    setJumpPage('')
    onPageChange(page)
  }

  function jump(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = jumpPage.trim()
    const page = Number(value)
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(page) || page < 1 || page > totalPages) {
      setJumpError(`Enter a page from 1 to ${totalPages}.`)
      return
    }
    changePage(page)
  }

  return <nav className="pagination" aria-label="Results pagination">
    <div className="pagination-pages">
      <button className="page-button page-arrow" type="button" aria-label="Previous page" disabled={currentPage <= 1} onClick={() => changePage(currentPage - 1)}><Icon name="left" /></button>
      {visiblePages(currentPage, totalPages, compact).map((page, index) => page === 'ellipsis'
        ? <span className="page-ellipsis" aria-hidden="true" key={`ellipsis-${index}`}>…</span>
        : <button className={`page-button${page === currentPage ? ' is-current' : ''}`} type="button" key={page} aria-label={page === currentPage ? `Page ${page}, current page` : `Go to page ${page}`} aria-current={page === currentPage ? 'page' : undefined} onClick={() => changePage(page)}>{page}</button>)}
      <button className="page-button page-arrow" type="button" aria-label="Next page" disabled={currentPage >= totalPages} onClick={() => changePage(currentPage + 1)}><Icon name="right" /></button>
    </div>
    {totalPages > 10 && <form className="page-jump" onSubmit={jump} noValidate>
      <div className="page-jump-controls"><label htmlFor="result-page">Page</label>
        <input id="result-page" type="number" inputMode="numeric" min="1" max={totalPages} step="1" value={jumpPage} onChange={(event) => { setJumpPage(event.target.value); setJumpError('') }} aria-invalid={Boolean(jumpError)} aria-describedby={jumpError ? 'page-jump-error' : undefined} />
        <button type="submit" aria-label="Go to entered page">Go</button>
      </div>
      {jumpError && <span className="page-jump-error" id="page-jump-error" role="alert">{jumpError}</span>}
    </form>}
  </nav>
}
