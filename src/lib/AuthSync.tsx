import { useEffect } from 'react'
import { supabase } from './supabase'
import { acceptInvitation, clearPendingInvite, isPermanentInviteError, loadWorkspace, peekPendingInvite } from './api'
import { useStore } from '../store'

/* Restores the signed-in user's profile and organization when the app loads, including when it
   loads after a Google sign-in or an email-confirmation link. It also finishes an invite that was
   waiting for email confirmation.
   In-app sign-in and joining load their own data, so this only listens to INITIAL_SESSION (once per
   load) and SIGNED_OUT — listening to SIGNED_IN too would race with those flows and could
   overwrite fresh data with stale data. */
export default function AuthSync() {
  const { update, reset } = useStore()
  useEffect(() => {
    if (!supabase) return
    let alive = true
    const hydrate = async () => {
      const pending = peekPendingInvite()
      if (pending) {
        try {
          await acceptInvitation(pending.token, pending.name)
          clearPendingInvite()
        } catch (err) {
          if (isPermanentInviteError(err)) clearPendingInvite() // otherwise keep it and retry next load
        }
      }
      const ws = await loadWorkspace().catch(() => null)
      if (alive && ws) update(ws)
    }
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      // Defer: the callback runs while Supabase holds its auth lock.
      if (event === 'INITIAL_SESSION' && session) setTimeout(hydrate, 0)
      if (event === 'SIGNED_OUT') reset()
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [update, reset])
  return null
}
