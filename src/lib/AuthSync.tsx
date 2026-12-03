import { useEffect } from 'react'
import { supabase } from './supabase'
import { acceptInvitation, loadWorkspace, takePendingInvite } from './api'
import { useStore } from '../store'

/* Keeps the app state in step with the Supabase session:
   on sign-in (including after Google or an email-confirmation link) it loads the user's
   profile and organization, and finishes any invite that was waiting for email confirmation. */
export default function AuthSync() {
  const { update, reset } = useStore()
  useEffect(() => {
    if (!supabase) return
    let alive = true
    const hydrate = async () => {
      const pending = takePendingInvite()
      if (pending) {
        try { await acceptInvitation(pending.token, pending.name) } catch { /* shown on the invite page if retried */ }
      }
      const ws = await loadWorkspace().catch(() => null)
      if (alive && ws) update(ws)
    }
    supabase.auth.getSession().then(({ data }) => { if (data.session) hydrate() })
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') hydrate()
      if (event === 'SIGNED_OUT') reset()
    })
    return () => { alive = false; sub.subscription.unsubscribe() }
  }, [update, reset])
  return null
}
