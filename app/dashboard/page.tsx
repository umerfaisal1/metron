import DashboardView from '@/components/dashboard/DashboardView'
import { createClient } from '@/lib/supabase/server'

export default async function DashboardPage() {
  let userEmail: string | null = null
  let userName: string | undefined = undefined

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user) {
      userEmail = user.email ?? null
      userName =
        (user.user_metadata?.full_name as string | undefined) ||
        (user.user_metadata?.name as string | undefined) ||
        userEmail ||
        undefined
    }
  } catch (err) {
    console.warn('Could not load authenticated user in DashboardPage:', err)
  }

  return <DashboardView userEmail={userEmail} userName={userName} />
}
