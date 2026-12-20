import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  analyzeDatasetForPresentation,
  extractChartSpecFromProcessedChart,
  generateChartSpecsFromDataset,
} from '../lib/presentation/dataAnalyzer'
import { buildDeterministicDeck } from '../lib/presentation/aiAgent'
import { resolvePresentationProvider } from '../lib/presentation/providers'
import { exportPresentationToPptx } from '../lib/presentation/export/pptxExporter'
import { exportPresentationToPdf } from '../lib/presentation/export/pdfExporter'
import { deckToDbRow, mapRowToPresentationDeck } from '../lib/presentation/persistence'
import { sanitizePresentationDeck } from '../lib/presentation/types'
import { buildChartDataAndOption } from '../lib/charts/aggregationEngine'
import {
  getPresentationStorageKey,
  loadLocalBackup,
  saveLocalBackup,
} from '../lib/store/usePresentationStore'

describe('Presentation Studio — Data Analyzer', () => {
  it('computes accurate deterministic stats, totals, and findings without inventing numbers', () => {
    const summary = analyzeDatasetForPresentation({
      title: 'Q4 Regional Sales',
      columns: [
        { title: 'Month', type: 'text' },
        { title: 'Region', type: 'dropdown' },
        { title: 'Revenue ($)', type: 'numeric' },
        { title: 'Units', type: 'numeric' },
      ],
      data: [
        ['2025-10-01', 'North', 12000, 120],
        ['2025-10-15', 'South', 8000, 80],
        ['2025-11-01', 'North', 18000, 180],
        ['2025-11-15', 'West', 10000, 100],
        ['2025-12-01', 'North', 22000, 220],
        ['Total', '', '=SUM(C1:C5)', '=SUM(D1:D5)'],
      ],
    })

    assert.equal(summary.rowCount, 5)
    assert.equal(summary.hasSummaryRow, true)
    const revCol = summary.columns.find((c) => c.name === 'Revenue ($)')
    assert.ok(revCol)
    assert.equal(revCol.sum, 70000)
    assert.equal(revCol.min, 8000)
    assert.equal(revCol.max, 22000)
    assert.ok(summary.keyFindings.some((f) => f.includes('North')))
  })

  it('extracts portable SlideChartSpec from existing Metron ProcessedChartData', () => {
    const columns = [
      { title: 'Category', type: 'text' },
      { title: 'Amount', type: 'numeric' },
    ]
    const data = [
      ['Transport', 500],
      ['Shopping', 1200],
      ['Transport', 300],
    ]
    const processed = buildChartDataAndOption(
      {
        id: 'chart-exp-1',
        title: 'Expenses by Category',
        description: 'Category breakdown',
        chartType: 'bar',
        xAxisColumn: 'Category',
        yAxisColumns: ['Amount'],
        aggregation: 'sum',
        explanation: 'Shopping accounts for the highest share.',
      },
      columns,
      data
    )

    const spec = extractChartSpecFromProcessedChart(processed)
    assert.equal(spec.chartId, 'chart-exp-1')
    assert.equal(spec.chartType, 'bar')
    assert.deepEqual(spec.categories, ['Transport', 'Shopping'])
    assert.deepEqual(spec.series[0].data, [800, 1200])
  })
})

