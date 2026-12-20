import { GoogleGenAI, Type, FunctionDeclaration } from '@google/genai'
import {
  DatasetSummary,
  GeneratePresentationInput,
  PresentationConfig,
  PresentationDeck,
  PresentationSlide,
  SlideChartSpec,
  SlideMetric,
  sanitizePresentationDeck,
  sanitizeSlide,
} from './types'
import { formatCompactNumber } from './dataAnalyzer'

const FREE_TIER_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
]

const createPresentationTool: FunctionDeclaration = {
  name: 'create_presentation_deck',
  description:
    'Generate a complete, executive-ready slide deck with a clear narrative, grounded metrics, charts, tables, and speaker notes.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: 'Clear, compelling presentation title.' },
      subtitle: { type: Type.STRING, description: 'Concise deck subtitle.' },
      slides: {
        type: Type.ARRAY,
        description: 'Ordered list of slides forming a logical narrative.',
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            layout: {
              type: Type.STRING,
              description:
                'One of: title, executive_summary, kpi_grid, chart_focus, comparison, table, two_column, recommendations, conclusion',
            },
            title: { type: Type.STRING },
            subtitle: { type: Type.STRING },
            body: { type: Type.STRING, description: 'Concise narrative paragraph (max 2-3 sentences).' },
            bullets: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3-5 crisp, insight-driven bullet points (no generic filler).',
            },
            metrics: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  value: { type: Type.STRING },
                  delta: { type: Type.STRING },
                  trend: { type: Type.STRING, description: 'up, down, or neutral' },
                  note: { type: Type.STRING },
                },
                required: ['label', 'value'],
              },
            },
            rightColumnTitle: { type: Type.STRING },
            rightColumnBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
            chartId: {
              type: Type.STRING,
              description: 'ID of an existing workspace chart to embed on this slide, if applicable.',
            },
            callout: { type: Type.STRING, description: 'Key takeaway box.' },
            speakerNotes: { type: Type.STRING, description: 'Presenter talking points.' },
            sourceRefs: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['layout', 'title'],
        },
      },
    },
    required: ['title', 'slides'],
  },
}

const reviseSlideTool: FunctionDeclaration = {
  name: 'revise_presentation_slide',
  description: 'Revise a single presentation slide according to user feedback while preserving factual accuracy.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      layout: {
        type: Type.STRING,
        description:
          'One of: title, executive_summary, kpi_grid, chart_focus, comparison, table, two_column, recommendations, conclusion',
      },
      title: { type: Type.STRING },
      subtitle: { type: Type.STRING },
      body: { type: Type.STRING },
      bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
      rightColumnTitle: { type: Type.STRING },
      rightColumnBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
      callout: { type: Type.STRING },
      speakerNotes: { type: Type.STRING },
    },
    required: ['title'],
  },
}

/**
 * Deterministic fallback deck builder when Gemini API key is unavailable or fails.
 * Uses real statistics and charts from `datasetSummary` and `chartSpecs` — never invents data.
 */
