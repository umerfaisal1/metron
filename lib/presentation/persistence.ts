import { PresentationDeck, sanitizePresentationDeck } from './types'

export interface PresentationDbRow {
  id?: string
  user_id?: string | null
  spreadsheet_id?: string | null
  title: string
  subtitle?: string | null
  theme_id: string
  config: Record<string, unknown>
  slides: unknown[]
  source_summary?: Record<string, unknown> | null
  provider: string
  status: string
  export_metadata?: Record<string, unknown>
  created_at?: string
  updated_at?: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapRowToPresentationDeck(row: any): PresentationDeck {
  return sanitizePresentationDeck({
    id: row.id,
    userId: row.user_id ?? null,
    spreadsheetId: row.spreadsheet_id ?? null,
    title: row.title,
    subtitle: row.subtitle ?? undefined,
    themeId: row.theme_id,
    config: row.config,
    slides: Array.isArray(row.slides) ? row.slides : [],
    sourceSummary: row.source_summary ?? null,
    provider: row.provider || 'native-gemini',
    status: row.status || 'ready',
    exportMetadata: row.export_metadata || {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  })
}

export function deckToDbRow(
  deck: PresentationDeck,
  userId: string | null = null
): Omit<PresentationDbRow, 'id' | 'created_at'> {
  return {
    user_id: userId,
    spreadsheet_id: deck.spreadsheetId || null,
    title: deck.title || 'Untitled Presentation',
    subtitle: deck.subtitle || null,
    theme_id: deck.themeId || 'corporate',
    config: deck.config as unknown as Record<string, unknown>,
    slides: deck.slides,
    source_summary: (deck.sourceSummary as unknown as Record<string, unknown>) || null,
    provider: deck.provider || 'native-gemini',
    status: deck.status || 'ready',
    export_metadata: deck.exportMetadata || {},
    updated_at: new Date().toISOString(),
  }
}
