import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react'
import { cancelDrop, dropTransition } from './dropTransition'
import './RelationshipField.css'

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Fonts from Franp/fonts and src/assets/fonts (declared in RelationshipField.css).
 *  Text fonts replace Inter/Arial, mono fonts replace the monospace labels. */
const FONTS: { label: string; sans?: string; mono?: string }[] = [
  { label: 'Original' },
  { label: 'Archivo', sans: '"RF Archivo", Arial, sans-serif' },
  { label: 'Jost', sans: '"RF Jost", Arial, sans-serif' },
  { label: 'Poiret One', sans: '"RF Poiret One", Arial, sans-serif' },
  { label: 'Solway', sans: '"RF Solway", Arial, sans-serif' },
  { label: 'Roboto Mono', mono: '"RF Roboto Mono", monospace' },
  { label: 'White Rabbit', mono: '"RF White Rabbit", monospace' },
]

/**
 * Cycles the page through the fonts above (Shift+click goes back). It writes
 * straight onto the root element and keeps its state to itself, so picking a
 * font never re-renders the page.
 */
function FontSwitch({ rootRef }: { rootRef: RefObject<HTMLDivElement | null> }) {
  const [index, setIndex] = useState(0)
  const font = FONTS[index]

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    root.toggleAttribute('data-sans', !!font.sans)
    root.toggleAttribute('data-mono', !!font.mono)
    root.style.setProperty('--rf-sans', font.sans ?? null)
    root.style.setProperty('--rf-mono', font.mono ?? null)
  }, [rootRef, font])

  return (
    <button
      className="font-switch"
      aria-label={`Preview font: ${font.label}. Click for the next font.`}
      onClick={(e) => setIndex((i) => (i + (e.shiftKey ? FONTS.length - 1 : 1)) % FONTS.length)}
    >
      Aa · {font.label}
      {font.sans ? ' · text' : font.mono ? ' · labels' : ''}
    </button>
  )
}

type Theme = 'light' | 'dark'
const THEME_KEY = 'rf-theme'
const darkQuery = () => matchMedia('(prefers-color-scheme: dark)')
const savedTheme = (): Theme | null => {
  const t = localStorage.getItem(THEME_KEY)
  return t === 'light' || t === 'dark' ? t : null
}
const startTheme = (): Theme => savedTheme() ?? (darkQuery().matches ? 'dark' : 'light')

/**
 * Light/dark toggle. It starts from the last choice, or from the system setting
 * (and keeps following it) until someone picks one. The swap is a short cross-fade
 * (a view transition, where the browser has them): it's a setting, not a change of
 * place, so the drop stays reserved for moving between sections.
 */
function ThemeSwitch({ rootRef }: { rootRef: RefObject<HTMLDivElement | null> }) {
  const [theme, setTheme] = useState<Theme>(startTheme)

  // the theme the page is on or headed to, so a second click before the cross-fade
  // has applied the first still flips from the right side
  const latest = useRef(theme)

  // Later changes only. On the first run the root's ref isn't filled in yet (a child's
  // effects run before its parent's refs), so the root starts with the theme itself.
  useLayoutEffect(() => {
    latest.current = theme
    rootRef.current?.setAttribute('data-theme', theme)
  }, [rootRef, theme])

  useEffect(() => {
    const mq = darkQuery()
    const follow = () => {
      if (!savedTheme()) setTheme(startTheme())
    }
    mq.addEventListener('change', follow)
    return () => mq.removeEventListener('change', follow)
  }, [])

  const toggle = () => {
    const next: Theme = latest.current === 'dark' ? 'light' : 'dark'
    latest.current = next
    localStorage.setItem(THEME_KEY, next)
    const apply = () => {
      rootRef.current?.setAttribute('data-theme', next)
      setTheme(next)
    }
    // a quick second click skips the first cross-fade; that's expected, not an error
    if ('startViewTransition' in document) document.startViewTransition(apply).ready.catch(() => {})
    else apply()
  }

  const label = theme === 'dark' ? 'Light mode' : 'Dark mode'
  return (
    <button className="theme-switch" aria-label={`Switch to ${label.toLowerCase()}`} onClick={toggle}>
      {theme === 'dark' ? '○' : '●'} {label}
    </button>
  )
}

/** Each section takes one band of the spectrum. `c` is the bright band colour: the drop,
 *  the section's whole background in both themes, and its link on the dark first screen.
 *  `ink` is for the link on cream: the brightest shade of it with 3:1 there, which is
 *  enough only because the links are large and bold. `on` is what's printed on `c` itself:
 *  black with a little of the colour in it, at least 4.5:1. */
type Section = {
  id: string
  title: string
  desc: string
  tags: string[]
  sub: string
  detail: string
  c: string
  ink: string
  on: string
}

