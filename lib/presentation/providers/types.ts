import {
  DatasetSummary,
  GeneratePresentationInput,
  PresentationConfig,
  PresentationDeck,
  PresentationSlide,
  SlideChartSpec,
} from '../types'

export interface PresentationProvider {
  readonly id: string
  readonly displayName: string
  isConfigured(): boolean
  generateDeck(params: {
    input: GeneratePresentationInput
    datasetSummary: DatasetSummary | null
    chartSpecs: SlideChartSpec[]
    config: PresentationConfig
  }): Promise<PresentationDeck>
  reviseSlide(params: {
    deck: PresentationDeck
    slideId: string
    instruction: string
  }): Promise<PresentationSlide>
}
