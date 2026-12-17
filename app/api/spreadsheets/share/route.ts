import { NextResponse } from 'next/server'
import { randomBytes } from 'crypto'
import { createClient } from '@/lib/supabase/server'

function generateShareId(): string {
  return randomBytes(9).toString('base64url')
}

// POST: enable or disable public read-only sharing for a spreadsheet
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { id, enable, regenerate } = body as {
      id?: string
      enable?: boolean
      regenerate?: boolean
    }

    if (!id || id.startsWith('local-') || id.startsWith('demo-') || id.startsWith('starter-')) {
      return NextResponse.json(
        { error: 'Please save the spreadsheet to the cloud before sharing.' },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const { data: existing, error: fetchError } = await supabase
      .from('spreadsheets')
      .select('id, user_id, is_public, share_id')
      .eq('id', id)
      .single()

    if (fetchError || !existing) {
      return NextResponse.json(
        { error: fetchError?.message || 'Spreadsheet not found' },
        { status: 404 }
      )
    }

    if (existing.user_id && existing.user_id !== user?.id) {
      return NextResponse.json(
        { error: 'Only the owner can change sharing settings for this spreadsheet.' },
        { status: 403 }
      )
    }

    const shouldEnable = enable !== undefined ? Boolean(enable) : true
    const nextShareId = shouldEnable
      ? regenerate || !existing.share_id
        ? generateShareId()
        : existing.share_id
      : existing.share_id

    const { data: updated, error: updateError } = await supabase
      .from('spreadsheets')
      .update({
        is_public: shouldEnable,
        share_id: nextShareId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('id, is_public, share_id')
      .single()

    if (updateError || !updated) {
      return NextResponse.json(
        { error: updateError?.message || 'Failed to update sharing settings' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      is_public: updated.is_public,
      share_id: updated.share_id,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update share settings' },
      { status: 500 }
    )
  }
}
