import { useEffect, useState } from 'react'
import type { SearchResult } from '../search/searchEngine.ts'
import { Icon } from './Icon.tsx'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const date = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
const statusClasses = { Active: 'active', Amalgamated: 'amalgamated', 'Strike Off': 'strike-off', 'Under Liquidation': 'liquidation' } as const

export function CompanyCard({ result }: { result: SearchResult }) {
  const { company, matchedField, matchType } = result
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  useEffect(() => {
    if (copyState === 'idle') return
    const timer = setTimeout(() => setCopyState('idle'), 2500)
    return () => clearTimeout(timer)
  }, [copyState])
  async function copyCin() {
    try { await navigator.clipboard.writeText(company.company_number); setCopyState('copied') }
    catch { setCopyState('failed') }
  }
  return <article className="company-card" aria-labelledby={`company-${company.company_number}`}>
    <div className="company-topline"><h3 id={`company-${company.company_number}`}>{company.name}</h3>
      <span className={`status-badge ${statusClasses[company.status]}`}>{company.status}</span></div>
    <div className="cin-line"><span className="cin-label">CIN</span><code>{company.company_number}</code>
      <button type="button" className={`copy-button ${copyState === 'copied' ? 'copied' : ''}`} onClick={copyCin} aria-label={`Copy CIN ${company.company_number}`}><Icon name={copyState === 'copied' ? 'check' : 'copy'} /><span>{copyState === 'copied' ? 'Copied' : 'Copy'}</span></button>
      <span className="sr-only" role="status">{copyState === 'copied' ? 'CIN copied to clipboard.' : ''}</span></div>
    {copyState === 'failed' && <p className="copy-error" role="status">Copy unavailable. Select the CIN above to copy it manually.</p>}
    {(company.old_name || matchType === 'approximate-company-number' || matchType === 'fuzzy-name') &&
      <div className="company-context">
        {company.old_name && <p className={`former-name ${matchedField === 'old_name' ? 'matched-former' : ''}`}><span>{matchedField === 'old_name' ? 'Matched former name' : 'Formerly'}</span> {company.old_name}</p>}
        {matchType === 'approximate-company-number' && <p className="match-note">Possible CIN match: verify the number.</p>}
        {matchType === 'fuzzy-name' && matchedField !== 'old_name' && <p className="match-note">Similar name match</p>}
      </div>}
    <dl className="company-metadata">
      <div><dt>State</dt><dd>{company.state}</dd></div>
      <div><dt>Incorporated</dt><dd><time dateTime={company.incorporated}>{date.format(new Date(`${company.incorporated}T00:00:00Z`))}</time></dd></div>
      <div><dt>Paid-up capital</dt><dd className="capital">{currency.format(company.paid_up_capital_inr)}</dd></div>
    </dl>
  </article>
}
