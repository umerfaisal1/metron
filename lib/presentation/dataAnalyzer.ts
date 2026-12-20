import { analyzeSheet, analyzeWorkbook, parseNumericValue } from '@/lib/charts/analysisEngine'
import { recommendChartsWithAI } from '@/lib/charts/aiChartEngine'
import { buildChartDataAndOption } from '@/lib/charts/aggregationEngine'
import { evaluateGridFormulas } from '@/lib/charts/formulaEvaluator'
import { ProcessedChartData } from '@/lib/charts/types'
import { ColumnStatSummary, DatasetSummary, SlideChartSpec } from './types'

export interface RawDatasetInput {
  title: string
  columns: Array<{ title: string; type?: string }>
  data: Array<Array<string | number | boolean | null>>
}

/**
 * Deterministically analyzes a spreadsheet or uploaded CSV/Excel dataset.
 * Reuses Metron's existing `analyzeSheet` & `evaluateGridFormulas` so all
 * numerical claims and statistics are 100% grounded in actual data.
 */
export function analyzeDatasetForPresentation(dataset: RawDatasetInput): DatasetSummary {
  const columns = dataset.columns || []
  const rawRows = (dataset.data || []).map((row) =>
    (Array.isArray(row) ? row : []).map((cell) => (cell === null || cell === undefined ? '' : cell))
  )

  const evaluatedRows = evaluateGridFormulas(rawRows)
  const sheetAnalysis = analyzeSheet(dataset.title || 'Dataset', columns, evaluatedRows)

  const dataRows =
    sheetAnalysis.hasSummaryRow && sheetAnalysis.summaryRowIndex !== undefined
      ? evaluatedRows.slice(0, sheetAnalysis.summaryRowIndex)
      : evaluatedRows

  const rowCount = dataRows.length
  const colSummaries: ColumnStatSummary[] = sheetAnalysis.columns.map((col, colIdx) => {
    const colValues = dataRows.map((r) => (r ? r[colIdx] : null))
    const missingCount = colValues.filter(
      (v) => v === null || v === undefined || String(v).trim() === ''
    ).length

    let topValues: Array<{ value: string; count: number }> | undefined
    if (col.detectedRole === 'categorical') {
      const freq = new Map<string, number>()
      for (const v of colValues) {
        if (v !== null && v !== undefined && String(v).trim() !== '') {
          const key = String(v).trim()
          freq.set(key, (freq.get(key) || 0) + 1)
        }
      }
      topValues = Array.from(freq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([value, count]) => ({ value, count }))
    }

    return {
      name: col.title,
      role: col.detectedRole,
      nonNullCount: col.nonNullCount,
      missingCount,
      distinctCount: col.distinctCount,
      min: col.stats?.min,
      max: col.stats?.max,
      sum: col.stats?.sum,
      avg: col.stats?.avg,
      topValues,
    }
  })

  const keyFindings: string[] = [...sheetAnalysis.suggestedInsights]

  // Quantitative summaries & outlier detection
  const quantCols = colSummaries.filter((c) => c.role === 'quantitative')
  const catCols = colSummaries.filter((c) => c.role === 'categorical')
  const tempCols = colSummaries.filter((c) => c.role === 'temporal')

  for (const qCol of quantCols.slice(0, 3)) {
    const colIdx = columns.findIndex((c) => c.title === qCol.name)
    if (colIdx < 0) continue

    const nums = dataRows
      .map((r) => parseNumericValue(r[colIdx]))
      .filter((n): n is number => n !== null)

    if (nums.length >= 4) {
      const mean = nums.reduce((a, b) => a + b, 0) / nums.length
      const variance = nums.reduce((a, b) => a + (b - mean) ** 2, 0) / nums.length
      const std = Math.sqrt(variance)
      if (std > 0) {
        const outliers = nums.filter((n) => Math.abs(n - mean) > 2 * std)
        if (outliers.length > 0) {
          keyFindings.push(
            `${qCol.name} contains ${outliers.length} statistical outlier${outliers.length > 1 ? 's' : ''} (>2 SD from mean ${formatCompactNumber(mean)}).`
          )
        }
      }
    }
  }

  // Category-to-Metric concentration finding
  if (catCols.length > 0 && quantCols.length > 0) {
    const catIdx = columns.findIndex((c) => c.title === catCols[0].name)
    const metIdx = columns.findIndex((c) => c.title === quantCols[0].name)
    if (catIdx >= 0 && metIdx >= 0) {
      const grouped = new Map<string, number>()
      let grandTotal = 0
      for (const r of dataRows) {
        const cat = String(r[catIdx] ?? '').trim()
        const val = parseNumericValue(r[metIdx])
        if (cat && val !== null) {
          grouped.set(cat, (grouped.get(cat) || 0) + val)
          grandTotal += val
        }
      }
      const sorted = Array.from(grouped.entries()).sort((a, b) => b[1] - a[1])
      if (sorted.length > 1 && grandTotal > 0) {
        const [topName, topVal] = sorted[0]
        const sharePct = ((topVal / grandTotal) * 100).toFixed(1)
        keyFindings.push(
          `"${topName}" is the largest ${catCols[0].name} by ${quantCols[0].name}, contributing ${formatCompactNumber(topVal)} (${sharePct}% of total).`
        )
      }
    }
  }

  // Temporal trend finding (first half vs second half)
  if (tempCols.length > 0 && quantCols.length > 0) {
    const metIdx = columns.findIndex((c) => c.title === quantCols[0].name)
    if (metIdx >= 0) {
      const nums = dataRows
        .map((r) => parseNumericValue(r[metIdx]))
        .filter((n): n is number => n !== null)
      if (nums.length >= 4) {
        const mid = Math.floor(nums.length / 2)
        const firstAvg = nums.slice(0, mid).reduce((a, b) => a + b, 0) / mid
        const secondAvg = nums.slice(mid).reduce((a, b) => a + b, 0) / (nums.length - mid)
        if (firstAvg !== 0) {
          const pctChange = ((secondAvg - firstAvg) / Math.abs(firstAvg)) * 100
          const dir = pctChange >= 0 ? 'increased' : 'decreased'
          keyFindings.push(
            `Across the sequence, ${quantCols[0].name} ${dir} by ${Math.abs(pctChange).toFixed(1)}% from the first half (avg ${formatCompactNumber(firstAvg)}) to the second half (avg ${formatCompactNumber(secondAvg)}).`
          )
        }
      }
    }
  }

  // Missing data note
  const colsWithMissing = colSummaries.filter((c) => rowCount > 0 && c.missingCount / rowCount > 0.1)
  if (colsWithMissing.length > 0) {
    keyFindings.push(
      `Data quality note: ${colsWithMissing.map((c) => `${c.name} (${c.missingCount} missing)`).join(', ')}.`
    )
  }

  // Sample rows (max 8)
  const sampleRows = dataRows.slice(0, 8).map((row) => {
    const record: Record<string, string | number | boolean | null> = {}
    columns.forEach((col, i) => {
      const val = row[i]
      record[col.title] =
        typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean'
          ? val
          : val == null
          ? null
          : String(val)
    })
    return record
  })

  return {
    sourceName: dataset.title || 'Dataset',
    rowCount,
    columnCount: columns.length,
    hasSummaryRow: sheetAnalysis.hasSummaryRow,
    columns: colSummaries,
    keyFindings: Array.from(new Set(keyFindings)),
    sampleRows,
  }
}