export function buildDeterministicDeck(
  input: GeneratePresentationInput,
  datasetSummary: DatasetSummary | null,
  chartSpecs: SlideChartSpec[],
  config: PresentationConfig
): PresentationDeck {
  const title =
    input.title?.trim() ||
    datasetSummary?.sourceName ||
    (input.prompt ? input.prompt.slice(0, 60) : 'Metron Analytics Presentation')

  const slides: PresentationSlide[] = []

  // 1. Title Slide
  slides.push({
    id: 'slide-1',
    order: 0,
    layout: 'title',
    title,
    subtitle:
      datasetSummary
        ? `${datasetSummary.rowCount} records across ${datasetSummary.columnCount} dimensions • Prepared for ${config.audience || 'Stakeholders'}`
        : `Prepared for ${config.audience || 'Stakeholders'} • ${config.purpose || 'Executive Briefing'}`,
    callout: input.prompt || undefined,
    speakerNotes: `Welcome to the ${title} presentation. This deck summarizes key findings and actionable takeaways.`,
    sourceRefs: datasetSummary ? [datasetSummary.sourceName] : undefined,
  })

  // 2. Executive Summary
  if (datasetSummary) {
    const quantCols = datasetSummary.columns.filter((c) => c.role === 'quantitative')
    const catCols = datasetSummary.columns.filter((c) => c.role === 'categorical')
    slides.push({
      id: 'slide-2',
      order: slides.length,
      layout: 'executive_summary',
      title: 'Executive Summary',
      subtitle: `Overview of ${datasetSummary.sourceName}`,
      body: `Analysis of ${datasetSummary.rowCount} records spanning ${quantCols.length} quantitative metric(s) and ${catCols.length} categorical dimension(s).`,
      bullets:
        datasetSummary.keyFindings.length > 0
          ? datasetSummary.keyFindings.slice(0, 5)
          : [`Dataset contains ${datasetSummary.rowCount} rows and ${datasetSummary.columnCount} columns.`],
      callout: datasetSummary.keyFindings[0] || `All metrics are deterministically calculated from ${datasetSummary.sourceName}.`,
      speakerNotes: 'Highlight the headline findings first before walking through detailed KPIs and charts.',
      sourceRefs: [datasetSummary.sourceName],
    })

    // 3. KPI Overview (if quantitative columns exist)
    if (quantCols.length > 0) {
      const metrics: SlideMetric[] = quantCols.slice(0, 4).map((col) => ({
        label: col.name,
        value: col.sum !== undefined ? formatCompactNumber(col.sum) : '—',
        note:
          col.avg !== undefined && col.min !== undefined && col.max !== undefined
            ? `Avg ${formatCompactNumber(col.avg)} (Range ${formatCompactNumber(col.min)} – ${formatCompactNumber(col.max)})`
            : `${col.nonNullCount} values`,
        trend: 'neutral',
      }))

      slides.push({
        id: `slide-${slides.length + 1}`,
        order: slides.length,
        layout: 'kpi_grid',
        title: 'Key Performance Metrics',
        subtitle: 'Aggregated totals and statistical ranges',
        metrics,
        bullets: quantCols.slice(0, 4).map(
          (c) =>
            `${c.name}: Total ${c.sum !== undefined ? formatCompactNumber(c.sum) : 'N/A'}, Average ${c.avg !== undefined ? formatCompactNumber(c.avg) : 'N/A'}.`
        ),
        speakerNotes: 'Walk through each KPI card, noting the spread between minimum and maximum values.',
        sourceRefs: [datasetSummary.sourceName],
      })
    }
  } else {
    slides.push({
      id: 'slide-2',
      order: 1,
      layout: 'executive_summary',
      title: 'Executive Overview',
      subtitle: config.topic || 'Core Objectives & Scope',
      body: input.prompt,
      bullets: [
        `Audience: ${config.audience || 'Decision makers'}`,
        `Objective: ${config.purpose || 'Structured insight delivery'}`,
        `Tone: ${config.tone}`,
      ],
      speakerNotes: 'Introduce the core topic and set expectations for the presentation.',
    })
  }

  // 4. Chart Slides (reusing existing Metron charts!)
  for (const chart of chartSpecs.slice(0, 4)) {
    slides.push({
      id: `slide-${slides.length + 1}`,
      order: slides.length,
      layout: 'chart_focus',
      title: chart.title,
      subtitle: `${chart.chartType.toUpperCase()} Visualization`,
      body: chart.explanation || `Visual breakdown of ${chart.title}.`,
      chart,
      bullets: chart.explanation ? [chart.explanation] : undefined,
      speakerNotes: chart.explanation || `Discuss the pattern shown in ${chart.title}.`,
      sourceRefs: chart.chartId ? [`Metron Chart: ${chart.chartId}`] : undefined,
    })
  }

  // 5. Data Table Snapshot (if dataset has sample rows)
  if (datasetSummary && datasetSummary.sampleRows.length > 0 && slides.length < config.slideCount) {
    const headers = datasetSummary.columns.slice(0, 6).map((c) => c.name)
    const rows = datasetSummary.sampleRows.slice(0, 6).map((row) =>
      headers.map((h) => {
        const val = row[h]
        return typeof val === 'number' ? val : String(val ?? '')
      })
    )
    slides.push({
      id: `slide-${slides.length + 1}`,
      order: slides.length,
      layout: 'table',
      title: 'Representative Data Snapshot',
      subtitle: `First ${rows.length} of ${datasetSummary.rowCount} records`,
      table: {
        headers,
        rows,
        caption: `Source: ${datasetSummary.sourceName}`,
      },
      speakerNotes: 'Use this table to ground the audience in the underlying record-level structure.',
      sourceRefs: [datasetSummary.sourceName],
    })
  }

  // 6. Recommendations & Conclusion
  if (slides.length < config.slideCount) {
    slides.push({
      id: `slide-${slides.length + 1}`,
      order: slides.length,
      layout: 'recommendations',
      title: 'Key Takeaways & Next Steps',
      subtitle: 'Actionable recommendations grounded in findings',
      bullets: datasetSummary?.keyFindings.length
        ? [
            `Focus attention on top driver: ${datasetSummary.keyFindings[0]}`,
            'Validate any outlier or missing-value segments in the source workbook.',
            'Schedule recurring review of updated Metron charts as new data arrives.',
          ]
        : [
            'Align stakeholders on the primary objective and success metrics.',
            'Attach live Metron spreadsheet metrics to track progress.',
            'Review next milestones and assign clear ownership.',
          ],
      callout: 'Next Step: Review live spreadsheet calculations and export this deck for stakeholder distribution.',
      speakerNotes: 'Close with concrete next steps and open the floor for discussion.',
    })
  }

  slides.push({
    id: `slide-${slides.length + 1}`,
    order: slides.length,
    layout: 'conclusion',
    title: 'Thank You',
    subtitle: `${title} • Generated with Metron AI Presentation Studio`,
    body: 'Questions & Discussion',
    speakerNotes: 'Thank the audience and invite questions.',
  })

  return sanitizePresentationDeck({
    title,
    subtitle: slides[0].subtitle,
    themeId: input.themeId || 'corporate',
    config,
    slides: slides.map((s, idx) => ({ ...s, order: idx })),
    sourceSummary: datasetSummary,
    provider: 'native-deterministic',
    status: 'ready',
  })
}

