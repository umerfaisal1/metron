import { GammaApiPresentationProvider } from './gammaProvider'
import { NativeGeminiPresentationProvider } from './nativeProvider'
import { PresentationProvider } from './types'

export type { PresentationProvider }

export function resolvePresentationProvider(preferred?: string): PresentationProvider {
  if (preferred === 'gamma') {
    const gamma = new GammaApiPresentationProvider()
    if (gamma.isConfigured()) {
      return gamma
    }
  }
  return new NativeGeminiPresentationProvider()
}
