export type PresentationThemeId =
  | 'corporate'
  | 'minimal'
  | 'modern'
  | 'academic'
  | 'analytics'
  | 'dark'
  | 'light'

export type SlideLayoutType =
  | 'title'
  | 'executive_summary'
  | 'kpi_grid'
  | 'chart_focus'
  | 'comparison'
  | 'table'
  | 'two_column'
  | 'recommendations'
  | 'conclusion'

export type PresentationTone =
  | 'executive'
  | 'analytical'
  | 'persuasive'
  | 'educational'
  | 'concise'

export type PresentationStyle = 'data-driven' | 'storytelling' | 'minimal'

export type PresentationStatus = 'draft' | 'generating' | 'ready' | 'failed'

export interface SlideMetric {
  label: string
  value: string
  delta?: string
  trend?: 'up' | 'down' | 'neutral'
  note?: string
}

export interface SlideTableData {
  headers: string[]
  rows: Array<Array<string | number>>
  caption?: string
}

export interface SlideChartSpec {
  chartId?: string
  title: string
  chartType: 'bar' | 'line' | 'pie' | 'area' | 'scatter'
  categories: string[]
  series: Array<{ name: string; data: number[] }>
  explanation?: string
  echartsOption?: Record<string, unknown>
}

export interface PresentationSlide {
  id: string
  order: number
  layout: SlideLayoutType
  title: string
  subtitle?: string
  body?: string
  bullets?: string[]
  metrics?: SlideMetric[]
  table?: SlideTableData
  chart?: SlideChartSpec
  rightColumnTitle?: string
  rightColumnBullets?: string[]
  callout?: string
  speakerNotes?: string
  sourceRefs?: string[]
  imageUrl?: string
}

export interface PresentationConfig {
  topic?: string
  audience?: string
  purpose?: string
  slideCount: number
  language: string
  tone: PresentationTone
  style: PresentationStyle
  additionalInstructions?: string
}

export interface ColumnStatSummary {
  name: string
  role: 'temporal' | 'categorical' | 'quantitative' | 'identifier'
  nonNullCount: number
  missingCount: number
  distinctCount: number
  min?: number
  max?: number
  sum?: number
  avg?: number
  topValues?: Array<{ value: string; count: number }>
}

export interface DatasetSummary {
  sourceName: string
  rowCount: number
  columnCount: number
  hasSummaryRow: boolean
  columns: ColumnStatSummary[]
  keyFindings: string[]
  sampleRows: Array<Record<string, string | number | boolean | null>>
}

export interface PresentationDeck {
  id: string
  userId?: string | null
  spreadsheetId?: string | null
  title: string
  subtitle?: string
  themeId: PresentationThemeId
  config: PresentationConfig
  slides: PresentationSlide[]
  sourceSummary?: DatasetSummary | null
  provider: string
  status: PresentationStatus
  exportMetadata?: {
    lastPptxExportAt?: string
    lastPdfExportAt?: string
    [key: string]: unknown
  }
  createdAt: string
  updatedAt: string
}

export interface GeneratePresentationInput {
  prompt: string
  title?: string
  spreadsheetId?: string
  dataset?: {
    title: string
    columns: Array<{ title: string; type?: string }>
    data: Array<Array<string | number | boolean | null>>
  }
  existingCharts?: Array<{
    id: string
    title: string
    chartType: string
    description?: string
    explanation?: string
    echartsOption: Record<string, unknown>
  }>
  config?: Partial<PresentationConfig>
  themeId?: PresentationThemeId
  preferredProvider?: 'native-gemini' | 'gamma'
  saveToDb?: boolean
  preserveDeckId?: string
  sourceSummary?: DatasetSummary | null
  existingChartSpecs?: SlideChartSpec[]
}

export interface ReviseSlideInput {
  deck: PresentationDeck
  slideId: string
  instruction: string
}

const VALID_LAYOUTS: SlideLayoutType[] = [
  'title',
  'executive_summary',
  'kpi_grid',
  'chart_focus',
  'comparison',
  'table',
  'two_column',
  'recommendations',
  'conclusion',
]

const VALID_THEMES: PresentationThemeId[] = [
  'corporate',
  'minimal',
  'modern',
  'academic',
  'analytics',
  'dark',
  'light',
]

export function isValidThemeId(val: unknown): val is PresentationThemeId {
  return typeof val === 'string' && VALID_THEMES.includes(val as PresentationThemeId)
}

export function isValidLayout(val: unknown): val is SlideLayoutType {
  return typeof val === 'string' && VALID_LAYOUTS.includes(val as SlideLayoutType)
}