describe('Presentation Studio — Generation, Revision & Persistence', () => {
  it('generates a structured, editable deck with charts and KPIs from dataset', async () => {
    const datasetSummary = analyzeDatasetForPresentation({
      title: 'Monthly Expense Tracker',
      columns: [
        { title: 'Category', type: 'text' },
        { title: 'Cost', type: 'numeric' },
      ],
      data: [
        ['Mess', 5000],
        ['Transport', 1500],
        ['Shopping', 3500],
      ],
    })

    const deck = buildDeterministicDeck(
      { prompt: 'Summarize my monthly expenses', themeId: 'corporate' },
      datasetSummary,
      [
        {
          chartId: 'c1',
          title: 'Expense Breakdown',
          chartType: 'pie',
          categories: ['Mess', 'Shopping', 'Transport'],
          series: [{ name: 'Cost', data: [5000, 3500, 1500] }],
          explanation: 'Mess is 50% of total expenses.',
        },
      ],
      {
        audience: 'Personal',
        purpose: 'Budgeting',
        slideCount: 7,
        language: 'English',
        tone: 'executive',
        style: 'data-driven',
      }
    )

    assert.ok(deck.slides.length >= 5)
    assert.equal(deck.slides[0].layout, 'title')
    assert.ok(deck.slides.some((s) => s.layout === 'kpi_grid'))
    assert.ok(deck.slides.some((s) => s.layout === 'chart_focus' && s.chart?.chartId === 'c1'))
  })

  it('revises a single slide without mutating unrelated slides', async () => {
    const origKey = process.env.GEMINI_API_KEY
    delete process.env.GEMINI_API_KEY

    try {
      const provider = resolvePresentationProvider('native-gemini')
      const deck = sanitizePresentationDeck({
        title: 'Test Deck',
        slides: [
          { id: 's1', order: 0, layout: 'title', title: 'Cover' },
          {
            id: 's2',
            order: 1,
            layout: 'executive_summary',
            title: 'Summary',
            bullets: ['A', 'B', 'C', 'D'],
          },
        ],
      })

      const revised = await provider.reviseSlide({
        deck,
        slideId: 's2',
        instruction: 'Simplify the bullet points',
      })

      assert.equal(revised.id, 's2')
      assert.ok((revised.bullets?.length ?? 0) <= 3)
      assert.equal(deck.slides[0].title, 'Cover')
    } finally {
      if (origKey !== undefined) process.env.GEMINI_API_KEY = origKey
    }
  })

  it('maps PresentationDeck cleanly to and from Supabase row format', () => {
    const deck = sanitizePresentationDeck({
      id: 'pres-123',
      title: 'Board Review',
      themeId: 'analytics',
      slides: [{ id: 's1', order: 0, layout: 'title', title: 'Board Review' }],
    })

    const row = deckToDbRow(deck, 'user-abc')
    assert.equal(row.user_id, 'user-abc')
    assert.equal(row.theme_id, 'analytics')

    const restored = mapRowToPresentationDeck({ ...row, id: 'pres-123' })
    assert.equal(restored.id, 'pres-123')
    assert.equal(restored.title, 'Board Review')
    assert.equal(restored.slides.length, 1)
  })
})

describe('Presentation Studio — PPTX & PDF Exporters', () => {
  const sampleDeck = sanitizePresentationDeck({
    title: 'Quarterly Analytics Deck',
    subtitle: 'Generated by Metron AI',
    themeId: 'corporate',
    slides: [
      { id: 's1', order: 0, layout: 'title', title: 'Quarterly Analytics Deck', subtitle: 'Q4 2025' },
      {
        id: 's2',
        order: 1,
        layout: 'kpi_grid',
        title: 'Key Metrics',
        metrics: [
          { label: 'Revenue', value: '$70,000', note: 'Q4 Total' },
          { label: 'Units', value: '700', note: 'Total Sold' },
        ],
      },
      {
        id: 's3',
        order: 2,
        layout: 'chart_focus',
        title: 'Revenue by Region',
        body: 'North leads regional performance.',
        chart: {
          title: 'Revenue by Region',
          chartType: 'bar',
          categories: ['North', 'South', 'West'],
          series: [{ name: 'Revenue', data: [52000, 8000, 10000] }],
        },
      },
      {
        id: 's4',
        order: 3,
        layout: 'table',
        title: 'Data Snapshot',
        table: {
          headers: ['Region', 'Revenue'],
          rows: [
            ['North', 52000],
            ['West', 10000],
            ['South', 8000],
          ],
        },
      },
    ],
  })

  it('exports a valid PPTX binary (ZIP PK header)', async () => {
    const bytes = await exportPresentationToPptx(sampleDeck)
    assert.ok(bytes instanceof Uint8Array)
    assert.ok(bytes.length > 5000)
    // PPTX is a ZIP archive starting with 'PK' (0x50, 0x4B)
    assert.equal(bytes[0], 0x50)
    assert.equal(bytes[1], 0x4b)
  })

  it('exports a valid PDF binary (%PDF- header)', () => {
    const bytes = exportPresentationToPdf(sampleDeck)
    assert.ok(bytes instanceof Uint8Array)
    assert.ok(bytes.length > 2000)
    const header = new TextDecoder().decode(bytes.slice(0, 5))
    assert.equal(header, '%PDF-')
  })

  it('renders two_column slides in PDF without errors', () => {
    const twoColDeck = sanitizePresentationDeck({
      title: 'Comparison Deck',
      slides: [
        {
          id: 's1',
          order: 0,
          layout: 'comparison',
          title: 'North vs South',
          bullets: ['North revenue: $52K'],
          rightColumnTitle: 'South Region',
          rightColumnBullets: ['South revenue: $8K'],
        },
      ],
    })
    const bytes = exportPresentationToPdf(twoColDeck)
    assert.ok(bytes.length > 1500)
    assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), '%PDF-')
  })
})

