export interface SearchOptions {
  caseSensitive: boolean
  wholeCell: boolean
}

/**
 * Determines whether a cell's value matches the search query under the given options.
 */
export function matchesSearchQuery(
  cellValue: unknown,
  query: string,
  options: SearchOptions
): boolean {
  if (!query) return false
  if (cellValue === null || cellValue === undefined) return false

  const rawText = String(cellValue)
  const haystack = options.caseSensitive ? rawText : rawText.toLowerCase()
  const needle = options.caseSensitive ? query : query.toLowerCase()

  if (options.wholeCell) {
    return haystack === needle
  }
  return haystack.includes(needle)
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Replaces occurrences of query in cellValue with replacement.
 * Preserves numeric type when the resulting string is a clean finite number.
 */
export function replaceCellValue(
  cellValue: unknown,
  query: string,
  replacement: string,
  options: SearchOptions
): string | number {
  const rawText = cellValue === null || cellValue === undefined ? '' : String(cellValue)
  if (!query) return rawText

  let nextText: string
  if (options.wholeCell) {
    nextText = matchesSearchQuery(rawText, query, options) ? replacement : rawText
  } else {
    const flags = options.caseSensitive ? 'g' : 'gi'
    const regex = new RegExp(escapeRegExp(query), flags)
    nextText = rawText.replace(regex, replacement)
  }

  // Preserve numeric type if the original value was numeric and the replacement is a valid number
  if (typeof cellValue === 'number' && nextText.trim() !== '') {
    const parsed = Number(nextText)
    if (Number.isFinite(parsed) && String(parsed) === nextText.trim()) {
      return parsed
    }
  }

  return nextText
}
