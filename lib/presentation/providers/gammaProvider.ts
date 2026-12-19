import {
  DatasetSummary,
  GeneratePresentationInput,
  PresentationConfig,
  PresentationDeck,
  PresentationSlide,
  SlideChartSpec,
} from '../types'
import { PresentationProvider } from './types'
import { NativeGeminiPresentationProvider } from './nativeProvider'

const GAMMA_V1_BASE = 'https://public-api.gamma.app/v1.0'

interface GammaGenerationResponse {
  generationId?: string
  id?: string
  status?: string
  gammaId?: string
  gammaUrl?: string
  exportUrl?: string
  credits?: { deducted?: number; remaining?: number }
}

/**
 * Optional Gamma API v1.0 adapter (server-side only).
 * Activates only when `GAMMA_API_KEY` is configured in the environment.
 * Falls back cleanly to `NativeGeminiPresentationProvider` if unconfigured,
 * rate-limited, or unavailable, ensuring Metron never depends on an external paid service.
 */
export class GammaApiPresentationProvider implements PresentationProvider {
  readonly id = 'gamma'
  readonly displayName = 'Gamma API v1.0'
  private readonly fallback = new NativeGeminiPresentationProvider()

  isConfigured(): boolean {
    return Boolean(process.env.GAMMA_API_KEY && process.env.GAMMA_API_KEY.trim().length > 0)
  }

  async generateDeck(params: {
    input: GeneratePresentationInput
    datasetSummary: DatasetSummary | null
    chartSpecs: SlideChartSpec[]
    config: PresentationConfig
  }): Promise<PresentationDeck> {
    const apiKey = process.env.GAMMA_API_KEY
    if (!apiKey) {
      return this.fallback.generateDeck(params)
    }

    const baseUrl = (process.env.GAMMA_API_BASE_URL || GAMMA_V1_BASE).replace(/\/+$/, '')
    const createEndpoint = process.env.GAMMA_API_URL || `${baseUrl}/agent/generations`
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 45_000)

    try {
      const summaryContext = params.datasetSummary
        ? `\n\nGrounded Dataset Statistics:\n${params.datasetSummary.keyFindings.join('\n')}`
        : ''

      const response = await fetch(createEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-KEY': apiKey,
        },
        body: JSON.stringify({
          prompt: `${params.input.prompt}${summaryContext}`,
          format: 'presentation',
          numCards: params.config.slideCount,
          exportAs: 'pptx',
        }),
        signal: controller.signal,
      })

      if (!response.ok) {
        console.warn(`Gamma API v1.0 returned ${response.status}; falling back to Native Engine.`)
        return this.fallback.generateDeck(params)
      }

      const initialJob = (await response.json().catch(() => ({}))) as GammaGenerationResponse
      const generationId = initialJob.generationId || initialJob.id
      let completedJob: GammaGenerationResponse = initialJob

      // Poll Gamma v1.0 async status if pending and generationId was returned
      if (generationId && initialJob.status !== 'completed') {
        const pollUrl = `${baseUrl}/generations/${encodeURIComponent(generationId)}`
        const maxAttempts = Number(process.env.GAMMA_POLL_ATTEMPTS || 6)
        const pollDelayMs = Number(process.env.GAMMA_POLL_INTERVAL_MS || 3000)

        for (let attempt = 0; attempt < maxAttempts; attempt++) {
          await new Promise((resolve) => setTimeout(resolve, pollDelayMs))
          const pollRes = await fetch(pollUrl, {
            method: 'GET',
            headers: { 'X-API-KEY': apiKey },
            signal: controller.signal,
          })

          if (pollRes.status === 429) {
            // Back off on rate limit
            await new Promise((resolve) => setTimeout(resolve, pollDelayMs * 2))
            continue
          }
          if (!pollRes.ok) break

          const statusData = (await pollRes.json().catch(() => ({}))) as GammaGenerationResponse
          completedJob = statusData
          if (statusData.status === 'completed' || statusData.status === 'failed') {
            break
          }
        }
      }

      // Generate editable local representation via Native Engine so slides remain editable
      // and charts/tables remain interactive, while recording Gamma v1.0 URLs & metadata.
      const deck = await this.fallback.generateDeck(params)
      return {
        ...deck,
        provider: 'gamma-v1+native-hybrid',
        exportMetadata: {
          ...deck.exportMetadata,
          gammaGenerationId: generationId || null,
          gammaId: completedJob.gammaId || null,
          gammaUrl: completedJob.gammaUrl || null,
          gammaExportUrl: completedJob.exportUrl || null,
          gammaStatus: completedJob.status || 'pending',
          gammaCreditsDeducted: completedJob.credits?.deducted ?? null,
        },
      }
    } catch (err) {
      console.warn('Gamma API v1.0 request failed; falling back to Native Engine:', err)
      return this.fallback.generateDeck(params)
    } finally {
      clearTimeout(timeoutId)
    }
  }

  async reviseSlide(params: {
    deck: PresentationDeck
    slideId: string
    instruction: string
  }): Promise<PresentationSlide> {
    return this.fallback.reviseSlide(params)
  }
}
