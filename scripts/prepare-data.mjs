import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'csv-parse/sync'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const defaultInput = resolve(projectRoot, 'data/companies.csv')
const defaultOutput = resolve(projectRoot, 'src/data/companies.json')

const fields = [
  'company_number',
  'name',
  'old_name',
  'state',
  'incorporated',
  'status',
  'paid_up_capital_inr',
]
const mandatoryFields = fields.filter((field) => field !== 'old_name')
const statuses = new Set(['Active', 'Amalgamated', 'Strike Off', 'Under Liquidation'])
const cinPattern = /^[UL]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function prepareData(inputPath = defaultInput, outputPath = defaultOutput) {
  let csv
  try {
    csv = readFileSync(inputPath, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`Source CSV is missing: ${inputPath}`)
    throw error
  }

  let rows
  try {
    rows = parse(csv, { bom: true, relax_column_count: true, info: true })
  } catch (error) {
    throw new Error(`CSV row ${error.lines ?? '?'} field CSV: ${error.message}`)
  }

  if (rows.length === 0) throw new Error('CSV row 1 field header: missing header row')

  const [headerRow, ...dataRows] = rows
  const headers = headerRow.record.map((header) => header.trim())
  const errors = []
  for (const field of fields) {
    if (!headers.includes(field)) errors.push(`CSV row 1 field ${field}: missing column`)
  }
  for (const field of new Set(headers)) {
    if (headers.filter((header) => header === field).length > 1) {
      errors.push(`CSV row 1 field ${field}: duplicate column`)
    }
  }
  if (errors.length) throw new Error(errors.join('\n'))

  const companies = []
  const seenNumbers = new Map()
  for (const { record, info } of dataRows) {
    const row = info.lines
    if (record.length !== headers.length) {
      errors.push(`CSV row ${row} field CSV: expected ${headers.length} columns, found ${record.length}`)
    }
    const values = Object.fromEntries(headers.map((header, index) => [header, (record[index] ?? '').trim()]))

    for (const field of mandatoryFields) {
      if (!values[field]) errors.push(`CSV row ${row} field ${field}: required value is missing`)
    }

    const number = values.company_number
    if (number) {
      if (!cinPattern.test(number)) {
        errors.push(`CSV row ${row} field company_number: invalid 21-character CIN`)
      }
      if (seenNumbers.has(number)) {
        errors.push(`CSV row ${row} field company_number: duplicate of CSV row ${seenNumbers.get(number)}`)
      } else {
        seenNumbers.set(number, row)
      }
    }

    if (values.incorporated && !validDate(values.incorporated)) {
      errors.push(`CSV row ${row} field incorporated: invalid YYYY-MM-DD calendar date`)
    }
    if (values.status && !statuses.has(values.status)) {
      errors.push(`CSV row ${row} field status: unsupported status`)
    }

    const capitalText = values.paid_up_capital_inr
    const capital = Number(capitalText)
    if (capitalText && (!/^\d+$/.test(capitalText) || !Number.isSafeInteger(capital))) {
      errors.push(`CSV row ${row} field paid_up_capital_inr: expected a non-negative safe integer`)
    }

    companies.push({
      company_number: number,
      name: values.name,
      old_name: values.old_name,
      state: values.state,
      incorporated: values.incorporated,
      status: values.status,
      paid_up_capital_inr: capital,
    })
  }

  if (errors.length) throw new Error(errors.join('\n'))
  mkdirSync(dirname(outputPath), { recursive: true })
  writeFileSync(outputPath, `${JSON.stringify(companies, null, 2)}\n`)
  return companies
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const companies = prepareData()
    console.log(`Prepared ${companies.length} companies in ${defaultOutput}`)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
