import {
  DatasetSummary,
  GeneratePresentationInput,
  PresentationConfig,
  PresentationDeck,
  PresentationSlide,
  SlideChartSpec,
} from '../types'
import { generatePresentationWithAI, reviseSlideWithAI } from '../aiAgent'
import { PresentationProvider } from './types'

export class NativeGeminiPresentationProvider implements PresentationProvider {
  readonly id = 'native-gemini'
  readonly displayName = 'Metron Native AI Engine'

  isConfigured(): boolean {
    // Always available because it falls back deterministically when GEMINI_API_KEY is absent
    return true
  }

  async generateDeck(params: {
    input: GeneratePresentationInput
    datasetSummary: DatasetSummary | null
    chartSpecs: SlideChartSpec[]
    config: PresentationConfig
  }): Promise<PresentationDeck> {
    return generatePresentationWithAI(
      params.input,
      params.datasetSummary,
      params.chartSpecs,
      params.config
    )
  }

  async reviseSlide(params: {
    deck: PresentationDeck
    slideId: string
    instruction: string
  }): Promise<PresentationSlide> {
    return reviseSlideWithAI(params.deck, params.slideId, params.instruction)
  }
}
