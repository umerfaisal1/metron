'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import Link from 'next/link'
import Handsontable from 'handsontable'
import { HyperFormula } from 'hyperformula'
import 'handsontable/styles/handsontable.min.css'
import 'handsontable/styles/ht-theme-main.min.css'
import { registerAllModules } from 'handsontable/registry'
import SpreadsheetImportModal from './SpreadsheetImportModal'
import { exportToXLSX, exportToCSV } from '@/lib/spreadsheet-file'
import { useSpreadsheetStore } from '@/lib/store/useSpreadsheetStore'
import ChartSlide from '@/components/charts/ChartSlide'
import { parseSpreadsheetBuffer } from '@/lib/spreadsheet/fileParser'
import { ProcessedChartData } from '@/lib/charts/types'
import FindReplacePanel from './FindReplacePanel'
import SortFilterPanel, { ActiveColumnFilter, SortState } from './SortFilterPanel'
import {
  NumberFormatType,
  NUMBER_FORMAT_OPTIONS,
  formatCellValue,
  getCellFormatKey,
  isValidNumberFormat,
} from '@/lib/spreadsheet/numberFormat'
import { matchesSearchQuery, replaceCellValue } from '@/lib/spreadsheet/searchReplace'
import {
  Home,
  Database,
  Sigma,
  Sparkles,
  Bold,
  Italic,
  Plus,
  Minus,
  ArrowUpAZ,
  ArrowDownZA,
  Filter,
  Search,
  ArrowRight,
  Loader2,
  RotateCcw,
  BarChart3,
} from 'lucide-react'

registerAllModules()

const RIBBON_GROUP =
  'flex flex-col justify-between px-3 first:pl-0 border-r border-zinc-200/80 flex-shrink-0'
const RIBBON_GROUP_LABEL =
  'text-[9px] font-semibold uppercase tracking-wider text-zinc-400 select-none mt-1'
const RIBBON_BTN =
  'inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg border border-zinc-200 bg-white text-zinc-700 text-xs font-medium hover:bg-zinc-50 hover:border-zinc-300 transition-colors cursor-pointer shadow-2xs whitespace-nowrap'
const RIBBON_ICON_BTN =
  'inline-flex items-center justify-center w-8 h-8 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:border-zinc-300 transition-colors cursor-pointer shadow-2xs'
const RIBBON_BTN_ACTIVE =
  'inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg border border-[#107C41]/40 bg-emerald-50 text-[#107C41] text-xs font-semibold hover:bg-emerald-100 transition-colors cursor-pointer shadow-2xs whitespace-nowrap'
const RIBBON_ICON_BTN_ACTIVE =
  'inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#107C41]/40 bg-emerald-50 text-[#107C41] hover:bg-emerald-100 transition-colors cursor-pointer shadow-2xs'

const DEFAULT_COLUMN_WIDTH = 120
const MIN_COLUMN_WIDTH = 80
const MAX_COLUMN_WIDTH = 420

function getColumnWidth(col?: ColumnDef): number {
  if (col && typeof col.width === 'number' && Number.isFinite(col.width) && col.width > 0) {
    return Math.max(MIN_COLUMN_WIDTH, Math.min(MAX_COLUMN_WIDTH, Math.round(col.width)))
  }
  if (col?.title) {
    return Math.max(
      DEFAULT_COLUMN_WIDTH,
      Math.min(220, Math.round(col.title.length * 9 + 32))
    )
  }
  return DEFAULT_COLUMN_WIDTH
}

function getColumnLetter(index: number): string {
  let col = index
  let label = ''
  while (col >= 0) {
    label = String.fromCharCode((col % 26) + 65) + label
    col = Math.floor(col / 26) - 1
  }
  return label
}

export interface ColumnDef {
  title: string
  type?: string
  source?: string[]
  width?: number
  numberFormat?: NumberFormatType
}

interface ExcelSpreadsheetProps {
  initialTitle: string
  initialColumns: ColumnDef[]
  initialData: Array<Array<string | number | boolean>>
  sheetId?: string
  initialPrompt?: string | null
  initialMetadata?: {
    summary?: string
    notes?: string
    cellFormats?: Record<string, NumberFormatType>
    [key: string]: unknown
  }
  initialCharts?: ProcessedChartData[]
  initialIsPublic?: boolean
  initialShareId?: string | null
  readOnly?: boolean
}

