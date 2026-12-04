import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type RefObject,
} from 'react'
import { particleTransition, type Arrival, type Landing } from './particleTransition'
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

/** Each section takes one band of the spectrum. `c` is the bright band colour for
 *  bars and borders; `ink` is a deeper shade of it that stays readable as text on cream,
 *  `glow` a lighter one for text on the dark theme. */
type Theme = 'light' | 'dark'
const THEME_KEY = 'rf-theme'
const darkQuery = () => matchMedia('(prefers-color-scheme: dark)')
const savedTheme = (): Theme | null => {
  const t = localStorage.getItem(THEME_KEY)
  return t === 'light' || t === 'dark' ? t : null
}

/**
 * Light/dark toggle. It starts from the last choice, or from the system setting
 * (and keeps following it) until someone picks one. The swap is a short cross-fade
 * (a view transition, where the browser has them): it's a setting, not a change of
 * place, so the particle transition stays reserved for moving between sections.
 */
function ThemeSwitch({ rootRef }: { rootRef: RefObject<HTMLDivElement | null> }) {
  const [theme, setTheme] = useState<Theme>(() => savedTheme() ?? (darkQuery().matches ? 'dark' : 'light'))

  // the theme the page is on or headed to, so a second click before the cross-fade
  // has applied the first still flips from the right side
  const latest = useRef(theme)

  // before paint, so a dark-mode visitor never sees a light first frame
  useLayoutEffect(() => {
    latest.current = theme
    rootRef.current?.setAttribute('data-theme', theme)
  }, [rootRef, theme])

  useEffect(() => {
    const mq = darkQuery()
    const follow = () => {
      if (!savedTheme()) setTheme(mq.matches ? 'dark' : 'light')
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

type Section = {
  id: string
  title: string
  desc: string
  tags: string[]
  sub: string
  detail: string
  c: string
  ink: string
  glow: string
}

const tint = (s: Section) => ({ '--c': s.c, '--c-ink': s.ink, '--c-glow': s.glow }) as CSSProperties

/** The sections further down the page; the links under the name jump to them by id. */
const SECTIONS: Section[] = [
  {
    id: 'about',
    c: '#d9442b',
    ink: '#b8361f',
    glow: '#ff7a5c',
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
    ink: '#11689f',
    glow: '#5cb8f2',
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
    ink: '#4d7f17',
    glow: '#a8d860',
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
    ink: '#a8530c',
    glow: '#ffa95e',
    title: 'Projects',
    desc: 'Experiments, applications, and research translated into tangible work.',
    tags: ['Eidolon', 'HalGPT', 'desktop app', 'GitHub', 'consulting'],
    sub: 'Selected work',
    detail:
      'A selected collection of AI experiments and software projects. Each project starts with a question and becomes something you can inspect, test, or use.',
  },
]

/**
 * A section's arrival: its content rises in, staggered, `reveal` ms from now, and its
 * colour rule draws down at `land` (see RelationshipField.css). Replays if it already
 * played.
 */
function arrive(section: HTMLElement, { reveal, land }: Arrival) {
  section.removeAttribute('data-pending')
  section.removeAttribute('data-arrive')
  void section.offsetWidth // let the animations start over
  section.style.setProperty('--reveal', `${reveal}ms`)
  section.style.setProperty('--land', `${land}ms`)
  section.setAttribute('data-arrive', '')
}

/**
 * Landing page: the name with links beneath it, and one section per link further
 * down the same page. The links are real #fragment anchors (they work without
 * script, open in new tabs, and so on), but a plain click is taken over: the page
 * dissolves into the particle knot, jumps to the section while it's covered, and
 * the knot bursts to show it, with a few particles settling onto the section's colour
 * rule as its content rises in. With reduced motion the jump happens straight away
 * and the content only fades in.
 *
 * Scrolling by hand, each section fades in once, the first time it comes into view.
 */
export default function RelationshipField() {
  const rootRef = useRef<HTMLDivElement>(null)

  const jumpTo = (id: string, arrival: Arrival = { reveal: 0, land: 0 }): Landing | void => {
    const target = rootRef.current?.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"]`)
    if (!target) return
    target.scrollIntoView({ behavior: 'instant', block: 'start' })
    target.focus({ preventScroll: true }) // so Tab carries on from the section, as a fragment jump would
    if (location.hash !== `#${id}`) history.pushState(history.state, '', `#${id}`)

    const section = SECTIONS.find((s) => s.id === id)
    const rule = target.querySelector('.details')
    if (!section || !rule) return
    const r = rule.getBoundingClientRect() // measured before the arrival offsets it
    arrive(target, arrival)
    return { x: r.left, y: r.top, w: 2, h: r.height, colour: section.c }
  }

  // The particles take the destination's colour: dark to light across the knot.
  // Back to top has no colour of its own and keeps the warm default.
  const stopsFor = (id: string) => {
    const s = SECTIONS.find((x) => x.id === id)
    if (!s) return undefined
    return rootRef.current?.dataset.theme === 'dark' ? [s.ink, s.c, s.glow] : [s.ink, s.c]
  }

  const onJump = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    const root = rootRef.current
    if (root && !reducedMotion()) particleTransition(root, (a) => jumpTo(id, a), stopsFor(id))
    else jumpTo(id)
  }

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
          if (e.target.hasAttribute('data-pending')) arrive(e.target as HTMLElement, { reveal: 0, land: 0 })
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
    <div className="relationship-field" ref={rootRef}>
      <header className="hero" id="top" tabIndex={-1}>
        <h1>Francisco Ramirez</h1>
        <p>AI engineer · Omaha, NE</p>
        <div className="spectrum" aria-hidden="true" />
        <nav className="jump-links" aria-label="Sections">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} style={tint(s)} onClick={(e) => onJump(e, s.id)}>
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

      <footer className="page-foot">
        <a href="#top" onClick={(e) => onJump(e, 'top')}>
          Back to top ↑
        </a>
      </footer>

      <FontSwitch rootRef={rootRef} />
      <ThemeSwitch rootRef={rootRef} />
    </div>
  )
}
