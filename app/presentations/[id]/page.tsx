import PresentationStudio from '@/components/presentation/PresentationStudio'
import { mapRowToPresentationDeck } from '@/lib/presentation/persistence'
import { PresentationDeck } from '@/lib/presentation/types'
import { createClient } from '@/lib/supabase/server'

export const instant = false

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function PresentationDetailPage({ params }: PageProps) {
  const { id } = await params
  let initialDeck: PresentationDeck | null = null
  let currentUserId: string | null = null

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    currentUserId = user?.id ?? null

    if (id && !id.startsWith('pres-')) {
      const { data, error } = await supabase
        .from('presentations')
        .select('*')
        .eq('id', id)
        .single()

      if (!error && data && (!data.user_id || data.user_id === currentUserId)) {
        initialDeck = mapRowToPresentationDeck(data)
      }
    }
  } catch (e) {
    console.warn('Could not fetch presentation from Supabase:', e)
  }

  return (
    <PresentationStudio
      presentationId={id}
      initialDeck={initialDeck}
      currentUserId={currentUserId}
    />
  )
}