/**
 * Generates a structured presentation deck using Gemini Function Calling,
 * grounded in deterministic dataset statistics and existing Metron charts.
 */
export async function generatePresentationWithAI(
  input: GeneratePresentationInput,
  datasetSummary: DatasetSummary | null,
  chartSpecs: SlideChartSpec[],
  config: PresentationConfig
): Promise<PresentationDeck> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return buildDeterministicDeck(input, datasetSummary, chartSpecs, config)
  }

  const ai = new GoogleGenAI({ apiKey })

  const compactChartsContext = chartSpecs.map((c, idx) => ({
    chartId: c.chartId || `chart-${idx + 1}`,
    title: c.title,
    chartType: c.chartType,
    categoriesCount: c.categories.length,
    sampleCategories: c.categories.slice(0, 6),
    seriesNames: c.series.map((s) => s.name),
    explanation: c.explanation,
  }))

  const promptText = `You are Metron AI Presentation Strategist.
Create a ${config.slideCount}-slide executive presentation by calling the "create_presentation_deck" tool.

User Request: "${input.prompt}"
Presentation Configuration:
- Title hint: ${input.title || 'Auto-generate a strong title'}
- Audience: ${config.audience}
- Purpose: ${config.purpose}
- Tone: ${config.tone}
- Style: ${config.style}
- Language: ${config.language}
${config.additionalInstructions ? `- Additional instructions: ${config.additionalInstructions}` : ''}

${
  datasetSummary
    ? `Verified Dataset Statistical Summary (USE ONLY THESE REAL NUMBERS — NEVER INVENT STATISTICS):
${JSON.stringify({
  sourceName: datasetSummary.sourceName,
  rowCount: datasetSummary.rowCount,
  columnCount: datasetSummary.columnCount,
  columns: datasetSummary.columns,
  keyFindings: datasetSummary.keyFindings,
  sampleRows: datasetSummary.sampleRows.slice(0, 5),
})}`
    : 'No tabular dataset was attached; build a structured, high-clarity presentation for the prompt.'
}

${
  compactChartsContext.length > 0
    ? `Available Workspace Charts (reference by exact "chartId" on chart_focus slides):
