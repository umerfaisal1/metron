import PresentationCreator from '@/components/presentation/PresentationCreator'
import { createClient } from '@/lib/supabase/server'

export const instant = false

interface PageProps {
  searchParams: Promise<{ spreadsheetId?: string }>
}

export default async function PresentationsPage({ searchParams }: PageProps) {
  const { spreadsheetId } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const userEmail = user?.email ?? null
  const userName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    userEmail ||
    undefined

  return (
    <PresentationCreator
      userEmail={userEmail}
      userName={userName}
      initialSpreadsheetId={spreadsheetId}
    />
  )
}
