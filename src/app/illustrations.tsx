import type { CSSProperties } from 'react'
import type { Behavior, UI } from '../design/Interactive'
import type { DNode } from '../design/types'
import { setText } from './screens'

/* The illustrations beside each onboarding step respond to what the person types or picks:
   the card shows their name, the chart grows as the form is filled, the team network lights up
   for each person invited, and the "Your setup" card shows their answers and how far along they are. */

const ease = 'opacity .35s ease, transform .45s cubic-bezier(.2,.8,.2,1), filter .35s ease'
const dim = (on: boolean, extra?: CSSProperties): { style: CSSProperties } => ({ style: { transition: ease, opacity: on ? 1 : 0.28, ...extra } })

/** Shared by every onboarding screen: the illustration follows the mouse a little and floats gently. */
function common(n: DNode): ReturnType<NonNullable<Behavior['patch']>> {
  if (/^Illustration · /.test(n.n)) return { className: 'ill' }
  return undefined
}

/** Fills the "Your setup" progress bar and puts the person's answers under each step. */
function setup(n: DNode, s: { progress: number; role?: string; org?: string; team?: string; join?: string }, ui: UI) {
  if (n.t === 'RECTANGLE' && n.h === 4 && ui.ann.parent.get(n.i)?.n === 'Progress') {
    const full = ui.ann.parent.get(n.i)!.w
    return { patch: { w: Math.max(8, Math.round(s.progress * full)) }, style: { transition: 'width .5s cubic-bezier(.2,.8,.2,1)' } }
  }
  const c = n.tx?.c
  if (c === 'Tell us how you work' && s.role) return setText(n, s.role)
  if (c === 'Business details' && s.org) return setText(n, s.org)
  if (c === 'Invite team members' && s.team) return setText(n, s.team)
  if (c === 'Set password and join' && s.join) return setText(n, s.join)
}

/* ---- Create account: the card ---- */
const CARD_DOTS = Array.from({ length: 16 }, (_, i) => `1123:${8193 + i}`)
export function signupIllustration(get: (ui: UI) => { name: string; email: string; pw: string }, signin: boolean): Behavior {
  return {
    patch(n, ui) {
      const { name, email, pw } = get(ui)
      if (n.i === '1123:8183' && name && !signin) {
        // Cardholder name printed on the front card, on its slight tilt.
        return { className: 'ill', extra: <div className="ill-holder" style={{ left: 142, top: 293, transform: 'translate(-6px,-10px) rotate(4.6deg)' }}>{name.toUpperCase()}</div> }
      }
      const base = common(n)
      if (base) return base
      const c = n.tx?.c
      // The quote's author is whoever is signing up — shown only once they type it.
      if (c === 'Riya Menon') return name ? { ...setText(n, name), style: { transition: ease } } : { patch: { hid: 1 } }
      if (c === 'Riya@gmail.com') return email ? setText(n, email) : { patch: { hid: 1 } }
      // Front card: lifts as they type, the name line becomes their name, dots light up with the password.
      if (n.i === '1123:8188') return { style: { transition: ease, transform: name || email || pw ? 'translate(-6px,-10px)' : 'none' } }
      if (n.i === '1123:8209' && name && !signin) {
        return { patch: { op: 0 }, style: { transition: ease } }
      }
      const dot = CARD_DOTS.indexOf(n.i)
      if (dot >= 0) return { style: { transition: ease, filter: dot < pw.length ? 'drop-shadow(0 0 3px #f4a93b) brightness(1.6) sepia(1) saturate(6) hue-rotate(-12deg)' : 'none' } }
      if (n.i === '1123:8192') return { style: { transition: ease, opacity: /@.+\./.test(email) ? 1 : 0.35 } }
    },
  }
}

/* ---- Role: the orbit ---- */
const ORBIT: Record<number, string[]> = { 0: ['1123:8249', '1123:8250'], 1: ['1123:8255', '1123:8256'], 2: ['1123:8253', '1123:8254'] }
const ORBIT_ALL = Object.values(ORBIT).flat().concat(['1123:8251', '1123:8252'])
export function roleIllustration(sel: number, roleTitle: string): Behavior {
  return {
    patch(n, ui) {
      const base = common(n)
      if (base) return base
      if (ORBIT_ALL.includes(n.i)) {
        const on = sel >= 0 && ORBIT[sel]?.includes(n.i)
        return { style: { transition: ease, opacity: sel < 0 || on ? 1 : 0.4, transform: on ? 'scale(1.18)' : 'none', transformOrigin: 'center', transformBox: 'fill-box', filter: on ? 'drop-shadow(0 0 10px rgba(244,169,59,.65))' : 'none' } as CSSProperties }
      }
      if (['1123:8246', '1123:8247', '1123:8248'].includes(n.i)) return { className: sel >= 0 ? 'ill-pulse' : undefined }
      return setup(n, { progress: sel >= 0 ? 1 / 3 : 1 / 9, role: roleTitle || undefined }, ui)
    },
  }
}

