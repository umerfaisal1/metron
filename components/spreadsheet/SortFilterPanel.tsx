'use client'

import { useState } from 'react'

export interface ActiveColumnFilter {
  column: number
  columnTitle: string
  condition: string
  value: string
}

export interface SortState {
  column: number
  sortOrder: 'asc' | 'desc'
}

interface SortFilterPanelProps {
  isOpen: boolean
  onClose: () => void
  columns: Array<{ title: string }>
  selectedCol: number
  sortState: SortState | null
  activeFilters: ActiveColumnFilter[]
  onSortColumn: (column: number, order: 'asc' | 'desc') => void
  onClearSort: () => void
  onApplyFilter: (column: number, condition: string, value: string) => void
  onRemoveFilter: (column: number) => void
  onClearAllFilters: () => void
}

const FILTER_CONDITIONS = [
  { value: 'contains', label: 'Contains', needsValue: true, numericOnly: false },
  { value: 'not_contains', label: 'Does not contain', needsValue: true, numericOnly: false },
  { value: 'eq', label: 'Equals', needsValue: true, numericOnly: false },
  { value: 'neq', label: 'Not equals', needsValue: true, numericOnly: false },
  { value: 'begins_with', label: 'Begins with', needsValue: true, numericOnly: false },
  { value: 'ends_with', label: 'Ends with', needsValue: true, numericOnly: false },
  { value: 'gt', label: 'Greater than (>)', needsValue: true, numericOnly: true },
  { value: 'gte', label: 'Greater or equal (>=)', needsValue: true, numericOnly: true },
  { value: 'lt', label: 'Less than (<)', needsValue: true, numericOnly: true },
  { value: 'lte', label: 'Less or equal (<=)', needsValue: true, numericOnly: true },
  { value: 'empty', label: 'Is empty', needsValue: false, numericOnly: false },
  { value: 'not_empty', label: 'Is not empty', needsValue: false, numericOnly: false },
] as const