const tint = (s: Section) => ({ '--c': s.c, '--c-ink': s.ink, '--c-on': s.on }) as CSSProperties

/** The sections further down the page; the links under the name jump to them by id. */
const SECTIONS: Section[] = [
  {
    id: 'about',
    c: '#d9442b',
    ink: '#d9442b',
    on: '#0a0403',
    title: 'About',
    desc: 'The person behind the work: background, education, and the interests that shape how I think.',
    tags: ['México', 'Omaha', 'español', 'English', 'UNO · CS'],
    sub: 'Background & perspective',
    detail:
      'A bilingual computer scientist with roots in Mexico and a home in the Midwest. My path brings together curiosity about people, language, and technology.',
  },
  {
    id: 'expertise',
    c: '#1d8fd6',
    ink: '#1b8cd3',
    on: '#03141f',
    title: 'Expertise',
    desc: 'The questions and technical domains I keep returning to.',
    tags: ['LLM evals', 'benchmarks', 'local AI', 'privacy-first'],
    sub: 'Research & domains',
    detail:
      'AI and language-model evaluation, knowledge representation, formal reasoning, and local-first intelligent systems.',
  },
  {
    id: 'skills',
    c: '#8dc63f',
    ink: '#5c950e',
    on: '#14230a',
    title: 'Skills',
    desc: 'The tools and foundations I use to turn ideas into working systems.',
    tags: ['Python', 'C', 'React', 'Deutsch', 'français'],
    sub: 'Languages & tools',
    detail:
      'Programming, application development, model experimentation, and the ability to move between technical and human contexts.',
  },
  {
    id: 'projects',
    c: '#f08a24',
    ink: '#d36900',
    on: '#2a1403',
    title: 'Projects',
    desc: 'Experiments, applications, and research translated into tangible work.',
    tags: ['Eidolon', 'HalGPT', 'desktop app', 'GitHub', 'consulting'],
    sub: 'Selected work',
    detail:
      'A selected collection of AI experiments and software projects. Each project starts with a question and becomes something you can inspect, test, or use.',
  },
]

/** A view's arrival: its content rises in, staggered, `reveal` ms from now (see
 *  RelationshipField.css). Replays if it already played. */
function arrive(view: HTMLElement, reveal: number) {
  view.removeAttribute('data-pending')
  view.removeAttribute('data-arrive')
  void view.offsetWidth // let the animations start over
  view.style.setProperty('--reveal', `${reveal}ms`)
  view.setAttribute('data-arrive', '')
}

/**
 * Pushes a link in (data-in) while it's held, and lets it out if the pointer slides off.
 * Pressed links stay in once they're let go of: the drop pops them back out as it starts.
 */
function press(e: PointerEvent<HTMLAnchorElement>) {
  if (e.button !== 0) return
  const link = e.currentTarget
  const over = (ev: globalThis.PointerEvent) => {
    const r = link.getBoundingClientRect()
    return ev.clientX > r.left - 6 && ev.clientX < r.right + 6 && ev.clientY > r.top - 6 && ev.clientY < r.bottom + 6
  }
  const move = (ev: globalThis.PointerEvent) => link.toggleAttribute('data-in', over(ev))
  const end = () => {
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', end)
    removeEventListener('pointercancel', end)
    // the click, if there is one, comes first and hands the link to the drop
    setTimeout(() => link.hasAttribute('data-bleed') || link.removeAttribute('data-in'))
  }
  link.setAttribute('data-in', '')
  addEventListener('pointermove', move)
  addEventListener('pointerup', end)
  addEventListener('pointercancel', end)
}

/** What a link needs to be pushed in and held. Enter does it too, and follows the link on
 *  the way up. */
const held = {
  onPointerDown: press,
  // sliding off is how you cancel, so it can't start dragging the link instead
  onDragStart: (e: DragEvent) => e.preventDefault(),
  onKeyDown(e: KeyboardEvent<HTMLAnchorElement>) {
    if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    e.currentTarget.setAttribute('data-in', '')
  },
  onKeyUp(e: KeyboardEvent<HTMLAnchorElement>) {
    if (e.key === 'Enter' && e.currentTarget.hasAttribute('data-in')) e.currentTarget.click()
  },
  onBlur(e: { currentTarget: HTMLAnchorElement }) {
    if (!e.currentTarget.hasAttribute('data-bleed')) e.currentTarget.removeAttribute('data-in')
  },
}

