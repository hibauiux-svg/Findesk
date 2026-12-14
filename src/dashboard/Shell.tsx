import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import FitStage from '../components/FitStage'
import { Logo } from '../components/Icons'
import Toast from '../components/Toast'
import { useStore } from '../store'
import { supabaseConfigured } from '../lib/supabase'
import { signOut } from '../lib/api'
import { Ic } from './icons'
import ModulePage from './ModulePage'

export interface NavItem {
  id: string
  label: string
  icon: () => JSX.Element
  /** Sub-pages. A group (label + children) opens one more level. */
  children?: (string | { label: string; children: string[] })[]
  badge?: string
  count?: number
}
export interface SearchItem {
  kind: string
  label: string
  meta: string
}
export interface Notice {
  id: string
  title: string
  sub: string
  unread?: boolean
}

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const on = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('mousedown', on)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', on)
      document.removeEventListener('keydown', key)
    }
  }, [open, close])
  return ref
}

interface Props {
  title: ReactNode
  nav: NavItem[]
  bottomNav: NavItem[]
  searchItems: SearchItem[]
  notices: Notice[]
  addOptions: string[]
  fy: string
  onFy: (fy: string) => void
  extraTop?: ReactNode
  children: ReactNode
  toast: string
  setToast: (t: string) => void
}

export const FYS = ['FY 2026-27', 'FY 2025-26', 'FY 2024-25']