export default function ExcelSpreadsheet({
  initialTitle,
  initialColumns,
  initialData,
  sheetId,
  initialPrompt,
  initialMetadata,
  initialCharts,
  initialIsPublic = false,
  initialShareId = null,
  readOnly = false,
}: ExcelSpreadsheetProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const hotInstanceRef = useRef<Handsontable | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const slidesContainerRef = useRef<HTMLDivElement>(null)
  const slideRefsRef = useRef<(HTMLElement | null)[]>([])

  // Sheet tab name
  const [sheetName, setSheetName] = useState<string>('Sheet1')

  // Zustand Store
  const {
    title,
    columns,
    data: gridData,
    metadata: storeMetadata,
    charts,
    isGeneratingCharts,
    overallInsight,
    saveStatus,
    isSaving,
    setWorkbook,
    setTitle,
    setColumns,
    updateMetadata,
    updateData,
    setSaveStatus,
    setIsSaving,
    setCharts,
    generateAICharts,
    removeChart,
  } = useSpreadsheetStore()

  // Track which slide is currently in view (0 = spreadsheet, 1+ = charts)
  const [activeSlide, setActiveSlide] = useState(0)

  // Import / Export / Share state
  const [activeSheetId, setActiveSheetId] = useState<string | undefined>(sheetId)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false)
  const [isShareModalOpen, setIsShareModalOpen] = useState(false)
  const [isPublic, setIsPublic] = useState(initialIsPublic)
  const [shareId, setShareId] = useState<string | null>(initialShareId)
  const [isUpdatingShare, setIsUpdatingShare] = useState(false)
  const [shareError, setShareError] = useState<string | null>(null)
  const [copiedShareLink, setCopiedShareLink] = useState(false)
  const [feedbackNotice, setFeedbackNotice] = useState<{
    type: 'success' | 'error' | 'info'
    message: string
  } | null>(null)

  // Active Ribbon Tab
  const [activeTab, setActiveTab] = useState<'home' | 'data' | 'formulas' | 'ai'>('home')

  // Formula bar state
  const [activeCellCoords, setActiveCellCoords] = useState<{ row: number; col: number }>({ row: 0, col: 0 })
  const [activeCellAddress, setActiveCellAddress] = useState<string>('A1')
  const [formulaValue, setFormulaValue] = useState<string>('')

  // Bottom status bar selection metrics
  const [selectionStats, setSelectionStats] = useState<{ count: number; sum: number; avg: number; hasNumbers: boolean }>({
    count: 0,
    sum: 0,
    avg: 0,
    hasNumbers: false,
  })

  // AI Assistant state
  const [aiInstruction, setAiInstruction] = useState('')
  const [isAiProcessing, setIsAiProcessing] = useState(false)
  const [aiNotice, setAiNotice] = useState<string | null>(initialMetadata?.summary || null)

  // Find & Replace state
  const [isFindReplaceOpen, setIsFindReplaceOpen] = useState(false)
  const [findQuery, setFindQuery] = useState('')
  const [replaceText, setReplaceText] = useState('')
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [wholeCell, setWholeCell] = useState(false)
  const [searchMatches, setSearchMatches] = useState<Array<{ row: number; col: number }>>([])
  const [activeMatchIndex, setActiveMatchIndex] = useState<number>(-1)

  // Sort & Filter state
  const [isSortFilterOpen, setIsSortFilterOpen] = useState(false)
  const [sortState, setSortState] = useState<SortState | null>(null)
  const [activeFilters, setActiveFilters] = useState<ActiveColumnFilter[]>([])

  // Number Formatting state & refs (refs keep Handsontable cells renderer fresh without re-init)
  const initialCellFormats = (() => {
    const raw = initialMetadata?.cellFormats
    if (!raw || typeof raw !== 'object') return {}
    const valid: Record<string, NumberFormatType> = {}
    for (const [k, v] of Object.entries(raw)) {
      if (isValidNumberFormat(v)) valid[k] = v
    }
    return valid
  })()
  const [cellFormats, setCellFormats] = useState<Record<string, NumberFormatType>>(initialCellFormats)
  const cellFormatsRef = useRef<Record<string, NumberFormatType>>(initialCellFormats)
  const columnsRef = useRef<ColumnDef[]>(initialColumns || [])
  const [activeCellFormat, setActiveCellFormat] = useState<NumberFormatType>('general')

  useEffect(() => {
    cellFormatsRef.current = cellFormats
  }, [cellFormats])

  useEffect(() => {
    columnsRef.current = columns
  }, [columns])

  // Initialize Zustand store on mount
  useEffect(() => {
    setWorkbook({
      id: sheetId,
      title: initialTitle || 'Untitled Workbook',
      columns: initialColumns || [],
      data: initialData || [],
      metadata: initialMetadata || {},
      charts: initialCharts || [],
    })
  }, [sheetId, initialTitle, initialColumns, initialData, initialMetadata, initialCharts, setWorkbook])

  const scrollToSlide = useCallback((index: number) => {
    const el = slideRefsRef.current[index]
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [])

  // IntersectionObserver to detect which slide is active in viewport
  useEffect(() => {
    const container = slidesContainerRef.current
    if (!container) return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.slideIndex)
            if (!isNaN(idx)) {
              setActiveSlide(idx)
              if (idx === 0) {
                setTimeout(() => {
                  hotInstanceRef.current?.render()
                }, 50)
              }
            }
          }
        })
      },
      { root: container, threshold: 0.5 }
    )

    const slides = container.querySelectorAll('[data-slide-index]')
    slides.forEach((s) => observer.observe(s))

    return () => observer.disconnect()
  }, [charts.length])

  // ── Handsontable Logic ───────────────────────────────────────────────────────

  const toExcelCoord = (row: number, col: number) => {
    let colStr = ''
    let c = col
    while (c >= 0) {
      colStr = String.fromCharCode((c % 26) + 65) + colStr
      c = Math.floor(c / 26) - 1
    }
    return `${colStr}${row + 1}`
  }

  const updateSelectionState = useCallback((r1: number, c1: number, r2?: number, c2?: number) => {
    if (!hotInstanceRef.current) return
    const hot = hotInstanceRef.current

    setActiveCellCoords({ row: r1, col: c1 })
    setActiveCellAddress(toExcelCoord(r1, c1))
    const val = hot.getSourceDataAtCell(r1, c1)
    setFormulaValue(val !== null && val !== undefined ? String(val) : '')

    const minRow = Math.min(r1, r2 ?? r1)
    const maxRow = Math.max(r1, r2 ?? r1)
    const minCol = Math.min(c1, c2 ?? c1)
    const maxCol = Math.max(c1, c2 ?? c1)

    let count = 0
    let sum = 0
    let numericCount = 0

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        count++
        const cellVal = hot.getDataAtCell(r, c)
        if (cellVal !== null && cellVal !== undefined && cellVal !== '') {
          const num = typeof cellVal === 'number' ? cellVal : parseFloat(String(cellVal).replace(/[^0-9.-]+/g, ''))
          if (!isNaN(num)) {
            sum += num
            numericCount++
          }
        }
      }
    }

    setSelectionStats({
      count,
      sum,
      avg: numericCount > 0 ? parseFloat((sum / numericCount).toFixed(2)) : 0,
      hasNumbers: numericCount > 0,
    })

    const physRow = hot.toPhysicalRow(r1)
    const physCol = hot.toPhysicalColumn(c1)
    const fmt =
      cellFormatsRef.current[getCellFormatKey(physRow, physCol)] ||
      columnsRef.current[c1]?.numberFormat ||
      'general'
    setActiveCellFormat(fmt)
  }, [])

  useEffect(() => {
    if (!containerRef.current) return

    const initialRows =
      Array.isArray(initialData) && initialData.length > 0
        ? initialData.map((row) => (Array.isArray(row) ? [...row] : []))
        : [
          ['', '', '', '', ''],
          ['', '', '', '', ''],
          ['', '', '', '', ''],
          ['', '', '', '', ''],
          ['', '', '', '', ''],
        ]

    // Use a function instead of an array/columns option so Handsontable allows
    // inserting and deleting columns (the `columns` option disables both).
    const colHeaders = (visualColumnIndex: number) => {
      const column = columnsRef.current[visualColumnIndex]
      return column?.title || getColumnLetter(visualColumnIndex)
    }

    if (hotInstanceRef.current) {
      hotInstanceRef.current.destroy()
      hotInstanceRef.current = null
    }

    const hot = new Handsontable(containerRef.current, {
      data: initialRows,
      colHeaders,
      rowHeaders: true,
      readOnly,
      licenseKey: 'non-commercial-and-evaluation',
      width: '100%',
      height: '100%',
      rowHeights: 26,
      colWidths: (visualColumnIndex: number) =>
        getColumnWidth(columnsRef.current[visualColumnIndex]),
      stretchH: 'all',
      autoWrapRow: true,
      autoWrapCol: true,
      manualColumnResize: true,
      manualRowResize: true,
      contextMenu: !readOnly,
      dropdownMenu: !readOnly ? ['filter_by_condition', 'filter_by_value', 'filter_action_bar'] : false,
      columnSorting: true,
      filters: true,
      search: true,
      outsideClickDeselects: false,
      selectionMode: 'multiple',
      fillHandle: !readOnly,
      formulas: {
        engine: HyperFormula,
      },
      className: 'ht-theme-main metron-excel-grid',
      cells: (row, col) => {
        const instance = hotInstanceRef.current
        const physRow = instance ? instance.toPhysicalRow(row) : row
        const physCol = instance ? instance.toPhysicalColumn(col) : col
        const column = columnsRef.current[col]
        const cellProps: Record<string, unknown> = {
          type: 'text',
        }
        if (column?.type === 'dropdown' && Array.isArray(column.source)) {
          cellProps.type = 'dropdown'
          cellProps.source = column.source
        } else if (column?.type === 'numeric') {
          cellProps.type = 'numeric'
        }
        const key = getCellFormatKey(physRow, physCol)
        const effectiveFormat =
          cellFormatsRef.current[key] || column?.numberFormat || 'general'
        if (effectiveFormat !== 'general') {
          cellProps.renderer = (
            hotInst: Handsontable,
            td: HTMLTableCellElement,
            r: number,
            c: number,
            prop: string | number,
            value: unknown,
            cellProperties: Handsontable.CellProperties
          ) => {
            const formatted = formatCellValue(value, effectiveFormat)
            Handsontable.renderers.TextRenderer(hotInst, td, r, c, prop, formatted, cellProperties)
            if (
              effectiveFormat === 'number' ||
              effectiveFormat === 'currency' ||
              effectiveFormat === 'percentage'
            ) {
              td.style.textAlign = 'right'
              td.style.fontVariantNumeric = 'tabular-nums'
            }
          }
        }
        return cellProps
      },
      afterSelection: (r, c, r2, c2) => {
        updateSelectionState(r, c, r2, c2)
      },
      afterColumnSort: (_currentSortConfig, destinationSortConfigs) => {
        if (Array.isArray(destinationSortConfigs) && destinationSortConfigs.length > 0) {
          const first = destinationSortConfigs[0]
          if (first.sortOrder === 'asc' || first.sortOrder === 'desc') {
            setSortState({ column: first.column, sortOrder: first.sortOrder })
            return
          }
        }
        setSortState(null)
      },
      afterFilter: (conditionsStack) => {
        if (!Array.isArray(conditionsStack) || conditionsStack.length === 0) {
          setActiveFilters([])
          return
        }
        const mapped: ActiveColumnFilter[] = conditionsStack.map((item) => {
          const firstCond = item.conditions?.[0]
          const colTitle = columnsRef.current[item.column]?.title || `Column ${item.column + 1}`
          const argVal = firstCond?.args?.[0]
          return {
            column: item.column,
            columnTitle: colTitle,
            condition: firstCond?.name || 'custom',
            value: Array.isArray(argVal)
              ? argVal.join(', ')
              : argVal !== undefined && argVal !== null
                ? String(argVal)
                : '',
          }
        })
        setActiveFilters(mapped)
      },
      afterChange: (changes, source) => {
        if (source === 'loadData') return
        const updated = hot.getSourceData() as Array<Array<string | number | boolean>>
        updateData(updated)
      },
      afterCreateRow: () => {
        updateData(hot.getSourceData() as Array<Array<string | number | boolean>>)
      },
      afterRemoveRow: () => {
        updateData(hot.getSourceData() as Array<Array<string | number | boolean>>)
      },
      afterCreateCol: (visualIndex, amount) => {
        const nextColumns = [...columnsRef.current]
        for (let i = 0; i < amount; i++) {
          nextColumns.splice(visualIndex + i, 0, {
            title: `Column ${nextColumns.length + 1}`,
            type: 'text',
          })
        }
        columnsRef.current = nextColumns
        setColumns(nextColumns)
        updateData(hot.getSourceData() as Array<Array<string | number | boolean>>)
      },
      afterRemoveCol: (visualIndex, amount) => {
        const nextColumns = [...columnsRef.current]
        nextColumns.splice(visualIndex, amount)
        columnsRef.current = nextColumns
        setColumns(nextColumns)
        updateData(hot.getSourceData() as Array<Array<string | number | boolean>>)
      },
    })

    hotInstanceRef.current = hot
    updateSelectionState(0, 0)

    const container = containerRef.current
    let ro: ResizeObserver | null = null
    if (container && window.ResizeObserver) {
      ro = new ResizeObserver(() => {
        hotInstanceRef.current?.render()
      })
      ro.observe(container)
    }

    return () => {
      ro?.disconnect()
      if (hotInstanceRef.current) {
        hotInstanceRef.current.destroy()
        hotInstanceRef.current = null
      }
    }
  }, [initialColumns, initialData, readOnly, updateData, updateSelectionState, setColumns])

  // Keyboard shortcuts for Find & Replace (Ctrl/Cmd + F or H)
  useEffect(() => {
    if (readOnly) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'f' || e.key.toLowerCase() === 'h')) {
        e.preventDefault()
        setIsSortFilterOpen(false)
        setIsFindReplaceOpen(true)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [readOnly])

  // ── Formula bar apply ───────────────────────────────────────────────────────

  const handleFormulaBarApply = () => {
    if (readOnly || !hotInstanceRef.current) return
    const { row, col } = activeCellCoords
    hotInstanceRef.current.setDataAtCell(row, col, formulaValue)
    updateData(hotInstanceRef.current.getSourceData() as Array<Array<string | number | boolean>>)
  }

  // ── Save ────────────────────────────────────────────────────────────────────

  const handleSave = async (): Promise<string | undefined> => {
    if (readOnly) return activeSheetId
    setIsSaving(true)
    setSaveStatus('Saving...')

    try {
      const hot = hotInstanceRef.current
      const currentData = hot ? hot.getSourceData() : gridData

      const res = await fetch('/api/spreadsheets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: activeSheetId,
          title,
          prompt: initialPrompt,
          columns,
          data: currentData,
          charts,
          metadata: {
            ...initialMetadata,
            ...storeMetadata,
            summary: aiNotice,
            cellFormats,
          },
        }),
      })

      const json = await res.json()
      if (res.ok && json.success) {
        setSaveStatus('Saved to Cloud')
        const savedId = json.spreadsheet?.id as string | undefined
        if (savedId && savedId !== activeSheetId) {
          setActiveSheetId(savedId)
          if (typeof window !== 'undefined') {
            window.history.replaceState(null, '', `/sheets/${savedId}`)
          }
        }
        return savedId || activeSheetId
      } else {
        throw new Error(json.error || 'Failed to save')
      }
    } catch (e: unknown) {
      console.error(e)
      setSaveStatus('Error saving')
      return undefined
    } finally {
      setIsSaving(false)
    }
  }

  // ── Shareable Link ──────────────────────────────────────────────────────────

  const handleToggleShare = async (enable: boolean, regenerate = false) => {
    if (readOnly) return
    setIsUpdatingShare(true)
    setShareError(null)
    setCopiedShareLink(false)

    try {
      let targetId = activeSheetId
      if (!targetId || targetId.startsWith('local-') || targetId.startsWith('demo-') || targetId.startsWith('starter-')) {
        targetId = await handleSave()
      }

      if (!targetId || targetId.startsWith('local-') || targetId.startsWith('demo-') || targetId.startsWith('starter-')) {
        throw new Error('Could not save spreadsheet to cloud before sharing.')
      }

      const res = await fetch('/api/spreadsheets/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: targetId,
          enable,
          regenerate,
        }),
      })

      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to update share settings')
      }

      setIsPublic(Boolean(json.is_public))
      setShareId(json.share_id ?? null)
    } catch (err: unknown) {
      setShareError(err instanceof Error ? err.message : 'Failed to update share link')
    } finally {
      setIsUpdatingShare(false)
    }
  }

  const shareUrl =
    shareId && typeof window !== 'undefined'
      ? `${window.location.origin}/share/${shareId}`
      : shareId
        ? `/share/${shareId}`
        : ''

  const handleCopyShareLink = async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopiedShareLink(true)
      setTimeout(() => setCopiedShareLink(false), 2000)
    } catch {
      setShareError('Could not copy to clipboard. Please copy the link manually.')
    }
  }

  // ── AI Modify ───────────────────────────────────────────────────────────────

  const handleAiModify = async (instructionToRun?: string) => {
    const text = (instructionToRun || aiInstruction).trim()
    if (!text) return

    setIsAiProcessing(true)
    setAiNotice('Metron Agent is working on your spreadsheet…')

    try {
      const hot = hotInstanceRef.current
      const currentData = hot ? hot.getSourceData() : gridData

      const res = await fetch('/api/modify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spreadsheet: {
            title,
            columns,
            data: currentData,
            metadata: initialMetadata,
          },
          instruction: text,
        }),
      })

      const json = await res.json()

      if (res.ok && json.spreadsheet) {
        const mod = json.spreadsheet
        if (mod.columns && mod.data) {
          setColumns(mod.columns)
          updateData(mod.data)
          if (mod.title) setTitle(mod.title)

          let noticeMsg = json.message || mod.summary || `Applied: "${text}"`
          if (Array.isArray(json.steps) && json.steps.length > 0) {
            const toolNames = json.steps.map((s: { toolName: string }) => s.toolName).join(', ')
            noticeMsg = `Agent [${toolNames}]: ${noticeMsg}`
          }
          setAiNotice(noticeMsg)
          setAiInstruction('')
          columnsRef.current = mod.columns

          if (hotInstanceRef.current) {
            hotInstanceRef.current.loadData(mod.data)
            hotInstanceRef.current.render()
          }
        }

        if (Array.isArray(json.charts) && json.charts.length > 0) {
          setCharts(json.charts)
          setTimeout(() => scrollToSlide(1), 350)
        }
      } else {
        throw new Error(json.error || 'Could not modify spreadsheet')
      }
    } catch (err: unknown) {
      setAiNotice(err instanceof Error ? err.message : 'AI edit failed')
    } finally {
      setIsAiProcessing(false)
    }
  }

  // ── Import / Export handlers ────────────────────────────────────────────────

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const buffer = await file.arrayBuffer()
      const parsed = parseSpreadsheetBuffer(buffer, file.name)
      setTitle(parsed.title)
      setColumns(parsed.activeSheet.columns)
      updateData(parsed.activeSheet.data)
      columnsRef.current = parsed.activeSheet.columns
      if (hotInstanceRef.current) {
        hotInstanceRef.current.loadData(parsed.activeSheet.data)
        hotInstanceRef.current.render()
      }
      setAiNotice(`Imported ${file.name} (${parsed.activeSheet.data.length} rows)`)
    } catch (err) {
      console.error('Import error:', err)
      alert('Could not parse file. Please upload a valid .xlsx or .csv.')
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleInsertRow = () => {
    if (!hotInstanceRef.current) return
    const sel = hotInstanceRef.current.getSelectedLast()
    const r = sel ? sel[0] + 1 : hotInstanceRef.current.countRows()
    hotInstanceRef.current.alter('insert_row_below', r - 1)
  }

  const handleInsertCol = () => {
    const hot = hotInstanceRef.current
    if (!hot) return
    const sel = hot.getSelectedLast()
    const insertAt = sel ? sel[1] + 1 : hot.countCols()
    hot.alter('insert_col_start', insertAt)
  }

  const handleDeleteRow = () => {
    if (!hotInstanceRef.current) return
    const sel = hotInstanceRef.current.getSelectedLast()
    if (!sel) return
    hotInstanceRef.current.alter('remove_row', sel[0], 1)
  }

  const handleDeleteCol = () => {
    const hot = hotInstanceRef.current
    if (!hot) return
    const sel = hot.getSelectedLast()
    if (!sel) return
    if (hot.countCols() <= 1) {
      setFeedbackNotice({ type: 'info', message: 'A spreadsheet must keep at least one column.' })
      return
    }
    hot.alter('remove_col', sel[1], 1)
  }

  const handleUndo = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hot = hotInstanceRef.current as any
    if (hot?.undo) hot.undo()
    else hot?.getPlugin?.('undoRedo')?.undo()
  }

  const handleRedo = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hot = hotInstanceRef.current as any
    if (hot?.redo) hot.redo()
    else hot?.getPlugin?.('undoRedo')?.redo()
  }

  const handleAutoSum = () => {
    if (!hotInstanceRef.current) return
    const { row, col } = activeCellCoords
    const aboveCoord = toExcelCoord(0, col)
    const endCoord = toExcelCoord(Math.max(0, row - 1), col)
    const formulaStr = `=SUM(${aboveCoord}:${endCoord})`
    setFormulaValue(formulaStr)
    hotInstanceRef.current.setDataAtCell(row, col, formulaStr)
    updateData(hotInstanceRef.current.getSourceData() as Array<Array<string | number | boolean>>)
  }

  // ── Find & Replace Handlers ─────────────────────────────────────────────────

  const runSearch = useCallback(
    (query: string, caseSens: boolean, whole: boolean, preserveSelection = false) => {
      const hot = hotInstanceRef.current
      if (!hot) return

      const searchPlugin = hot.getPlugin('search')
      if (!query) {
        searchPlugin?.query('')
        hot.render()
        setSearchMatches([])
        setActiveMatchIndex(-1)
        return
      }

      const opts = { caseSensitive: caseSens, wholeCell: whole }
      searchPlugin?.query(query, undefined, (q, value) => matchesSearchQuery(value, q, opts))

      const rows = hot.countRows()
      const cols = hot.countCols()
      const matches: Array<{ row: number; col: number }> = []
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const val = hot.getDataAtCell(r, c)
          if (matchesSearchQuery(val, query, opts)) {
            matches.push({ row: r, col: c })
          }
        }
      }

      hot.render()
      setSearchMatches(matches)
      if (matches.length === 0) {
        setActiveMatchIndex(-1)
      } else {
        setActiveMatchIndex(0)
        if (!preserveSelection) {
          hot.selectCell(matches[0].row, matches[0].col)
        }
      }
    },
    []
  )

  const handleFindQueryChange = (val: string) => {
    setFindQuery(val)
    runSearch(val, caseSensitive, wholeCell)
  }

  const handleCaseSensitiveChange = (val: boolean) => {
    setCaseSensitive(val)
    runSearch(findQuery, val, wholeCell)
  }

  const handleWholeCellChange = (val: boolean) => {
    setWholeCell(val)
    runSearch(findQuery, caseSensitive, val)
  }

  const handleNextMatch = () => {
    const hot = hotInstanceRef.current
    if (!hot || searchMatches.length === 0) return
    const nextIdx = (activeMatchIndex + 1) % searchMatches.length
    setActiveMatchIndex(nextIdx)
    const target = searchMatches[nextIdx]
    hot.selectCell(target.row, target.col)
  }

  const handlePrevMatch = () => {
    const hot = hotInstanceRef.current
    if (!hot || searchMatches.length === 0) return
    const prevIdx = (activeMatchIndex - 1 + searchMatches.length) % searchMatches.length
    setActiveMatchIndex(prevIdx)
    const target = searchMatches[prevIdx]
    hot.selectCell(target.row, target.col)
  }

  const handleReplaceCurrent = () => {
    const hot = hotInstanceRef.current
    if (!hot || searchMatches.length === 0 || activeMatchIndex < 0) return
    const target = searchMatches[activeMatchIndex]
    const currentVal = hot.getDataAtCell(target.row, target.col)
    const nextVal = replaceCellValue(currentVal, findQuery, replaceText, {
      caseSensitive,
      wholeCell,
    })
    hot.setDataAtCell(target.row, target.col, nextVal, 'findReplace')
    runSearch(findQuery, caseSensitive, wholeCell)
  }

  const handleReplaceAll = () => {
    const hot = hotInstanceRef.current
    if (!hot || searchMatches.length === 0) return
    const count = searchMatches.length
    const changes: Array<[number, number, string | number]> = searchMatches.map((m) => {
      const currentVal = hot.getDataAtCell(m.row, m.col)
      const nextVal = replaceCellValue(currentVal, findQuery, replaceText, {
        caseSensitive,
        wholeCell,
      })
      return [m.row, m.col, nextVal]
    })
    hot.setDataAtCell(changes, 'findReplace')
    runSearch(findQuery, caseSensitive, wholeCell, true)
    setFeedbackNotice({
      type: 'success',
      message: `Replaced ${count} ${count === 1 ? 'match' : 'matches'}.`,
    })
  }

  const handleCloseFindReplace = () => {
    setIsFindReplaceOpen(false)
    const hot = hotInstanceRef.current
    if (hot) {
      hot.getPlugin('search')?.query('')
      hot.render()
    }
  }

  // ── Sort & Filter Handlers ──────────────────────────────────────────────────

  const handleSortColumn = (col: number, order: 'asc' | 'desc') => {
    const hot = hotInstanceRef.current
    if (!hot || col < 0 || col >= hot.countCols()) return
    const sortingPlugin = hot.getPlugin('columnSorting')
    sortingPlugin?.sort({ column: col, sortOrder: order })
  }

  const handleClearSort = () => {
    const hot = hotInstanceRef.current
    if (!hot) return
    hot.getPlugin('columnSorting')?.clearSort()
    setSortState(null)
  }

  const handleApplyFilter = (col: number, condition: string, value: string) => {
    const hot = hotInstanceRef.current
    if (!hot || col < 0 || col >= hot.countCols()) return
    const filtersPlugin = hot.getPlugin('filters')
    if (!filtersPlugin) return
    filtersPlugin.removeConditions(col)
    const args = condition === 'empty' || condition === 'not_empty' ? [] : [value]
    filtersPlugin.addCondition(col, condition, args)
    filtersPlugin.filter()
  }

  const handleRemoveFilter = (col: number) => {
    const hot = hotInstanceRef.current
    if (!hot) return
    const filtersPlugin = hot.getPlugin('filters')
    if (!filtersPlugin) return
    filtersPlugin.removeConditions(col)
    filtersPlugin.filter()
  }

  const handleClearAllFilters = () => {
    const hot = hotInstanceRef.current
    if (!hot) return
    const filtersPlugin = hot.getPlugin('filters')
    if (!filtersPlugin) return
    filtersPlugin.clearConditions()
    filtersPlugin.filter()
  }

  // ── Number Formatting Handlers ──────────────────────────────────────────────

  const handleApplyNumberFormat = (format: NumberFormatType, forceColumn = false) => {
    const hot = hotInstanceRef.current
    if (!hot || readOnly) return

    const selected = hot.getSelected()
    if (!selected || selected.length === 0) {
      setFeedbackNotice({
        type: 'info',
        message: 'Select one or more cells (or a column) before applying number formatting.',
      })
      return
    }

    const totalRows = hot.countRows()
    const isFullColumnSelected =
      forceColumn ||
      selected.some(([r1, , r2]) => {
        const minR = Math.min(r1, r2)
        const maxR = Math.max(r1, r2)
        return totalRows > 0 && minR === 0 && maxR === totalRows - 1
      })

    if (isFullColumnSelected) {
      const targetCols = new Set<number>()
      const targetPhysCols = new Set<number>()
      for (const [, c1, , c2] of selected) {
        const minC = Math.min(c1, c2)
        const maxC = Math.max(c1, c2)
        for (let c = minC; c <= maxC; c++) {
          targetCols.add(c)
          const physCol = hot.toPhysicalColumn(c)
          if (physCol >= 0) targetPhysCols.add(physCol)
        }
      }

      const nextColumns = columns.map((colDef, idx) =>
        targetCols.has(idx) ? { ...colDef, numberFormat: format } : colDef
      )
      setColumns(nextColumns)
      columnsRef.current = nextColumns

      // Clear per-cell overrides on formatted columns so the column format applies uniformly
      const nextCellFormats = { ...cellFormatsRef.current }
      for (const key of Object.keys(nextCellFormats)) {
        const parts = key.split(',')
        const colIdx = Number(parts[1])
        if (targetPhysCols.has(colIdx)) {
          delete nextCellFormats[key]
        }
      }
      setCellFormats(nextCellFormats)
      cellFormatsRef.current = nextCellFormats
      updateMetadata({ cellFormats: nextCellFormats })
    } else {
      const nextCellFormats = { ...cellFormatsRef.current }
      for (const [r1, c1, r2, c2] of selected) {
        const minR = Math.min(r1, r2)
        const maxR = Math.max(r1, r2)
        const minC = Math.min(c1, c2)
        const maxC = Math.max(c1, c2)
        for (let r = minR; r <= maxR; r++) {
          for (let c = minC; c <= maxC; c++) {
            const physRow = hot.toPhysicalRow(r)
            const physCol = hot.toPhysicalColumn(c)
            if (physRow < 0 || physCol < 0) continue
            const key = getCellFormatKey(physRow, physCol)
            const colFormat = columnsRef.current[c]?.numberFormat || 'general'
            if (format === colFormat) {
              delete nextCellFormats[key]
            } else {
              nextCellFormats[key] = format
            }
          }
        }
      }
      setCellFormats(nextCellFormats)
      cellFormatsRef.current = nextCellFormats
      updateMetadata({ cellFormats: nextCellFormats })
    }

    setActiveCellFormat(format)
    hot.render()
  }

  const buildVisualExportCellFormats = (): Record<string, NumberFormatType> | undefined => {
    const hot = hotInstanceRef.current
    if (!hot) return cellFormatsRef.current
    const rows = hot.countRows()
    const cols = hot.countCols()
    const visualFormats: Record<string, NumberFormatType> = {}
    for (let r = 0; r < rows; r++) {
      const physRow = hot.toPhysicalRow(r)
      for (let c = 0; c < cols; c++) {
        const physCol = hot.toPhysicalColumn(c)
        const key = getCellFormatKey(physRow, physCol)
        const fmt = cellFormatsRef.current[key] || columnsRef.current[c]?.numberFormat
        if (fmt && fmt !== 'general') {
          visualFormats[getCellFormatKey(r, c)] = fmt
        }
      }
    }
    return visualFormats
  }

  const handleExportXLSX = () => {
    setIsExportMenuOpen(false)
    const hot = hotInstanceRef.current
    const currentData = hot ? (hot.getData() as Array<Array<string | number | boolean>>) : gridData
    try {
      exportToXLSX({
        title,
        sheetName,
        columns,
        data: currentData,
        cellFormats: buildVisualExportCellFormats(),
      })
      setFeedbackNotice({ type: 'success', message: `Exported as "${title || 'spreadsheet'}.xlsx"` })
    } catch (err: unknown) {
      setFeedbackNotice({ type: 'error', message: err instanceof Error ? err.message : 'Export failed.' })
    }
  }

  const handleExportCSV = () => {
    setIsExportMenuOpen(false)
    const hot = hotInstanceRef.current
    const currentData = hot ? (hot.getData() as Array<Array<string | number | boolean>>) : gridData
    try {
      exportToCSV({
        title,
        columns,
        data: currentData,
        cellFormats: buildVisualExportCellFormats(),
      })
      setFeedbackNotice({ type: 'success', message: `Exported as "${title || 'spreadsheet'}.csv"` })
    } catch (err: unknown) {
      setFeedbackNotice({ type: 'error', message: err instanceof Error ? err.message : 'Export failed.' })
    }
  }

  const handleImportComplete = (result: {
    sheetName: string
    columns: ColumnDef[]
    data: Array<Array<string | number | boolean>>
    newTitle?: string
  }) => {
    setColumns(result.columns)
    updateData(result.data)
    if (result.newTitle) setTitle(result.newTitle)
    if (result.sheetName) setSheetName(result.sheetName)
    setCellFormats({})
    cellFormatsRef.current = {}
    updateMetadata({ cellFormats: {} })
    setSortState(null)
    setActiveFilters([])
    setSaveStatus('Unsaved edits')
    columnsRef.current = result.columns

    if (hotInstanceRef.current) {
      hotInstanceRef.current.loadData(result.data)
      hotInstanceRef.current.render()
    }

    setFeedbackNotice({
      type: 'success',
      message: `Imported "${result.sheetName}" (${result.data.length} rows, ${result.columns.length} columns)`,
    })
  }

  const handleGenerateCharts = async () => {
    await generateAICharts()
    setTimeout(() => scrollToSlide(1), 400)
  }

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#ECEAE5] text-[#242424] font-sans select-none">
      <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleImportFile} className="hidden" />

      {/* ── 1. TOP HEADER (GAMMA / METRON WORKSPACE) ─────────────────────── */}
      <header className="h-11 bg-white border-b border-zinc-200/90 px-4 sm:px-6 flex items-center justify-between text-xs shadow-2xs z-30 flex-shrink-0">
        {/* Left: Back to Dashboard & Document Title */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-semibold text-[11px] transition-colors"
            title="Return to Metron Dashboard"
          >
            <svg className="w-3.5 h-3.5 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
            </svg>
            <span>Dashboard</span>
          </Link>

          <div className="h-4 w-px bg-zinc-200 hidden sm:block" />

          {/* Quick Undo / Redo */}
          {!readOnly && (
            <>
              <div className="hidden sm:flex items-center gap-0.5 text-zinc-500">
                <button onClick={handleSave} className="p-1 rounded hover:bg-zinc-100 transition-colors" title="Save (Ctrl+S)">
                  <svg className="w-3.5 h-3.5 text-[#107C41]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                  </svg>
                </button>
                <button onClick={handleUndo} className="p-1 rounded hover:bg-zinc-100 transition-colors" title="Undo">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a5 5 0 015 5v2m0 0l-4-4m4 4l4-4" />
                  </svg>
                </button>
                <button onClick={handleRedo} className="p-1 rounded hover:bg-zinc-100 transition-colors" title="Redo">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10H11a5 5 0 00-5 5v2m0 0l4-4m-4 4l-4-4" />
                  </svg>
                </button>
              </div>

              <div className="h-4 w-px bg-zinc-200 hidden sm:block" />
            </>
          )}

          {/* Title */}
          <div className="flex items-center gap-1.5 min-w-0">
            {readOnly ? (
              <span className="px-2 py-0.5 font-bold text-xs text-zinc-900 truncate max-w-xs">
                {title}
              </span>
            ) : (
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={handleSave}
                className="bg-transparent hover:bg-zinc-100 focus:bg-white focus:ring-1 focus:ring-[#107C41] px-2 py-0.5 rounded-md font-bold text-xs text-zinc-900 truncate max-w-xs transition-all border border-transparent focus:border-[#107C41] focus:outline-none"
              />
            )}
            <span className="text-zinc-400 text-[11px] font-mono hidden md:inline">.xlsx</span>
          </div>

          {/* Cloud Save / Read-Only Badge */}
          {readOnly ? (
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-100 border border-zinc-200 text-[10px] text-zinc-700 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-500" />
              <span>Read-Only Shared View</span>
            </div>
          ) : (
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[10px] text-emerald-800 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>{saveStatus}</span>
            </div>
          )}
        </div>

        {/* Center: Slide indicator pill (Gamma Presentation Style) */}
        <div className="flex items-center bg-zinc-100/90 rounded-full px-3 py-1 text-[11px] font-semibold text-zinc-700 border border-zinc-200/80 shadow-2xs">
          <button
            type="button"
            onClick={() => scrollToSlide(0)}
            className={`px-2.5 py-0.5 rounded-full transition-all cursor-pointer flex items-center gap-1.5 ${activeSlide === 0
                ? 'bg-white text-[#107C41] shadow-2xs font-bold'
                : 'text-zinc-500 hover:text-zinc-900'
              }`}
          >
            <span>▦</span>
            <span>Spreadsheet</span>
          </button>

          {charts.length > 0 && (
            <>
              <span className="text-zinc-300 mx-1">/</span>
              <div className="flex items-center gap-1">
                {charts.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => scrollToSlide(i + 1)}
                    className={`w-5 h-5 rounded-full text-[10px] flex items-center justify-center transition-all cursor-pointer ${activeSlide === i + 1
                        ? 'bg-[#107C41] text-white font-bold shadow-2xs'
                        : 'text-zinc-500 hover:bg-zinc-200/80'
                      }`}
                    title={`Go to Chart ${i + 1}`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </>
          )}

          {!readOnly && charts.length === 0 && (
            <button
              type="button"
              onClick={handleGenerateCharts}
              disabled={isGeneratingCharts}
              className="ml-1.5 text-[10px] text-[#107C41] hover:underline font-bold cursor-pointer disabled:opacity-50"
            >
              + AI Charts
            </button>
          )}
        </div>

        {/* Right: Import, Export, Share, Save */}
        <div className="flex items-center gap-2">
          {!readOnly && (
            <Link
              href={sheetId && !sheetId.startsWith('local-') && !sheetId.startsWith('demo-') ? `/presentations?spreadsheetId=${sheetId}` : '/presentations'}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EAF5EE] hover:bg-[#D8EFE0] text-[#0D361C] font-semibold text-[11px] transition-colors cursor-pointer border border-[#CBE4D3]"
              title="Create Presentation from this spreadsheet and its charts"
            >
              <svg className="w-3.5 h-3.5 text-[#107C41]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
              </svg>
              <span>Present</span>
            </Link>
          )}

          {/*!readOnly && (
            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-semibold text-[11px] transition-colors cursor-pointer border border-zinc-200/80"
            >
              <svg className="w-3.5 h-3.5 text-[#107C41]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              <span>Import</span>
            </button>
          )*/}

          {/* Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsExportMenuOpen((v) => !v)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-semibold text-[11px] transition-colors cursor-pointer border border-zinc-200/80"
            >
              <svg className="w-3.5 h-3.5 text-[#107C41]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>Export</span>
              <svg className="w-3 h-3 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {isExportMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsExportMenuOpen(false)} />
                <div className="absolute right-0 mt-1 w-48 bg-white rounded-xl shadow-xl border border-zinc-200 py-1.5 z-50 text-xs text-zinc-800 ring-1 ring-black/5">
                  <button
                    type="button"
                    onClick={handleExportXLSX}
                    className="w-full text-left px-3 py-2 hover:bg-emerald-50 hover:text-[#107C41] flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <span className="w-5 h-5 rounded bg-emerald-100 text-[#107C41] flex items-center justify-center font-bold text-[10px]">
                      XLS
                    </span>
                    <div>
                      <div className="font-semibold text-xs">Excel Workbook</div>
                      <div className="text-[10px] text-zinc-400">Download .xlsx</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCSV}
                    className="w-full text-left px-3 py-2 hover:bg-emerald-50 hover:text-[#107C41] flex items-center gap-2 cursor-pointer transition-colors border-t border-zinc-100"
                  >
                    <span className="w-5 h-5 rounded bg-zinc-100 text-zinc-700 flex items-center justify-center font-bold text-[10px]">
                      CSV
                    </span>
                    <div>
                      <div className="font-semibold text-xs">CSV Data File</div>
                      <div className="text-[10px] text-zinc-400">Download .csv</div>
                    </div>
                  </button>
                </div>
              </>
            )}
          </div>

          {!readOnly && (
            <>
              <button
                type="button"
                onClick={() => {
                  setShareError(null)
                  setIsShareModalOpen(true)
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold text-[11px] transition-colors cursor-pointer border ${isPublic
                    ? 'bg-emerald-50 hover:bg-emerald-100 text-[#107C41] border-emerald-200'
                    : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border-zinc-200/80'
                  }`}
              >
                <svg className="w-3.5 h-3.5 text-[#107C41]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
                  />
                </svg>
                <span>{isPublic ? 'Shared' : 'Share'}</span>
              </button>

              <button
                onClick={handleSave}
                disabled={isSaving}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#107C41] hover:bg-[#0D6234] text-white font-bold text-[11px] shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSaving ? 'Saving…' : 'Save'}
              </button>
            </>
          )}
        </div>
      </header>

      {/* ── Feedback Notification ────────────────────────────────────────── */}
      {feedbackNotice && (
        <div
          role="status"
          className={`px-4 py-1.5 border-b text-[11px] flex items-center justify-between flex-shrink-0 ${feedbackNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : feedbackNotice.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-blue-50 border-blue-200 text-blue-900'
            }`}
        >
          <span className="truncate">{feedbackNotice.message}</span>
          <button type="button" onClick={() => setFeedbackNotice(null)} className="ml-2 font-bold cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* ── 2. RIBBON TABS ────────────────────────────────────────────────── */}
      {!readOnly && (
        <>
          <div
            role="tablist"
            aria-label="Spreadsheet ribbon tabs"
            className="bg-white border-b border-zinc-200/80 px-4 sm:px-6 flex items-center gap-0.5 text-xs z-20 flex-shrink-0 overflow-x-auto"
          >
            {(
              [
                { id: 'home', label: 'Home', Icon: Home },
                { id: 'data', label: 'Data', Icon: Database },
                { id: 'formulas', label: 'Formulas', Icon: Sigma },
                { id: 'ai', label: 'AI Assistant', Icon: Sparkles },
              ] as const
            ).map(({ id, label, Icon }) => {
              const isActive = activeTab === id
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(id)}
                  className={`relative inline-flex items-center gap-1.5 px-3 py-2 -mb-px text-xs transition-colors cursor-pointer border-b-2 whitespace-nowrap ${isActive
                      ? 'text-[#107C41] border-[#107C41] font-bold'
                      : 'text-zinc-500 border-transparent hover:text-zinc-900 hover:border-zinc-300 font-semibold'
                    }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${id === 'ai' ? 'text-emerald-500' : isActive ? 'text-[#107C41]' : 'text-zinc-400'}`}
                  />
                  <span>{label}</span>
                  {id === 'ai' && (
                    <span className="ml-0.5 px-1.5 py-px rounded-full bg-emerald-50 text-[#107C41] text-[9px] font-bold border border-emerald-200">
                      Agent
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* ── 3. RIBBON ACTION TOOLBAR ──────────────────────────────────────── */}
          <div
            role="tabpanel"
            className="bg-[#FAF9F7] border-b border-zinc-200/80 px-4 sm:px-6 py-1.5 min-h-[60px] flex items-stretch gap-2 text-xs z-20 flex-shrink-0 overflow-x-auto"
          >
            {/* Home: format & cell editing */}
            {activeTab === 'home' && (
              <>
                <div className={RIBBON_GROUP}>
                  <div className="flex items-center gap-1 h-8">
                    <button
                      type="button"
                      onClick={() => {
                        const hot = hotInstanceRef.current
                        if (!hot) return
                        const sel = hot.getSelectedLast()
                        if (!sel) return
                        hot.setCellMeta(sel[0], sel[1], 'className', 'htBold')
                        hot.render()
                      }}
                      className={RIBBON_ICON_BTN}
                      title="Bold selected cell"
                      aria-label="Bold selected cell"
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const hot = hotInstanceRef.current
                        if (!hot) return
                        const sel = hot.getSelectedLast()
                        if (!sel) return
                        hot.setCellMeta(sel[0], sel[1], 'className', 'htItalic')
                        hot.render()
                      }}
                      className={RIBBON_ICON_BTN}
                      title="Italic selected cell"
                      aria-label="Italic selected cell"
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>

                    <span className="w-px h-5 bg-zinc-200 mx-0.5" aria-hidden="true" />

                    <label htmlFor="metron-number-format-select" className="sr-only">
                      Number format
                    </label>
                    <select
                      id="metron-number-format-select"
                      aria-label="Number format for selected cells"
                      value={activeCellFormat}
                      onChange={(e) => handleApplyNumberFormat(e.target.value as NumberFormatType)}
                      className="h-8 px-2 rounded-lg bg-white border border-zinc-200 text-xs font-medium text-zinc-800 focus:outline-none focus:border-[#107C41] focus:ring-1 focus:ring-[#107C41]/30 cursor-pointer shadow-2xs"
                    >
                      {NUMBER_FORMAT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleApplyNumberFormat('currency')}
                      aria-label="Format selection as currency"
                      title="Currency ($)"
                      className={`${activeCellFormat === 'currency' ? RIBBON_ICON_BTN_ACTIVE : RIBBON_ICON_BTN} font-bold`}
                    >
                      $
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyNumberFormat('percentage')}
                      aria-label="Format selection as percentage"
                      title="Percentage (%)"
                      className={`${activeCellFormat === 'percentage' ? RIBBON_ICON_BTN_ACTIVE : RIBBON_ICON_BTN} font-bold`}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyNumberFormat(activeCellFormat, true)}
                      aria-label="Apply current format to entire selected column"
                      title="Apply current number format to the entire active column"
                      className={RIBBON_BTN}
                    >
                      Format Col
                    </button>
                  </div>
                  <span className={RIBBON_GROUP_LABEL}>Format</span>
                </div>

                <div className={`${RIBBON_GROUP} last:border-r-0`}>
                  <div className="flex items-center gap-1 h-8">
                    <button
                      type="button"
                      onClick={handleInsertRow}
                      title="Insert row below selection"
                      className={RIBBON_BTN}
                    >
                      <Plus className="w-3.5 h-3.5 text-[#107C41]" /> Row
                    </button>
                    <button
                      type="button"
                      onClick={handleInsertCol}
                      title="Insert column to the right of selection"
                      className={RIBBON_BTN}
                    >
                      <Plus className="w-3.5 h-3.5 text-[#107C41]" /> Col
                    </button>
                    <span className="w-px h-5 bg-zinc-200 mx-0.5" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={handleDeleteRow}
                      title="Delete selected row"
                      className={`${RIBBON_BTN} hover:bg-red-50 hover:border-red-200 hover:text-red-700`}
                    >
                      <Minus className="w-3.5 h-3.5" /> Row
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteCol}
                      title="Delete selected column"
                      className={`${RIBBON_BTN} hover:bg-red-50 hover:border-red-200 hover:text-red-700`}
                    >
                      <Minus className="w-3.5 h-3.5" /> Col
                    </button>
                  </div>
                  <span className={RIBBON_GROUP_LABEL}>Cells</span>
                </div>
              </>
            )}

            {/* Data: sort, filter, find */}
            {activeTab === 'data' && (
              <>
                <div className={RIBBON_GROUP}>
                  <div className="flex items-center gap-1 h-8">
                    <button
                      type="button"
                      onClick={() => handleSortColumn(activeCellCoords.col, 'asc')}
                      aria-label="Sort selected column ascending"
                      title="Sort selected column A to Z"
                      className={sortState?.column === activeCellCoords.col && sortState.sortOrder === 'asc' ? RIBBON_BTN_ACTIVE : RIBBON_BTN}
                    >
                      <ArrowUpAZ className="w-3.5 h-3.5" /> A → Z
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSortColumn(activeCellCoords.col, 'desc')}
                      aria-label="Sort selected column descending"
                      title="Sort selected column Z to A"
                      className={sortState?.column === activeCellCoords.col && sortState.sortOrder === 'desc' ? RIBBON_BTN_ACTIVE : RIBBON_BTN}
                    >
                      <ArrowDownZA className="w-3.5 h-3.5" /> Z → A
                    </button>
                  </div>
                  <span className={RIBBON_GROUP_LABEL}>Sort</span>
                </div>

                <div className={RIBBON_GROUP}>
                  <div className="flex items-center gap-1 h-8">
                    <button
                      type="button"
                      onClick={() => {
                        setIsFindReplaceOpen(false)
                        setIsSortFilterOpen((v) => !v)
                      }}
                      aria-label="Open Sort and Filter panel"
                      aria-expanded={isSortFilterOpen}
                      className={isSortFilterOpen || activeFilters.length > 0 || sortState ? RIBBON_BTN_ACTIVE : RIBBON_BTN}
                    >
                      <Filter className="w-3.5 h-3.5" />
                      <span>Filter</span>
                      {activeFilters.length > 0 && (
                        <span className="ml-0.5 px-1.5 rounded-full bg-[#107C41] text-white text-[10px] font-bold">
                          {activeFilters.length}
                        </span>
                      )}
                    </button>
                    {(sortState || activeFilters.length > 0) && (
                      <button
                        type="button"
                        onClick={() => {
                          handleClearSort()
                          handleClearAllFilters()
                        }}
                        aria-label="Clear all sorting and filters"
                        title="Clear Sort & Filters"
                        className={`${RIBBON_BTN} hover:bg-red-50 hover:border-red-200 hover:text-red-700`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Clear
                      </button>
                    )}
                  </div>
                  <span className={RIBBON_GROUP_LABEL}>Filter</span>
                </div>

                <div className={`${RIBBON_GROUP} last:border-r-0`}>
                  <div className="flex items-center gap-1 h-8">
                    <button
                      type="button"
                      onClick={() => {
                        setIsSortFilterOpen(false)
                        setIsFindReplaceOpen((v) => !v)
                      }}
                      aria-label="Open Find and Replace panel"
                      aria-expanded={isFindReplaceOpen}
                      title="Find & Replace (Ctrl+F)"
                      className={isFindReplaceOpen ? RIBBON_BTN_ACTIVE : RIBBON_BTN}
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>Find &amp; Replace</span>
                    </button>
                  </div>
                  <span className={RIBBON_GROUP_LABEL}>Find</span>
                </div>
              </>
            )}

            {/* Formulas */}
            {activeTab === 'formulas' && (
              <>
                <div className={RIBBON_GROUP}>
                  <div className="flex items-center gap-1 h-8">
                    <button
                      type="button"
                      onClick={handleAutoSum}
                      title="Insert SUM formula above the active cell"
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#EAF5EE] hover:bg-emerald-100 text-[#0D361C] border border-emerald-200 font-bold text-xs cursor-pointer shadow-2xs transition-colors whitespace-nowrap"
                    >
                      <Sigma className="w-3.5 h-3.5 text-[#107C41]" /> AutoSum
                    </button>
                  </div>
                  <span className={RIBBON_GROUP_LABEL}>Calculate</span>
                </div>

                <div className={`${RIBBON_GROUP} last:border-r-0`}>
                  <div className="flex items-center gap-1 h-8">
                    {['SUM', 'AVERAGE', 'COUNT', 'MAX', 'MIN', 'IF'].map((fn) => (
                      <button
                        key={fn}
                        type="button"
                        title={`Insert =${fn}() into ${activeCellAddress}`}
                        onClick={() => {
                          const formula = `=${fn}()`
                          setFormulaValue(formula)
                          if (hotInstanceRef.current) {
                            const { row, col } = activeCellCoords
                            hotInstanceRef.current.setDataAtCell(row, col, formula)
                            updateData(hotInstanceRef.current.getSourceData() as Array<Array<string | number | boolean>>)
                          }
                        }}
                        className="h-8 px-2.5 rounded-lg border border-zinc-200 bg-white text-xs font-mono font-bold text-zinc-700 hover:border-[#107C41]/50 hover:bg-emerald-50 hover:text-[#107C41] transition-colors cursor-pointer shadow-2xs"
                      >
                        {fn}
                      </button>
                    ))}
                    <span className="ml-2 text-[10px] text-zinc-400 hidden md:inline whitespace-nowrap">
                      Inserts into <strong className="font-mono text-zinc-600 font-semibold">{activeCellAddress}</strong>
                    </span>
                  </div>
                  <span className={RIBBON_GROUP_LABEL}>Functions</span>
                </div>
              </>
            )}

            {/* AI Assistant */}
            {activeTab === 'ai' && (
              <div className="flex-1 flex flex-col justify-center gap-1.5 w-full py-0.5">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full">
                  <div className="relative flex-1 w-full">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={aiInstruction}
                      onChange={(e) => setAiInstruction(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAiModify()
                      }}
                      placeholder="Ask Metron Agent to edit this sheet or build charts (e.g. 'Add a 15% tax column')…"
                      disabled={isAiProcessing}
                      className="w-full h-8 pl-8 pr-3 rounded-lg border border-zinc-200 bg-white text-xs placeholder:text-zinc-400 focus:outline-none focus:border-[#107C41] focus:ring-1 focus:ring-[#107C41]/30 disabled:opacity-60"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAiModify()}
                    disabled={isAiProcessing || !aiInstruction.trim()}
                    className="inline-flex items-center justify-center gap-1.5 h-8 px-4 rounded-lg bg-[#107C41] hover:bg-[#0D6234] text-white font-semibold text-xs disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer shadow-2xs"
                  >
                    {isAiProcessing ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Agent Working…</span>
                      </>
                    ) : (
                      <>
                        <span>Run Agent</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Try</span>
                  {[
                    ['Add a 15% Tax column', '+ Tax'],
                    ['Add a Summary Total row at the bottom', 'Σ Totals'],
                  ].map(([prompt, label]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => handleAiModify(prompt)}
                      disabled={isAiProcessing}
                      className="inline-flex items-center h-6 px-2 rounded-md bg-white border border-zinc-200 text-zinc-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#107C41] transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleGenerateCharts}
                    disabled={isGeneratingCharts}
                    className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-white border border-zinc-200 text-zinc-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#107C41] transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
                  >
                    <BarChart3 className="w-3 h-3" />
                    {isGeneratingCharts ? 'Building Charts…' : 'Chart Slides'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* AI Context notification banner */}
      {aiNotice && (
        <div className="px-4 py-1.5 bg-emerald-50 border-b border-emerald-200 text-emerald-900 text-[11px] flex items-center justify-between flex-shrink-0">
          <span className="truncate">
            <strong className="font-semibold text-[#107C41]">AI Context:</strong> {aiNotice}
          </span>
          <button onClick={() => setAiNotice(null)} className="text-emerald-600 hover:text-emerald-800 ml-2 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* ── 4. SLIDES CANVAS (GAMMA PRESENTATION VIEWPORT) ────────────────── */}
      {/*
        Warm presentation canvas background (#ECEAE5).
        Generous vertical padding (py-10 md:py-16) and spacious gap between slides (space-y-16 md:space-y-24).
        Slides are widescreen (w-[94%] max-w-[1360px] 2xl:max-w-[1480px]).
      */}
      <div
        ref={slidesContainerRef}
        className="flex-1 overflow-y-auto overflow-x-hidden bg-[#ECEAE5] py-8 sm:py-12 md:py-16 space-y-14 sm:space-y-20 md:space-y-24 relative z-0"
        style={{ scrollSnapType: 'y proximity' }}
      >
        {/* ── SLIDE 0: SPREADSHEET SLIDE CARD ─────────────────────────────── */}
        <section
          ref={(el) => {
            slideRefsRef.current[0] = el
          }}
          data-slide-index={0}
          className="w-full flex flex-col items-center justify-center scroll-mt-6"
          style={{ scrollSnapAlign: 'center' }}
        >
          {/* Gamma Presentation Slide Card Container */}
          <div className="w-[94%] max-w-[1360px] 2xl:max-w-[1480px] h-[82vh] min-h-[560px] max-h-[860px] bg-white rounded-2xl sm:rounded-3xl shadow-2xl shadow-zinc-900/10 border border-zinc-200/90 flex flex-col overflow-hidden relative ring-1 ring-black/[0.04] transition-all">
            {/* Slide Card Header */}
            <div className="px-6 sm:px-8 py-4 bg-[#FAF9F7] border-b border-zinc-200/80 flex items-center justify-between gap-4 flex-shrink-0">
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="text-[11px] font-bold tracking-wider uppercase px-3 py-1 rounded-full bg-zinc-200/90 text-zinc-800 font-mono flex-shrink-0">
                  Slide 1
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md border border-emerald-200 bg-emerald-50 text-[#107C41] flex-shrink-0">
                  Spreadsheet
                </span>
                <h2 className="text-base sm:text-lg font-bold text-zinc-900 tracking-tight leading-snug truncate max-w-xl xl:max-w-2xl">
                  {title || 'Spreadsheet Dataset'}
                </h2>
              </div>

              {/* Card Header Right: stats + next slide button */}
              <div className="flex items-center gap-3 flex-shrink-0">
                <span className="text-[11px] text-zinc-500 font-mono hidden sm:inline">
                  {gridData.length} rows • {columns.length} columns
                </span>

                {charts.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => scrollToSlide(1)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-zinc-200 text-[#107C41] hover:bg-emerald-50 font-semibold text-xs transition-colors cursor-pointer shadow-2xs"
                  >
                    <span>View Charts</span>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                ) : !readOnly ? (
                  <button
                    type="button"
                    onClick={handleGenerateCharts}
                    disabled={isGeneratingCharts}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#107C41] hover:bg-[#0D6234] text-white font-semibold text-xs transition-all cursor-pointer shadow-2xs disabled:opacity-50"
                  >
                    <svg className="w-3.5 h-3.5 text-emerald-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    <span>Generate Charts</span>
                  </button>
                ) : null}
              </div>
            </div>

            {/* Embedded Formula Bar inside the Spreadsheet Slide Card */}
            <div className="h-8 bg-white border-b border-zinc-200/80 px-4 sm:px-6 flex items-center gap-2 text-xs flex-shrink-0">
              <div className="w-14 h-6 px-2 bg-zinc-50 border border-zinc-200 rounded flex items-center justify-center font-mono font-bold text-zinc-800 text-[11px]">
                {activeCellAddress}
              </div>

              {!readOnly && (
                <div className="flex items-center gap-0.5 text-zinc-400">
                  <button
                    onClick={() => {
                      if (hotInstanceRef.current) {
                        const val = hotInstanceRef.current.getSourceDataAtCell(activeCellCoords.row, activeCellCoords.col)
                        setFormulaValue(val !== null && val !== undefined ? String(val) : '')
                      }
                    }}
                    className="w-5 h-5 flex items-center justify-center hover:bg-zinc-100 hover:text-red-600 rounded text-xs cursor-pointer"
                    title="Cancel edit"
                  >
                    ✕
                  </button>
                  <button
                    onClick={handleFormulaBarApply}
                    className="w-5 h-5 flex items-center justify-center hover:bg-zinc-100 hover:text-emerald-700 rounded text-xs font-bold cursor-pointer"
                    title="Apply formula"
                  >
                    ✓
                  </button>
                  <button
                    onClick={handleAutoSum}
                    className="w-6 h-5 flex items-center justify-center hover:bg-zinc-100 text-[#107C41] font-serif font-bold text-xs cursor-pointer"
                    title="Insert SUM function"
                  >
                    fx
                  </button>
                </div>
              )}

              <div className="flex-1 h-6 relative">
                <input
                  type="text"
                  value={formulaValue}
                  readOnly={readOnly}
                  onChange={(e) => {
                    if (!readOnly) setFormulaValue(e.target.value)
                  }}
                  onKeyDown={(e) => {
                    if (!readOnly && e.key === 'Enter') handleFormulaBarApply()
                  }}
                  onBlur={() => {
                    if (!readOnly) handleFormulaBarApply()
                  }}
                  className="w-full h-full px-2 text-xs font-mono text-zinc-900 bg-transparent border-none focus:outline-none focus:bg-zinc-50/50 rounded"
                  placeholder={readOnly ? 'Cell value / formula' : 'Type value or formula (e.g. =SUM(A1:A10))'}
                />
              </div>
            </div>

            {/* Handsontable Grid Area */}
            <div className="flex-1 w-full overflow-hidden bg-white relative z-0 isolate">
              <div ref={containerRef} className="w-full h-full text-xs" />

              {!readOnly && (
                <>
                  <FindReplacePanel
                    isOpen={isFindReplaceOpen}
                    onClose={handleCloseFindReplace}
                    findQuery={findQuery}
                    replaceText={replaceText}
                    caseSensitive={caseSensitive}
                    wholeCell={wholeCell}
                    matchCount={searchMatches.length}
                    activeMatchIndex={activeMatchIndex}
                    onFindQueryChange={handleFindQueryChange}
                    onReplaceTextChange={setReplaceText}
                    onCaseSensitiveChange={handleCaseSensitiveChange}
                    onWholeCellChange={handleWholeCellChange}
                    onNextMatch={handleNextMatch}
                    onPrevMatch={handlePrevMatch}
                    onReplaceCurrent={handleReplaceCurrent}
                    onReplaceAll={handleReplaceAll}
                  />

                  <SortFilterPanel
                    isOpen={isSortFilterOpen}
                    onClose={() => setIsSortFilterOpen(false)}
                    columns={columns}
                    selectedCol={activeCellCoords.col}
                    sortState={sortState}
                    activeFilters={activeFilters}
                    onSortColumn={handleSortColumn}
                    onClearSort={handleClearSort}
                    onApplyFilter={handleApplyFilter}
                    onRemoveFilter={handleRemoveFilter}
                    onClearAllFilters={handleClearAllFilters}
                  />
                </>
              )}
            </div>

            {/* Slide Card Bottom Footer: Tabs & Selection Stats */}
            <div className="h-8 bg-[#FAF9F7] border-t border-zinc-200/80 px-4 sm:px-6 flex items-center justify-between text-[11px] text-zinc-600 flex-shrink-0">
              <div className="flex items-center gap-1.5">
                <div
                  className="flex items-center px-3 py-1 bg-white border border-zinc-200/80 border-b-0 rounded-t text-[#107C41] font-bold shadow-2xs select-none"
                  title={`Active Sheet: ${sheetName}`}
                >
                  {sheetName}
                </div>
                <button
                  type="button"
                  onClick={handleInsertRow}
                  className="w-5 h-5 flex items-center justify-center rounded hover:bg-zinc-200 text-zinc-500 font-bold cursor-pointer text-xs"
                  title="Add row"
                >
                  +
                </button>
              </div>

              {/* Selection metrics */}
              <div className="flex items-center gap-4 font-mono text-[11px]">
                {selectionStats.hasNumbers && (
                  <>
                    <span>
                      Avg: <strong className="text-zinc-800 font-semibold">{selectionStats.avg}</strong>
                    </span>
                    <span>
                      Sum: <strong className="text-zinc-800 font-semibold">{selectionStats.sum}</strong>
                    </span>
                  </>
                )}
                <span>
                  Count: <strong className="text-zinc-800 font-semibold">{selectionStats.count}</strong>
                </span>
                <span className="hidden sm:inline text-zinc-300">|</span>
                <span className="hidden sm:inline font-sans text-emerald-800 font-semibold">Ready</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── SLIDES 1..N: CHART SLIDES ───────────────────────────────────── */}
        {charts.map((chart, i) => (
          <section
            key={chart.recommendation.id}
            ref={(el) => {
              slideRefsRef.current[i + 1] = el
            }}
            data-slide-index={i + 1}
            className="w-full flex flex-col items-center justify-center scroll-mt-6"
            style={{ scrollSnapAlign: 'center' }}
          >
            <ChartSlide
              chart={chart}
              index={i}
              total={charts.length}
              overallInsight={overallInsight}
              onRemove={removeChart}
              onScrollUp={() => scrollToSlide(i)}
              onScrollDown={() => scrollToSlide(i + 2)}
            />
          </section>
        ))}

        {/* ── EMPTY SLIDE STATE (WHEN NO CHARTS GENERATED YET) ────────────── */}
        {charts.length === 0 && !isGeneratingCharts && (
          <section
            ref={(el) => {
              slideRefsRef.current[1] = el
            }}
            data-slide-index={1}
            className="w-full flex flex-col items-center justify-center scroll-mt-6"
            style={{ scrollSnapAlign: 'center' }}
          >
            <div className="w-[94%] max-w-[1360px] 2xl:max-w-[1480px] h-[82vh] min-h-[560px] max-h-[860px] bg-white rounded-2xl sm:rounded-3xl shadow-2xl shadow-zinc-900/10 border border-zinc-200/90 flex flex-col items-center justify-center p-8 text-center relative ring-1 ring-black/[0.04]">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#107C41] mx-auto flex items-center justify-center mb-4 shadow-sm border border-emerald-100">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <span className="text-[11px] font-bold tracking-wider uppercase px-3 py-1 rounded-full bg-zinc-100 text-zinc-600 font-mono mb-2">
                Slide 2 • Visualizations
              </span>
              <h3 className="text-xl font-bold text-zinc-900 tracking-tight mb-2">
                Create AI Chart Slides
              </h3>
              <p className="text-sm text-zinc-500 max-w-md mx-auto leading-relaxed mb-6">
                Metron AI automatically detects trends, distributions, and metrics from your spreadsheet and presents them as presentation slides.
              </p>
              <button
                type="button"
                onClick={handleGenerateCharts}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-[#107C41] hover:bg-[#0D6234] shadow-sm transition-all cursor-pointer"
              >
                <svg className="w-4 h-4 text-emerald-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <span>Generate Presentation Slides</span>
              </button>
            </div>
          </section>
        )}

        {/* ── LOADING SLIDE STATE ─────────────────────────────────────────── */}
        {isGeneratingCharts && (
          <section
            className="w-full flex flex-col items-center justify-center scroll-mt-6"
            style={{ scrollSnapAlign: 'center' }}
          >
            <div className="w-[94%] max-w-[1360px] 2xl:max-w-[1480px] h-[82vh] min-h-[560px] max-h-[860px] bg-white rounded-2xl sm:rounded-3xl shadow-2xl shadow-zinc-900/10 border border-zinc-200/90 flex flex-col items-center justify-center p-8 text-center ring-1 ring-black/[0.04]">
              <div className="w-14 h-14 rounded-full border-4 border-emerald-100 border-t-[#107C41] animate-spin mb-4" />
              <h3 className="text-base font-bold text-zinc-900 mb-1">
                Metron Agent is Building Slides…
              </h3>
              <p className="text-xs text-zinc-400 max-w-sm">
                Analyzing categorical and numeric dimensions to build your presentation cards
              </p>
            </div>
          </section>
        )}
      </div>

      {/* ── 5. FLOATING SLIDE DOCK (GAMMA STYLE FLOATING PILL) ─────────────── */}
      <div className="fixed right-5 top-1/2 -translate-y-1/2 flex flex-col items-center gap-2.5 z-40 bg-white/95 backdrop-blur-md p-2.5 rounded-2xl shadow-xl border border-zinc-200/80 ring-1 ring-black/5">
        <button
          type="button"
          onClick={() => scrollToSlide(0)}
          className={`w-3.5 h-3.5 rounded-full transition-all cursor-pointer ${activeSlide === 0
              ? 'bg-[#107C41] scale-125 ring-2 ring-emerald-300 shadow-xs'
              : 'bg-zinc-300 hover:bg-zinc-400'
            }`}
          title="Slide 1: Spreadsheet"
        />

        {charts.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => scrollToSlide(i + 1)}
            className={`w-3.5 h-3.5 rounded-full transition-all cursor-pointer ${activeSlide === i + 1
                ? 'bg-[#107C41] scale-125 ring-2 ring-emerald-300 shadow-xs'
                : 'bg-zinc-300 hover:bg-zinc-400'
              }`}
            title={`Slide ${i + 2}: Chart ${i + 1}`}
          />
        ))}

        {charts.length === 0 && (
          <button
            type="button"
            onClick={() => scrollToSlide(1)}
            className={`w-3.5 h-3.5 rounded-full transition-all cursor-pointer ${activeSlide === 1
                ? 'bg-[#107C41] scale-125 ring-2 ring-emerald-300 shadow-xs'
                : 'bg-zinc-300 hover:bg-zinc-400'
              }`}
            title="Slide 2: Charts Placeholder"
          />
        )}
      </div>

      {/* Spreadsheet Import Modal */}
      {!readOnly && (
        <SpreadsheetImportModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          currentTitle={title}
          onImportComplete={handleImportComplete}
        />
      )}

      {/* Shareable Link Modal */}
      {!readOnly && isShareModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-zinc-900">Share Spreadsheet</h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Anyone with the link can view a read-only copy of this spreadsheet and its charts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-700 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80">
              <div>
                <div className="text-xs font-semibold text-zinc-900">Public read-only link</div>
                <div className="text-[11px] text-zinc-500">
                  {isPublic ? 'Enabled — viewable by anyone with the link' : 'Disabled — private to you'}
                </div>
              </div>
              <button
                type="button"
                disabled={isUpdatingShare}
                onClick={() => handleToggleShare(!isPublic)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${isPublic ? 'bg-[#107C41]' : 'bg-zinc-300'
                  }`}
                aria-pressed={isPublic}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-xs ${isPublic ? 'translate-x-6' : 'translate-x-1'
                    }`}
                />
              </button>
            </div>

            {isPublic && shareId && (
              <div className="space-y-2">
                <label className="block text-[11px] font-semibold text-zinc-700">Shareable URL</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    onFocus={(e) => e.target.select()}
                    className="flex-1 px-3 py-2 text-xs font-mono bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-800 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="px-3.5 py-2 rounded-lg bg-[#107C41] hover:bg-[#0D6234] text-white text-xs font-semibold transition-colors cursor-pointer flex-shrink-0"
                  >
                    {copiedShareLink ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-[#107C41] hover:underline font-medium"
                  >
                    Open read-only preview ↗
                  </a>
                  <button
                    type="button"
                    disabled={isUpdatingShare}
                    onClick={() => handleToggleShare(true, true)}
                    className="text-[11px] text-zinc-500 hover:text-zinc-800 font-medium cursor-pointer disabled:opacity-50"
                  >
                    Regenerate link
                  </button>
                </div>
              </div>
            )}

            {shareError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {shareError}
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                className="px-4 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
