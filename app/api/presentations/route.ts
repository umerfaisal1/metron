import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { deckToDbRow, mapRowToPresentationDeck } from '@/lib/presentation/persistence'
import { sanitizePresentationDeck } from '@/lib/presentation/types'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (id) {
      const { data, error } = await supabase
        .from('presentations')
        .select('*')
        .eq('id', id)
        .single()

      if (error || !data) {
        return NextResponse.json(
          { error: error?.message || 'Presentation not found' },
          { status: 404 }
        )
      }

      if (data.user_id && user?.id !== data.user_id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      return NextResponse.json({ presentation: mapRowToPresentationDeck(data) })
    }

    let query = supabase
      .from('presentations')
      .select('id, user_id, spreadsheet_id, title, subtitle, theme_id, config, slides, provider, status, created_at, updated_at')
      .order('updated_at', { ascending: false })
      .limit(30)

    if (user?.id) {
      query = query.or(`user_id.eq.${user.id},user_id.is.null`)
    } else {
      query = query.is('user_id', null)
    }

    const { data, error } = await query
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const presentations = (data || []).map(mapRowToPresentationDeck)
    return NextResponse.json({ presentations })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch presentations' },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const deck = sanitizePresentationDeck(body)

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const row = deckToDbRow(deck, user?.id || null)

    const isExistingUuid =
      typeof body.id === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id)

    if (isExistingUuid) {
      const { data: existing } = await supabase
        .from('presentations')
        .select('id, user_id')
        .eq('id', body.id)
        .single()

      if (existing?.user_id && existing.user_id !== user?.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const { data: updated, error } = await supabase
        .from('presentations')
        .update(row)
        .eq('id', body.id)
        .select('*')
        .single()

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
      return NextResponse.json({ presentation: mapRowToPresentationDeck(updated) })
    }

    const { data: inserted, error } = await supabase
      .from('presentations')
      .insert(row)
      .select('*')
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ presentation: mapRowToPresentationDeck(inserted) })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save presentation' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'Missing id parameter' }, { status: 400 })
    }

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    let query = supabase.from('presentations').delete().eq('id', id)
    if (user?.id) {
      query = query.or(`user_id.eq.${user.id},user_id.is.null`)
    } else {
      query = query.is('user_id', null)
    }

    const { error } = await query
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete presentation' },
      { status: 500 }
    )
  }
}
