import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { parseSpreadsheetBuffer } from '@/lib/spreadsheet/fileParser'
import { mapRowToProcessedChart } from '@/lib/charts/chartPersistence'
import { ProcessedChartData } from '@/lib/charts/types'
import {
  analyzeDatasetForPresentation,
  extractChartSpecFromProcessedChart,
  generateChartSpecsFromDataset,
  RawDatasetInput,
} from '@/lib/presentation/dataAnalyzer'
import { resolvePresentationProvider } from '@/lib/presentation/providers'
import { deckToDbRow, mapRowToPresentationDeck } from '@/lib/presentation/persistence'
import {
  GeneratePresentationInput,
  PresentationConfig,
  PresentationThemeId,
  SlideChartSpec,
  isValidThemeId,
} from '@/lib/presentation/types'

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get('content-type') || ''
    let input: GeneratePresentationInput
    let saveToDb = true

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      const file = formData.get('file') as File | null
      const prompt = String(formData.get('prompt') || '').trim()
      const title = formData.get('title') ? String(formData.get('title')) : undefined
      const themeRaw = formData.get('themeId') ? String(formData.get('themeId')) : undefined
      const configRaw = formData.get('config') ? String(formData.get('config')) : undefined
      saveToDb = formData.get('saveToDb') !== 'false'

      let dataset: RawDatasetInput | undefined
      if (file) {
        const buf = await file.arrayBuffer()
        const parsed = parseSpreadsheetBuffer(buf, file.name)
        dataset = {
          title: parsed.title,
          columns: parsed.activeSheet.columns,
          data: parsed.activeSheet.data,
        }
      }

      input = {
        prompt: prompt || (dataset ? `Create an insightful executive presentation for ${dataset.title}` : ''),
        title,
        dataset,
        themeId: isValidThemeId(themeRaw) ? themeRaw : 'corporate',
        config: configRaw ? JSON.parse(configRaw) : undefined,
      }
    } else {
      const body = await request.json()
      saveToDb = body.saveToDb !== false
      input = {
        prompt: String(body.prompt || '').trim(),
        title: body.title,
        spreadsheetId: body.spreadsheetId,
        dataset: body.dataset,
        existingCharts: body.existingCharts,
        config: body.config,
        themeId: isValidThemeId(body.themeId) ? (body.themeId as PresentationThemeId) : 'corporate',
        preferredProvider: body.preferredProvider,
        preserveDeckId: typeof body.preserveDeckId === 'string' ? body.preserveDeckId : undefined,
        sourceSummary: body.sourceSummary ?? null,
        existingChartSpecs: Array.isArray(body.existingChartSpecs) ? body.existingChartSpecs : undefined,
      }
    }

    if (!input.prompt && !input.dataset && !input.spreadsheetId && !input.sourceSummary) {
      return NextResponse.json(
        { error: 'Please provide a prompt, an uploaded dataset, or a Metron spreadsheet.' },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    let dataset: RawDatasetInput | undefined = input.dataset
    const chartSpecs: SlideChartSpec[] = []

    // Load linked spreadsheet + charts from Supabase if spreadsheetId is given
    if (input.spreadsheetId && !input.spreadsheetId.startsWith('local-')) {
      const { data: sheet } = await supabase
        .from('spreadsheets')
        .select('id, title, columns, data, metadata')
        .eq('id', input.spreadsheetId)
        .single()

      if (sheet && !dataset) {
        dataset = {
          title: sheet.title || 'Metron Spreadsheet',
          columns: Array.isArray(sheet.columns) ? sheet.columns : [],
          data: Array.isArray(sheet.data) ? sheet.data : [],
        }
      }

      const { data: chartRows } = await supabase
        .from('charts')
        .select('*')
        .eq('spreadsheet_id', input.spreadsheetId)
        .order('created_at', { ascending: true })

      let loadedCharts: ProcessedChartData[] = []
      if (chartRows && chartRows.length > 0) {
        loadedCharts = chartRows.map(mapRowToProcessedChart)
      } else if (sheet && Array.isArray(sheet.metadata?.charts)) {
        loadedCharts = sheet.metadata.charts
      }

      loadedCharts.forEach((c) => {
        chartSpecs.push(extractChartSpecFromProcessedChart(c))
      })
    }

    // Also include explicitly passed existingCharts from client workspace
    if (Array.isArray(input.existingCharts)) {
      input.existingCharts.forEach((ec) => {
        if (chartSpecs.some((existing) => existing.chartId === ec.id)) return
        chartSpecs.push(
          extractChartSpecFromProcessedChart({
            recommendation: {
              id: ec.id,
              title: ec.title,
              description: ec.description || '',
              chartType: (ec.chartType as ProcessedChartData['recommendation']['chartType']) || 'bar',
              xAxisColumn: '',
              yAxisColumns: [],
              aggregation: 'sum',
              explanation: ec.explanation || '',
            },
            echartsOption: ec.echartsOption || {},
            calculatedPoints: 0,
          })
        )
      })
    }

    // Include preserved SlideChartSpecs (e.g. during regeneration of CSV-uploaded decks)
    if (Array.isArray(input.existingChartSpecs)) {
      input.existingChartSpecs.forEach((spec) => {
        if (!spec || !spec.title) return
        if (chartSpecs.some((c) => (spec.chartId && c.chartId === spec.chartId) || c.title === spec.title)) {
          return
        }
        chartSpecs.push(spec)
      })
    }

    // If no pre-saved charts exist (e.g. CSV/Excel upload or a sheet without saved charts),
    // automatically generate data-grounded charts from the dataset.
    if (chartSpecs.length === 0 && dataset && dataset.columns.length > 0 && dataset.data.length > 0) {
      const autoCharts = await generateChartSpecsFromDataset(dataset)
      chartSpecs.push(...autoCharts)
    }

    const datasetSummary =
      dataset && dataset.columns.length > 0 && dataset.data.length > 0
        ? analyzeDatasetForPresentation(dataset)
        : input.sourceSummary ?? null

    const config: PresentationConfig = {
      topic: input.config?.topic || input.title || dataset?.title,
      audience: input.config?.audience || 'Executive & Stakeholders',
      purpose: input.config?.purpose || 'Data-driven insights and decision support',
      slideCount:
        typeof input.config?.slideCount === 'number' &&
        input.config.slideCount >= 3 &&
        input.config.slideCount <= 16
          ? input.config.slideCount
          : 7,
      language: input.config?.language || 'English',
      tone: input.config?.tone || 'executive',
      style: input.config?.style || 'data-driven',
      additionalInstructions: input.config?.additionalInstructions,
    }

    const effectivePrompt =
      input.prompt ||
      `Create an insightful ${config.tone} presentation analyzing ${dataset?.title || 'the dataset'}.`

    const provider = resolvePresentationProvider(input.preferredProvider)
    const deck = await provider.generateDeck({
      input: { ...input, prompt: effectivePrompt },
      datasetSummary,
      chartSpecs,
      config,
    })

    if (input.preserveDeckId) {
      deck.id = input.preserveDeckId
    }
    deck.spreadsheetId = input.spreadsheetId || null
    deck.userId = user?.id || null

    if (saveToDb) {
      try {
        const row = deckToDbRow(deck, user?.id || null)
        const { data: saved, error } = await supabase
          .from('presentations')
          .insert(row)
          .select('*')
          .single()

        if (!error && saved) {
          return NextResponse.json({
            success: true,
            presentation: mapRowToPresentationDeck(saved),
            persisted: true,
          })
        }
        if (error) {
          console.warn('Could not persist presentation to Supabase:', error.message)
        }
      } catch (dbErr) {
        console.warn('Supabase presentation save skipped:', dbErr)
      }
    }

    return NextResponse.json({
      success: true,
      presentation: deck,
      persisted: false,
    })
  } catch (err: unknown) {
    console.error('API /api/presentations/generate error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to generate presentation' },
      { status: 500 }
    )
  }
}