${JSON.stringify(compactChartsContext)}`
    : ''
}

Rules:
1. Build a logical narrative: Title -> Executive Summary -> KPI Grid (if numeric data exists) -> Chart Focus slides (referencing chartId) -> Table / Comparison -> Recommendations -> Conclusion.
2. Keep slides crisp and scannable: max 4-5 bullets per slide, max 15 words per bullet.
3. Never invent numbers, percentages, or trends not present in the statistical summary.
4. Always include speakerNotes for each slide.`

  for (const modelName of FREE_TIER_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: promptText,
        config: {
          tools: [{ functionDeclarations: [createPresentationTool] }],
          temperature: 0.35,
        },
      })

      const call = response.functionCalls?.find((fc) => fc.name === 'create_presentation_deck')
      if (!call || !call.args) continue

      const args = call.args as {
        title?: string
        subtitle?: string
        slides?: Array<Partial<PresentationSlide> & { chartId?: string }>
      }

      const chartByKey = new Map<string, { spec: SlideChartSpec; index: number }>()
      chartSpecs.forEach((c, idx) => {
        if (c.chartId) {
          chartByKey.set(c.chartId.trim(), { spec: c, index: idx })
        }
        chartByKey.set(`chart-${idx + 1}`, { spec: c, index: idx })
        if (c.title) {
          chartByKey.set(c.title.trim().toLowerCase(), { spec: c, index: idx })
        }
      })

      const usedChartIndices = new Set<number>()
      const takeNextUnusedChart = (): SlideChartSpec | undefined => {
        const nextIdx = chartSpecs.findIndex((_, idx) => !usedChartIndices.has(idx))
        if (nextIdx >= 0) {
          usedChartIndices.add(nextIdx)
          return chartSpecs[nextIdx]
        }
        return chartSpecs[0]
      }

      const mergedSlides: PresentationSlide[] = (args.slides || []).map((rawSlide, idx) => {
        let matchedChart: SlideChartSpec | undefined
        const lookupKeys = [
          rawSlide.chartId?.trim(),
          rawSlide.chartId?.trim().toLowerCase(),
          rawSlide.title?.trim().toLowerCase(),
        ].filter((k): k is string => Boolean(k))

        for (const key of lookupKeys) {
          const hit = chartByKey.get(key)
          if (hit) {
            matchedChart = hit.spec
            usedChartIndices.add(hit.index)
            break
          }
        }

        if (!matchedChart && rawSlide.layout === 'chart_focus' && !rawSlide.chart) {
          matchedChart = takeNextUnusedChart()
        }

        const resolvedLayout =
          rawSlide.layout === 'chart_focus' && !matchedChart && !rawSlide.chart
            ? 'executive_summary'
            : rawSlide.layout

        return sanitizeSlide(
          {
            ...rawSlide,
            layout: resolvedLayout,
            chart: matchedChart || rawSlide.chart,
          },
          idx
        )
      })

      if (mergedSlides.length === 0) continue

      // Ensure available charts are included if AI omitted chart_focus slides
      if (chartSpecs.length > 0 && !mergedSlides.some((s) => Boolean(s.chart))) {
        const chartSlides = chartSpecs.slice(0, 4).map((chart, cIdx) =>
          sanitizeSlide(
            {
              layout: 'chart_focus',
              title: chart.title,
              subtitle: `${chart.chartType.toUpperCase()} Visualization`,
              body: chart.explanation || `Visual breakdown of ${chart.title}.`,
              chart,
              bullets: chart.explanation ? [chart.explanation] : undefined,
              speakerNotes:
                chart.explanation || `Discuss the pattern shown in ${chart.title}.`,
              sourceRefs: chart.chartId ? [`Metron Chart: ${chart.chartId}`] : undefined,
            },
            mergedSlides.length + cIdx
          )
        )
        const insertBeforeIdx = mergedSlides.findIndex((s) =>
          s.layout === 'table' || s.layout === 'recommendations' || s.layout === 'conclusion'
        )
        const insertAt = insertBeforeIdx >= 0 ? insertBeforeIdx : Math.max(mergedSlides.length - 1, 1)
        mergedSlides.splice(insertAt, 0, ...chartSlides)
      }

      // Ensure at least one table slide if dataset exists and AI omitted it
      if (
        datasetSummary &&
        datasetSummary.sampleRows.length > 0 &&
        !mergedSlides.some((s) => s.layout === 'table') &&
        mergedSlides.length < config.slideCount + 1
      ) {
        const headers = datasetSummary.columns.slice(0, 6).map((c) => c.name)
        const rows = datasetSummary.sampleRows.slice(0, 6).map((row) =>
          headers.map((h) => {
            const val = row[h]
            return typeof val === 'number' ? val : String(val ?? '')
          })
        )
        const insertIdx = Math.max(mergedSlides.length - 2, 1)
        mergedSlides.splice(
          insertIdx,
          0,
          sanitizeSlide(
            {
              layout: 'table',
              title: 'Data Snapshot',
              subtitle: `Representative rows from ${datasetSummary.sourceName}`,
              table: { headers, rows },
              sourceRefs: [datasetSummary.sourceName],
            },
            insertIdx
          )
        )
      }

      return sanitizePresentationDeck({
        title: args.title || input.title || 'Metron Presentation',
        subtitle: args.subtitle,
        themeId: input.themeId || 'corporate',
        config,
        slides: mergedSlides.map((s, i) => ({ ...s, order: i })),
        sourceSummary: datasetSummary,
        provider: `native-gemini (${modelName})`,
        status: 'ready',
      })
    } catch (err) {
      console.warn(`Presentation AI model ${modelName} failed:`, err)
    }
  }

  return buildDeterministicDeck(input, datasetSummary, chartSpecs, config)
}