/* ---- Organization: the growing chart ---- */
const BARS = [['1123:8610', '1123:8611'], ['1123:8612', '1123:8613'], ['1123:8614', '1123:8615'], ['1123:8616', '1123:8617']]
export function orgIllustration(get: (ui: UI) => { done: boolean[]; name: string; role?: string }): Behavior {
  return {
    patch(n, ui) {
      const base = common(n)
      if (base) return base
      const { done, name, role } = get(ui)
      const b = BARS.findIndex((p) => p.includes(n.i))
      if (b >= 0) return { style: { transition: ease, transformOrigin: '50% 100%', transform: done[b] ? 'none' : `scaleY(${0.18 + b * 0.04})`, opacity: done[b] ? 1 : 0.45, ...(n.i === BARS[b][1] ? { transformOrigin: `50% ${316 - n.y}px` } : {}) } }
      const all = done.every(Boolean)
      if (['1123:8618', '1123:8619', '1123:8620'].includes(n.i)) return { style: { transition: ease, opacity: all ? 1 : 0, transform: all ? 'none' : 'translateY(14px)' } }
      const filled = done.filter(Boolean).length
      return setup(n, { progress: 1 / 3 + (filled / 4) * (1 / 3), role, org: name || undefined }, ui)
    },
  }
}

/* ---- Team: the network ---- */
const PEOPLE = [['1123:8369', '1123:8370', '1123:8371'], ['1123:8372', '1123:8373', '1123:8374'], ['1123:8375', '1123:8376', '1123:8377'], ['1123:8378', '1123:8379', '1123:8380'], ['1123:8381', '1123:8382', '1123:8383']]
const LINKS = ['1123:8361', '1123:8362', '1123:8363', '1123:8364', '1123:8365']
export function teamIllustration(get: (ui: UI) => { invited: number; role?: string; org?: string }): Behavior {
  return {
    patch(n, ui) {
      const base = common(n)
      if (base) return base
      const { invited, role, org } = get(ui)
      const p = PEOPLE.findIndex((g) => g.includes(n.i))
      if (p >= 0) return dim(p < invited, { transform: p < invited ? 'scale(1.06)' : 'none', transformOrigin: 'center', transformBox: 'fill-box' } as CSSProperties)
      const l = LINKS.indexOf(n.i)
      if (l >= 0) return { className: l < invited ? 'ill-flow' : undefined, ...dim(l < invited) }
      if (['1123:8384', '1123:8385'].includes(n.i)) return { className: 'ill-pulse' }
      return setup(n, {
        progress: 2 / 3 + Math.min(invited, 3) / 3 * (1 / 3),
        role, org,
        team: invited ? `${invited} ${invited === 1 ? 'person' : 'people'} added` : undefined,
      }, ui)
    },
  }
}

/* ---- Invite: the envelope ---- */
export function inviteIllustration(get: (ui: UI) => { pwOk: boolean; typing: boolean }): Behavior {
  return {
    patch(n, ui) {
      const base = common(n)
      if (base) return base
      const { pwOk, typing } = get(ui)
      if (['1123:8478', '1123:8479', '1123:8480', '1123:8481'].includes(n.i)) return { style: { transition: ease, transform: typing ? 'translateY(-22px)' : 'none' } }
      if (['1123:8485', '1123:8486'].includes(n.i)) return { style: { transition: ease, opacity: pwOk ? 1 : 0, transform: pwOk ? 'none' : 'scale(.4)', transformOrigin: 'center', transformBox: 'fill-box' } as CSSProperties }
      if (n.t === 'RECTANGLE' && n.h === 4 && ui.ann.parent.get(n.i)?.n === 'Progress') return { patch: { w: pwOk ? 576 : typing ? 432 : 288 }, style: { transition: 'width .5s cubic-bezier(.2,.8,.2,1)' } }
      if (n.tx?.c === 'Set password and join' && pwOk) return setText(n, 'Ready to join')
    },
  }
}

/** Mouse position over the window, as -1…1, for the illustrations' gentle parallax. */
export function trackMouse() {
  const root = document.documentElement
  const move = (e: PointerEvent) => {
    root.style.setProperty('--ill-x', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3))
    root.style.setProperty('--ill-y', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3))
  }
  window.addEventListener('pointermove', move)
  return () => window.removeEventListener('pointermove', move)
}
