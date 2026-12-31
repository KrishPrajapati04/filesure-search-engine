export type CompanyStatus =
  | 'Active'
  | 'Amalgamated'
  | 'Strike Off'
  | 'Under Liquidation'

export interface Company {
  company_number: string
  name: string
  old_name: string
  state: string
  incorporated: string
  status: CompanyStatus
  paid_up_capital_inr: number
}