/**
 * Revises a single slide with AI while keeping all other slides untouched.
 */
export async function reviseSlideWithAI(
  deck: PresentationDeck,
  slideId: string,
  instruction: string
): Promise<PresentationSlide> {
  const targetIndex = deck.slides.findIndex((s) => s.id === slideId)
  if (targetIndex < 0) {
    throw new Error(`Slide ${slideId} not found`)
  }
  const targetSlide = deck.slides[targetIndex]

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return applyDeterministicSlideRevision(targetSlide, instruction)
  }

  const ai = new GoogleGenAI({ apiKey })
  const prompt = `Revise ONLY this single slide in the presentation "${deck.title}".
Audience: ${deck.config.audience}, Tone: ${deck.config.tone}.
Current Slide JSON:
${JSON.stringify({
  layout: targetSlide.layout,
  title: targetSlide.title,
  subtitle: targetSlide.subtitle,
  body: targetSlide.body,
  bullets: targetSlide.bullets,
  rightColumnTitle: targetSlide.rightColumnTitle,
  rightColumnBullets: targetSlide.rightColumnBullets,
  callout: targetSlide.callout,
  speakerNotes: targetSlide.speakerNotes,
})}

User Revision Instruction: "${instruction}"

${
  deck.sourceSummary
    ? `Source Findings (do not invent numbers): ${JSON.stringify(deck.sourceSummary.keyFindings)}`
    : ''
}

Call "revise_presentation_slide" with the improved slide fields.`

  for (const modelName of FREE_TIER_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          tools: [{ functionDeclarations: [reviseSlideTool] }],
          temperature: 0.35,
        },
      })

      const call = response.functionCalls?.find((fc) => fc.name === 'revise_presentation_slide')
      if (!call || !call.args) continue

      const args = call.args as Partial<PresentationSlide>
      return sanitizeSlide(
        {
          ...targetSlide,
          ...args,
          id: targetSlide.id,
          order: targetSlide.order,
          chart: targetSlide.chart,
          table: targetSlide.table,
          metrics: targetSlide.metrics,
        },
        targetSlide.order
      )
    } catch (err) {
      console.warn(`Slide revision model ${modelName} failed:`, err)
    }
  }

  return applyDeterministicSlideRevision(targetSlide, instruction)
}

function applyDeterministicSlideRevision(
  slide: PresentationSlide,
  instruction: string
): PresentationSlide {
  const lower = instruction.toLowerCase()
  const updated = { ...slide }

  if (lower.includes('simplify') || lower.includes('shorter') || lower.includes('concise')) {
    if (updated.bullets && updated.bullets.length > 3) {
      updated.bullets = updated.bullets.slice(0, 3)
    }
    if (updated.body && updated.body.length > 140) {
      updated.body = updated.body.slice(0, 137).trim() + '...'
    }
  } else if (lower.includes('professional') || lower.includes('executive')) {
    updated.callout = updated.callout || 'Executive Insight: Aligned with core business objectives.'
  } else if (lower.includes('explain') && updated.chart) {
    updated.body =
      updated.chart.explanation ||
      `This ${updated.chart.chartType} chart compares ${updated.chart.series.map((s) => s.name).join(', ')} across ${updated.chart.categories.length} categories.`
  } else {
    updated.speakerNotes = `${updated.speakerNotes ? updated.speakerNotes + ' ' : ''}[Revised: ${instruction}]`
  }

  return sanitizeSlide(updated, slide.order)
}