export default function SortFilterPanel({
  isOpen,
  onClose,
  columns,
  selectedCol,
  sortState,
  activeFilters,
  onSortColumn,
  onClearSort,
  onApplyFilter,
  onRemoveFilter,
  onClearAllFilters,
}: SortFilterPanelProps) {
  const [userTargetCol, setUserTargetCol] = useState<number | null>(null)
  const [condition, setCondition] = useState<string>('contains')
  const [filterValue, setFilterValue] = useState<string>('')
  const [validationError, setValidationError] = useState<string | null>(null)

  if (!isOpen) return null

  const defaultCol = selectedCol >= 0 && selectedCol < columns.length ? selectedCol : 0
  const targetCol =
    userTargetCol !== null && userTargetCol >= 0 && userTargetCol < columns.length
      ? userTargetCol
      : defaultCol

  const selectedConditionMeta = FILTER_CONDITIONS.find((c) => c.value === condition) || FILTER_CONDITIONS[0]

  const handleApply = () => {
    if (columns.length === 0) {
      setValidationError('No columns available to filter.')
      return
    }
    const safeCol = Math.max(0, Math.min(targetCol, columns.length - 1))

    if (selectedConditionMeta.needsValue && filterValue.trim() === '') {
      setValidationError('Please enter a filter value.')
      return
    }

    if (selectedConditionMeta.numericOnly) {
      const num = Number(filterValue.trim())
      if (isNaN(num) || !Number.isFinite(num)) {
        setValidationError('Please enter a valid number for this comparison.')
        return
      }
    }

    setValidationError(null)
    onApplyFilter(safeCol, condition, filterValue.trim())
    setFilterValue('')
  }

  return (
    <div
      role="dialog"
      aria-label="Sort and Filter"
      className="absolute top-3 right-4 z-30 w-80 sm:w-96 bg-white rounded-xl border border-zinc-200 shadow-xl ring-1 ring-black/5 p-3.5 text-xs text-zinc-800 space-y-3"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onClose()
        }
      }}
    >
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-zinc-900 text-xs flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5 text-[#107C41]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
          <span>Sort &amp; Filter</span>
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Sort and Filter panel"
          className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 cursor-pointer"
        >
          ✕
        </button>
      </div>

      {/* Column Selector */}
      <div className="space-y-1">
        <label htmlFor="metron-sort-filter-col" className="block text-[11px] font-semibold text-zinc-600">
          Target Column
        </label>
        <select
          id="metron-sort-filter-col"
          value={targetCol}
          onChange={(e) => {
            setUserTargetCol(Number(e.target.value))
            setValidationError(null)
          }}
          className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs text-zinc-900 focus:outline-none focus:border-[#107C41] focus:ring-1 focus:ring-[#107C41]"
        >
          {columns.map((col, idx) => (
            <option key={idx} value={idx}>
              {col.title || `Column ${idx + 1}`}
            </option>
          ))}
        </select>
      </div>

      {/* Sort Controls */}
      <div className="space-y-1.5 pt-1 border-t border-zinc-100">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-zinc-600">Sort Column</span>
          {sortState && (
            <button
              type="button"
              onClick={onClearSort}
              className="text-[11px] text-red-600 hover:underline font-medium cursor-pointer"
            >
              Clear Sort
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onSortColumn(targetCol, 'asc')}
            disabled={columns.length === 0}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              sortState?.column === targetCol && sortState.sortOrder === 'asc'
                ? 'bg-emerald-50 border-[#107C41] text-[#107C41]'
                : 'bg-white border-zinc-200 hover:bg-zinc-50 text-zinc-700'
            }`}
          >
            <span>↑</span>
            <span>Sort A → Z</span>
          </button>
          <button
            type="button"
            onClick={() => onSortColumn(targetCol, 'desc')}
            disabled={columns.length === 0}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              sortState?.column === targetCol && sortState.sortOrder === 'desc'
                ? 'bg-emerald-50 border-[#107C41] text-[#107C41]'
                : 'bg-white border-zinc-200 hover:bg-zinc-50 text-zinc-700'
            }`}
          >
            <span>↓</span>
            <span>Sort Z → A</span>
          </button>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="space-y-2 pt-1.5 border-t border-zinc-100">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-zinc-600">Add Column Filter</span>
          {activeFilters.length > 0 && (
            <button
              type="button"
              onClick={onClearAllFilters}
              className="text-[11px] text-red-600 hover:underline font-medium cursor-pointer"
            >
              Clear All ({activeFilters.length})
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="metron-filter-condition" className="sr-only">
            Filter condition
          </label>
          <select
            id="metron-filter-condition"
            value={condition}
            onChange={(e) => {
              setCondition(e.target.value)
              setValidationError(null)
            }}
            className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs text-zinc-900 focus:outline-none focus:border-[#107C41]"
          >
            {FILTER_CONDITIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {selectedConditionMeta.needsValue && (
            <div>
              <label htmlFor="metron-filter-value" className="sr-only">
                Filter value
              </label>
              <input
                id="metron-filter-value"
                type="text"
                value={filterValue}
                onChange={(e) => {
                  setFilterValue(e.target.value)
                  if (validationError) setValidationError(null)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleApply()
                  }
                }}
                placeholder={selectedConditionMeta.numericOnly ? 'Enter number…' : 'Enter filter value…'}
                className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs text-zinc-900 focus:outline-none focus:border-[#107C41]"
              />
            </div>
          )}

          {validationError && (
            <p role="alert" className="text-[11px] text-red-600 font-medium">
              {validationError}
            </p>
          )}

          <button
            type="button"
            onClick={handleApply}
            disabled={columns.length === 0}
            className="w-full py-1.5 rounded-lg bg-[#107C41] hover:bg-[#0D6234] text-white font-semibold text-xs cursor-pointer disabled:opacity-40"
          >
            Apply Filter
          </button>
        </div>
      </div>

      {/* Active Filters List */}
      {activeFilters.length > 0 && (
        <div className="space-y-1.5 pt-1.5 border-t border-zinc-100">
          <div className="text-[11px] font-semibold text-zinc-600">Active Filters</div>
          <div className="flex flex-col gap-1 max-h-28 overflow-y-auto">
            {activeFilters.map((f) => {
              const label = FILTER_CONDITIONS.find((c) => c.value === f.condition)?.label || f.condition
              return (
                <div
                  key={f.column}
                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900"
                >
                  <span className="truncate">
                    <strong>{f.columnTitle}</strong>: {label}
                    {f.value ? ` "${f.value}"` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveFilter(f.column)}
                    aria-label={`Remove filter on ${f.columnTitle}`}
                    className="text-emerald-700 hover:text-red-600 font-bold cursor-pointer px-1"
                  >
                    ✕
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
