import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  formatCellValue,
  getExcelNumberFormat,
  isValidNumberFormat,
  parseDateValue,
  parseNumericInput,
} from '../lib/spreadsheet/numberFormat'
import { matchesSearchQuery, replaceCellValue } from '../lib/spreadsheet/searchReplace'

describe('Number Formatting Helpers', () => {
  it('validates supported number format types', () => {
    assert.equal(isValidNumberFormat('general'), true)
    assert.equal(isValidNumberFormat('number'), true)
    assert.equal(isValidNumberFormat('currency'), true)
    assert.equal(isValidNumberFormat('percentage'), true)
    assert.equal(isValidNumberFormat('date'), true)
    assert.equal(isValidNumberFormat('unknown'), false)
  })

  it('formats number, currency, percentage, and date values cleanly', () => {
    assert.equal(formatCellValue(1234.5, 'general'), '1234.5')
    assert.equal(formatCellValue(1234.5, 'number'), '1,234.50')
    assert.equal(formatCellValue(1234.5, 'currency'), '$1,234.50')
    assert.equal(formatCellValue(0.25, 'percentage'), '25%')
    assert.equal(formatCellValue(0.125, 'percentage'), '12.5%')
    assert.equal(formatCellValue('2025-11-01', 'date'), '2025-11-01')
  })

  it('falls back gracefully for incompatible or empty values', () => {
    assert.equal(formatCellValue('', 'currency'), '')
    assert.equal(formatCellValue(null, 'number'), '')
    assert.equal(formatCellValue('N/A', 'currency'), 'N/A')
    assert.equal(formatCellValue('not-a-date', 'date'), 'not-a-date')
  })

  it('parses numeric and date inputs accurately', () => {
    assert.equal(parseNumericInput('$1,200.50'), 1200.5)
    assert.equal(parseNumericInput('25%'), 0.25)
    assert.equal(parseNumericInput('2025-11-01'), null)

    const d = parseDateValue('2025-11-01')
    assert.ok(d instanceof Date)
    assert.equal(d.getUTCFullYear(), 2025)
    assert.equal(d.getUTCMonth(), 10)
    assert.equal(d.getUTCDate(), 1)
  })

  it('returns expected Excel format strings', () => {
    assert.equal(getExcelNumberFormat('general'), undefined)
    assert.equal(getExcelNumberFormat('number'), '#,##0.00')
    assert.equal(getExcelNumberFormat('currency'), '$#,##0.00')
    assert.equal(getExcelNumberFormat('percentage'), '0.00%')
    assert.equal(getExcelNumberFormat('date'), 'yyyy-mm-dd')
  })
})

describe('Find & Replace Helpers', () => {
  it('matches substrings case-insensitively by default', () => {
    assert.equal(matchesSearchQuery('Transportation', 'port', { caseSensitive: false, wholeCell: false }), true)
    assert.equal(matchesSearchQuery('Transportation', 'PORT', { caseSensitive: false, wholeCell: false }), true)
    assert.equal(matchesSearchQuery('Transportation', 'PORT', { caseSensitive: true, wholeCell: false }), false)
  })

  it('supports matching whole cell contents', () => {
    assert.equal(matchesSearchQuery('Shopping', 'Shop', { caseSensitive: false, wholeCell: true }), false)
    assert.equal(matchesSearchQuery('Shopping', 'shopping', { caseSensitive: false, wholeCell: true }), true)
    assert.equal(matchesSearchQuery('Shopping', 'shopping', { caseSensitive: true, wholeCell: true }), false)
  })

  it('replaces cell values while respecting options and numeric types', () => {
    assert.equal(
      replaceCellValue('Mess Food', 'mess', 'Lunch', { caseSensitive: false, wholeCell: false }),
      'Lunch Food'
    )
    assert.equal(
      replaceCellValue('Mess Food', 'mess', 'Lunch', { caseSensitive: true, wholeCell: false }),
      'Mess Food'
    )
    assert.equal(
      replaceCellValue(500, '500', '750', { caseSensitive: false, wholeCell: true }),
      750
    )
  })
})