/**
 * Converts a Metron workspace `ProcessedChartData` into a portable `SlideChartSpec`
 * while preserving the original `echartsOption` and analytical explanation.
 */
export function extractChartSpecFromProcessedChart(chart: ProcessedChartData): SlideChartSpec {
  const opt = (chart.echartsOption || {}) as Record<string, unknown>
  const rec = chart.recommendation

  let categories: string[] = []
  const series: Array<{ name: string; data: number[] }> = []

  const xAxis = opt.xAxis as { data?: unknown[] } | Array<{ data?: unknown[] }> | undefined
  const rawXAxis = Array.isArray(xAxis) ? xAxis[0] : xAxis
  if (rawXAxis && Array.isArray(rawXAxis.data)) {
    categories = rawXAxis.data.map((v) => String(v))
  }

  const rawSeries = Array.isArray(opt.series) ? (opt.series as Array<Record<string, unknown>>) : []

  if (rec.chartType === 'pie' && rawSeries.length > 0) {
    const pieData = Array.isArray(rawSeries[0].data)
      ? (rawSeries[0].data as Array<{ name?: unknown; value?: unknown }>)
      : []
    categories = pieData.map((d) => String(d?.name ?? ''))
    series.push({
      name: String(rawSeries[0].name || rec.title || 'Distribution'),
      data: pieData.map((d) => Number(d?.value ?? 0) || 0),
    })
  } else {
    for (const s of rawSeries) {
      if (!s) continue
      const dataArr = Array.isArray(s.data) ? s.data : []
      const nums = dataArr.map((item) => {
        if (typeof item === 'number') return isFinite(item) ? item : 0
        if (Array.isArray(item)) return Number(item[1] ?? item[0] ?? 0) || 0
        if (item && typeof item === 'object' && 'value' in item) {
          return Number((item as { value: unknown }).value) || 0
        }
        return Number(item) || 0
      })
      series.push({
        name: String(s.name || rec.yAxisColumns?.[0] || 'Value'),
        data: nums,
      })
    }
  }

  const chartType =
    rec.chartType === 'line' ||
    rec.chartType === 'pie' ||
    rec.chartType === 'area' ||
    rec.chartType === 'scatter'
      ? rec.chartType
      : 'bar'

  return {
    chartId: rec.id,
    title: rec.title,
    chartType,
    categories,
    series,
    explanation: rec.explanation || rec.description,
    echartsOption: opt,
  }
}

