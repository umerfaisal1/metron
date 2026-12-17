import DashboardView from '@/components/dashboard/DashboardView'
import { createClient } from '@/lib/supabase/server'

export const instant = false

export default async function DashboardPage() {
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

  return <DashboardView userEmail={userEmail} userName={userName} />
}