/**
 * Landing page: the name with links beneath it, and one section per link further
 * down the same page, each on its own colour. The links are real #fragment anchors (they
 * work without script, open in new tabs, and so on), but a plain click is taken over: the
 * section's colour soaks out of the link, falls as a drop, and floods the screen, and the
 * page jumps to the section while it's covered. With reduced motion the jump happens
 * straight away and the content only fades in.
 *
 * Scrolling by hand, each section's content fades in once, the first time it comes into
 * view.
 */
export default function RelationshipField() {
  const rootRef = useRef<HTMLDivElement>(null)
  // What the page is first drawn in. It never changes, so React leaves the attribute
  // alone afterwards and ThemeSwitch can write to it.
  const [firstTheme] = useState(startTheme)

  // the page has its own background now; index.html's stand-in can go
  useLayoutEffect(() => document.documentElement.removeAttribute('data-boot'), [])

  const jumpTo = (id: string, reveal = 0) => {
    const target = rootRef.current?.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"]`)
    if (!target) return
    target.scrollIntoView({ behavior: 'instant', block: 'start' })
    target.focus({ preventScroll: true }) // so Tab carries on from the section, as a fragment jump would
    if (location.hash !== `#${id}`) history.pushState(history.state, '', `#${id}`)
    arrive(target, reveal)
  }

  // Back to top has no colour of its own: it drops the paper back over the page.
  const colourOf = (id: string) =>
    SECTIONS.find((s) => s.id === id)?.c ?? getComputedStyle(rootRef.current!).getPropertyValue('--paper').trim()

  const onJump = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    const root = rootRef.current
    if (root && !reducedMotion())
      dropTransition(root, e.currentTarget, { id, colour: () => colourOf(id), jump: (reveal) => jumpTo(id, reveal) })
    else {
      e.currentTarget.removeAttribute('data-in')
      jumpTo(id)
    }
  }

  // Back and forward go straight there. The page scrolls inside this element, which the
  // browser doesn't restore on its own.
  useEffect(() => {
    const go = () => {
      cancelDrop()
      const id = decodeURIComponent(location.hash.slice(1)) || 'top'
      const target = rootRef.current?.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"]`)
      if (!target) return
      target.scrollIntoView({ behavior: 'instant', block: 'start' })
      target.focus({ preventScroll: true })
      arrive(target, 0)
    }
    addEventListener('popstate', go)
    return () => {
      removeEventListener('popstate', go)
      cancelDrop()
    }
  }, [])

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    // Arriving at /#skills: the section didn't exist yet when the browser looked for it.
    const id = decodeURIComponent(location.hash.slice(1))
    if (id) root.querySelector(`[id="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: 'instant' })

    // Sections below the fold wait, hidden, and fade in the first time they're
    // scrolled into view. Ones already on screen are left alone.
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          io.unobserve(e.target)
          if (e.target.hasAttribute('data-pending')) arrive(e.target as HTMLElement, 0)
        }
      },
      { root, threshold: 0.2 },
    )
    for (const s of root.querySelectorAll<HTMLElement>('.section')) {
      const r = s.getBoundingClientRect()
      if (r.top < innerHeight && r.bottom > 0) continue
      s.setAttribute('data-pending', '')
      io.observe(s)
    }
    return () => io.disconnect()
  }, [])

  return (
    <div className="relationship-field" data-theme={firstTheme} ref={rootRef}>
      <header className="hero" id="top" tabIndex={-1}>
        <h1>Francisco Ramirez</h1>
        <p>AI engineer · Omaha, NE</p>
        <div className="spectrum" aria-hidden="true" />
        <nav className="jump-links" aria-label="Sections">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              style={tint(s)}
              {...held}
              onClick={(e) => onJump(e, s.id)}
            >
              {s.title}
            </a>
          ))}
        </nav>
      </header>

      {SECTIONS.map((s, i) => (
        <section key={s.id} id={s.id} className="section" tabIndex={-1} style={tint(s)} aria-labelledby={`${s.id}-title`}>
          <div>
            <div className="kicker">
              {String(i + 1).padStart(2, '0')} · {s.title}
            </div>
            <h2 id={`${s.id}-title`}>{s.title}</h2>
            <p className="desc">{s.desc}</p>
            <div className="pills">
              {s.tags.map((t) => (
                <span key={t} className="pill">
                  {t}
                </span>
              ))}
            </div>
          </div>
          <aside className="details">
            <h3>{s.sub}</h3>
            <p>{s.detail}</p>
          </aside>
        </section>
      ))}

      {/* the last section's colour runs on to the end of the page */}
      <footer className="page-foot" style={tint(SECTIONS[SECTIONS.length - 1])}>
        <a href="#top" {...held} onClick={(e) => onJump(e, 'top')}>
          Back to top ↑
        </a>
      </footer>

      <FontSwitch rootRef={rootRef} />
      <ThemeSwitch rootRef={rootRef} />
    </div>
  )
}
