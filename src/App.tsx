import companies from './data/companies.json'
import type { Company } from './types/company.ts'
import { CompanySearch } from './components/CompanySearch.tsx'
import './App.css'

// Validated by the data preparation step before development and builds.
const dataset = companies as Company[]
export default function App() { return <CompanySearch companies={dataset} /> }
