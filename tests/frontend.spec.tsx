import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import companiesJson from '../src/data/companies.json'
import type { Company } from '../src/types/company.ts'
import { CompanySearch } from '../src/components/CompanySearch.tsx'
import { Pagination } from '../src/components/Pagination.tsx'

const companies = companiesJson as Company[]
beforeAll(() => {
  HTMLElement.prototype.hasPointerCapture ??= () => false
  HTMLElement.prototype.setPointerCapture ??= () => {}
  HTMLElement.prototype.releasePointerCapture ??= () => {}
  HTMLElement.prototype.scrollIntoView ??= () => {}
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
function setup() { render(<CompanySearch companies={companies} />); return userEvent.setup() }
function search(query: string) { fireEvent.change(screen.getByRole('searchbox'), { target: { value: query } }) }
async function selectFilter(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: label }))
  await user.click(screen.getByRole('option', { name: option }))
}

describe('company directory', () => {
  it('uses FilePick branding and a reusable sample-data footer', () => {
    setup()
    const header = screen.getByRole('banner')
    expect(header.textContent).toContain('FilePick')
    expect(header.textContent).toContain('Company directory')
    expect(header.textContent).not.toContain('Sample data')
    expect(header.querySelector('.brand-mark[aria-hidden="true"] svg')).toBeTruthy()
    const footer = screen.getByRole('contentinfo')
    expect(footer.textContent).toContain('FilePick')
    expect(footer.textContent).toContain('Company directory')
    expect(footer.textContent).toContain('Built by Krish Prajapati')
    expect(footer.textContent).toContain('Not a live registry')
    const github = within(footer).getByRole('link', { name: /FilePick project on GitHub/ })
    const linkedin = within(footer).getByRole('link', { name: /Krish Prajapati on LinkedIn/ })
    expect(github.getAttribute('href')).toBe('https://github.com/KrishPrajapati04/filesure-search-engine')
    expect(linkedin.getAttribute('href')).toBe('https://www.linkedin.com/in/krish-prajapati-407a69284/')
    for (const link of [github, linkedin]) {
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toBe('noopener noreferrer')
      expect(link.getAttribute('aria-label')).toContain('opens in a new tab')
    }
    search('f')
    expect(screen.queryByRole('heading', { name: /0 companies/ })).toBeNull()
    expect(screen.getByRole('contentinfo')).toBe(footer)
  })
  it('offers neutral incomplete feedback and finds filtered Falconry records', async () => {
    const user = setup()
    search('f')
    expect(screen.getByRole('searchbox').getAttribute('aria-invalid')).toBe('false')
    expect(screen.getAllByText('Enter one more character to search company names.').length).toBeGreaterThan(0)
    expect(screen.queryByRole('heading', { name: /0 companies/ })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Try a more specific search' })).toBeNull()
    search('fa')
    await selectFilter(user, 'State', 'Telangana')
    await selectFilter(user, 'Company status', 'Strike Off')
    expect(screen.getByRole('heading', { name: 'Falconry Steels Limited' })).toBeTruthy()
  })
  it('shows sample records, searches by CIN, and runs example queries', async () => {
    const user = setup()
    expect(screen.getAllByRole('article')).toHaveLength(10)
    await user.click(screen.getByRole('button', { name: /Search by CIN/ }))
    expect(screen.getAllByRole('article')).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe(companies[0].name)
    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(screen.getAllByRole('article')).toHaveLength(10)
    expect(document.activeElement).toBe(screen.getByRole('searchbox'))
  })
  it('keeps each company status readable as a text-only semantic badge', async () => {
    const user = setup()
    const classes = { Active: 'active', Amalgamated: 'amalgamated', 'Strike Off': 'strike-off', 'Under Liquidation': 'liquidation' }
    for (const [status, className] of Object.entries(classes)) {
      await selectFilter(user, 'Company status', status)
      const badge = screen.getAllByRole('article')[0].querySelector('.status-badge')
      expect(badge?.textContent).toBe(status)
      expect(badge?.classList.contains(className)).toBe(true)
      expect(badge?.querySelector('svg')).toBeNull()
    }
  })
  it('explains former-name and approximate CIN matches', () => {
    setup()
    const former = companies.find((company) => company.old_name === 'Everline Foods Pvt Ltd')!
    search(former.old_name)
    expect(screen.getAllByText('Matched former name').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('heading', { name: former.name }).length).toBeGreaterThan(0)
    const cin = companies[0].company_number
    search(cin.slice(0, 10) + '9' + cin.slice(11))
    expect(screen.getAllByText(/Possible CIN match/).length).toBeGreaterThan(0)
  })
  it('applies combined filters and preserves selections when clearing search', async () => {
    const user = setup()
    const selectedState = companies.find((company) => company.name.includes('Trading') && company.status === 'Active')!.state
    search('trading')
    await selectFilter(user, 'State', selectedState)
    await selectFilter(user, 'Company status', 'Active')
    for (const article of screen.getAllByRole('article')) {
      expect(within(article).getByText(selectedState)).toBeTruthy()
      expect(within(article).getByText('Active')).toBeTruthy()
    }
    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(screen.getByRole('combobox', { name: 'State' }).textContent).toContain(selectedState)
    expect(screen.getByRole('combobox', { name: 'Company status' }).textContent).toContain('Active')
    search('trading')
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('trading')
    expect(screen.getByRole('combobox', { name: 'State' }).textContent).toContain('All states')
  })
  it('supports keyboard typeahead, Escape and focus restoration', async () => {
    const user = setup()
    const state = screen.getByRole('combobox', { name: 'State' })
    state.focus()
    await user.keyboard('{Enter}')
    expect(state.getAttribute('data-state')).toBe('open')
    await user.keyboard('Telangana')
    expect(screen.getByRole('option', { name: 'Telangana' }).hasAttribute('data-highlighted')).toBe(true)
    await user.keyboard('{Escape}')
    expect(state.getAttribute('data-state')).toBe('closed')
    expect(document.activeElement).toBe(state)
    await user.click(state)
    await user.keyboard('Telangana{Enter}')
    expect(state.textContent).toContain('Telangana')
    expect(document.activeElement).toBe(state)
  })
  it('paginates accurately and resets pages on searching', async () => {
    const user = setup()
    expect((screen.getByRole('button', { name: 'Previous page' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Page 1, current page' }).getAttribute('aria-current')).toBe('page')
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(screen.getByText('Showing 11–20 of 600')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Page 2, current page' }).getAttribute('aria-current')).toBe('page')
    await user.type(screen.getByRole('spinbutton', { name: 'Page' }), '60{Enter}')
    expect(screen.getByText('Showing 591–600 of 600')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Next page' }) as HTMLButtonElement).disabled).toBe(true)
    search('trading')
    expect(screen.getByRole('button', { name: 'Page 1, current page' }).getAttribute('aria-current')).toBe('page')
    await user.click(screen.getByRole('button', { name: 'Go to page 2' }))
    expect(screen.getByRole('button', { name: 'Page 2, current page' }).getAttribute('aria-current')).toBe('page')
  })
  it('shows first, last, neighbouring pages and gaps for large result sets', async () => {
    const onPageChange = vi.fn()
    const user = userEvent.setup()
    render(<Pagination currentPage={30} totalPages={60} onPageChange={onPageChange} />)
    for (const page of [1, 29, 31, 60]) expect(screen.getByRole('button', { name: `Go to page ${page}` })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Page 30, current page' }).getAttribute('aria-current')).toBe('page')
    expect(document.querySelectorAll('.page-ellipsis')).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Go to page 60' }))
    expect(onPageChange).toHaveBeenCalledWith(60)
  })
  it('validates the numeric page jump and supports Enter and Go', async () => {
    const onPageChange = vi.fn()
    const user = userEvent.setup()
    render(<Pagination currentPage={4} totalPages={60} onPageChange={onPageChange} />)
    const input = screen.getByRole('spinbutton', { name: 'Page' }) as HTMLInputElement
    expect(input.getAttribute('min')).toBe('1')
    expect(input.getAttribute('max')).toBe('60')
    for (const value of ['', '0', '61', '1.5']) {
      fireEvent.change(input, { target: { value } })
      await user.click(screen.getByRole('button', { name: 'Go to entered page' }))
      expect(screen.getByRole('alert').textContent).toBe('Enter a page from 1 to 60.')
      expect(input.getAttribute('aria-invalid')).toBe('true')
      expect(onPageChange).not.toHaveBeenCalled()
    }
    await user.clear(input)
    await user.type(input, '42')
    expect(screen.queryByRole('alert')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Go to entered page' }))
    expect(onPageChange).toHaveBeenLastCalledWith(42)
    await user.type(input, '60{Enter}')
    expect(onPageChange).toHaveBeenLastCalledWith(60)
    expect(input.value).toBe('')
  })
  it('hides pagination when results fit on one page', () => {
    render(<Pagination currentPage={1} totalPages={1} onPageChange={vi.fn()} />)
    expect(screen.queryByRole('navigation', { name: 'Results pagination' })).toBeNull()
  })
  it('keeps pagination compact at mobile width', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
    render(<Pagination currentPage={30} totalPages={60} onPageChange={vi.fn()} />)
    for (const page of [1, 29, 60]) expect(screen.getByRole('button', { name: `Go to page ${page}` })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Go to page 31' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Page 30, current page' })).toBeTruthy()
  })
  it('scrolls to results on explicit page navigation and respects reduced motion', async () => {
    let reducedMotion = false
    vi.stubGlobal('matchMedia', vi.fn((query: string) => ({ matches: query.includes('reduce') && reducedMotion, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
    const user = setup()
    const heading = screen.getByRole('heading', { level: 2 })
    const scrollIntoView = vi.fn()
    Object.defineProperty(heading, 'scrollIntoView', { configurable: true, value: scrollIntoView })
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: 'start', behavior: 'smooth' })
    expect(document.activeElement).toBe(heading)
    reducedMotion = true
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: 'start', behavior: 'auto' })
  })
  it('handles invalid, overlong, no-match, and filtered-empty states', async () => {
    const user = setup()
    for (const query of ['!!!', 'Private Limited', 'x'.repeat(300)]) {
      search(query)
      expect(screen.getByRole('heading', { name: 'Try a more specific search' })).toBeTruthy()
      expect(screen.getByRole('searchbox').getAttribute('aria-invalid')).toBe('true')
      expect(screen.queryByRole('navigation', { name: 'Results pagination' })).toBeNull()
    }
    search('qzxvbnm')
    expect(screen.getByRole('heading', { name: 'No companies found' })).toBeTruthy()
    search(companies[0].company_number)
    await selectFilter(user, 'State', 'Maharashtra')
    expect(screen.getByRole('heading', { name: 'No companies match these filters' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Show unfiltered results' }))
    expect(screen.getAllByRole('article')).toHaveLength(1)
  })
  it('copies CINs with feedback and handles clipboard failure', async () => {
    const user = setup()
    search(companies[0].company_number)
    const copy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    await user.click(screen.getByRole('button', { name: `Copy CIN ${companies[0].company_number}` }))
    expect(copy).toHaveBeenCalledWith(companies[0].company_number)
    expect(screen.getByText('Copied')).toBeTruthy()
    copy.mockRejectedValue(new Error('Clipboard unavailable'))
    await user.click(screen.getByRole('button', { name: `Copy CIN ${companies[0].company_number}` }))
    expect(screen.getByText(/Copy unavailable/)).toBeTruthy()
  })
})