export function formatCompactNumber(val: number): string {
  if (!isFinite(val)) return '0'
  const abs = Math.abs(val)
  if (abs >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(2)}B`
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`
  if (abs >= 10_000) return `${(val / 1_000).toFixed(1)}K`
  return Number.isInteger(val) ? val.toLocaleString('en-US') : val.toFixed(2)
}

/**
 * Automatically generates data-grounded `SlideChartSpec` items from a raw dataset
 * when no pre-saved workspace charts are available (e.g. CSV/Excel uploads or new sheets).
 */
export async function generateChartSpecsFromDataset(
  dataset: RawDatasetInput
): Promise<SlideChartSpec[]> {
  if (!dataset.columns?.length || !dataset.data?.length) return []

  const workbookAnalysis = analyzeWorkbook(
    dataset.title || 'Dataset',
    [{ name: 'Sheet1', columns: dataset.columns, data: dataset.data }],
    0
  )

  if (!workbookAnalysis.activeSheet.isSuitableForVisualization) {
    return []
  }

  const aiResponse = await recommendChartsWithAI(workbookAnalysis, dataset.data)
  if (!aiResponse.isSuitableForVisualization || !Array.isArray(aiResponse.charts)) {
    return []
  }

  const specs: SlideChartSpec[] = []
  for (const recommendation of aiResponse.charts.slice(0, 4)) {
    try {
      const processed = buildChartDataAndOption(recommendation, dataset.columns, dataset.data)
      const spec = extractChartSpecFromProcessedChart(processed)
      if (spec.categories.length > 0 && spec.series.length > 0) {
        specs.push(spec)
      }
    } catch (err) {
      console.warn(`Skipping auto-generated chart "${recommendation.title}":`, err)
    }
  }

  return specs
}
