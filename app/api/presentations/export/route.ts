import { NextResponse } from 'next/server'
import { exportPresentationToPptx } from '@/lib/presentation/export/pptxExporter'
import { exportPresentationToPdf } from '@/lib/presentation/export/pdfExporter'
import { sanitizePresentationDeck } from '@/lib/presentation/types'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const format = body.format === 'pdf' ? 'pdf' : 'pptx'

    if (!body.deck) {
      return NextResponse.json({ error: 'Presentation deck payload is required.' }, { status: 400 })
    }

    const deck = sanitizePresentationDeck(body.deck)
    if (deck.slides.length === 0) {
      return NextResponse.json({ error: 'Cannot export an empty presentation.' }, { status: 400 })
    }

    const safeName =
      deck.title
        .replace(/[^a-z0-9\-_\s]/gi, '')
        .trim()
        .replace(/\s+/g, '_')
        .slice(0, 60) || 'Metron_Presentation'

    if (format === 'pdf') {
      const pdfBytes = exportPresentationToPdf(deck)
      return new NextResponse(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${safeName}.pdf"`,
        },
      })
    }

    const pptxBytes = await exportPresentationToPptx(deck)
    return new NextResponse(Buffer.from(pptxBytes), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'Content-Disposition': `attachment; filename="${safeName}.pptx"`,
      },
    })
  } catch (err: unknown) {
    console.error('API /api/presentations/export error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to export presentation' },
      { status: 500 }
    )
  }
}
