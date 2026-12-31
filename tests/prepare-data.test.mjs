import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { parse } from 'csv-parse/sync'
import { prepareData } from '../scripts/prepare-data.mjs'

const sourcePath = resolve('data/companies.csv')
const source = readFileSync(sourcePath, 'utf8')
const sourceRows = parse(source, { columns: true, bom: true, skip_empty_lines: true })
const fields = Object.keys(sourceRows[0])

function fixture(t, rows, columns = fields) {
  const directory = mkdtempSync(join(tmpdir(), 'filesure-data-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const input = join(directory, 'companies.csv')
  const output = join(directory, 'companies.json')
  const cell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`
  writeFileSync(input, [columns.map(cell).join(','), ...rows.map((row) => columns.map((field) => cell(row[field])).join(','))].join('\n'))
  return { input, output }
}

test('prepares all 600 supplied records with unique identifiers', (t) => {
  const { output } = fixture(t, sourceRows)
  const result = prepareData(sourcePath, output)
  assert.equal(result.length, 600)
  assert.equal(new Set(result.map((company) => company.company_number)).size, 600)
  assert.deepEqual(JSON.parse(readFileSync(output, 'utf8')), result)
  assert.equal(typeof result[0].paid_up_capital_inr, 'number')
  assert.equal(typeof result[0].incorporated, 'string')
})

test('rejects duplicate company numbers with the CSV row and field', (t) => {
  const rows = [sourceRows[0], { ...sourceRows[1], company_number: sourceRows[0].company_number }]
  const { input, output } = fixture(t, rows)
  assert.throws(() => prepareData(input, output), /CSV row 3 field company_number: duplicate of CSV row 2/)
  assert.equal(existsSync(output), false)
})

test('preserves different companies with the same name and empty former names', (t) => {
  const rows = [sourceRows[0], { ...sourceRows[1], name: sourceRows[0].name, old_name: '' }]
  const { input, output } = fixture(t, rows)
  const result = prepareData(input, output)
  assert.equal(result.length, 2)
  assert.equal(result[0].name, result[1].name)
  assert.notEqual(result[0].company_number, result[1].company_number)
  assert.equal(result[1].old_name, '')
})

test('reports missing mandatory values and columns', (t) => {
  const rows = [{ ...sourceRows[0], name: '' }]
  const { input, output } = fixture(t, rows)
  assert.throws(() => prepareData(input, output), /CSV row 2 field name: required value is missing/)

  const missingColumn = fixture(t, rows, fields.filter((field) => field !== 'state'))
  assert.throws(() => prepareData(missingColumn.input, missingColumn.output), /CSV row 1 field state: missing column/)
})

test('rejects impossible and incorrectly formatted incorporation dates', (t) => {
  for (const date of ['2023-02-29', '2023/07/22']) {
    const { input, output } = fixture(t, [{ ...sourceRows[0], incorporated: date }])
    assert.throws(() => prepareData(input, output), /CSV row 2 field incorporated: invalid YYYY-MM-DD calendar date/)
  }
})

test('rejects negative, fractional, and unsafe paid-up capital', (t) => {
  for (const capital of ['-1', '1.5', '9007199254740992']) {
    const { input, output } = fixture(t, [{ ...sourceRows[0], paid_up_capital_inr: capital }])
    assert.throws(() => prepareData(input, output), /CSV row 2 field paid_up_capital_inr: expected a non-negative safe integer/)
  }
})

test('rejects invalid CINs and unsupported statuses', (t) => {
  const { input, output } = fixture(t, [{ ...sourceRows[0], company_number: 'INVALID', status: 'Dormant' }])
  assert.throws(() => prepareData(input, output), (error) => {
    assert.match(error.message, /CSV row 2 field company_number: invalid 21-character CIN/)
    assert.match(error.message, /CSV row 2 field status: unsupported status/)
    return true
  })
})

test('reports a missing source CSV without creating output', (t) => {
  const { input, output } = fixture(t, [])
  rmSync(input)
  assert.throws(() => prepareData(input, output), /Source CSV is missing:/)
  assert.equal(existsSync(output), false)
})
