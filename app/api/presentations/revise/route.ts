import { NextResponse } from 'next/server'
import { resolvePresentationProvider } from '@/lib/presentation/providers'
import { sanitizePresentationDeck } from '@/lib/presentation/types'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { deck: rawDeck, slideId, instruction } = body

    if (!rawDeck || !slideId || !instruction) {
      return NextResponse.json(
        { error: 'deck, slideId, and instruction are required.' },
        { status: 400 }
      )
    }

    const deck = sanitizePresentationDeck(rawDeck)
    const provider = resolvePresentationProvider(deck.provider?.includes('gamma') ? 'gamma' : 'native-gemini')
    const revisedSlide = await provider.reviseSlide({
      deck,
      slideId: String(slideId),
      instruction: String(instruction).trim(),
    })

    const updatedSlides = deck.slides.map((s) => (s.id === slideId ? revisedSlide : s))

    return NextResponse.json({
      success: true,
      slide: revisedSlide,
      presentation: {
        ...deck,
        slides: updatedSlides,
        updatedAt: new Date().toISOString(),
      },
    })
  } catch (err: unknown) {
    console.error('API /api/presentations/revise error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to revise slide' },
      { status: 500 }
    )
  }
}