describe('Presentation Studio — Gamma v1.0 Adapter (Mocked)', () => {
  it('uses v1.0 endpoints, X-API-KEY, and polls async status for exportUrl', async () => {
    const origFetch = globalThis.fetch
    const origGammaKey = process.env.GAMMA_API_KEY
    const origGeminiKey = process.env.GEMINI_API_KEY
    const origPollMs = process.env.GAMMA_POLL_INTERVAL_MS

    process.env.GAMMA_API_KEY = 'sk-gamma-test-key'
    delete process.env.GEMINI_API_KEY
    process.env.GAMMA_POLL_INTERVAL_MS = '1'

    const calls: Array<{ url: string; method: string; headers: Record<string, string> }> = []
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      calls.push({
        url,
        method: init?.method || 'GET',
        headers: (init?.headers as Record<string, string>) || {},
      })
      if (url.endsWith('/agent/generations')) {
        return new Response(JSON.stringify({ generationId: 'gen_123', status: 'pending' }), {
          status: 200,
        })
      }
      return new Response(
        JSON.stringify({
          generationId: 'gen_123',
          status: 'completed',
          gammaId: 'g_999',
          gammaUrl: 'https://gamma.app/docs/test-gen_123',
          exportUrl: 'https://gamma.app/export/test-gen_123.pptx',
        }),
        { status: 200 }
      )
    }) as typeof fetch

    try {
      const provider = resolvePresentationProvider('gamma')
      const deck = await provider.generateDeck({
        input: { prompt: 'Test Gamma v1.0 integration' },
        datasetSummary: null,
        chartSpecs: [],
        config: {
          audience: 'Execs',
          purpose: 'Review',
          slideCount: 5,
          language: 'English',
          tone: 'executive',
          style: 'data-driven',
        },
      })

      assert.equal(calls.length, 2)
      assert.equal(calls[0].url, 'https://public-api.gamma.app/v1.0/agent/generations')
      assert.equal(calls[0].headers['X-API-KEY'], 'sk-gamma-test-key')
      assert.equal(calls[1].url, 'https://public-api.gamma.app/v1.0/generations/gen_123')
      assert.equal(deck.provider, 'gamma-v1+native-hybrid')
      assert.equal(deck.exportMetadata?.gammaExportUrl, 'https://gamma.app/export/test-gen_123.pptx')
    } finally {
      globalThis.fetch = origFetch
      if (origGammaKey !== undefined) process.env.GAMMA_API_KEY = origGammaKey
      else delete process.env.GAMMA_API_KEY
      if (origGeminiKey !== undefined) process.env.GEMINI_API_KEY = origGeminiKey
      if (origPollMs !== undefined) process.env.GAMMA_POLL_INTERVAL_MS = origPollMs
      else delete process.env.GAMMA_POLL_INTERVAL_MS
    }
  })
})

