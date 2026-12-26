import type { Behavior } from '../design/Interactive'
import type { DNode } from '../design/types'
import type { Invite } from '../store'
import { setTextSwap } from '../design/textswap'
import { setText } from './screens'

/* The screens show a demo team (Alvi, Rahul, Anu, Meera, Joel). Once the manager invites their own team
   during onboarding, those people take the demo people's places on every screen, in invite order. */

export const DEMO_TEAM = [
  { first: 'Alvi', full: 'Alvi Thomas' },
  { first: 'Rahul', full: 'Rahul Kumar' },
  { first: 'Anu', full: 'Anu Joseph' },
  { first: 'Meera', full: 'Meera Suresh' },
  { first: 'Joel', full: 'Joel Mathew' },
]

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()

/** A readable name from an email address: anu.k@arc.in → Anu K. */
export function nameFromEmail(email: string): { first: string; full: string } {
  const words = email.split('@')[0].replace(/\d+/g, ' ').split(/[._\-+\s]+/).filter(Boolean).map(cap)
  const full = words.join(' ') || email
  return { first: words[0] || email, full }
}

export interface Member { first: string; full: string; email: string; position: string }

export function invitedTeam(invites: Invite[]): Member[] {
  return invites.map((i) => ({ ...nameFromEmail(i.email), email: i.email, position: i.position }))
}

const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Text with the demo people's names replaced by the invited team; null when no team was invited. */
export function nameSwapper(team: Member[]): ((s: string) => string) | null {
  if (!team.length) return null
  const pairs = DEMO_TEAM.map((d, i) => [d, team[i % team.length]] as const)
  const map = new Map<string, string>()
  pairs.forEach(([d, m]) => { map.set(d.full, m.full); map.set(d.first, m.first) })
  // One pass, full names first, so a new name is never swapped again.
  const re = new RegExp(`\\b(${[...DEMO_TEAM.map((d) => d.full), ...DEMO_TEAM.map((d) => d.first)].map(esc).join('|')})\\b`, 'g')
  return (s) => s.replace(re, (m) => map.get(m) ?? m)
}


/** Swaps the names on every app screen. Fixed-width labels widen so a longer name isn't cut off. */
export function teamBehavior(team: Member[]): Behavior | undefined {
  const swap = nameSwapper(team)
  setTextSwap(swap)
  if (!swap) return undefined
  return {
    patch(n: DNode) {
      const c = n.tx?.c
      if (!c) return
      const out = swap(c)
      if (out === c) return
      const o = setText(n, out)
      if (n.tx!.ar !== 'WIDTH_AND_HEIGHT' && out.length > c.length) {
        const z = n.tx!.seg[0]?.z ?? 12
        o.patch = { ...o.patch, w: Math.max(n.w, Math.ceil(n.w + (out.length - c.length) * z * 0.6)) }
      }
      return o
    },
  }
}