export default function Shell({ title, nav, bottomNav, searchItems, notices, addOptions, fy, onFy, extraTop, children, toast, setToast }: Props) {
  const nav2 = useNavigate()
  const { state, reset } = useStore()
  const [active, setActive] = useState(nav[0].id)
  const [open, setOpen] = useState<string | null>(null)
  const [openSub, setOpenSub] = useState<string | null>(null)
  const [activeSub, setActiveSub] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<{ section: string; leaf: string } | null>(null)
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ section: string; leaf: string }>).detail
      const hit = [...nav, ...bottomNav].find((n) => n.label === d.section)
      if (hit) setActive(hit.id)
      setActiveSub(null)
      setView(d)
    }
    window.addEventListener('findesk:open', on)
    return () => window.removeEventListener('findesk:open', on)
  }, [nav, bottomNav])
  // Sections ease in as they scroll into view.
  useEffect(() => {
    const root = contentRef.current
    if (!root) return
    root.scrollTop = 0
    setScrolled(false)
    const els = Array.from(root.querySelectorAll<HTMLElement>('.v-grid > *, .mod > *'))
    els.forEach((el) => el.classList.add('reveal'))
    const io = new IntersectionObserver((entries) => entries.forEach((en) => en.isIntersecting && en.target.classList.add('in')), { root, threshold: 0.08 })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [view])

  const goHome = () => {
    setView(null)
    setActive(nav[0].id)
    setActiveSub(null)
  }
  const [menu, setMenu] = useState<'' | 'fy' | 'add' | 'bell' | 'me' | 'search'>('')
  const [q, setQ] = useState('')
  const [read, setRead] = useState<Set<string>>(new Set())
  const close = useCallback(() => setMenu(''), [])
  const clearToast = useCallback(() => setToast(''), [setToast])
  const fyRef = useOutside(menu === 'fy', close)
  const addRef = useOutside(menu === 'add', close)
  const bellRef = useOutside(menu === 'bell', close)
  const meRef = useOutside(menu === 'me', close)
  const searchRef = useOutside(menu === 'search', close)

  const results = q.trim() ? searchItems.filter((s) => (s.label + ' ' + s.meta + ' ' + s.kind).toLowerCase().includes(q.toLowerCase())).slice(0, 6) : searchItems.slice(0, 4)
  const unread = notices.filter((n) => n.unread && !read.has(n.id)).length
  const name = state.user?.name || 'You'

  const leaf = (n: NavItem, path: string[], lvl: 1 | 2) => {
    const key = path.join(' › ')
    const on = activeSub === key
    return (
      <button
        key={key}
        type="button"
        className={`nav-item nav-child lvl-${lvl}${on ? ' sub-active' : ''}`}
        aria-current={on ? 'page' : undefined}
        onClick={() => {
          setActive(n.id)
          setActiveSub(key)
          setView({ section: n.label, leaf: path[path.length - 1] })
        }}
      >
        <span className="nav-label">{path[path.length - 1]}</span>
      </button>
    )
  }

  const item = (n: NavItem) => {
    const isActive = active === n.id
    const isOpen = open === n.id
    return (
      <div key={n.id} className="nav-group">
        <button
          type="button"
          className={`nav-item${isActive ? ' active' : ''}`}
          title={collapsed ? n.label : undefined}
          aria-expanded={n.children ? isOpen : undefined}
          onClick={() => {
            if (n.children) setOpen(isOpen ? null : n.id)
            else if (n.id === 'agent') {
              goHome()
              window.setTimeout(() => {
                const el = document.querySelector<HTMLInputElement>('.agent-input input')
                el?.focus()
                el?.closest('.agent')?.classList.add('pulse')
                window.setTimeout(() => el?.closest('.agent')?.classList.remove('pulse'), 900)
              }, 60)
            } else if (n.id === nav[0].id) goHome()
            else {
              setActive(n.id)
              setActiveSub(null)
              setView({ section: n.label, leaf: n.label })
            }
          }}
        >
          <span className="nav-ic">{n.icon()}</span>
          <span className="nav-label">{n.label}</span>
          {n.badge && <span className="nav-badge">{n.badge}</span>}
          {n.count ? <span className="nav-count">{n.count}</span> : null}
          {n.children && (
            <span className={`nav-chev${isOpen ? ' open' : ''}`}>
              <Ic.right />
            </span>
          )}
        </button>
        {n.children && (
          <div className={`nav-sub${isOpen && !collapsed ? ' open' : ''}`}>
            <div>
              {n.children.map((c) => {
                if (typeof c === 'string') return leaf(n, [n.label, c], 1)
                const key = `${n.id}/${c.label}`
                const subOpen = openSub === key
                return (
                  <div key={key} className="nav-group">
                    <button type="button" className="nav-item nav-child lvl-1" aria-expanded={subOpen} onClick={() => setOpenSub(subOpen ? null : key)}>
                      <span className="nav-label">{c.label}</span>
                      <span className={`nav-chev${subOpen ? ' open' : ''}`}>
                        <Ic.right />
                      </span>
                    </button>
                    <div className={`nav-sub${subOpen ? ' open' : ''}`}>
                      <div>{c.children.map((g) => leaf(n, [n.label, c.label, g], 2))}</div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <FitStage fixed className="dash-stage">
      <div className={`app${collapsed ? ' collapsed' : ''}`}>
        <aside className="side">
          <div className="side-top">
            <span className="side-logo">
              <Logo light={false} />
            </span>
            <button type="button" className="icon-ghost" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed((c) => !c)}>
              <Ic.panel />
            </button>
          </div>
          <nav className="side-nav" aria-label="Main">
            {nav.map(item)}
          </nav>
          <nav className="side-nav bottom" aria-label="Help">
            {bottomNav.map(item)}
          </nav>
        </aside>

        <div className={`main${scrolled ? ' scrolled' : ''}`}>
          <header className="top">
            <h1 className="top-title">{view ? view.section : title}</h1>
            <div className="top-search" ref={searchRef}>
              <span className="top-search-ic">
                <Ic.search />
              </span>
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  setMenu('search')
                }}
                onFocus={() => setMenu('search')}
                placeholder="Search Transactions, Customers, Invoice, Reports..."
                aria-label="Search"
              />
              {menu === 'search' && (
                <div className="pop pop-search">
                  <p className="pop-label">{q.trim() ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'Recent searches'}</p>
                  {results.length === 0 && <p className="pop-empty">Nothing matches “{q}”. Try a party name or invoice number.</p>}
                  {results.map((r) => (
                    <button
                      key={r.label}
                      type="button"
                      className="pop-row"
                      onClick={() => {
                        if (r.kind === 'Report') {
                          setActive('reports')
                          setView({ section: 'Reports', leaf: r.label })
                        } else setToast(`Opening ${r.label}…`)
                        setQ('')
                        close()
                      }}
                    >
                      <span className="pop-kind">{r.kind}</span>
                      <span className="pop-main">{r.label}</span>
                      <span className="pop-meta">{r.meta}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {extraTop}
            <div className="pop-wrap" ref={fyRef}>
              <button type="button" className="top-btn fy" aria-haspopup="listbox" aria-expanded={menu === 'fy'} onClick={() => setMenu(menu === 'fy' ? '' : 'fy')}>
                <Ic.calendar />
                <span>{fy}</span>
                <Ic.down />
              </button>
              {menu === 'fy' && (
                <div className="pop" role="listbox">
                  {FYS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      role="option"
                      aria-selected={f === fy}
                      className={`pop-row simple${f === fy ? ' sel' : ''}`}
                      onClick={() => {
                        onFy(f)
                        close()
                      }}
                    >
                      {f}
                      {f === fy && <Ic.check />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="pop-wrap" ref={addRef}>
              <button type="button" className="top-add" aria-haspopup="menu" aria-expanded={menu === 'add'} onClick={() => setMenu(menu === 'add' ? '' : 'add')}>
                <Ic.plus /> Add
              </button>
              {menu === 'add' && (
                <div className="pop right" role="menu">
                  <p className="pop-label">Create new</p>
                  {addOptions.map((o) => (
                    <button
                      key={o}
                      type="button"
                      role="menuitem"
                      className="pop-row simple"
                      onClick={() => {
                        setActive('accounting')
                        setView({ section: 'Accounting', leaf: o === 'Sale' ? 'Sales' : o + 's' })
                        setToast(`New ${o.toLowerCase()} — fill in the details and submit for approval`)
                        close()
                      }}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="pop-wrap" ref={bellRef}>
              <button type="button" className="top-icon" aria-label={`Notifications, ${unread} unread`} onClick={() => setMenu(menu === 'bell' ? '' : 'bell')}>
                <Ic.bell />
                {unread > 0 && <span className="dot" />}
              </button>
              {menu === 'bell' && (
                <div className="pop right wide">
                  <div className="pop-head">
                    <p className="pop-label">Notifications</p>
                    {unread > 0 && (
                      <button type="button" className="pop-link" onClick={() => setRead(new Set(notices.map((n) => n.id)))}>
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notices.map((n) => (
                    <button key={n.id} type="button" className={`pop-note${n.unread && !read.has(n.id) ? ' unread' : ''}`} onClick={() => setRead((r) => new Set(r).add(n.id))}>
                      <strong>{n.title}</strong>
                      <span>{n.sub}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="pop-wrap" ref={meRef}>
              <button type="button" className="avatar-btn" aria-label="Account menu" onClick={() => setMenu(menu === 'me' ? '' : 'me')}>
                <img src="/team/priya.jpg" alt="" />
              </button>
              {menu === 'me' && (
                <div className="pop right wide">
                  <div className="me">
                    <span className="avatar-btn big">
                      <img src="/team/priya.jpg" alt="" />
                    </span>
                    <div>
                      <strong>{name}</strong>
                      <span>{state.user?.email}</span>
                      <span className="me-role">
                        {state.role} · {state.org?.name}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="pop-row simple"
                    onClick={async () => {
                      if (supabaseConfigured) await signOut().catch(() => undefined)
                      reset()
                      nav2(supabaseConfigured ? '/signin' : '/signup')
                    }}
                  >
                    {supabaseConfigured ? 'Sign out' : 'Restart onboarding demo'}
                  </button>
                </div>
              )}
            </div>
          </header>
          <div className="content" ref={contentRef} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)}>
            {view ? <ModulePage key={view.section + view.leaf} section={view.section} leaf={view.leaf} onToast={setToast} onBack={goHome} /> : children}
          </div>
        </div>
        {toast && <Toast message={toast} onDone={clearToast} />}
      </div>
    </FitStage>
  )
}