describe('Presentation Studio — CSV Regeneration & User Isolation', () => {
  it('preserves sourceSummary and charts when regenerating a CSV-uploaded deck', async () => {
    const csvSummary = analyzeDatasetForPresentation({
      title: 'uploaded_expenses.csv',
      columns: [
        { title: 'Category', type: 'text' },
        { title: 'Spend', type: 'numeric' },
      ],
      data: [
        ['Food', 1200],
        ['Travel', 800],
        ['Software', 2400],
      ],
    })

    const provider = resolvePresentationProvider('native-gemini')
    const regenerated = await provider.generateDeck({
      input: {
        prompt: 'Regenerate executive deck from CSV',
        sourceSummary: csvSummary,
        preserveDeckId: 'pres-csv-001',
      },
      datasetSummary: csvSummary,
      chartSpecs: [
        {
          chartId: 'csv-chart-1',
          title: 'Spend by Category',
          chartType: 'bar',
          categories: ['Food', 'Travel', 'Software'],
          series: [{ name: 'Spend', data: [1200, 800, 2400] }],
        },
      ],
      config: {
        audience: 'Finance',
        purpose: 'Audit',
        slideCount: 6,
        language: 'English',
        tone: 'executive',
        style: 'data-driven',
      },
    })

    assert.equal(regenerated.sourceSummary?.sourceName, 'uploaded_expenses.csv')
    assert.equal(regenerated.sourceSummary?.rowCount, 3)
    assert.ok(regenerated.slides.some((s) => s.chart?.chartId === 'csv-chart-1'))
  })

  it('isolates localStorage presentation backups between different users', () => {
    const store = new Map<string, string>()
    const origWindow = (globalThis as { window?: unknown }).window
    const origLocalStorage = (globalThis as { localStorage?: unknown }).localStorage

    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v)
      },
    }
    ;(globalThis as { window?: unknown }).window = { localStorage: mockStorage }
    ;(globalThis as { localStorage?: unknown }).localStorage = mockStorage

    try {
      const userADeck = sanitizePresentationDeck({
        id: 'pres-shared-id',
        userId: 'user-A',
        title: 'User A Confidential Deck',
        slides: [{ id: 's1', order: 0, layout: 'title', title: 'Secret' }],
      })
      saveLocalBackup(userADeck)

      assert.equal(
        getPresentationStorageKey('pres-shared-id', 'user-A'),
        'metron-presentation-user-A-pres-shared-id'
      )
      assert.equal(loadLocalBackup('pres-shared-id', 'user-A')?.title, 'User A Confidential Deck')
      assert.equal(loadLocalBackup('pres-shared-id', 'user-B'), null)
    } finally {
      ;(globalThis as { window?: unknown }).window = origWindow
      ;(globalThis as { localStorage?: unknown }).localStorage = origLocalStorage
    }
  })

  it('auto-generates SlideChartSpecs from raw dataset when no workspace charts are saved', async () => {
    const origKey = process.env.GEMINI_API_KEY
    delete process.env.GEMINI_API_KEY
    try {
      const specs = await generateChartSpecsFromDataset({
        title: 'Sales Breakdown',
        columns: [
          { title: 'Region', type: 'text' },
          { title: 'Revenue', type: 'numeric' },
        ],
        data: [
          ['North', 15000],
          ['South', 9000],
          ['East', 12000],
          ['West', 7500],
        ],
      })

      assert.ok(specs.length > 0)
      assert.ok(specs[0].categories.length > 0)
      assert.ok(specs[0].series.length > 0)
    } finally {
      if (origKey !== undefined) process.env.GEMINI_API_KEY = origKey
    }
  })
})