export function sanitizeSlide(raw: Partial<PresentationSlide>, index: number): PresentationSlide {
  const layout: SlideLayoutType = isValidLayout(raw.layout) ? raw.layout : 'executive_summary'

  const bullets = Array.isArray(raw.bullets)
    ? raw.bullets.map((b) => String(b).trim()).filter(Boolean).slice(0, 6)
    : undefined

  const rightColumnBullets = Array.isArray(raw.rightColumnBullets)
    ? raw.rightColumnBullets.map((b) => String(b).trim()).filter(Boolean).slice(0, 6)
    : undefined

  const metrics = Array.isArray(raw.metrics)
    ? raw.metrics
        .filter((m) => m && typeof m.label === 'string' && typeof m.value !== 'undefined')
        .map((m) => ({
          label: String(m.label).trim(),
          value: String(m.value).trim(),
          delta: m.delta ? String(m.delta).trim() : undefined,
          trend: m.trend === 'up' || m.trend === 'down' ? m.trend : ('neutral' as const),
          note: m.note ? String(m.note).trim() : undefined,
        }))
        .slice(0, 6)
    : undefined

  let table: SlideTableData | undefined
  if (raw.table && Array.isArray(raw.table.headers) && Array.isArray(raw.table.rows)) {
    const headers = raw.table.headers.map((h) => String(h).trim()).slice(0, 8)
    const rows = raw.table.rows
      .slice(0, 12)
      .map((r) => (Array.isArray(r) ? r.slice(0, headers.length).map((c) => (typeof c === 'number' ? c : String(c ?? ''))) : []))
    if (headers.length > 0 && rows.length > 0) {
      table = {
        headers,
        rows,
        caption: raw.table.caption ? String(raw.table.caption).trim() : undefined,
      }
    }
  }

  let chart: SlideChartSpec | undefined
  if (raw.chart && Array.isArray(raw.chart.categories) && Array.isArray(raw.chart.series)) {
    const validType =
      raw.chart.chartType === 'line' ||
      raw.chart.chartType === 'pie' ||
      raw.chart.chartType === 'area' ||
      raw.chart.chartType === 'scatter'
        ? raw.chart.chartType
        : 'bar'
    chart = {
      chartId: raw.chart.chartId ? String(raw.chart.chartId) : undefined,
      title: String(raw.chart.title || raw.title || 'Data Visualization').trim(),
      chartType: validType,
      categories: raw.chart.categories.map((c) => String(c)),
      series: raw.chart.series
        .filter((s) => s && Array.isArray(s.data))
        .map((s) => ({
          name: String(s.name || 'Series'),
          data: s.data.map((n) => (typeof n === 'number' && isFinite(n) ? n : Number(n) || 0)),
        })),
      explanation: raw.chart.explanation ? String(raw.chart.explanation).trim() : undefined,
      echartsOption: raw.chart.echartsOption,
    }
  }

  return {
    id: raw.id && typeof raw.id === 'string' ? raw.id : `slide-${index + 1}`,
    order: typeof raw.order === 'number' ? raw.order : index,
    layout,
    title: String(raw.title || `Slide ${index + 1}`).trim(),
    subtitle: raw.subtitle ? String(raw.subtitle).trim() : undefined,
    body: raw.body ? String(raw.body).trim() : undefined,
    bullets,
    metrics,
    table,
    chart,
    rightColumnTitle: raw.rightColumnTitle ? String(raw.rightColumnTitle).trim() : undefined,
    rightColumnBullets,
    callout: raw.callout ? String(raw.callout).trim() : undefined,
    speakerNotes: raw.speakerNotes ? String(raw.speakerNotes).trim() : undefined,
    sourceRefs: Array.isArray(raw.sourceRefs)
      ? raw.sourceRefs.map((s) => String(s).trim()).filter(Boolean)
      : undefined,
    imageUrl: raw.imageUrl ? String(raw.imageUrl).trim() : undefined,
  }
}

export function sanitizePresentationDeck(raw: Partial<PresentationDeck>): PresentationDeck {
  const now = new Date().toISOString()
  const slides = Array.isArray(raw.slides)
    ? raw.slides.map((s, idx) => sanitizeSlide(s, idx))
    : []

  return {
    id: raw.id || `pres-${Date.now()}`,
    userId: raw.userId ?? null,
    spreadsheetId: raw.spreadsheetId ?? null,
    title: String(raw.title || 'Untitled Presentation').trim(),
    subtitle: raw.subtitle ? String(raw.subtitle).trim() : undefined,
    themeId: isValidThemeId(raw.themeId) ? raw.themeId : 'corporate',
    config: {
      topic: raw.config?.topic,
      audience: raw.config?.audience || 'Executive & Stakeholders',
      purpose: raw.config?.purpose || 'Data-driven insights and decision support',
      slideCount:
        typeof raw.config?.slideCount === 'number' && raw.config.slideCount >= 3 && raw.config.slideCount <= 20
          ? raw.config.slideCount
          : Math.max(slides.length, 6),
      language: raw.config?.language || 'English',
      tone: raw.config?.tone || 'executive',
      style: raw.config?.style || 'data-driven',
      additionalInstructions: raw.config?.additionalInstructions,
    },
    slides,
    sourceSummary: raw.sourceSummary ?? null,
    provider: raw.provider || 'native-gemini',
    status: raw.status || 'ready',
    exportMetadata: raw.exportMetadata || {},
    createdAt: raw.createdAt || now,
    updatedAt: raw.updatedAt || now,
  }
}
