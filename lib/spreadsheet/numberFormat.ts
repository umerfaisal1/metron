export type NumberFormatType = 'general' | 'number' | 'currency' | 'percentage' | 'date'

export interface NumberFormatOption {
  value: NumberFormatType
  label: string
  shortLabel: string
  example: string
  excelFormat?: string
}

export const NUMBER_FORMAT_OPTIONS: NumberFormatOption[] = [
  { value: 'general', label: 'General', shortLabel: 'General', example: '1234.5' },
  { value: 'number', label: 'Number', shortLabel: '1,234.50', example: '1,234.50', excelFormat: '#,##0.00' },
  { value: 'currency', label: 'Currency ($)', shortLabel: '$1,234.50', example: '$1,234.50', excelFormat: '$#,##0.00' },
  { value: 'percentage', label: 'Percentage (%)', shortLabel: '12.5%', example: '12.5%', excelFormat: '0.00%' },
  { value: 'date', label: 'Date', shortLabel: 'YYYY-MM-DD', example: '2025-11-01', excelFormat: 'yyyy-mm-dd' },
]

export function isValidNumberFormat(value: unknown): value is NumberFormatType {
  return (
    value === 'general' ||
    value === 'number' ||
    value === 'currency' ||
    value === 'percentage' ||
    value === 'date'
  )
}

export function getExcelNumberFormat(format?: NumberFormatType): string | undefined {
  if (!format || format === 'general') return undefined
  return NUMBER_FORMAT_OPTIONS.find((opt) => opt.value === format)?.excelFormat
}

/**
 * Parses a numeric value from a raw cell value (number or numeric string).
 * Returns null if the value cannot be cleanly interpreted as a finite number.
 */
export function parseNumericInput(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null

  // Reject strings that look like ISO dates (e.g. 2025-11-01)
  if (/^\d{4}-\d{1,2}-\d{1,2}/.test(trimmed)) return null

  // Handle percentage strings like "25%" -> 0.25? Keep raw number parsing strict unless % suffix
  const isPercent = trimmed.endsWith('%')
  const cleaned = trimmed.replace(/[$,%\s,]/g, '')
  if (!cleaned || isNaN(Number(cleaned))) return null

  const num = Number(cleaned)
  if (!Number.isFinite(num)) return null
  return isPercent ? num / 100 : num
}

/**
 * Parses a date value from a Date, ISO string, common date string, or Excel serial number.
 */
export function parseDateValue(value: unknown): Date | null {
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    // Support Excel serial dates (roughly 1900..2200)
    if (value >= 1 && value <= 100000) {
      const utcDays = Math.floor(value - 25569)
      const date = new Date(utcDays * 86400 * 1000)
      return isNaN(date.getTime()) ? null : date
    }
    return null
  }
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null

  // Parse YYYY-MM-DD as UTC date to avoid local timezone off-by-one day shifts
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed)
  if (isoMatch) {
    const year = Number(isoMatch[1])
    const month = Number(isoMatch[2]) - 1
    const day = Number(isoMatch[3])
    const date = new Date(Date.UTC(year, month, day))
    if (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month &&
      date.getUTCDate() === day
    ) {
      return date
    }
    return null
  }

  const parsed = new Date(trimmed)
  return isNaN(parsed.getTime()) ? null : parsed
}

const numberFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const percentFormatter = new Intl.NumberFormat('en-US', {
  style: 'percent',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

/**
 * Formats a cell value according to the given NumberFormatType.
 * Falls back to the raw string representation when the value is empty or incompatible.
 */
export function formatCellValue(value: unknown, format?: NumberFormatType): string {
  if (value === null || value === undefined || value === '') return ''
  if (!format || format === 'general') return String(value)

  if (format === 'date') {
    const date = parseDateValue(value)
    if (!date) return String(value)
    const yyyy = date.getUTCFullYear()
    const mm = String(date.getUTCMonth() + 1).padStart(2, '0')
    const dd = String(date.getUTCDate()).padStart(2, '0')
    return `${yyyy}-${mm}-${dd}`
  }

  const num = parseNumericInput(value)
  if (num === null) return String(value)

  switch (format) {
    case 'number':
      return numberFormatter.format(num)
    case 'currency':
      return currencyFormatter.format(num)
    case 'percentage':
      return percentFormatter.format(num)
    default:
      return String(value)
  }
}

export function getCellFormatKey(row: number, col: number): string {
  return `${row},${col}`
}
